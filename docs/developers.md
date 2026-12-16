# DaLa cho nhà phát triển: API, Webhook và MCP

Tài liệu công khai cho hệ thống bên thứ ba kết nối với cửa hàng DaLa: đọc hoạt động kinh doanh để phân tích, và xử lý nghiệp vụ đơn hàng, tồn kho. Có ba cách kết nối, dùng riêng hoặc kết hợp.

| Cách kết nối | Địa chỉ | Dùng khi |
|---|---|---|
| API cửa hàng (công khai) | `{{BASE}}/api/...` | Hiển thị sản phẩm, báo giá, đặt đơn, tra đơn, truy xuất lô. Không cần khoá. |
| API đối tác v1 | `{{BASE}}/api/v1/...` | Đồng bộ đơn, khách, tồn kho, lấy báo cáo, cập nhật đơn. Cần khoá API. |
| Webhook | URL của bạn | Nhận sự kiện ngay khi có đơn mới, thanh toán, đổi trạng thái, sắp hết hàng. |
| MCP | `{{BASE}}/mcp` | Kết nối Claude, ChatGPT hoặc AI agent để hỏi số liệu và thao tác bằng lời. |

Đặc tả máy đọc: [/openapi.json]({{BASE}}/openapi.json). Bản Markdown của trang này: [/developers.md]({{BASE}}/developers.md).

## 1. Quy ước chung

- Mọi yêu cầu và phản hồi là JSON UTF-8. Gửi thân với header `content-type: application/json`.
- Tiền tệ là VND, số nguyên.
- Thời gian trong API v1, webhook và MCP là ISO 8601 theo UTC, ví dụ `2026-12-16T07:05:31Z`. Báo cáo gom theo ngày giờ Việt Nam (UTC+7).
- Mã đơn có dạng `DL` + 6 số. Số điện thoại gồm 10 số, bắt đầu bằng 0.
- Lỗi trả mã HTTP 4xx hoặc 5xx với thân `{"error": "thông báo tiếng Việt"}`.

| Mã | Ý nghĩa |
|---|---|
| 400 | Tham số hoặc dữ liệu gửi lên chưa đúng. |
| 401 | Thiếu khoá API, khoá sai hoặc đã bị thu hồi. |
| 403 | Khoá API thiếu quyền cho thao tác này. |
| 404 | Không tìm thấy. |
| 409 | Giỏ hàng có lỗi chặn đặt đơn (hết hàng, mã giảm giá sai). |
| 429 | Gọi quá 120 lần mỗi phút cho một khoá. Xem header `Retry-After`. |
| 500 | Lỗi máy chủ, thử lại sau. |

## 2. Khoá API và quyền

DaLa cấp khoá trong trang quản trị, mục **API, Webhook & MCP**. Khoá có dạng `dala_` + 48 ký tự, chỉ hiện một lần lúc tạo. Gửi khoá bằng một trong hai header:

