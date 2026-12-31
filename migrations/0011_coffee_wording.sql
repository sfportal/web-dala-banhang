-- Cà phê DaLa hiện là cà phê có phối trộn, tẩm vị: không gọi là "rang xay", "nguyên chất"; không mô tả công thức phối trộn.
UPDATE products SET
  slug = 'ca-phe-robusta-dala-250g',
  name = 'Cà phê Robusta DaLa',
  short_desc = 'Cà phê Robusta Tây Nguyên – Đắk Lắk, đóng túi 250 g mang thương hiệu DaLa. Đậm vị, hợp pha phin hằng ngày.',
  story = 'Từ đại ngàn Tây Nguyên. Cà phê Robusta vùng Đắk Lắk đóng túi 250 g mang thương hiệu DaLa, cho ly phin đậm đà mỗi sáng. Một bảng giá rõ ràng theo số ký: gia đình mua lẻ vài túi mỗi tháng, văn phòng, quán và đại lý lấy nhiều thì nhận báo giá sỉ.',
  benefits = '["Robusta Tây Nguyên – Đắk Lắk", "Đậm vị, hợp pha phin", "Túi 250 g, dễ dùng, dễ bảo quản", "Mua lẻ đến 10 kg mỗi đơn; từ 11 kg nhận báo giá sỉ"]',
  ingredients = 'Xem thành phần ghi trên bao bì.',
  badges = '["Robusta Tây Nguyên", "Túi 250 g"]',
  seo_title = 'Cà phê Robusta Đắk Lắk DaLa, túi 250g | DaLa',
  seo_desc = 'Cà phê Robusta Tây Nguyên – Đắk Lắk mang thương hiệu DaLa, túi 250g, đậm vị pha phin. Mua lẻ giao toàn quốc, mua nhiều nhận báo giá sỉ.'
WHERE sku = 'CF-ROB-250';

UPDATE products SET
  short_desc = 'Mua theo ký cho gia đình, văn phòng: 4 túi cà phê Robusta DaLa 250 g, giá 152.000đ/kg thay vì 160.000đ.',
  story = 'Gói 1 kg gồm 4 túi cà phê Robusta DaLa 250 g, mở dần từng túi để giữ mùi. Đơn lẻ tối đa 10 kg; cần nhiều hơn, gửi yêu cầu để DaLa báo giá sỉ theo bậc số lượng.',
  ingredients = 'Xem thành phần ghi trên bao bì.',
  seo_title = 'Cà phê Robusta DaLa 1kg (4 túi 250g) | DaLa',
  seo_desc = 'Cà phê Robusta Đắk Lắk DaLa 1kg, 4 túi 250g, giá 152.000đ/kg.'
WHERE sku = 'CF-ROB-1KG';

UPDATE products SET ingredients = 'Mật ong An Khang (chai), hạt điều May Mắn (hũ), hạt macca Mỹ Mãn (hũ), cà phê Robusta DaLa (túi 250 g), táo; hộp quà nan tre. Dung tích, khối lượng từng món đang được DaLa cập nhật.'
WHERE sku = 'SET-TET-NHUY';

UPDATE settings SET value = json_set(value,
  '$.description', 'HTX Nông nghiệp Công nghệ cao DaLa: cà phê Robusta Tây Nguyên – Đắk Lắk túi 250 g và Set quà Tết Như Ý 5 đặc sản Đắk Lắk. Mua lẻ giao toàn quốc, đại lý và doanh nghiệp nhận báo giá sỉ.',
  '$.keywords', 'cà phê robusta, cà phê Đắk Lắk, cà phê pha phin, quà Tết 2027, set quà Tết, quà Tết doanh nghiệp, đặc sản Đắk Lắk, DaLa')
WHERE key = 'seo';
