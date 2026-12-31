-- 31/12/2026: xoá toàn bộ dữ liệu thử, nhập sản phẩm thật (Cà phê Robusta, Set quà Tết Như Ý 2027),
-- thông tin liên hệ và chính sách cộng tác viên mới. Toàn bộ dữ liệu cũ được chép vào các bảng bak20261231_* trước khi xoá.

ALTER TABLE products ADD COLUMN max_retail_qty INTEGER;   -- mua lẻ tối đa mỗi đơn; vượt mức phải gửi yêu cầu báo giá sỉ
ALTER TABLE products ADD COLUMN unit TEXT;                -- đơn vị hiển thị: túi, hộp…

-- 1. Sao lưu
CREATE TABLE IF NOT EXISTS bak20261231_orders AS SELECT * FROM orders;
CREATE TABLE IF NOT EXISTS bak20261231_order_items AS SELECT * FROM order_items;
CREATE TABLE IF NOT EXISTS bak20261231_order_events AS SELECT * FROM order_events;
CREATE TABLE IF NOT EXISTS bak20261231_customers AS SELECT * FROM customers;
CREATE TABLE IF NOT EXISTS bak20261231_affiliates AS SELECT * FROM affiliates;
CREATE TABLE IF NOT EXISTS bak20261231_commissions AS SELECT * FROM commissions;
CREATE TABLE IF NOT EXISTS bak20261231_withdrawals AS SELECT * FROM withdrawals;
CREATE TABLE IF NOT EXISTS bak20261231_products AS SELECT * FROM products;
CREATE TABLE IF NOT EXISTS bak20261231_posts AS SELECT * FROM posts;
CREATE TABLE IF NOT EXISTS bak20261231_lots AS SELECT * FROM lots;
CREATE TABLE IF NOT EXISTS bak20261231_flash_sales AS SELECT * FROM flash_sales;
CREATE TABLE IF NOT EXISTS bak20261231_flash_sale_items AS SELECT * FROM flash_sale_items;
CREATE TABLE IF NOT EXISTS bak20261231_vouchers AS SELECT * FROM vouchers;
CREATE TABLE IF NOT EXISTS bak20261231_tickets AS SELECT * FROM tickets;
CREATE TABLE IF NOT EXISTS bak20261231_care_tasks AS SELECT * FROM care_tasks;
CREATE TABLE IF NOT EXISTS bak20261231_notes AS SELECT * FROM notes;
CREATE TABLE IF NOT EXISTS bak20261231_points_ledger AS SELECT * FROM points_ledger;
CREATE TABLE IF NOT EXISTS bak20261231_otp_codes AS SELECT * FROM otp_codes;
CREATE TABLE IF NOT EXISTS bak20261231_events AS SELECT * FROM events;
CREATE TABLE IF NOT EXISTS bak20261231_settings AS SELECT * FROM settings WHERE key NOT LIKE 'secret:%';

-- 2. Xoá dữ liệu thử (giữ tài khoản quản trị, cài đặt và khoá kết nối)
DELETE FROM order_events;
DELETE FROM order_items;
DELETE FROM points_ledger;
DELETE FROM care_tasks;
DELETE FROM notes;
DELETE FROM tickets;
DELETE FROM commissions;
DELETE FROM withdrawals;
UPDATE customers SET affiliate_id=NULL;
UPDATE affiliates SET customer_id=NULL, parent_id=NULL;
DELETE FROM orders;
DELETE FROM affiliates;
DELETE FROM customers;
DELETE FROM otp_codes;
DELETE FROM flash_sale_items;
DELETE FROM flash_sales;
DELETE FROM vouchers;
DELETE FROM lots;
DELETE FROM posts;
DELETE FROM events;
DELETE FROM products;
DELETE FROM sessions WHERE kind <> 'admin';
DELETE FROM geo_cache;

