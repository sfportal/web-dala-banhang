// API đối tác: khoá API theo quyền (scope) và các truy vấn nghiệp vụ dùng chung cho REST /api/v1 và máy chủ MCP.
import { all, first, run } from './db.js';
import { HttpError, randomToken, nowSql, normPhone } from './util.js';
import { serializeOrder, serializeCustomer, serializeProduct, iso } from './serialize.js';
import { loadProducts, decorate, activeFlash } from './catalog.js';
import { setOrderStatus, markPaid, logOrderEvent } from './orders.js';
import { emit, emitOrder, crossedLowStock, LOW_STOCK } from './webhooks.js';

export const SCOPES = {
  'orders:read': 'Xem đơn hàng',
  'orders:write': 'Cập nhật đơn: trạng thái, thanh toán, mã vận đơn, ghi chú',
  'customers:read': 'Xem khách hàng và thông tin liên hệ trong đơn (tên, số điện thoại, địa chỉ)',
  'products:read': 'Xem sản phẩm và tồn kho (kể cả sản phẩm đang ẩn)',
  'products:write': 'Cập nhật tồn kho',
  'reports:read': 'Xem báo cáo doanh thu, kênh bán, sản phẩm bán chạy',
  'affiliates:read': 'Xem cộng tác viên và hoa hồng',
};

export async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');
}

export function cleanScopes(v) {
  const list = (Array.isArray(v) ? v : String(v || '').split(/[\s,]+/)).map((x) => String(x).trim()).filter(Boolean);
  const bad = list.find((x) => !SCOPES[x]);
  if (bad) throw new HttpError(400, `Quyền không hợp lệ: ${bad}`);
  if (!list.length) throw new HttpError(400, 'Chọn ít nhất một quyền');
  return [...new Set(list)];
}

const publicKey = (k) => ({ id: k.id, name: k.name, prefix: k.prefix + '…', scopes: JSON.parse(k.scopes || '[]'), active: !!k.active,
  created_by: k.created_by, created_at: iso(k.created_at), last_used_at: iso(k.last_used_at) });

/** Trả khoá gốc đúng một lần; D1 chỉ lưu SHA-256 */
export async function createApiKey(env, b, by) {
  const name = String(b.name || '').trim().slice(0, 80);
  if (name.length < 2) throw new HttpError(400, 'Nhập tên đối tác hoặc mục đích dùng khoá');
  const scopes = cleanScopes(b.scopes);
  const key = 'dala_' + randomToken(24);
  const r = await run(env, 'INSERT INTO api_keys (name, prefix, key_hash, scopes, created_by) VALUES (?,?,?,?,?)', name, key.slice(0, 12), await sha256Hex(key), JSON.stringify(scopes), by || null);
  return { ...publicKey(await first(env, 'SELECT * FROM api_keys WHERE id=?', r.meta.last_row_id)), key };
}
export async function listApiKeys(env) {
  return (await all(env, 'SELECT * FROM api_keys ORDER BY active DESC, id DESC')).map(publicKey);
}
export async function setApiKeyActive(env, id, active) {
  await run(env, 'UPDATE api_keys SET active=? WHERE id=?', active ? 1 : 0, id);
}
export async function deleteApiKey(env, id) {
  await run(env, 'DELETE FROM api_keys WHERE id=?', id);
}

