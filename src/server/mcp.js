// Máy chủ MCP (Model Context Protocol) tại /mcp, kiểu Streamable HTTP không trạng thái: mỗi POST là một thông điệp JSON-RPC.
// Không gửi khoá API: chỉ có công cụ công khai (sản phẩm, báo giá, truy xuất lô).
// Gửi khoá API (Authorization: Bearer dala_…): thêm công cụ nghiệp vụ theo quyền của khoá.
import { HttpError } from '../lib/util.js';
import { authenticate, hasScope, listOrders, getOrder, updateOrder, listCustomers, getCustomer, listProducts, updateStock, reportSummary, listAffiliates } from '../lib/partner.js';
import { loadCatalog, priceCart } from '../lib/catalog.js';
import { openCors } from '../lib/cors.js';
import { iso } from '../lib/serialize.js';

export const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER = { name: 'dala-shop', title: 'DaLa Shop', version: '1.0.0' };
const INSTRUCTIONS = 'Cửa hàng DaLa bán trái cây Tây Nguyên chế biến. Tiền tệ VND (số nguyên). Thời gian ISO 8601 UTC; báo cáo tính theo giờ Việt Nam. '
  + 'Lấy giá và tồn kho từ list_products, không tự đặt giá. Ngày giao chỉ là dự kiến. Sản phẩm là thực phẩm, không nói chữa bệnh. '
  + 'Chỉ đổi trạng thái đơn hoặc tồn kho khi người dùng yêu cầu rõ.';

const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const int = (description, extra = {}) => ({ type: 'integer', description, ...extra });
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const paging = { limit: int('Số dòng mỗi trang, tối đa 100, mặc định 50', { minimum: 1, maximum: 100 }), cursor: str('Giá trị next_cursor của trang trước') };
const ORDER_STATUS = ['new', 'confirmed', 'shipping', 'completed', 'cancelled', 'returned'];

async function getLotInfo(env, code) {
  const { getLot } = await import('./api.js');
  const lot = await getLot(env, code, false);
  if (!lot) throw new HttpError(404, 'Không tìm thấy mã lô');
  const { id, product_id, scans, ...rest } = lot;
  return rest;
}