-- 3. Sản phẩm thật
INSERT INTO products (sku, slug, name, subtitle, line, kind, price, compare_price, stock, image, image_bg, short_desc, story, benefits, usage, ingredients, weight, badges, personas, combo_items, seo_title, seo_desc, commissionable, weight_g, length_cm, width_cm, height_cm, fragile, sort, active, max_retail_qty, unit) VALUES ('SET-TET-NHUY', 'set-qua-tet-nhu-y-2027', 'Set quà Tết Như Ý 2027', 'Hộp mây tre · 5 đặc sản Đắk Lắk', 'qua', 'gift', 398000, 420000, 300, '/assets/img/set-tet-nhu-y.webp', '/assets/img/set-tet-nhu-y-bg.webp', 'Năm đặc sản Đắk Lắk trong hộp quà mây tre. Lời chúc in sẵn trên nhãn: An Khang, May Mắn, Mỹ Mãn. Mua lẻ 1–20 hộp, đặt từ 21 hộp nhận báo giá sỉ.', 'Mỗi món, một lời chúc. Set Tết Như Ý gói năm đặc sản Đắk Lắk trong hộp quà nan tre: mật ong An Khang cho cha mẹ, ông bà; hạt điều May Mắn cho bạn bè, đồng nghiệp; hạt macca Mỹ Mãn cho vợ chồng trẻ, nhà mới; cà phê Robusta 250 g cho đối tác, người đi làm; và táo là món thứ năm. Một hộp đủ cho cả nhà, hoặc tách món theo lời chúc khi mang biếu. Hộp mây tre dùng lại được, không phải hộp giấy bỏ đi sau Tết.', '["Mật ong An Khang · trao cha mẹ, ông bà", "Hạt điều May Mắn · trao bạn bè, đồng nghiệp", "Hạt macca Mỹ Mãn · trao vợ chồng trẻ, nhà mới", "Cà phê Robusta 250 g · trao đối tác, người đi làm", "Táo · món thứ năm trong hộp", "Hộp quà nan tre, dùng lại được sau Tết"]', 'Biếu nguyên hộp, hoặc tách từng món theo lời chúc in trên nhãn. Đặt quà doanh nghiệp, giao nhiều địa chỉ hoặc cần xuất hoá đơn: gửi yêu cầu ở trang Bán sỉ, DaLa báo giá theo số lượng kèm ảnh hàng thật.', 'Mật ong An Khang (chai), hạt điều May Mắn (hũ), hạt macca Mỹ Mãn (hũ), cà phê Robusta rang xay (túi 250 g), táo; hộp quà nan tre. Dung tích, khối lượng từng món đang được DaLa cập nhật.', '1 hộp · 5 món', '["Quà Tết 2027", "Hộp mây tre"]', '["qua-bieu", "doanh-nghiep"]', NULL, 'Set quà Tết Như Ý 2027: 5 đặc sản Đắk Lắk, hộp mây tre | DaLa', 'Set quà Tết Như Ý: mật ong, hạt điều, hạt macca, cà phê Robusta và táo trong hộp mây tre. Lời chúc An Khang, May Mắn, Mỹ Mãn. Giao toàn quốc.', 1, 2500, 36, 26, 12, 1, 1, 1, 20, 'hộp');
INSERT INTO products (sku, slug, name, subtitle, line, kind, price, compare_price, stock, image, image_bg, short_desc, story, benefits, usage, ingredients, weight, badges, personas, combo_items, seo_title, seo_desc, commissionable, weight_g, length_cm, width_cm, height_cm, fragile, sort, active, max_retail_qty, unit) VALUES ('CF-ROB-250', 'ca-phe-robusta-rang-xay-250g', 'Cà phê Robusta rang xay', 'Túi 250 g · Tây Nguyên – Đắk Lắk', 'caphe', 'main', 38000, 40000, 1000, '/assets/img/cafe-robusta-250.webp', '/assets/img/cafe-robusta-250-bg.webp', 'Cà phê Robusta từ Tây Nguyên – Đắk Lắk, rang xay nguyên chất, đóng túi 250 g mang thương hiệu DaLa. Hợp pha phin hằng ngày.', 'Từ đại ngàn Tây Nguyên. Cà phê Robusta vùng Đắk Lắk được rang xay nguyên chất và đóng túi 250 g mang thương hiệu DaLa. Một dòng sản phẩm, một bảng giá rõ ràng theo số ký: gia đình mua lẻ vài túi mỗi tháng, văn phòng, quán và đại lý lấy nhiều thì nhận báo giá sỉ.', '["Robusta Tây Nguyên – Đắk Lắk", "Rang xay nguyên chất", "Túi 250 g, dễ dùng, dễ bảo quản", "Mua lẻ đến 10 kg mỗi đơn; từ 11 kg nhận báo giá sỉ"]', 'Pha phin: tráng phin bằng nước sôi, cho 20–25 g cà phê, gài nắp nhẹ. Rót khoảng 20 ml nước 92–96°C, chờ 30 giây cho cà phê nở. Rót đầy phin, đậy nắp, chờ nhỏ giọt hết. Thêm sữa hoặc đá tùy thích. Đóng kín túi sau khi mở, để nơi khô mát.', 'Cà phê Robusta rang xay nguyên chất.', '250 g', '["Robusta Tây Nguyên", "Rang xay nguyên chất"]', '["gia-dinh", "van-phong", "qua-bieu"]', NULL, 'Cà phê Robusta rang xay nguyên chất Đắk Lắk, túi 250g | DaLa', 'Cà phê Robusta Tây Nguyên – Đắk Lắk rang xay nguyên chất, túi 250g. Mua lẻ giao toàn quốc, mua nhiều nhận báo giá sỉ.', 1, 280, 20, 14, 6, 0, 2, 1, 40, 'túi');
INSERT INTO products (sku, slug, name, subtitle, line, kind, price, compare_price, stock, image, image_bg, short_desc, story, benefits, usage, ingredients, weight, badges, personas, combo_items, seo_title, seo_desc, commissionable, weight_g, length_cm, width_cm, height_cm, fragile, sort, active, max_retail_qty, unit) VALUES ('CF-ROB-1KG', 'ca-phe-robusta-1kg', 'Cà phê Robusta 1 kg', '4 túi 250 g · giá theo ký', 'caphe', 'combo', 152000, 160000, 0, '/assets/img/cafe-robusta-1kg.webp', '/assets/img/cafe-robusta-250-bg.webp', 'Mua theo ký cho gia đình, văn phòng: 4 túi Robusta rang xay 250 g, giá 152.000đ/kg thay vì 160.000đ.', 'Gói 1 kg gồm 4 túi cà phê Robusta rang xay 250 g, mở dần từng túi để giữ mùi. Đơn lẻ tối đa 10 kg; cần nhiều hơn, gửi yêu cầu để DaLa báo giá sỉ theo bậc số lượng.', '["4 túi 250 g, mở dần từng túi", "152.000đ/kg, rẻ hơn giá niêm yết 160.000đ", "Mua lẻ đến 10 kg mỗi đơn"]', 'Pha phin 20–25 g mỗi ly. Đóng kín túi sau khi mở, để nơi khô mát.', 'Cà phê Robusta rang xay nguyên chất.', '1 kg (4 × 250 g)', '["Giá theo ký"]', '["gia-dinh", "van-phong"]', '[{"sku": "CF-ROB-250", "qty": 4}]', 'Cà phê Robusta rang xay 1kg (4 túi 250g) | DaLa', 'Cà phê Robusta Đắk Lắk rang xay nguyên chất 1kg, 4 túi 250g, giá 152.000đ/kg.', 1, 1100, 22, 16, 14, 0, 3, 1, 10, 'kg');