export function keyFromRequest(request) {
  const x = request.headers.get('x-api-key');
  if (x) return x.trim();
  const m = (request.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

// Giới hạn gọi theo khoá, tính trong bộ nhớ của từng isolate (mức chặn lạm dụng cơ bản, không phải hạn mức chính xác)
const RATE = { limit: 120, windowMs: 60000 };
const buckets = new Map();
export function rateLimit(id, now = Date.now()) {
  let b = buckets.get(id);
  if (!b || now - b.start >= RATE.windowMs) { b = { start: now, n: 0 }; buckets.set(id, b); }
  b.n++;
  if (buckets.size > 5000) buckets.clear();
  return { ok: b.n <= RATE.limit, remaining: Math.max(0, RATE.limit - b.n), reset: Math.ceil((b.start + RATE.windowMs - now) / 1000), limit: RATE.limit };
}

/** optional=true: không gửi khoá thì trả null (MCP công khai); gửi khoá sai luôn bị từ chối */
export async function authenticate(env, request, { optional = false } = {}) {
  const raw = keyFromRequest(request);
  if (!raw) { if (optional) return null; throw new HttpError(401, 'Thiếu khoá API. Gửi header Authorization: Bearer <khoá> hoặc X-API-Key.'); }
  const k = /^dala_[a-f0-9]{48}$/.test(raw) ? await first(env, 'SELECT * FROM api_keys WHERE key_hash=?', await sha256Hex(raw)) : null;
  if (!k || !k.active) throw new HttpError(401, 'Khoá API không đúng hoặc đã bị thu hồi');
  const rl = rateLimit(k.id);
  if (!rl.ok) throw new HttpError(429, `Gọi quá ${rl.limit} lần mỗi phút, thử lại sau ${rl.reset} giây`, { retry_after: rl.reset });
  if (!k.last_used_at || Date.now() - Date.parse(iso(k.last_used_at)) > 5 * 60e3) await run(env, "UPDATE api_keys SET last_used_at=datetime('now') WHERE id=?", k.id).catch(() => {});
  return { id: k.id, name: k.name, scopes: JSON.parse(k.scopes || '[]') };
}
export const hasScope = (key, scope) => !!key && key.scopes.includes(scope);
export function requireScope(key, scope) {
  if (!key) throw new HttpError(401, 'Cần khoá API cho thao tác này');
  if (!key.scopes.includes(scope)) throw new HttpError(403, `Khoá API thiếu quyền ${scope}`);
}

// ---------------------------------------------------------------- tham số
const ORDER_STATUS = ['new', 'confirmed', 'shipping', 'completed', 'cancelled', 'returned'];
function sqlTime(v, name) {
  if (v == null || v === '') return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? v + 'T00:00:00+07:00' : v);
  if (isNaN(d)) throw new HttpError(400, `Tham số ${name} phải là thời gian ISO 8601 hoặc ngày YYYY-MM-DD`);
  return nowSql(d);
}
function pageArgs(p) {
  const limit = Math.min(100, Math.max(1, Math.floor(Number(p.limit) || 50)));
  const cursor = p.cursor == null || p.cursor === '' ? null : Number(p.cursor);
  if (cursor != null && !Number.isInteger(cursor)) throw new HttpError(400, 'Tham số cursor không hợp lệ');
  return { limit, cursor };
}
function page(rows, limit, map) {
  const more = rows.length > limit;
  const data = rows.slice(0, limit);
  return { data: data.map(map), has_more: more, next_cursor: more ? String(data[data.length - 1].id) : null };
}

// ---------------------------------------------------------------- đơn hàng
const ORDER_SQL = 'SELECT o.*, af.code aff_code FROM orders o LEFT JOIN affiliates af ON af.id=o.affiliate_id';
async function itemsFor(env, ids) {
  const map = new Map();
  if (!ids.length) return map;
  const rows = await all(env, `SELECT order_id, sku, name, price, qty FROM order_items WHERE order_id IN (${ids.map(() => '?').join(',')})`, ...ids);
  for (const r of rows) { if (!map.has(r.order_id)) map.set(r.order_id, []); map.get(r.order_id).push(r); }
  return map;
}

/** Danh sách đơn, mới nhất trước. Đồng bộ tăng dần: truyền updated_since rồi đi hết các trang bằng cursor. */
export async function listOrders(env, key, p = {}) {
  requireScope(key, 'orders:read');
  const { limit, cursor } = pageArgs(p);
  const w = []; const a = [];
  if (p.status) { if (!ORDER_STATUS.includes(p.status)) throw new HttpError(400, 'Tham số status không hợp lệ'); w.push('o.status=?'); a.push(p.status); }
  if (p.channel) { w.push('o.channel=?'); a.push(String(p.channel)); }
  if (p.payment_status) { w.push('o.payment_status=?'); a.push(String(p.payment_status)); }
  if (p.utm_source) { w.push('o.utm_source=?'); a.push(String(p.utm_source)); }
  let t;
  if ((t = sqlTime(p.updated_since, 'updated_since'))) { w.push('o.updated_at>=?'); a.push(t); }
  if ((t = sqlTime(p.created_from, 'created_from'))) { w.push('o.created_at>=?'); a.push(t); }
  if ((t = sqlTime(p.created_to, 'created_to'))) { w.push('o.created_at<?'); a.push(t); }
  if (p.phone) { requireScope(key, 'customers:read'); w.push('o.phone=?'); a.push(normPhone(p.phone)); }
  if (cursor != null) { w.push('o.id<?'); a.push(cursor); }
  const rows = await all(env, `${ORDER_SQL} ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY o.id DESC LIMIT ?`, ...a, limit + 1);
  const items = await itemsFor(env, rows.slice(0, limit).map((r) => r.id));
  const pii = hasScope(key, 'customers:read');
  return page(rows, limit, (o) => serializeOrder(o, items.get(o.id) || [], { pii }));
}

async function orderByCode(env, code) {
  const o = await first(env, `${ORDER_SQL} WHERE o.code=?`, String(code || '').toUpperCase());
  if (!o) throw new HttpError(404, 'Không tìm thấy đơn hàng');
  return o;
}
export async function getOrder(env, key, code) {
  requireScope(key, 'orders:read');
  const o = await orderByCode(env, code);
  const items = (await itemsFor(env, [o.id])).get(o.id) || [];
  const timeline = await all(env, 'SELECT kind, code, title, detail, location, source, happened_at FROM order_events WHERE order_id=? AND public=1 ORDER BY happened_at, id', o.id).catch(() => []);
  return { ...serializeOrder(o, items, { pii: hasScope(key, 'customers:read') }), timeline: timeline.map((e) => ({ ...e, happened_at: iso(e.happened_at) })) };
}

/** b: { status, payment_status:'paid', tracking_code, shipping_carrier, tracking_url, note, note_public } */
export async function updateOrder(env, key, code, b = {}) {
  requireScope(key, 'orders:write');
  let o = await orderByCode(env, code);
  const by = `API ${key.name}`;
  if (b.status != null && !ORDER_STATUS.includes(b.status)) throw new HttpError(400, 'Trạng thái không hợp lệ');
  if (b.payment_status != null && b.payment_status !== 'paid') throw new HttpError(400, 'payment_status chỉ nhận giá trị paid');
  let touched = false;
  if (b.tracking_code !== undefined || b.shipping_carrier !== undefined || b.tracking_url !== undefined) {
    const code2 = b.tracking_code != null ? String(b.tracking_code).trim().slice(0, 60) : o.tracking_code;
    const carrier = b.shipping_carrier != null ? String(b.shipping_carrier).trim().slice(0, 60) : o.shipping_carrier;
    const turl = b.tracking_url != null ? String(b.tracking_url).trim().slice(0, 300) : o.tracking_url;
    if (turl && !/^https:\/\//.test(turl)) throw new HttpError(400, 'tracking_url phải bắt đầu bằng https://');
    await run(env, "UPDATE orders SET tracking_code=?, shipping_carrier=?, tracking_url=?, updated_at=datetime('now') WHERE id=?", code2 || null, carrier || null, turl || null, o.id);
    if (code2 && code2 !== o.tracking_code) {
      await logOrderEvent(env, o.id, { kind: 'ship', code: 'manual', title: `Đã bàn giao ${carrier || 'đơn vị vận chuyển'}`, detail: 'Mã vận đơn ' + code2, source: 'api' });
      await emitOrder(env, 'order.shipment_updated', o.id);
    }
    touched = true;
  }
  if (b.note) {
    await logOrderEvent(env, o.id, { kind: 'note', title: String(b.note).trim().slice(0, 200), source: 'api', isPublic: b.note_public === true });
    touched = true;
  }
  if (touched) o = await orderByCode(env, code);
  if (b.payment_status === 'paid' && o.payment_status !== 'paid') { await markPaid(env, o, o.total, by); o = await orderByCode(env, code); touched = true; }
  if (b.status && b.status !== o.status) { await setOrderStatus(env, o, b.status, by); touched = true; }
  if (!touched) throw new HttpError(400, 'Không có thay đổi nào. Gửi status, payment_status, tracking_code, shipping_carrier, tracking_url hoặc note.');
  return getOrder(env, { ...key, scopes: [...key.scopes, 'orders:read'] }, code);
}

// ---------------------------------------------------------------- khách hàng
export async function listCustomers(env, key, p = {}) {
  requireScope(key, 'customers:read');
  const { limit, cursor } = pageArgs(p);
  const w = []; const a = [];
  if (p.phone) { w.push('c.phone=?'); a.push(normPhone(p.phone)); }
  if (p.q) { w.push('(c.name LIKE ? OR c.phone LIKE ?)'); a.push(`%${p.q}%`, `%${p.q}%`); }
  if (p.min_orders) { w.push('c.orders_count>=?'); a.push(Number(p.min_orders) || 0); }
  let t;
  if ((t = sqlTime(p.created_from, 'created_from'))) { w.push('c.created_at>=?'); a.push(t); }
  if ((t = sqlTime(p.last_order_since, 'last_order_since'))) { w.push('c.last_order_at>=?'); a.push(t); }
  if (cursor != null) { w.push('c.id<?'); a.push(cursor); }
  const rows = await all(env, `SELECT c.*, af.code aff_code FROM customers c LEFT JOIN affiliates af ON af.id=c.affiliate_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY c.id DESC LIMIT ?`, ...a, limit + 1);
  return page(rows, limit, serializeCustomer);
}
export async function getCustomer(env, key, id) {
  requireScope(key, 'customers:read');
  const c = await first(env, 'SELECT c.*, af.code aff_code FROM customers c LEFT JOIN affiliates af ON af.id=c.affiliate_id WHERE c.id=?', Number(id));
  if (!c) throw new HttpError(404, 'Không tìm thấy khách hàng');
  const orders = await all(env, 'SELECT code, status, payment_status, total, channel, created_at FROM orders WHERE customer_id=? ORDER BY id DESC LIMIT 50', c.id);
  return { ...serializeCustomer(c), orders: orders.map((o) => ({ ...o, created_at: iso(o.created_at) })) };
}

// ---------------------------------------------------------------- sản phẩm, tồn kho
export async function listProducts(env, key, p = {}) {
  requireScope(key, 'products:read');
  const [products, flash] = await Promise.all([loadProducts(env, { all: p.include_inactive === true || p.include_inactive === 'true' || p.include_inactive === '1' }), activeFlash(env)]);
  let list = decorate(products, flash);
  if (p.low_stock === true || p.low_stock === 'true' || p.low_stock === '1') list = list.filter((x) => x.kind !== 'combo' && x.stock < LOW_STOCK);
  return { data: list.map(serializeProduct), low_stock_threshold: LOW_STOCK };
}

/** b: { stock } đặt số tồn mới, hoặc { stock_delta } cộng/trừ. Combo tính tồn theo thành phần nên không sửa trực tiếp. */
export async function updateStock(env, key, sku, b = {}) {
  requireScope(key, 'products:write');
  const p = await first(env, 'SELECT * FROM products WHERE sku=?', String(sku || '').toUpperCase());
  if (!p) throw new HttpError(404, 'Không tìm thấy sản phẩm');
  if (p.kind === 'combo') throw new HttpError(400, 'Tồn kho combo tính theo sản phẩm thành phần, hãy cập nhật từng thành phần');
  const hasAbs = b.stock != null && b.stock !== ''; const hasDelta = b.stock_delta != null && b.stock_delta !== '';
  if (hasAbs === hasDelta) throw new HttpError(400, 'Gửi đúng một trong hai: stock hoặc stock_delta');
  const n = Number(hasAbs ? b.stock : b.stock_delta);
  if (!Number.isInteger(n) || (hasAbs && n < 0) || Math.abs(n) > 1e6) throw new HttpError(400, 'Số lượng phải là số nguyên hợp lệ');
  if (hasAbs) await run(env, 'UPDATE products SET stock=? WHERE id=?', n, p.id);
  else await run(env, 'UPDATE products SET stock=MAX(0, stock + ?) WHERE id=?', n, p.id);
  const after = await first(env, 'SELECT * FROM products WHERE id=?', p.id);
  if (crossedLowStock(p.stock, after.stock)) await emit(env, 'stock.low', { product: { sku: after.sku, name: after.name, subtitle: after.subtitle, stock: after.stock }, threshold: LOW_STOCK });
  return { sku: after.sku, name: after.name, stock_before: p.stock, stock: after.stock };
}

// ---------------------------------------------------------------- báo cáo
const vnDate = (d) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
/** Khoảng ngày theo giờ Việt Nam. p: { from, to } dạng YYYY-MM-DD, hoặc { days } (mặc định 30, tối đa 366) */
export function reportRange(p = {}, now = new Date()) {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  let to = p.to || vnDate(now);
  if (!re.test(to)) throw new HttpError(400, 'Tham số to phải có dạng YYYY-MM-DD');
  let from = p.from;
  if (from) { if (!re.test(from)) throw new HttpError(400, 'Tham số from phải có dạng YYYY-MM-DD'); }
  else {
    const days = Math.min(366, Math.max(1, Math.floor(Number(p.days) || 30)));
    from = new Date(Date.parse(to + 'T00:00:00Z') - (days - 1) * 86400e3).toISOString().slice(0, 10);
  }
  if (from > to) throw new HttpError(400, 'from phải trước hoặc bằng to');
  const span = Math.round((Date.parse(to) - Date.parse(from)) / 86400e3) + 1;
  if (span > 366) throw new HttpError(400, 'Khoảng báo cáo tối đa 366 ngày');
  // mốc UTC tương ứng 00:00 giờ Việt Nam
  const start = nowSql(new Date(Date.parse(from + 'T00:00:00+07:00')));
  const end = nowSql(new Date(Date.parse(to + 'T00:00:00+07:00') + 86400e3));
  return { from, to, days: span, start, end };
}

export async function reportSummary(env, key, p = {}) {
  requireScope(key, 'reports:read');
  const r = reportRange(p);
  const live = "status NOT IN ('cancelled','returned')";
  const range = 'created_at>=? AND created_at<?';
  const [k, byStatus, byChannel, byPay, byDay, top, newCust, repeat, comm] = await Promise.all([
    first(env, `SELECT COUNT(*) orders, IFNULL(SUM(total),0) revenue, IFNULL(SUM(CASE WHEN payment_status='paid' THEN total END),0) paid_revenue,
      IFNULL(SUM(subtotal),0) subtotal, IFNULL(SUM(discount),0) discount, IFNULL(SUM(shipping_fee),0) shipping_fee, COUNT(DISTINCT customer_id) customers
      FROM orders WHERE ${live} AND ${range}`, r.start, r.end),
    all(env, `SELECT status, COUNT(*) orders, IFNULL(SUM(total),0) revenue FROM orders WHERE ${range} GROUP BY status`, r.start, r.end),
    all(env, `SELECT channel, COUNT(*) orders, IFNULL(SUM(total),0) revenue FROM orders WHERE ${live} AND ${range} GROUP BY channel ORDER BY revenue DESC`, r.start, r.end),
    all(env, `SELECT payment_method, COUNT(*) orders, IFNULL(SUM(total),0) revenue FROM orders WHERE ${live} AND ${range} GROUP BY payment_method ORDER BY revenue DESC`, r.start, r.end),
    all(env, `SELECT date(created_at, '+7 hours') date, COUNT(*) orders, IFNULL(SUM(total),0) revenue FROM orders WHERE ${live} AND ${range} GROUP BY date ORDER BY date`, r.start, r.end),
    all(env, `SELECT i.sku, i.name, SUM(i.qty) qty, SUM(i.qty*i.price) revenue FROM order_items i JOIN orders o ON o.id=i.order_id
      WHERE o.status NOT IN ('cancelled','returned') AND o.created_at>=? AND o.created_at<? GROUP BY i.sku ORDER BY revenue DESC LIMIT 20`, r.start, r.end),
    first(env, 'SELECT COUNT(*) n FROM customers WHERE first_order_at>=? AND first_order_at<?', r.start, r.end),
    first(env, `SELECT COUNT(*) n FROM (SELECT customer_id FROM orders WHERE ${live} AND ${range} AND customer_id IS NOT NULL
      AND customer_id IN (SELECT id FROM customers WHERE first_order_at < ?) GROUP BY customer_id)`, r.start, r.end, r.start),
    first(env, `SELECT IFNULL(SUM(CASE WHEN status!='void' THEN amount END),0) total FROM commissions WHERE created_at>=? AND created_at<?`, r.start, r.end),
  ]);
  return {
    range: { from: r.from, to: r.to, days: r.days, timezone: 'Asia/Ho_Chi_Minh' }, currency: 'VND',
    totals: { ...k, aov: k.orders ? Math.round(k.revenue / k.orders) : 0, new_customers: newCust.n, returning_customers: repeat.n, commissions: comm.total },
    by_status: byStatus, by_channel: byChannel, by_payment_method: byPay, by_day: byDay, top_products: top,
    note: 'Doanh thu tính trên đơn không bị huỷ hoặc hoàn, theo ngày đặt, giờ Việt Nam. by_status gồm cả đơn huỷ và hoàn.',
  };
}

// ---------------------------------------------------------------- cộng tác viên
export async function listAffiliates(env, key, p = {}) {
  requireScope(key, 'affiliates:read');
  const { limit, cursor } = pageArgs(p);
  const pii = hasScope(key, 'customers:read');
  const rows = await all(env, `SELECT a.id, a.code, a.name, a.phone, a.tier, a.status, a.province, a.created_at, pa.code parent_code,
    (SELECT COUNT(DISTINCT order_id) FROM commissions WHERE affiliate_id=a.id AND level=0 AND status!='void') orders,
    (SELECT IFNULL(SUM(base),0) FROM commissions WHERE affiliate_id=a.id AND level=0 AND status!='void') sales,
    (SELECT IFNULL(SUM(amount),0) FROM commissions WHERE affiliate_id=a.id AND status!='void') commission
    FROM affiliates a LEFT JOIN affiliates pa ON pa.id=a.parent_id ${cursor != null ? 'WHERE a.id<?' : ''} ORDER BY a.id DESC LIMIT ?`, ...(cursor != null ? [cursor] : []), limit + 1);
  return page(rows, limit, (a) => ({ code: a.code, name: pii ? a.name : null, phone: pii ? a.phone : null, tier: a.tier, status: a.status, province: a.province || null,
    parent_code: a.parent_code || null, orders: a.orders, sales: a.sales, commission: a.commission, created_at: iso(a.created_at) }));
}
