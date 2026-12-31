# Nhật ký cập nhật

Mỗi lần gộp vào `main`, website tự deploy. Khi tăng `version` trong `package.json` và thêm mục tương ứng ở đây, lần deploy đó tự tạo bản phát hành `v<phiên bản>` trên GitHub.
Quy ước: tính năng mới tăng số giữa (1.4.0 → 1.5.0), sửa lỗi tăng số cuối (1.5.0 → 1.5.1).

## 1.11.4 – 31/12/2026
- Giá bán lẻ mới: cà phê túi 250 g 40.000đ, gói 1 kg 160.000đ, Set quà Tết Như Ý 420.000đ; bỏ giá gạch ngang và nhãn giảm giá. Câu hỏi thường gặp, ví dụ hoa hồng CTV cập nhật theo. Đơn đã đặt giữ giá cũ.

## 1.11.3 – 31/12/2026
- Tạm ẩn truy xuất nguồn gốc vì sản phẩm chưa có QR truy xuất trên bao bì: `/truy-xuat` và `/lo/{mã}` chuyển về trang sản phẩm, `/api/lot` trả 404, trang sản phẩm không hiện mã lô. Mở lại bằng `TRACE_ENABLED` trong `src/lib/policy.js`.
- Khung cuối bài viết blog đổi nội dung theo sản phẩm hiện tại (bỏ chữ QR truy xuất, "không đường thêm" và mã giảm giá cũ).

## 1.11.2 – 31/12/2026
- Cà phê: bỏ cách gọi "rang xay", "nguyên chất" trên toàn website, SEO, llms.txt, bộ nội dung CTV và tài liệu; sản phẩm đổi tên thành "Cà phê Robusta DaLa", đường dẫn mới `/san-pham/ca-phe-robusta-dala-250g` (đường dẫn cũ tự chuyển hướng).

## 1.11.1 – 31/12/2026
- SEO: đường dẫn chuẩn (canonical), sitemap, robots, ảnh chia sẻ trỏ đúng tên miền đang chạy thay vì dala.vn (chưa hoạt động); sitemap thêm trang Bán sỉ, lọc Cà phê, Quà Tết.
- Thêm `/llms.txt` tóm tắt sản phẩm, giá lẻ, chính sách cho trợ lý AI; dữ liệu Organization có email, liên hệ; Product có chính sách đổi trả.
- Bảo mật: header HSTS, chống nhúng trang (clickjacking), nosniff, referrer, permissions; giới hạn 3 yêu cầu báo giá hoặc liên hệ mỗi số điện thoại trong 10 phút.
- Trang chủ máy tính không còn xê dịch bố cục khi tải (CLS 0,128 → 0,023); ảnh, CSS, JS được cache 7 ngày.

## 1.11.0 – 31/12/2026
- Sản phẩm thật: Cà phê Robusta rang xay túi 250 g, gói 1 kg và Set quà Tết Như Ý 2027, kèm ảnh thật, câu chuyện, cách pha, SEO. Xoá toàn bộ dữ liệu thử (đơn, khách, CTV, hoa hồng, sản phẩm cũ, bài viết, lô, Flash Sale, mã giảm giá…); bản sao lưu nằm trong các bảng `bak20261231_*`.
- Bán lẻ có giới hạn mỗi đơn (20 hộp quà Tết, 10 kg cà phê); vượt mức thì giỏ hàng tự giảm và mời gửi yêu cầu báo giá sỉ.
- Trang `/ban-si` và API `POST /api/quote`: khách sỉ, đại lý, doanh nghiệp gửi yêu cầu báo giá; giá sỉ không hiện trên web, API hay tài liệu.
- Trang chủ, câu chuyện mới: chuỗi cảnh chuyển động từ ảnh thật, hoặc nhúng video YouTube/MP4 đặt trong Cài đặt → Cửa hàng.
- Chính sách CTV mới: hoa hồng trực tiếp 10%, thưởng mùa Tết và thưởng cà phê theo tháng; hoa hồng giới thiệu CTV 3% chờ DaLa xác nhận.
- Thông tin liên hệ DaLa: 0905 355 257, htxdala@gmail.com, thôn Hoà Thắng, xã Ea Knuếc, tỉnh Đắk Lắk.

## 1.10.1 – 27/11/2026
- Bản test của Zalo Mini App (build với `VITE_TEST_PHONE=1`) đăng nhập bằng số điện thoại mẫu 0999999999 khi chưa lấy được số Zalo thật, để thử tài khoản, cộng tác viên và điền sẵn thông tin.

## 1.10.0 – 27/11/2026
- Zalo Mini App: màn hình chào lần đầu để khách đồng ý điều khoản, rồi xin quyền tên, số điện thoại và vị trí Zalo (khách có thể từ chối).
- Đăng nhập tài khoản khách bằng số điện thoại Zalo, không cần mật khẩu hay OTP; tự điền họ tên, số điện thoại khi đặt hàng.
- Nút "Dùng vị trí hiện tại" điền sẵn tỉnh/thành (và quận/phường khi khớp được) cùng địa chỉ giao hàng.
- Mini app có trang Flash Sale (đếm ngược, số suất đã bán), dải Flash Sale ở trang chủ, và tab Tài khoản: điểm tích luỹ, đăng ký cộng tác viên, mã và link giới thiệu, ví hoa hồng, rút tiền.
- Link giới thiệu cộng tác viên mở thẳng mini app (zalo.me/s/…/?ref=MÃ), đơn đặt trong mini app tính hoa hồng như website.
- Admin → Cài đặt có mục Zalo Mini App để nhập Secret Key của Zalo App (bắt buộc cho đăng nhập bằng SĐT và lấy vị trí).
- Sửa nội dung trang thanh toán, sản phẩm, chi tiết đơn trong mini app bị thanh tiêu đề che.
- Cập nhật điều khoản /dieu-khoan-zalo cho quyền số điện thoại, vị trí và dữ liệu cộng tác viên.

