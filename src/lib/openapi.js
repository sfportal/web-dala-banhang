// Đặc tả OpenAPI 3.1 cho API cửa hàng công khai và API đối tác v1, phục vụ tại /openapi.json
import { SCOPES } from './partner.js';
import { WEBHOOK_EVENTS } from './webhooks.js';

const S = (properties, required) => ({ type: 'object', properties, ...(required ? { required } : {}) });
const str = (description, extra = {}) => ({ type: 'string', ...(description ? { description } : {}), ...extra });
const int = (description, extra = {}) => ({ type: 'integer', ...(description ? { description } : {}), ...extra });
const nul = (t) => ({ type: [t, 'null'] });
const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const body = (schema) => ({ required: true, content: { 'application/json': { schema } } });
const ok = (description, schema = { type: 'object' }) => ({ description, content: { 'application/json': { schema } } });
const err = (description) => ({ description, content: { 'application/json': { schema: ref('Error') } } });
const q = (name, schema, description) => ({ name, in: 'query', schema, ...(description ? { description } : {}) });
const pathP = (name, description, pattern) => ({ name, in: 'path', required: true, schema: { type: 'string', ...(pattern ? { pattern } : {}) }, description });
const paged = (item) => S({ data: { type: 'array', items: item }, has_more: { type: 'boolean' }, next_cursor: nul('string') });
const paging = [q('limit', int(null, { minimum: 1, maximum: 100, default: 50 })), q('cursor', str(), 'Giá trị next_cursor của trang trước')];
const ORDER_STATUS = ['new', 'confirmed', 'shipping', 'completed', 'cancelled', 'returned'];
const PAY_STATUS = ['unpaid', 'partial', 'paid', 'refunded'];
const CHANNELS = ['web', 'ctv', 'tiktok', 'shopee', 'zalo', 'b2b', 'pos'];

const partner = (scope, op) => ({ tags: ['API đối tác v1'], security: [{ apiKey: [] }, { apiKeyHeader: [] }], ...op,
  description: `${op.description ? op.description + ' ' : ''}Quyền cần có: \`${scope}\`.`,
  responses: { ...op.responses, 401: err('Thiếu khoá hoặc khoá sai'), 403: err('Khoá thiếu quyền'), 429: err('Quá 120 lần gọi mỗi phút') } });
const store = (op) => ({ tags: ['API cửa hàng công khai'], ...op });

