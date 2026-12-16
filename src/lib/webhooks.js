// Webhook gửi ra cho hệ thống bên thứ ba: ghi sự kiện vào hàng chờ (D1), gửi ngay sau yêu cầu
// và gửi lại theo lịch (cron 5 phút) khi lỗi. Mỗi lần gửi có chữ ký HMAC-SHA256.
import { all, first, run, stmt } from './db.js';
import { HttpError, hmacSha256, randomToken, parseJson } from './util.js';
import { serializeOrder, serializeCustomer, iso } from './serialize.js';

export const WEBHOOK_EVENTS = {
  'order.created': 'Có đơn hàng mới (website, Zalo, CTV, nhập tay, nhập từ sàn).',
  'order.paid': 'Đơn đã nhận đủ tiền.',
  'order.status_changed': 'Đơn đổi trạng thái: confirmed, shipping, completed, cancelled, returned.',
  'order.shipment_updated': 'Hãng vận chuyển báo mốc mới, hoặc đơn có mã vận đơn.',
  'customer.created': 'Có khách hàng mới.',
  'stock.low': 'Tồn kho một sản phẩm xuống dưới ngưỡng cảnh báo.',
  'ticket.created': 'Khách gửi yêu cầu hỗ trợ, khiếu nại, đổi trả, B2B.',
  'webhook.test': 'Sự kiện thử do quản trị bấm gửi.',
};
export const LOW_STOCK = 30;
export const MAX_ATTEMPTS = 6;
const BACKOFF_MIN = [1, 5, 30, 120, 720]; // sau lần lỗi thứ 1..5
const AUTO_DISABLE_AFTER = 30;            // lần gửi lỗi liên tiếp

/** Số phút chờ trước lần gửi lại kế tiếp; null khi đã hết lượt */
export function nextDelayMinutes(attempts) {
  return attempts >= MAX_ATTEMPTS ? null : BACKOFF_MIN[Math.min(attempts, BACKOFF_MIN.length) - 1];
}

export function matchesEvent(events, type) {
  const list = Array.isArray(events) ? events : parseJson(events, ['*']) || ['*'];
  return list.includes('*') || list.includes(type) || list.includes(type.split('.')[0] + '.*');
}

/** Chữ ký: HMAC-SHA256(secret, `${timestamp}.${body}`) dạng hex, gửi ở header X-DaLa-Signature: sha256=<hex> */
export async function signPayload(secret, timestamp, body) {
  return 'sha256=' + (await hmacSha256(secret, `${timestamp}.${body}`));
}

/** Bên nhận dùng để kiểm tra (cũng dùng trong kiểm thử). tolerance tính bằng giây. */
export async function verifySignature(secret, timestamp, body, signature, { now = Date.now(), tolerance = 300 } = {}) {
  if (!signature || !timestamp || Math.abs(now / 1000 - Number(timestamp)) > tolerance) return false;
  const expect = await signPayload(secret, timestamp, body);
  if (expect.length !== String(signature).length) return false;
  let d = 0;
  for (let i = 0; i < expect.length; i++) d |= expect.charCodeAt(i) ^ String(signature).charCodeAt(i);
  return d === 0;
}

export function validateWebhookUrl(u) {
  let url;
  try { url = new URL(String(u || '').trim()); } catch { throw new HttpError(400, 'URL webhook không hợp lệ'); }
  if (url.protocol !== 'https:') throw new HttpError(400, 'URL webhook phải dùng https://');
  const h = url.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(h) || h.includes(':') || h.startsWith('['))
    throw new HttpError(400, 'URL webhook phải là địa chỉ công khai');
  return url.toString();
}

/** Ghi sự kiện vào hàng chờ cho mọi webhook đang bật có đăng ký loại này. Không bao giờ làm hỏng nghiệp vụ gọi nó. */
export async function emit(env, type, data) {
  try {
    const hooks = (await all(env, 'SELECT id, events FROM webhooks WHERE active=1')).filter((h) => matchesEvent(h.events, type));
    if (!hooks.length) return 0;
    const event = { id: 'evt_' + randomToken(12), type, created_at: new Date().toISOString(), data };
    const payload = JSON.stringify(event);
    await env.DB.batch(hooks.map((h) => stmt(env, 'INSERT INTO webhook_deliveries (webhook_id, event_id, event, payload) VALUES (?,?,?,?)', h.id, event.id, type, payload)));
    await kick(env);
    return hooks.length;
  } catch (e) {
    console.error('webhook emit', type, e.message);
    return 0;
  }
}

// Gửi ngay sau khi trả lời yêu cầu hiện tại (Workers). Ngoài Workers (kiểm thử) thì cron sẽ gửi.
async function kick(env) {
  try {
    const { waitUntil } = await import('cloudflare:workers');
    if (typeof waitUntil === 'function') waitUntil(flushWebhooks(env).catch((e) => console.error('webhook flush', e.message)));
  } catch { /* không chạy trong Workers */ }
}