/** scope=null: công cụ công khai. write=true: công cụ thay đổi dữ liệu. */
export const TOOLS = [
  { name: 'list_products', scope: null, title: 'Sản phẩm đang bán',
    description: 'Danh mục sản phẩm đang bán của DaLa: mã SKU, tên, giá bán hôm nay (đã tính Flash Sale), tồn kho, mô tả ngắn. Nguồn chuẩn cho giá và tồn kho.',
    inputSchema: obj({ query: str('Lọc theo tên hoặc SKU (không bắt buộc)') }),
    run: async (env, key, a) => {
      const cat = await loadCatalog(env);
      const q = String(a.query || '').toLowerCase();
      const products = cat.products.filter((p) => !q || `${p.name} ${p.subtitle || ''} ${p.sku}`.toLowerCase().includes(q)).map((p) => ({
        sku: p.sku, name: p.name, subtitle: p.subtitle, kind: p.kind, price: p.effective_price, ref_price: p.ref_price, save_pct: p.save_pct, stock: p.stock,
        flash: p.flash ? { price: p.flash.price, left: p.flash.left, ends_at: iso(p.flash.ends_at) } : null, short_desc: p.short_desc, url: `/san-pham/${p.slug}` }));
      return { products, flash_sale: cat.flash, next_flash_sale: cat.next_flash };
    } },
  { name: 'quote_cart', scope: null, title: 'Báo giá giỏ hàng',
    description: 'Tính tiền một giỏ hàng: tạm tính, giảm giá (mã giảm giá hoặc mã CTV), phí giao hàng theo tỉnh và ngày giao dự kiến. Không tạo đơn.',
    inputSchema: obj({
      items: { type: 'array', minItems: 1, description: 'Các dòng hàng', items: obj({ sku: str('Mã SKU'), qty: int('Số lượng', { minimum: 1, maximum: 99 }) }, ['sku', 'qty']) },
      voucher: str('Mã giảm giá hoặc mã cộng tác viên'), province: str('Tên tỉnh/thành nhận hàng, ví dụ "Hà Nội"'),
      payment_method: str('sepay (chuyển khoản) hoặc cod', { enum: ['sepay', 'cod'] }),
    }, ['items']),
    run: async (env, key, a) => {
      const q = await priceCart(env, { items: a.items, voucher: a.voucher, payment_method: a.payment_method, to: a.province ? { province: a.province } : undefined }, { withShipping: !!a.province });
      return { lines: q.lines.map((l) => ({ sku: l.sku, name: l.name, subtitle: l.subtitle, price: l.price, qty: l.qty, flash: l.flash })), subtotal: q.subtotal, discount: q.discount,
        discount_label: q.discount_label, shipping_fee: q.shipping.fee, shipping_options: q.shipping.options.map((o) => ({ carrier: o.carrier, service: o.service, fee: o.fee, eta: o.eta?.text || null })),
        total: q.total, free_shipping_gap: q.free_gap, messages: q.errors };
    } },
  { name: 'trace_lot', scope: null, title: 'Truy xuất lô hàng',
    description: 'Thông tin nguồn gốc của một lô hàng theo mã in trên bao bì (ví dụ DL-CL-2611A): vườn, ngày thu hái, chế biến, hạn dùng, kiểm nghiệm.',
    inputSchema: obj({ code: str('Mã lô') }, ['code']),
    run: (env, key, a) => getLotInfo(env, a.code) },

  { name: 'business_summary', scope: 'reports:read', title: 'Báo cáo kinh doanh',
    description: 'Tổng hợp kinh doanh trong một khoảng ngày (giờ Việt Nam): số đơn, doanh thu, giá trị đơn trung bình, khách mới và khách quay lại, theo trạng thái, kênh bán, phương thức thanh toán, theo ngày và sản phẩm bán chạy.',
    inputSchema: obj({ from: str('Ngày bắt đầu YYYY-MM-DD'), to: str('Ngày kết thúc YYYY-MM-DD, mặc định hôm nay'), days: int('Số ngày gần nhất khi không truyền from, mặc định 30', { minimum: 1, maximum: 366 }) }),
    run: (env, key, a) => reportSummary(env, key, a) },
  { name: 'list_orders', scope: 'orders:read', title: 'Danh sách đơn hàng',
    description: 'Danh sách đơn hàng, mới nhất trước, có lọc. Thông tin liên hệ của khách chỉ hiện khi khoá API có quyền customers:read.',
    inputSchema: obj({ status: str('Trạng thái đơn', { enum: ORDER_STATUS }), payment_status: str('Trạng thái thanh toán', { enum: ['unpaid', 'partial', 'paid', 'refunded'] }),
      channel: str('Kênh bán', { enum: ['web', 'ctv', 'tiktok', 'shopee', 'zalo', 'b2b', 'pos'] }), created_from: str('Từ thời điểm (ISO 8601 hoặc YYYY-MM-DD)'), created_to: str('Trước thời điểm'),
      updated_since: str('Chỉ đơn thay đổi từ thời điểm này'), phone: str('Số điện thoại khách (cần quyền customers:read)'), ...paging }),
    run: (env, key, a) => listOrders(env, key, a) },
  { name: 'get_order', scope: 'orders:read', title: 'Chi tiết đơn hàng',
    description: 'Chi tiết một đơn theo mã (DL + 6 số): hàng, tiền, thanh toán, vận chuyển và dòng thời gian.',
    inputSchema: obj({ code: str('Mã đơn, ví dụ DL123456') }, ['code']),
    run: (env, key, a) => getOrder(env, key, a.code) },
  { name: 'update_order', scope: 'orders:write', write: true, title: 'Cập nhật đơn hàng',
    description: 'Cập nhật một đơn: đổi trạng thái, đánh dấu đã thanh toán, gắn mã vận đơn, thêm ghi chú. Huỷ hoặc hoàn đơn sẽ hoàn kho và huỷ hoa hồng. Chỉ gọi khi người dùng yêu cầu rõ.',
    inputSchema: obj({ code: str('Mã đơn'), status: str('Trạng thái mới', { enum: ORDER_STATUS }), payment_status: str('Chỉ nhận paid', { enum: ['paid'] }), tracking_code: str('Mã vận đơn'),
      shipping_carrier: str('Hãng vận chuyển'), tracking_url: str('Link tra cứu vận đơn (https)'), note: str('Ghi chú thêm vào lịch sử đơn'), note_public: { type: 'boolean', description: 'Cho khách thấy ghi chú, mặc định không' } }, ['code']),
    run: (env, key, { code, ...b }) => updateOrder(env, key, code, b) },
  { name: 'list_customers', scope: 'customers:read', title: 'Danh sách khách hàng',
    description: 'Danh sách khách hàng kèm số đơn, tổng chi tiêu, điểm tích luỹ, lần mua đầu và cuối.',
    inputSchema: obj({ q: str('Tìm theo tên hoặc số điện thoại'), phone: str('Đúng số điện thoại'), min_orders: int('Số đơn tối thiểu'), last_order_since: str('Có mua từ thời điểm này'), created_from: str('Tạo từ thời điểm này'), ...paging }),
    run: (env, key, a) => listCustomers(env, key, a) },
  { name: 'get_customer', scope: 'customers:read', title: 'Chi tiết khách hàng',
    description: 'Hồ sơ một khách hàng và 50 đơn gần nhất.',
    inputSchema: obj({ id: int('Mã khách hàng') }, ['id']),
    run: (env, key, a) => getCustomer(env, key, a.id) },
  { name: 'inventory', scope: 'products:read', title: 'Tồn kho',
    description: 'Tồn kho mọi sản phẩm, kể cả sản phẩm đang ẩn. Dùng low_stock để chỉ lấy hàng sắp hết.',
    inputSchema: obj({ low_stock: { type: 'boolean', description: 'Chỉ sản phẩm dưới ngưỡng cảnh báo' }, include_inactive: { type: 'boolean', description: 'Gồm cả sản phẩm đang ẩn' } }),
    run: async (env, key, a) => {
      const r = await listProducts(env, key, a);
      return { low_stock_threshold: r.low_stock_threshold, products: r.data.map((p) => ({ sku: p.sku, name: p.name, subtitle: p.subtitle, kind: p.kind, stock: p.stock, price: p.price, active: p.active })) };
    } },
  { name: 'update_stock', scope: 'products:write', write: true, title: 'Cập nhật tồn kho',
    description: 'Đặt số tồn mới (stock) hoặc cộng/trừ (stock_delta) cho một sản phẩm không phải combo. Chỉ gọi khi người dùng yêu cầu rõ.',
    inputSchema: obj({ sku: str('Mã SKU'), stock: int('Số tồn mới', { minimum: 0 }), stock_delta: int('Cộng (dương) hoặc trừ (âm)') }, ['sku']),
    run: (env, key, { sku, ...b }) => updateStock(env, key, sku, b) },
  { name: 'list_affiliates', scope: 'affiliates:read', title: 'Cộng tác viên',
    description: 'Danh sách cộng tác viên kèm số đơn trực tiếp, doanh số và hoa hồng.',
    inputSchema: obj({ ...paging }),
    run: (env, key, a) => listAffiliates(env, key, a) },
];