## 1.9.1 – 27/11/2026
- Trang Điều khoản sử dụng Zalo Mini App tại /dieu-khoan-zalo: quyền mini app xin, dữ liệu thu thập, cách rút lại đồng ý và xoá dữ liệu.
- Webhook /api/zalo/webhook nhận sự kiện người dùng rút lại đồng ý hoặc xoá dữ liệu từ Zalo, ghi thành phiếu hỗ trợ ưu tiên cao trong Admin.

## 1.9.0 – 27/11/2026
- Zalo Mini App cho cửa hàng DaLa trong thư mục `zalo-miniapp/`: xem sản phẩm, giỏ hàng, thanh toán COD/VietQR, theo dõi đơn, dùng chung dữ liệu với website.
- API cửa hàng công khai (catalog, báo giá, đặt hàng, xem đơn, địa chỉ) cho phép gọi từ mini app của Zalo; API quản trị, tài khoản, CTV không đổi.
- Đơn đặt từ mini app ghi kênh Zalo trong Admin.

## 1.8.1 – 12/11/2026
- Địa chỉ Thu-Chi đã lưu tự chuyển sang tên miền mới sfportal.workers.dev.

## 1.8.0 – 12/11/2026
- Tài liệu hệ thống tại /tai-lieu: mô tả đầy đủ tính năng website, cộng tác viên và trang quản trị, cần mật mã để xem.
- Bản Markdown cho chatbot và hệ thống khác tại /tai-lieu.md (gửi mật mã qua ?key=, header X-Docs-Key hoặc Authorization: Bearer).
- Đổi mật mã xem tài liệu trong Admin → Cài đặt → Tài liệu hệ thống.

## 1.7.1 – 11/11/2026
- Sửa kiểm tra trạng thái tích hợp báo "Endpoint không tồn tại" cho cả 4 dịch vụ khi Thu-Chi đang chạy bản cũ chưa có /ping: giờ vẫn kiểm tra SePay, Goship, OTP qua các API sẵn có và nhắc deploy lại Thu-Chi.

## 1.7.0 – 11/11/2026
- Chỉ kết nối qua hệ thống Thu-Chi: bỏ hẳn kết nối trực tiếp Goship (token, webhook) và eSMS (ApiKey/SecretKey).
- Thẻ "Kết nối hệ thống Thu-Chi" trong Admin → Cài đặt: kiểm tra trạng thái tích hợp Thu-Chi, SePay, Goship, OTP, kèm môi trường Thật/Sandbox và lỗi cụ thể.
- Xoá dữ liệu tỉnh/huyện/xã Goship lưu tạm từ kết nối cũ để giá cước và địa chỉ lấy đúng từ tài khoản Goship bên Thu-Chi.

## 1.6.0 – 11/11/2026
- Goship và OTP Zalo/SMS gọi qua hệ thống Thu-Chi (dùng chung API key với thanh toán), website không còn giữ token Goship hay khoá eSMS.
- Trạng thái vận đơn tự đồng bộ từ Thu-Chi mỗi 5 phút và khi khách mở trang đơn.
- Địa chỉ lấy hàng có thể để trống để dùng địa chỉ mặc định của tài khoản Goship bên Thu-Chi.
- Vẫn chọn lại được kết nối trực tiếp (token Goship, khoá eSMS) trong Admin → Cài đặt.

## 1.5.0 – 11/11/2026
- Quản lý phiên bản: số phiên bản và bản dựng hiện trong Admin → Cài đặt, kèm nhật ký cập nhật.
- Mỗi lần deploy có phiên bản mới thì tự tạo bản phát hành trên GitHub.
- CI nhắc khi tăng phiên bản mà quên ghi nhật ký.

## 1.4.0 – 11/11/2026
- Lịch sử cập nhật đơn hàng cho khách: đặt hàng, thanh toán, xác nhận, bàn giao, trạng thái từ Goship (kèm vị trí, ghi chú).
- Ngày giao dự kiến ở bước thanh toán, trang đơn và tài khoản; admin chỉnh được giờ chốt đơn và ngày dự kiến của từng đơn.

## 1.3.1 – 11/11/2026
- Sửa lỗi không chọn được tỉnh/thành khi kết nối Goship; tự nhận diện môi trường Sandbox/Thật.

## 1.3.0 – 11/11/2026
- Điểm tích luỹ: tích khi đơn hoàn tất, đổi điểm khi thanh toán.
- Khuyến mãi hiện trong tài khoản khách.
- Quy tắc tính hoa hồng khi CTV tự mua.

## 1.2.1 – 11/11/2026
- Sửa menu header bị xuống dòng.

## 1.2.0 – 11/11/2026
- Tài khoản khách bằng số điện thoại, xem lại đơn cũ cùng SĐT.
- Đăng ký CTV với hồ sơ chi tiết, ngân hàng, MST, xác nhận chính sách.
- Xác thực SĐT qua Zalo/SMS (eSMS), bật tắt trong admin.

## 1.1.1 – 11/11/2026
- Sửa lỗi 404 khi kết nối web Thu-Chi (gọi qua service binding).

## 1.1.0 – 11/11/2026
- Deploy lên Cloudflare: gắn cơ sở dữ liệu D1, tự sinh khoá ký đơn hàng.

## 1.0.0 – 10/11/2026
- Website bán hàng DaLa: sản phẩm, combo, flash sale, voucher, giỏ hàng, thanh toán QR/COD, Goship.
- CTV 3 tầng, quản trị đơn, CRM, chăm sóc khách, lô hàng QR, bài viết, SEO, analytics, CI/CD.