-- 4. Thông tin liên hệ, SEO, chính sách cộng tác viên
UPDATE settings SET value = json_set(value, '$.hotline', '0905 355 257', '$.zalo', '0905355257', '$.email', 'htxdala@gmail.com', '$.address', 'Thôn Hoà Thắng, xã Ea Knuếc, tỉnh Đắk Lắk', '$.slogan', 'Từ đại ngàn Tây Nguyên') WHERE key='shop';
UPDATE settings SET value = json_set(value, '$.title', 'DaLa · Cà phê Robusta Đắk Lắk và Set quà Tết Như Ý 2027', '$.description', 'HTX Nông nghiệp Công nghệ cao DaLa: cà phê Robusta Tây Nguyên rang xay nguyên chất và Set quà Tết Như Ý 5 đặc sản Đắk Lắk. Mua lẻ giao toàn quốc, đại lý và doanh nghiệp nhận báo giá sỉ.', '$.keywords', 'cà phê robusta, cà phê rang xay Đắk Lắk, cà phê nguyên chất, quà Tết 2027, set quà Tết, quà Tết doanh nghiệp, đặc sản Đắk Lắk, DaLa') WHERE key='seo';
UPDATE settings SET value = json_set(value, '$.tiers', json('[{"id": 1, "name": "Cộng tác viên", "min_sales": 0, "direct": 10, "l1": 0, "l2": 0}]'), '$.buyer_discount_pct', 0, '$.payout_days', 'hằng tháng, kèm bảng kê từng đơn', '$.indirect_pending_pct', 3) WHERE key='affiliate';
UPDATE settings SET value = json_set(value, '$.policy_version', '2027-01') WHERE key='auth';