export function openapiSpec(origin, version = '1') {
  const itemsIn = { type: 'array', minItems: 1, items: S({ sku: str(), qty: int(null, { minimum: 1, maximum: 99 }) }, ['sku', 'qty']) };
  const to = S({ city: str('Mã tỉnh Goship'), district: str('Mã quận/huyện Goship'), ward: str('Mã phường/xã Goship'), province: str('Tên tỉnh/thành') });
  const quoteIn = { items: itemsIn, voucher: str('Mã giảm giá hoặc mã CTV'), ref: str('Mã CTV từ link giới thiệu'), phone: str(), payment_method: str(null, { enum: ['sepay', 'cod'] }), to, rate_id: str('id hãng vận chuyển từ lần báo giá trước') };
  return {
    openapi: '3.1.0',
    info: { title: 'DaLa API', version, description: 'API cửa hàng công khai và API đối tác v1 của DaLa. Tiền tệ VND (số nguyên). Thời gian trong API v1 là ISO 8601 UTC. Hướng dẫn đầy đủ, webhook và MCP: /developers.' },
    servers: [{ url: origin }],
    externalDocs: { description: 'Tài liệu cho nhà phát triển', url: `${origin}/developers` },
    tags: [{ name: 'API đối tác v1', description: 'Cần khoá API. Đọc hoạt động kinh doanh và xử lý nghiệp vụ.' }, { name: 'API cửa hàng công khai', description: 'Không cần khoá. Dựng kênh bán hàng.' }],
    paths: {
      '/api/v1/me': { get: partner('bất kỳ', { operationId: 'getMe', summary: 'Thông tin khoá API đang dùng', responses: { 200: ok('Tên khoá và các quyền', S({ name: str(), scopes: { type: 'array', items: str() } })) } }) },
      '/api/v1/reports/summary': { get: partner('reports:read', { operationId: 'getReportSummary', summary: 'Tổng hợp kinh doanh theo khoảng ngày (giờ Việt Nam)',
        parameters: [q('from', str(null, { format: 'date' })), q('to', str(null, { format: 'date' })), q('days', int(null, { minimum: 1, maximum: 366, default: 30 }), 'Số ngày gần nhất khi không truyền from')],
        responses: { 200: ok('Báo cáo', ref('ReportSummary')), 400: err('Tham số sai') } }) },
      '/api/v1/orders': { get: partner('orders:read', { operationId: 'listOrders', summary: 'Danh sách đơn hàng, mới nhất trước',
        parameters: [q('status', str(null, { enum: ORDER_STATUS })), q('payment_status', str(null, { enum: PAY_STATUS })), q('channel', str(null, { enum: CHANNELS })),
          q('created_from', str(), 'ISO 8601 hoặc YYYY-MM-DD (giờ Việt Nam)'), q('created_to', str()), q('updated_since', str(), 'Chỉ đơn thay đổi từ thời điểm này; dùng để đồng bộ tăng dần'),
          q('utm_source', str()), q('phone', str(), 'Cần thêm quyền customers:read'), ...paging],
        responses: { 200: ok('Danh sách', paged(ref('Order'))) } }) },
      '/api/v1/orders/{code}': {
        get: partner('orders:read', { operationId: 'getOrder', summary: 'Chi tiết đơn kèm dòng thời gian', parameters: [pathP('code', 'Mã đơn', '^DL\\d{6}$')], responses: { 200: ok('Đơn hàng', ref('Order')), 404: err('Không tìm thấy') } }),
        patch: partner('orders:write', { operationId: 'updateOrder', summary: 'Cập nhật đơn: trạng thái, thanh toán, vận đơn, ghi chú', parameters: [pathP('code', 'Mã đơn', '^DL\\d{6}$')],
          requestBody: body(S({ status: str(null, { enum: ORDER_STATUS }), payment_status: str(null, { enum: ['paid'] }), tracking_code: str(), shipping_carrier: str(), tracking_url: str(null, { format: 'uri' }), note: str(), note_public: { type: 'boolean' } })),
          responses: { 200: ok('Đơn sau khi cập nhật', ref('Order')), 400: err('Dữ liệu sai'), 404: err('Không tìm thấy') } }),
      },
      '/api/v1/customers': { get: partner('customers:read', { operationId: 'listCustomers', summary: 'Danh sách khách hàng',
        parameters: [q('q', str(), 'Tên hoặc số điện thoại'), q('phone', str()), q('min_orders', int()), q('created_from', str()), q('last_order_since', str()), ...paging],
        responses: { 200: ok('Danh sách', paged(ref('Customer'))) } }) },
      '/api/v1/customers/{id}': { get: partner('customers:read', { operationId: 'getCustomer', summary: 'Hồ sơ khách và 50 đơn gần nhất', parameters: [pathP('id', 'Mã khách hàng')], responses: { 200: ok('Khách hàng', ref('Customer')), 404: err('Không tìm thấy') } }) },
      '/api/v1/products': { get: partner('products:read', { operationId: 'listProducts', summary: 'Sản phẩm, giá, tồn kho',
        parameters: [q('include_inactive', { type: 'boolean' }), q('low_stock', { type: 'boolean' }, 'Chỉ hàng dưới ngưỡng cảnh báo')],
        responses: { 200: ok('Danh sách', S({ data: { type: 'array', items: ref('Product') }, low_stock_threshold: int() })) } }) },
      '/api/v1/products/{sku}/stock': { patch: partner('products:write', { operationId: 'updateStock', summary: 'Đặt hoặc cộng trừ tồn kho', parameters: [pathP('sku', 'Mã SKU')],
        requestBody: body({ oneOf: [S({ stock: int('Số tồn mới', { minimum: 0 }) }, ['stock']), S({ stock_delta: int('Cộng (dương) hoặc trừ (âm)') }, ['stock_delta'])] }),
        responses: { 200: ok('Kết quả', S({ sku: str(), name: str(), stock_before: int(), stock: int() })), 400: err('Dữ liệu sai'), 404: err('Không tìm thấy') } }) },
      '/api/v1/affiliates': { get: partner('affiliates:read', { operationId: 'listAffiliates', summary: 'Cộng tác viên, doanh số, hoa hồng', parameters: paging, responses: { 200: ok('Danh sách', paged({ type: 'object' })) } }) },

      '/api/catalog': { get: store({ operationId: 'getCatalog', summary: 'Sản phẩm, combo, giá, tồn kho, Flash Sale đang chạy', responses: { 200: ok('Danh mục', S({ products: { type: 'array', items: { type: 'object' } }, flash: nul('object'), next_flash: nul('object') })) } }) },
      '/api/geo/cities': { get: store({ operationId: 'listCities', summary: 'Tỉnh/thành (mã Goship)', responses: { 200: ok('Danh sách') } }) },
      '/api/geo/districts': { get: store({ operationId: 'listDistricts', summary: 'Quận/huyện của một tỉnh', parameters: [{ ...q('city', str()), required: true }], responses: { 200: ok('Danh sách') } }) },
      '/api/geo/wards': { get: store({ operationId: 'listWards', summary: 'Phường/xã của một quận', parameters: [{ ...q('district', str()), required: true }], responses: { 200: ok('Danh sách') } }) },
      '/api/cart/quote': { post: store({ operationId: 'quoteCart', summary: 'Báo giá giỏ hàng: giảm giá, phí ship, ngày dự kiến', requestBody: body(S(quoteIn, ['items'])), responses: { 200: ok('Báo giá'), 400: err('Dữ liệu sai') } }) },
      '/api/checkout': { post: store({ operationId: 'checkout', summary: 'Tạo đơn hàng',
        requestBody: body(S({ ...quoteIn, name: str(null, { minLength: 2 }), email: str(), address: str(null, { minLength: 5 }), note: str(), utm: S({ source: str('Tên nền tảng của bạn'), medium: str(), campaign: str() }) }, ['items', 'name', 'phone', 'address', 'to'])),
        responses: { 200: ok('Đơn đã tạo', S({ code: str(), token: str('Dùng cho /api/orders/{code}?t= và trang /don-hang/{code}?t='), total: int(), payment_method: str() })), 400: err('Dữ liệu sai'), 409: err('Giỏ hàng có lỗi chặn đặt đơn') } }) },
      '/api/orders/{code}': { get: store({ operationId: 'trackOrder', summary: 'Trạng thái đơn cho khách (cần token nhận khi đặt)',
        parameters: [pathP('code', 'Mã đơn', '^DL\\d{6}$'), { ...q('t', str(), 'Token của đơn'), required: true }, q('check', str(null, { enum: ['1'] }), 'Hỏi lại thanh toán và vận đơn trước khi trả')],
        responses: { 200: ok('Đơn hàng'), 403: err('Token sai'), 404: err('Không tìm thấy') } }) },
      '/api/lot/{code}': { get: store({ operationId: 'getLot', summary: 'Truy xuất lô hàng', parameters: [pathP('code', 'Mã lô, ví dụ DL-CL-2611A')], responses: { 200: ok('Lô hàng'), 404: err('Không tìm thấy') } }) },
      '/api/contact': { post: store({ operationId: 'contact', summary: 'Gửi yêu cầu hỗ trợ',
        requestBody: body(S({ name: str(), phone: str(), email: str(), topic: str(null, { enum: ['tu-van', 'khieu-nai', 'doi-tra', 'b2b', 'ctv', 'khac'] }), message: str(null, { minLength: 3 }), order_code: str() }, ['phone', 'message'])),
        responses: { 200: ok('Đã nhận'), 400: err('Dữ liệu sai') } }) },
      '/api/version': { get: store({ operationId: 'getVersion', summary: 'Phiên bản đang chạy', responses: { 200: ok('Phiên bản') } }) },
    },
    webhooks: Object.fromEntries(Object.entries(WEBHOOK_EVENTS).map(([type, description]) => [type, { post: { summary: description, tags: ['Webhook'],
      description: 'DaLa gửi tới URL của đối tác. Header X-DaLa-Signature = "sha256=" + HMAC-SHA256(khoá ký, X-DaLa-Timestamp + "." + thân).',
      requestBody: body(S({ id: str('Mã sự kiện, dùng để chống trùng'), type: { const: type }, created_at: str(null, { format: 'date-time' }), data: { type: 'object' } }, ['id', 'type', 'created_at', 'data'])),
      responses: { 200: { description: 'Trả 2xx trong 10 giây để xác nhận đã nhận' } } } }])),
    components: {
      securitySchemes: {
        apiKey: { type: 'http', scheme: 'bearer', description: `Khoá API dạng dala_… do DaLa cấp. Các quyền: ${Object.keys(SCOPES).join(', ')}.` },
        apiKeyHeader: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      },
      schemas: {
        Error: S({ error: str('Thông báo tiếng Việt') }, ['error']),
        Order: S({
          code: str(), channel: str(null, { enum: CHANNELS }), external_id: nul('string'), status: str(null, { enum: ORDER_STATUS }), payment_method: str(null, { enum: ['sepay', 'cod', 'platform', 'bank'] }),
          payment_status: str(null, { enum: PAY_STATUS }), subtotal: int(), discount: int(), shipping_fee: int(), total: int(), paid_amount: int(), voucher_code: nul('string'), points_used: int(), affiliate_code: nul('string'),
          customer: S({ id: nul('integer'), name: str('Chỉ có khi khoá có customers:read'), phone: str('Bị che khi khoá không có customers:read'), email: nul('string') }),
          shipping: S({ address: nul('string'), ward: nul('string'), district: nul('string'), province: nul('string'), carrier: nul('string'), service: nul('string'), tracking_code: nul('string'), tracking_url: nul('string'), status_text: nul('string'), eta_from: nul('string'), eta_to: nul('string') }),
          utm: S({ source: nul('string'), medium: nul('string'), campaign: nul('string') }), note: nul('string'),
          items: { type: 'array', items: S({ sku: str(), name: str(), price: int(), qty: int() }) },
          created_at: str(null, { format: 'date-time' }), updated_at: str(null, { format: 'date-time' }), paid_at: nul('string'), completed_at: nul('string'),
          timeline: { type: 'array', description: 'Chỉ có ở chi tiết đơn', items: S({ kind: str(), code: nul('string'), title: str(), detail: nul('string'), location: nul('string'), source: str(), happened_at: str() }) },
        }),
        Customer: S({ id: int(), phone: str(), name: nul('string'), email: nul('string'), province: nul('string'), address: nul('string'), source: nul('string'), affiliate_code: nul('string'), tags: nul('string'),
          orders_count: int(), total_spent: int(), points: int(), first_order_at: nul('string'), last_order_at: nul('string'), created_at: str() }),
        Product: S({ sku: str(), slug: str(), name: str(), subtitle: nul('string'), line: str(), kind: str(), price: int(), compare_price: nul('integer'), effective_price: int('Giá bán hôm nay, đã tính Flash Sale'),
          stock: int(), active: { type: 'boolean' }, flash: nul('object'), combo_items: nul('array'), weight_g: int(), image: nul('string'), short_desc: nul('string') }),
        ReportSummary: S({ range: S({ from: str(), to: str(), days: int(), timezone: str() }), currency: str(),
          totals: S({ orders: int(), revenue: int(), paid_revenue: int(), subtotal: int(), discount: int(), shipping_fee: int(), customers: int(), aov: int(), new_customers: int(), returning_customers: int(), commissions: int() }),
          by_status: { type: 'array', items: { type: 'object' } }, by_channel: { type: 'array', items: { type: 'object' } }, by_payment_method: { type: 'array', items: { type: 'object' } },
          by_day: { type: 'array', items: S({ date: str(), orders: int(), revenue: int() }) }, top_products: { type: 'array', items: S({ sku: str(), name: str(), qty: int(), revenue: int() }) } }),
      },
    },
  };
}