```
Authorization: Bearer dala_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
X-API-Key: dala_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Chỉ gọi API v1 từ máy chủ của bạn. Không đặt khoá trong mã chạy ở trình duyệt hay ứng dụng di động.

| Quyền | Cho phép |
|---|---|
| `orders:read` | Xem đơn hàng. |
| `orders:write` | Cập nhật đơn: trạng thái, thanh toán, mã vận đơn, ghi chú. |
| `customers:read` | Xem khách hàng, và thấy tên, số điện thoại, địa chỉ trong đơn. |
| `products:read` | Xem sản phẩm và tồn kho, kể cả sản phẩm đang ẩn. |
| `products:write` | Cập nhật tồn kho. |
| `reports:read` | Xem báo cáo kinh doanh. |
| `affiliates:read` | Xem cộng tác viên và hoa hồng. |

Khoá không có `customers:read` vẫn đọc được đơn để phân tích, nhưng số điện thoại bị che và không có tên, địa chỉ chi tiết.

Kiểm tra khoá:

```
curl {{BASE}}/api/v1/me -H "Authorization: Bearer $DALA_KEY"
```

## 3. API đối tác v1

| Phương thức | Đường dẫn | Quyền | Việc làm |
|---|---|---|---|
| GET | `/api/v1/me` | bất kỳ | Tên khoá, các quyền, danh sách sự kiện webhook. |
| GET | `/api/v1/reports/summary` | `reports:read` | Tổng hợp kinh doanh theo khoảng ngày. |
| GET | `/api/v1/orders` | `orders:read` | Danh sách đơn, có lọc và phân trang. |
| GET | `/api/v1/orders/{code}` | `orders:read` | Chi tiết đơn kèm dòng thời gian. |
| PATCH | `/api/v1/orders/{code}` | `orders:write` | Cập nhật đơn. |
| GET | `/api/v1/customers` | `customers:read` | Danh sách khách hàng. |
| GET | `/api/v1/customers/{id}` | `customers:read` | Hồ sơ khách và 50 đơn gần nhất. |
| GET | `/api/v1/products` | `products:read` | Sản phẩm, giá, tồn kho. |
| PATCH | `/api/v1/products/{sku}/stock` | `products:write` | Đặt hoặc cộng trừ tồn kho. |
| GET | `/api/v1/affiliates` | `affiliates:read` | Cộng tác viên, doanh số, hoa hồng. |

### Phân trang

Các danh sách trả `{"data": [...], "has_more": true, "next_cursor": "1234"}`, mới nhất trước. Lấy trang kế bằng `?cursor=<next_cursor>`. `limit` mặc định 50, tối đa 100.

### Báo cáo kinh doanh

`GET /api/v1/reports/summary?from=2026-12-01&to=2026-12-31` hoặc `?days=30` (mặc định 30 ngày gần nhất, tối đa 366 ngày).

```
{
  "range": {"from": "2026-12-01", "to": "2026-12-31", "days": 31, "timezone": "Asia/Ho_Chi_Minh"},
  "currency": "VND",
  "totals": {"orders": 412, "revenue": 148600000, "paid_revenue": 139200000, "subtotal": 151000000,
             "discount": 9800000, "shipping_fee": 7400000, "customers": 351, "aov": 360680,
             "new_customers": 240, "returning_customers": 111, "commissions": 11200000},
  "by_status": [{"status": "completed", "orders": 330, "revenue": 119000000}],
  "by_channel": [{"channel": "web", "orders": 210, "revenue": 80100000}],
  "by_payment_method": [{"payment_method": "sepay", "orders": 260, "revenue": 101000000}],
  "by_day": [{"date": "2026-12-01", "orders": 12, "revenue": 4300000}],
  "top_products": [{"sku": "BCX-350", "name": "Bột chuối xanh · 350g", "qty": 190, "revenue": 37000000}]
}
```

Doanh thu tính trên đơn không bị huỷ hoặc hoàn, theo ngày đặt. `by_status` gồm cả đơn huỷ và hoàn để tính tỷ lệ.

### Đơn hàng

Tham số lọc của `GET /api/v1/orders`:

| Tham số | Ý nghĩa |
|---|---|
| `status` | `new`, `confirmed`, `shipping`, `completed`, `cancelled`, `returned` |
| `payment_status` | `unpaid`, `partial`, `paid`, `refunded` |
| `channel` | `web`, `ctv`, `tiktok`, `shopee`, `zalo`, `b2b`, `pos` |
| `created_from`, `created_to` | Khoảng thời gian đặt (ISO 8601, hoặc `YYYY-MM-DD` hiểu theo giờ Việt Nam) |
| `updated_since` | Chỉ đơn có thay đổi từ thời điểm này. Dùng để đồng bộ tăng dần. |
| `utm_source` | Nguồn đơn do bên đặt hàng gắn. |
| `phone` | Đúng số điện thoại khách. Cần thêm `customers:read`. |

Một đơn hàng:

```
{
  "code": "DL260143", "channel": "web", "external_id": null,
  "status": "confirmed", "payment_method": "sepay", "payment_status": "paid",
  "subtotal": 356000, "discount": 0, "shipping_fee": 0, "total": 356000, "paid_amount": 356000,
  "voucher_code": null, "points_used": 0, "affiliate_code": "CTV123",
  "customer": {"id": 88, "name": "Nguyễn Văn A", "phone": "0901234567", "email": null},
  "shipping": {"address": "12 Lê Duẩn", "ward": null, "district": null, "province": "Đắk Lắk",
               "carrier": "GHN", "service": null, "tracking_code": null, "tracking_url": null,
               "status_text": null, "eta_from": "2026-12-18", "eta_to": "2026-12-20"},
  "utm": {"source": null, "medium": null, "campaign": null},
  "note": null,
  "items": [{"sku": "BCX-350", "name": "Bột chuối xanh · 350g", "price": 178000, "qty": 2}],
  "created_at": "2026-12-16T03:12:44Z", "updated_at": "2026-12-16T03:15:02Z",
  "paid_at": "2026-12-16T03:15:02Z", "completed_at": null
}
```

Ý nghĩa trạng thái đơn:

| `status` | Ý nghĩa |
|---|---|
| `new` | Vừa đặt, chưa xác nhận. |
| `confirmed` | Đã thanh toán hoặc đã duyệt COD, đang chuẩn bị hàng. |
| `shipping` | Đã bàn giao cho hãng vận chuyển. |
| `completed` | Khách đã nhận. Lúc này mới cộng điểm và bắt đầu tính thời gian giữ hoa hồng. |
| `cancelled` | Đã huỷ. Hệ thống hoàn kho, hoàn điểm, huỷ hoa hồng. |
| `returned` | Hoàn hàng. Hệ thống hoàn kho, thu hồi điểm, huỷ hoa hồng. |

Cập nhật đơn bằng `PATCH /api/v1/orders/{code}`, gửi các trường cần đổi:

```
curl -X PATCH {{BASE}}/api/v1/orders/DL260143 \
  -H "Authorization: Bearer $DALA_KEY" -H "content-type: application/json" \
  -d '{"status": "shipping", "shipping_carrier": "GHN", "tracking_code": "GHN123456"}'