export const toolsFor = (key) => TOOLS.filter((t) => !t.scope || hasScope(key, t.scope));
const describe = (t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema,
  annotations: { title: t.title, readOnlyHint: !t.write, destructiveHint: !!t.write, openWorldHint: false } });

const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const rpcResult = (id, result) => ({ jsonrpc: '2.0', id, result });

/** Xử lý một thông điệp JSON-RPC. Trả null với notification (không có id). */
export async function handleRpc(env, key, msg) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcError(msg?.id, -32600, 'Invalid Request');
  const { id, method, params = {} } = msg;
  if (id === undefined || id === null) return null; // notifications/initialized, notifications/cancelled…
  switch (method) {
    case 'initialize':
      return rpcResult(id, { protocolVersion: PROTOCOL_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } }, serverInfo: SERVER, instructions: INSTRUCTIONS });
    case 'ping': return rpcResult(id, {});
    case 'tools/list': return rpcResult(id, { tools: toolsFor(key).map(describe) });
    case 'resources/list': return rpcResult(id, { resources: [] });
    case 'resources/templates/list': return rpcResult(id, { resourceTemplates: [] });
    case 'prompts/list': return rpcResult(id, { prompts: [] });
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === params.name);
      if (!tool) return rpcError(id, -32602, `Unknown tool: ${params.name}`);
      const fail = (text) => rpcResult(id, { content: [{ type: 'text', text }], isError: true });
      if (tool.scope && !key) return fail('Công cụ này cần khoá API. Kết nối lại với header Authorization: Bearer <khoá API DaLa>.');
      if (tool.scope && !hasScope(key, tool.scope)) return fail(`Khoá API thiếu quyền ${tool.scope}.`);
      try {
        const out = await tool.run(env, key, params.arguments && typeof params.arguments === 'object' ? params.arguments : {});
        return rpcResult(id, { content: [{ type: 'text', text: JSON.stringify(out) }], structuredContent: out, isError: false });
      } catch (e) {
        if (e instanceof HttpError) return fail(e.message);
        console.error('mcp tool', tool.name, e);
        return fail('Lỗi máy chủ, vui lòng thử lại');
      }
    }
    default: return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

const jsonRes = (body, status = 200, headers = {}) => new Response(body == null ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export async function handleMcp(request, env) {
  if (request.method === 'OPTIONS') return openCors(new Response(null, { status: 204 }));
  if (request.method !== 'POST') return openCors(jsonRes(rpcError(null, -32000, 'Method Not Allowed: máy chủ MCP này chỉ nhận POST (Streamable HTTP, không có luồng SSE).'), 405, { allow: 'POST, OPTIONS' }));
  let key;
  try { key = await authenticate(env, request, { optional: true }); }
  catch (e) {
    if (!(e instanceof HttpError)) throw e;
    return openCors(jsonRes(rpcError(null, -32001, e.message), e.status, e.status === 401 ? { 'www-authenticate': 'Bearer realm="DaLa MCP"' } : {}));
  }
  let body;
  try { body = await request.json(); } catch { return openCors(jsonRes(rpcError(null, -32700, 'Parse error'), 400)); }
  if (Array.isArray(body)) {
    if (!body.length || body.length > 20) return openCors(jsonRes(rpcError(null, -32600, 'Invalid Request'), 400));
    const out = (await Promise.all(body.map((m) => handleRpc(env, key, m)))).filter(Boolean);
    return openCors(out.length ? jsonRes(out) : new Response(null, { status: 202 }));
  }
  const res = await handleRpc(env, key, body);
  return openCors(res ? jsonRes(res) : new Response(null, { status: 202 }));
}
