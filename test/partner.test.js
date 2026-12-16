import test from 'node:test';
import assert from 'node:assert/strict';
import { signPayload, verifySignature, matchesEvent, nextDelayMinutes, validateWebhookUrl, crossedLowStock, MAX_ATTEMPTS, WEBHOOK_EVENTS } from '../src/lib/webhooks.js';
import { serializeOrder, iso, maskPhone } from '../src/lib/serialize.js';
import { cleanScopes, reportRange, rateLimit, sha256Hex, authenticate, SCOPES } from '../src/lib/partner.js';
import { handleRpc, handleMcp, toolsFor, TOOLS, PROTOCOL_VERSIONS } from '../src/server/mcp.js';
import { openapiSpec } from '../src/lib/openapi.js';

test('chữ ký webhook: đúng khoá và thân thì hợp lệ, sai một trong hai hoặc quá 5 phút thì không', async () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'order.paid' });
  const now = 1_800_000_000_000; const ts = now / 1000;
  const sig = await signPayload('whsec_abc', ts, body);
  assert.match(sig, /^sha256=[a-f0-9]{64}$/);
  assert.equal(await verifySignature('whsec_abc', ts, body, sig, { now }), true);
  assert.equal(await verifySignature('whsec_khac', ts, body, sig, { now }), false);
  assert.equal(await verifySignature('whsec_abc', ts, body + ' ', sig, { now }), false);
  assert.equal(await verifySignature('whsec_abc', ts, body, sig, { now: now + 301e3 }), false);
  assert.equal(await verifySignature('whsec_abc', ts, body, null, { now }), false);
});

test('lọc sự kiện webhook: *, đúng tên, hoặc theo nhóm order.*', () => {
  assert.ok(matchesEvent('["*"]', 'order.paid'));
  assert.ok(matchesEvent(['order.paid'], 'order.paid'));
  assert.ok(matchesEvent(['order.*'], 'order.status_changed'));
  assert.ok(!matchesEvent(['order.paid'], 'order.created'));
  assert.ok(!matchesEvent(['order.*'], 'stock.low'));
});

test('gửi lại webhook: 1, 5, 30, 120, 720 phút rồi dừng', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(nextDelayMinutes), [1, 5, 30, 120, 720]);
  assert.equal(nextDelayMinutes(MAX_ATTEMPTS), null);
});

test('URL webhook phải là https công khai', () => {
  assert.equal(validateWebhookUrl('https://doitac.example/hook'), 'https://doitac.example/hook');
  for (const u of ['http://doitac.example/hook', 'https://localhost/x', 'https://127.0.0.1/x', 'https://10.0.0.5/x', 'https://192.168.1.2/x', 'https://172.20.0.1/x', 'https://[::1]/x', 'ftp://a.b', 'abc', ''])
    assert.throws(() => validateWebhookUrl(u), /URL webhook/, u);
});

test('stock.low chỉ báo khi tồn kho vừa tụt qua ngưỡng', () => {
  assert.ok(crossedLowStock(31, 29));
  assert.ok(crossedLowStock(30, 29));
  assert.ok(!crossedLowStock(29, 20));
  assert.ok(!crossedLowStock(50, 30));
});

const ORDER = { code: 'DL123456', channel: 'web', status: 'new', payment_method: 'cod', payment_status: 'unpaid', subtotal: 200000, discount: 0, shipping_fee: 20000, total: 220000,
  customer_id: 7, name: 'Nguyễn Văn A', phone: '0901234567', email: 'a@example.com', address: '12 Lê Duẩn', province: 'Đắk Lắk', note: 'gọi trước', admin_note: 'nội bộ',
  created_at: '2026-12-16 03:12:44', updated_at: '2026-12-16 03:12:44', cost: 1 };

test('đơn hàng trả cho đối tác: thời gian ISO UTC, không lộ ghi chú nội bộ', () => {
  const o = serializeOrder(ORDER, [{ sku: 'BCX-350', name: 'Bột chuối xanh', price: 100000, qty: 2, product_id: 3 }]);
  assert.equal(o.created_at, '2026-12-16T03:12:44Z');
  assert.equal(o.customer.phone, '0901234567');
  assert.equal(o.shipping.address, '12 Lê Duẩn');
  assert.deepEqual(o.items, [{ sku: 'BCX-350', name: 'Bột chuối xanh', price: 100000, qty: 2 }]);
  assert.ok(!JSON.stringify(o).includes('nội bộ'));
  assert.equal(iso(null), null);
});