```

| Trường | Ý nghĩa |
|---|---|
| `status` | Trạng thái mới. Hệ thống tự xử lý kho, điểm, hoa hồng như khi quản trị đổi tay. |
| `payment_status` | Chỉ nhận `paid`: đánh dấu đã nhận đủ tiền. |
| `tracking_code`, `shipping_carrier`, `tracking_url` | Thông tin vận đơn. |
| `note`, `note_public` | Thêm một ghi chú vào lịch sử đơn. `note_public: true` thì khách thấy trên trang đơn. |

### Sản phẩm và tồn kho

`GET /api/v1/products` trả mọi sản phẩm đang bán. Thêm `?include_inactive=1` để lấy cả sản phẩm ẩn, `?low_stock=1` để chỉ lấy hàng dưới ngưỡng cảnh báo (30).

Cập nhật tồn kho: gửi đúng một trong hai trường.

```
curl -X PATCH {{BASE}}/api/v1/products/BCX-350/stock \
  -H "Authorization: Bearer $DALA_KEY" -H "content-type: application/json" \
  -d '{"stock_delta": 200}'
```

`stock` đặt số tồn mới, `stock_delta` cộng (dương) hoặc trừ (âm). Combo tính tồn theo sản phẩm thành phần nên không cập nhật trực tiếp.

### Khách hàng

`GET /api/v1/customers` nhận `q` (tên hoặc số điện thoại), `phone`, `min_orders`, `created_from`, `last_order_since`. Mỗi khách có `orders_count`, `total_spent`, `points`, `first_order_at`, `last_order_at`, `source`, `affiliate_code`.

## 4. Webhook

DaLa gửi `POST` JSON tới URL https của bạn khi có sự kiện. Đăng ký URL và nhận khoá ký (`whsec_...`) từ DaLa.

| Sự kiện | Khi nào | Dữ liệu trong `data` |
|---|---|---|
| `order.created` | Có đơn mới từ bất kỳ kênh nào. | `order` |
| `order.paid` | Đơn đã nhận đủ tiền. | `order`, `paid_by` |
| `order.status_changed` | Đơn đổi trạng thái. | `order`, `previous_status` |
| `order.shipment_updated` | Có mã vận đơn hoặc hãng báo mốc mới. | `order`, `shipment` |
| `customer.created` | Có khách hàng mới. | `customer` |
| `stock.low` | Tồn kho một sản phẩm vừa xuống dưới 30. | `product`, `threshold` |
| `ticket.created` | Khách gửi yêu cầu hỗ trợ, khiếu nại, đổi trả, B2B. | `ticket` |

Thân yêu cầu:

```
{
  "id": "evt_5f0c2a9b7d3e4a1b8c6d2e7f",
  "type": "order.paid",
  "created_at": "2026-12-16T03:15:02.412Z",
  "data": {"order": { ... như mục Đơn hàng ... }, "paid_by": "sepay"}
}
```

Header kèm theo:

| Header | Nội dung |
|---|---|
| `X-DaLa-Event` | Loại sự kiện. |
| `X-DaLa-Event-Id` | Mã sự kiện, trùng `id` trong thân. Dùng để bỏ qua sự kiện nhận lặp. |
| `X-DaLa-Timestamp` | Thời điểm gửi, giây Unix. |
| `X-DaLa-Signature` | `sha256=` + HMAC-SHA256 dạng hex của chuỗi `timestamp + "." + thân` với khoá ký. |

### Kiểm tra chữ ký

Luôn kiểm tra chữ ký trên thân gốc (chưa phân tích JSON) và từ chối yêu cầu có timestamp lệch quá 5 phút.

```
import crypto from 'node:crypto';