export async function emitOrder(env, type, orderId, extra = {}) {
  try {
    if (!(await first(env, 'SELECT 1 FROM webhooks WHERE active=1 LIMIT 1'))) return;
    const o = await first(env, 'SELECT o.*, af.code aff_code FROM orders o LEFT JOIN affiliates af ON af.id=o.affiliate_id WHERE o.id=?', orderId);
    if (!o) return;
    const items = await all(env, 'SELECT sku, name, price, qty FROM order_items WHERE order_id=?', o.id);
    await emit(env, type, { order: serializeOrder(o, items), ...extra });
  } catch (e) { console.error('webhook emitOrder', type, e.message); }
}

export async function emitCustomer(env, customerId) {
  try {
    if (!(await first(env, 'SELECT 1 FROM webhooks WHERE active=1 LIMIT 1'))) return;
    const c = await first(env, 'SELECT * FROM customers WHERE id=?', customerId);
    if (c) await emit(env, 'customer.created', { customer: serializeCustomer(c) });
  } catch (e) { console.error('webhook emitCustomer', e.message); }
}

/** before/after: tồn kho trước và sau; chỉ báo khi vừa tụt qua ngưỡng */
export function crossedLowStock(before, after, threshold = LOW_STOCK) {
  return before >= threshold && after < threshold;
}

async function deliverOne(env, d, hook) {
  const ts = Math.floor(Date.now() / 1000);
  let code = null; let error = null;
  try {
    const r = await fetch(hook.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json; charset=utf-8', 'user-agent': 'DaLa-Webhook/1.0',
        'x-dala-event': d.event, 'x-dala-event-id': d.event_id, 'x-dala-delivery': String(d.id), 'x-dala-timestamp': String(ts),
        'x-dala-signature': await signPayload(hook.secret, ts, d.payload),
      },
      body: d.payload, redirect: 'manual', signal: AbortSignal.timeout(10000),
    });
    code = r.status;
    if (r.status < 200 || r.status >= 300) error = `HTTP ${r.status}`;
    r.body?.cancel?.().catch(() => {});
  } catch (e) { error = String(e.message || e).slice(0, 300); }
  const attempts = d.attempts + 1;
  if (!error) {
    await run(env, "UPDATE webhook_deliveries SET status='ok', response_code=?, error=NULL, delivered_at=datetime('now') WHERE id=?", code, d.id);
    await run(env, "UPDATE webhooks SET fail_count=0, last_status='ok', last_at=datetime('now') WHERE id=?", hook.id);
    return true;
  }
  const delay = nextDelayMinutes(attempts);
  await run(env, `UPDATE webhook_deliveries SET status=?, response_code=?, error=?, next_at=datetime('now', ?) WHERE id=?`,
    delay == null ? 'failed' : 'pending', code, error, `+${delay || 0} minutes`, d.id);
  await run(env, `UPDATE webhooks SET fail_count=fail_count+1, last_status=?, last_at=datetime('now'),
    active=CASE WHEN fail_count+1 >= ? THEN 0 ELSE active END WHERE id=?`, error, AUTO_DISABLE_AFTER, hook.id);
  return false;
}

/** Gửi các sự kiện đến hạn. Gọi sau mỗi lần emit và trong cron. */
export async function flushWebhooks(env, { limit = 25, onlyId = null } = {}) {
  const due = onlyId
    ? await all(env, 'SELECT * FROM webhook_deliveries WHERE id=?', onlyId)
    : await all(env, "SELECT * FROM webhook_deliveries WHERE status='pending' AND next_at <= datetime('now') ORDER BY id LIMIT ?", limit);
  const out = { sent: 0, failed: 0 };
  const hooks = new Map();
  for (const d of due) {
    // giữ chỗ: tăng số lần thử và lùi hạn 2 phút để lượt chạy song song không gửi trùng
    const claim = await run(env, "UPDATE webhook_deliveries SET attempts=attempts+1, next_at=datetime('now','+2 minutes') WHERE id=? AND attempts=? AND (status='pending' OR ?)", d.id, d.attempts, onlyId ? 1 : 0);
    if (!claim.meta.changes) continue;
    if (!hooks.has(d.webhook_id)) hooks.set(d.webhook_id, await first(env, 'SELECT * FROM webhooks WHERE id=?', d.webhook_id));
    const hook = hooks.get(d.webhook_id);
    if (!hook || (!hook.active && !onlyId)) { await run(env, "UPDATE webhook_deliveries SET status='failed', error='Webhook đã tắt' WHERE id=?", d.id); out.failed++; continue; }
    (await deliverOne(env, d, hook)) ? out.sent++ : out.failed++;
  }
  return out;
}

export async function pruneDeliveries(env) {
  await run(env, "DELETE FROM webhook_deliveries WHERE created_at < datetime('now','-30 days')");
}