test('khoá không có customers:read: che số điện thoại, bỏ tên, email, địa chỉ, ghi chú', () => {
  const o = serializeOrder(ORDER, [], { pii: false });
  assert.deepEqual(o.customer, { id: 7, phone: '090****567' });
  assert.equal(o.shipping.address, undefined);
  assert.equal(o.shipping.province, 'Đắk Lắk');
  assert.equal(o.note, null);
  const text = JSON.stringify(o);
  for (const secret of ['Nguyễn Văn A', '0901234567', 'a@example.com', '12 Lê Duẩn', 'gọi trước']) assert.ok(!text.includes(secret), secret);
  assert.equal(maskPhone('0901234567'), '090****567');
});

test('quyền của khoá API: chỉ nhận quyền có thật, không để trống', () => {
  assert.deepEqual(cleanScopes(['orders:read', 'orders:read', 'reports:read']), ['orders:read', 'reports:read']);
  assert.deepEqual(cleanScopes('orders:read, products:read'), ['orders:read', 'products:read']);
  assert.throws(() => cleanScopes(['admin:all']), /không hợp lệ/);
  assert.throws(() => cleanScopes([]), /ít nhất một quyền/);
});

test('khoảng báo cáo tính theo ngày Việt Nam (UTC+7)', () => {
  const r = reportRange({ from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual([r.start, r.end, r.days], ['2026-11-30 17:00:00', '2026-12-31 17:00:00', 31]);
  // 18:30 UTC ngày 15 là 01:30 ngày 16 ở Việt Nam
  const d = reportRange({ days: 7 }, new Date('2026-12-15T18:30:00Z'));
  assert.deepEqual([d.from, d.to, d.days], ['2026-12-10', '2026-12-16', 7]);
  assert.throws(() => reportRange({ from: '2026-12-31', to: '2026-12-01' }), /from phải trước/);
  assert.throws(() => reportRange({ from: '2025-01-01', to: '2026-12-01' }), /366 ngày/);
  assert.throws(() => reportRange({ from: '01/12/2026' }), /YYYY-MM-DD/);
});

test('giới hạn 120 lần gọi mỗi phút cho một khoá, sang phút mới thì tính lại', () => {
  const t0 = 5_000_000;
  let last;
  for (let i = 0; i < 120; i++) last = rateLimit('k-test', t0 + i);
  assert.equal(last.ok, true);
  assert.equal(rateLimit('k-test', t0 + 500).ok, false);
  assert.equal(rateLimit('k-khac', t0 + 500).ok, true);
  assert.equal(rateLimit('k-test', t0 + 60001).ok, true);
});

// D1 giả: chỉ trả lời câu tra khoá API theo SHA-256
function fakeEnv(keys) {
  return { DB: { prepare: (sql) => ({ bind: (...args) => ({
    first: async () => (/FROM api_keys WHERE key_hash/.test(sql) ? keys.find((k) => k.key_hash === args[0]) || null : null),
    run: async () => ({ meta: { changes: 1 } }), all: async () => ({ results: [] }),
  }) }) } };
}
const RAW = 'dala_' + 'ab'.repeat(24);
const req = (headers = {}, init = {}) => new Request('https://dala.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, ...init });

test('xác thực khoá API: tra theo SHA-256, từ chối khoá sai, khoá bị thu hồi và khoá sai định dạng', async () => {
  const env = fakeEnv([{ id: 1, name: 'BI', key_hash: await sha256Hex(RAW), scopes: '["reports:read"]', active: 1, last_used_at: null },
    { id: 2, name: 'Cũ', key_hash: await sha256Hex('dala_' + 'cd'.repeat(24)), scopes: '["orders:read"]', active: 0 }]);
  assert.deepEqual(await authenticate(env, req({ authorization: 'Bearer ' + RAW })), { id: 1, name: 'BI', scopes: ['reports:read'] });
  assert.equal((await authenticate(env, req({ 'x-api-key': RAW }))).name, 'BI');
  await assert.rejects(authenticate(env, req({ authorization: 'Bearer dala_' + 'cd'.repeat(24) })), /thu hồi/);
  await assert.rejects(authenticate(env, req({ authorization: 'Bearer dala_' + 'ef'.repeat(24) })), /không đúng/);
  await assert.rejects(authenticate(env, req({ authorization: "Bearer x' OR 1=1" })), /không đúng/);
  await assert.rejects(authenticate(env, req()), /Thiếu khoá API/);
  assert.equal(await authenticate(env, req(), { optional: true }), null);
});

test('MCP: initialize, ping, notification và phương thức lạ', async () => {
  const init = await handleRpc({}, null, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
  assert.equal(init.result.protocolVersion, '2025-03-26');
  assert.ok(init.result.capabilities.tools);
  assert.equal(init.result.serverInfo.name, 'dala-shop');
  const newer = await handleRpc({}, null, { jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2099-01-01' } });
  assert.equal(newer.result.protocolVersion, PROTOCOL_VERSIONS[0]);
  assert.deepEqual((await handleRpc({}, null, { jsonrpc: '2.0', id: 3, method: 'ping' })).result, {});
  assert.equal(await handleRpc({}, null, { jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  assert.equal((await handleRpc({}, null, { jsonrpc: '2.0', id: 4, method: 'khong/co' })).error.code, -32601);
  assert.equal((await handleRpc({}, null, { id: 5, method: 'ping' })).error.code, -32600);
});

test('MCP: danh sách công cụ theo quyền của khoá; công cụ ghi được đánh dấu', async () => {
  const names = (key) => toolsFor(key).map((t) => t.name);
  assert.deepEqual(names(null), ['list_products', 'quote_cart', 'trace_lot']);
  assert.deepEqual(names({ scopes: ['reports:read'] }), ['list_products', 'quote_cart', 'trace_lot', 'business_summary']);
  assert.equal(names({ scopes: Object.keys(SCOPES) }).length, TOOLS.length);
  for (const t of TOOLS) { assert.ok(t.scope === null || SCOPES[t.scope], t.name); assert.equal(t.inputSchema.type, 'object', t.name); assert.equal(!!t.write, /^update_/.test(t.name), t.name); }
  const list = await handleRpc({}, { scopes: ['orders:write'] }, { jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const upd = list.result.tools.find((t) => t.name === 'update_order');
  assert.equal(upd.annotations.readOnlyHint, false);
  assert.equal(list.result.tools.find((t) => t.name === 'list_products').annotations.readOnlyHint, true);
  assert.ok(!list.result.tools.some((t) => 'run' in t || 'scope' in t));
});

test('MCP: gọi công cụ nghiệp vụ khi không có khoá hoặc thiếu quyền thì báo lỗi, không chạy', async () => {
  const call = (key, name) => handleRpc({}, key, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: {} } });
  const noKey = await call(null, 'list_orders');
  assert.equal(noKey.result.isError, true);
  assert.match(noKey.result.content[0].text, /cần khoá API/);
  const noScope = await call({ scopes: ['orders:read'] }, 'update_order');
  assert.equal(noScope.result.isError, true);
  assert.match(noScope.result.content[0].text, /orders:write/);
  assert.equal((await call(null, 'xoa_het')).error.code, -32602);
});

test('MCP qua HTTP: GET trả 405, khoá sai trả 401, notification trả 202, có header CORS', async () => {
  const env = fakeEnv([]);
  const get = await handleMcp(new Request('https://dala.test/mcp'), env);
  assert.equal(get.status, 405);
  const bad = await handleMcp(req({ authorization: 'Bearer dala_' + 'ef'.repeat(24) }, { body: '{}' }), env);
  assert.equal(bad.status, 401);
  assert.ok(bad.headers.get('www-authenticate'));
  const note = await handleMcp(req({}, { body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) }), env);
  assert.equal(note.status, 202);
  const list = await handleMcp(req({}, { body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list' }) }), env);
  assert.equal(list.status, 200);
  assert.equal(list.headers.get('access-control-allow-origin'), '*');
  assert.equal((await list.json()).result.tools.length, 3);
  assert.equal((await handleMcp(req({}, { body: 'khong phai json' }), env)).status, 400);
});

test('OpenAPI: mọi đường dẫn v1 yêu cầu khoá, mọi $ref đều có định nghĩa, có đủ sự kiện webhook', () => {
  const spec = openapiSpec('https://dala.test', '1.11.0');
  assert.equal(spec.openapi, '3.1.0');
  for (const [path, ops] of Object.entries(spec.paths)) for (const op of Object.values(ops)) {
    assert.equal(!!op.security, path.startsWith('/api/v1/'), path);
    assert.ok(op.operationId && op.responses, path);
  }
  const ids = Object.values(spec.paths).flatMap((ops) => Object.values(ops).map((o) => o.operationId));
  assert.equal(new Set(ids).size, ids.length);
  for (const m of JSON.stringify(spec).matchAll(/#\/components\/schemas\/(\w+)/g)) assert.ok(spec.components.schemas[m[1]], m[1]);
  assert.deepEqual(Object.keys(spec.webhooks), Object.keys(WEBHOOK_EVENTS));
});