function verify(rawBody, headers, secret) {
  const ts = headers['x-dala-timestamp'];
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const expect = 'sha256=' + crypto.createHmac('sha256', secret).update(ts + '.' + rawBody).digest('hex');
  const got = String(headers['x-dala-signature'] || '');
  return got.length === expect.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expect));
}
```

### Gửi lại và thứ tự

- Trả mã 2xx trong 10 giây để xác nhận đã nhận. Việc xử lý lâu nên đưa vào hàng chờ phía bạn.
- Mã khác 2xx hoặc quá thời gian: DaLa gửi lại sau 1 phút, 5 phút, 30 phút, 2 giờ, 12 giờ, rồi dừng.
- Webhook lỗi 30 lần liên tiếp sẽ tự tắt; DaLa bật lại trong trang quản trị.
- Một sự kiện có thể tới hơn một lần và không bảo đảm đúng thứ tự. Dùng `X-DaLa-Event-Id` để chống trùng và `order.updated_at` để biết bản nào mới hơn.
- Muốn chắc chắn không sót, đối soát định kỳ bằng `GET /api/v1/orders?updated_since=...`.

## 5. MCP cho AI agent

Máy chủ MCP ở `{{BASE}}/mcp`, kiểu Streamable HTTP. Không gửi khoá thì có ba công cụ công khai. Gửi khoá API ở header `Authorization: Bearer ...` thì có thêm công cụ nghiệp vụ theo quyền của khoá.

| Công cụ | Quyền | Việc làm |
|---|---|---|
| `list_products` | công khai | Sản phẩm, giá hôm nay, tồn kho, Flash Sale. |
| `quote_cart` | công khai | Báo giá giỏ hàng, phí ship theo tỉnh, ngày giao dự kiến. |
| `trace_lot` | công khai | Truy xuất nguồn gốc theo mã lô. |
| `business_summary` | `reports:read` | Báo cáo kinh doanh theo khoảng ngày. |
| `list_orders`, `get_order` | `orders:read` | Tìm và xem đơn hàng. |
| `update_order` | `orders:write` | Đổi trạng thái, đánh dấu đã thanh toán, gắn mã vận đơn, ghi chú. |
| `list_customers`, `get_customer` | `customers:read` | Tìm và xem khách hàng. |
| `inventory` | `products:read` | Tồn kho, lọc hàng sắp hết. |
| `update_stock` | `products:write` | Cập nhật tồn kho. |
| `list_affiliates` | `affiliates:read` | Cộng tác viên, doanh số, hoa hồng. |

Kết nối trong Claude Code:

```
claude mcp add --transport http dala {{BASE}}/mcp --header "Authorization: Bearer $DALA_KEY"
```

Cấu hình cho ứng dụng dùng tệp JSON:

```
{
  "mcpServers": {
    "dala": {
      "type": "http",
      "url": "{{BASE}}/mcp",
      "headers": {"Authorization": "Bearer dala_..."}
    }
  }
}
```

Nên cấp cho agent một khoá chỉ có quyền đọc. Chỉ thêm `orders:write` hoặc `products:write` khi agent thật sự cần thao tác, và giữ bước người duyệt trước khi ghi.

## 6. API cửa hàng công khai

Không cần khoá. Dùng để dựng kênh bán trên nền tảng của bạn.

| Phương thức | Đường dẫn | Việc làm |
|---|---|---|
| GET | `/api/catalog` | Sản phẩm, combo, giá, tồn kho, Flash Sale đang chạy. |
| GET | `/api/geo/cities`, `/api/geo/districts?city=`, `/api/geo/wards?district=` | Địa giới hành chính (mã Goship). |
| POST | `/api/cart/quote` | Báo giá giỏ: giảm giá, phí ship, hãng vận chuyển, ngày dự kiến. |
| POST | `/api/checkout` | Tạo đơn hàng. Trả `code` và `token`. |
| GET | `/api/orders/{code}?t={token}` | Trạng thái đơn cho khách. Thêm `&check=1` để hỏi lại thanh toán và vận đơn. |
| GET | `/api/lot/{code}` | Truy xuất lô hàng. |
| POST | `/api/contact` | Gửi yêu cầu hỗ trợ. |
| GET | `/api/version` | Phiên bản đang chạy. |

Đặt một đơn:

```
curl {{BASE}}/api/checkout -H "content-type: application/json" -d '{
  "items": [{"sku": "BCX-350", "qty": 2}],
  "name": "Nguyễn Văn A", "phone": "0901234567", "address": "12 Lê Duẩn",
  "to": {"province": "Đắk Lắk"},
  "payment_method": "cod",
  "utm": {"source": "ten-nen-tang-cua-ban", "medium": "api"}
}'
```

Gắn `utm.source` để DaLa và báo cáo nhận ra đơn đến từ nền tảng của bạn; sau đó lọc bằng `GET /api/v1/orders?utm_source=...`. Trang đơn cho khách là `{{BASE}}/don-hang/{code}?t={token}`.

## 7. Gợi ý tích hợp

- **Dashboard, BI**: khoá `reports:read` + `orders:read`. Lấy `reports/summary` mỗi giờ; đồng bộ đơn bằng `updated_since`.
- **Kế toán, hoá đơn**: webhook `order.paid` và `order.status_changed`, khoá `orders:read` + `customers:read`.
- **Kho, vận chuyển**: webhook `order.created` và `stock.low`, khoá `orders:write` + `products:write` để gắn mã vận đơn và cập nhật tồn.
- **Chatbot bán hàng**: MCP không khoá hoặc API cửa hàng công khai.
- **Trợ lý nội bộ**: MCP với khoá chỉ đọc.

Cần khoá API, đăng ký webhook hoặc hỗ trợ tích hợp: gửi yêu cầu tại [/lien-he?chu-de=b2b]({{BASE}}/lien-he?chu-de=b2b).