// ---------------------------------------------------------------- quản trị
const publicHook = (h) => ({ id: h.id, name: h.name, url: h.url, events: parseJson(h.events, ['*']), active: !!h.active, fail_count: h.fail_count,
  last_status: h.last_status, last_at: iso(h.last_at), created_at: iso(h.created_at), secret_hint: '••••' + String(h.secret).slice(-4) });

function cleanEvents(v) {
  const list = (Array.isArray(v) ? v : String(v || '*').split(/[\s,]+/)).map((x) => String(x).trim()).filter(Boolean);
  const bad = list.find((x) => x !== '*' && !WEBHOOK_EVENTS[x] && !/^[a-z]+\.\*$/.test(x));
  if (bad) throw new HttpError(400, `Sự kiện không hợp lệ: ${bad}`);
  return list.length ? [...new Set(list)] : ['*'];
}

export async function listWebhooks(env) {
  return (await all(env, 'SELECT * FROM webhooks ORDER BY id DESC')).map(publicHook);
}
/** Trả kèm secret đúng một lần khi tạo */
export async function createWebhook(env, b, by) {
  const name = String(b.name || '').trim().slice(0, 80);
  if (name.length < 2) throw new HttpError(400, 'Nhập tên webhook');
  const url = validateWebhookUrl(b.url);
  const secret = 'whsec_' + randomToken(24);
  const r = await run(env, 'INSERT INTO webhooks (name, url, secret, events, created_by) VALUES (?,?,?,?,?)', name, url, secret, JSON.stringify(cleanEvents(b.events)), by || null);
  return { ...publicHook(await first(env, 'SELECT * FROM webhooks WHERE id=?', r.meta.last_row_id)), secret };
}
export async function updateWebhook(env, id, b) {
  const h = await first(env, 'SELECT * FROM webhooks WHERE id=?', id);
  if (!h) throw new HttpError(404, 'Không tìm thấy webhook');
  const active = b.active === undefined ? h.active : b.active ? 1 : 0;
  await run(env, 'UPDATE webhooks SET name=?, url=?, events=?, active=?, fail_count=CASE WHEN ?=1 AND active=0 THEN 0 ELSE fail_count END WHERE id=?',
    b.name ? String(b.name).trim().slice(0, 80) : h.name, b.url ? validateWebhookUrl(b.url) : h.url, b.events !== undefined ? JSON.stringify(cleanEvents(b.events)) : h.events, active, active, id);
  return publicHook(await first(env, 'SELECT * FROM webhooks WHERE id=?', id));
}
export async function deleteWebhook(env, id) {
  await run(env, 'DELETE FROM webhook_deliveries WHERE webhook_id=?', id);
  await run(env, 'DELETE FROM webhooks WHERE id=?', id);
}
export async function listDeliveries(env, hookId, limit = 50) {
  return (await all(env, 'SELECT id, event_id, event, status, attempts, response_code, error, created_at, delivered_at, next_at FROM webhook_deliveries WHERE webhook_id=? ORDER BY id DESC LIMIT ?', hookId, limit))
    .map((d) => ({ ...d, created_at: iso(d.created_at), delivered_at: iso(d.delivered_at), next_at: d.status === 'pending' ? iso(d.next_at) : null }));
}
/** Gửi sự kiện thử và chờ kết quả */
export async function testWebhook(env, id) {
  const h = await first(env, 'SELECT * FROM webhooks WHERE id=?', id);
  if (!h) throw new HttpError(404, 'Không tìm thấy webhook');
  const event = { id: 'evt_' + randomToken(12), type: 'webhook.test', created_at: new Date().toISOString(), data: { message: 'Sự kiện thử từ DaLa', webhook: h.name } };
  const r = await run(env, "INSERT INTO webhook_deliveries (webhook_id, event_id, event, payload, attempts, next_at) VALUES (?,?,?,?,?, datetime('now','+2 minutes'))", h.id, event.id, event.type, JSON.stringify(event), MAX_ATTEMPTS - 1);
  const d = await first(env, 'SELECT * FROM webhook_deliveries WHERE id=?', r.meta.last_row_id);
  const ok = await deliverOne(env, { ...d, attempts: MAX_ATTEMPTS - 1 }, h);
  const after = await first(env, 'SELECT response_code, error FROM webhook_deliveries WHERE id=?', d.id);
  return { ok, response_code: after.response_code, error: after.error };
}
export async function retryDelivery(env, deliveryId) {
  const d = await first(env, 'SELECT * FROM webhook_deliveries WHERE id=?', deliveryId);
  if (!d) throw new HttpError(404, 'Không tìm thấy lần gửi');
  await run(env, "UPDATE webhook_deliveries SET status='pending', attempts=MIN(attempts, ?) WHERE id=?", MAX_ATTEMPTS - 1, d.id);
  return flushWebhooks(env, { onlyId: d.id });
}
