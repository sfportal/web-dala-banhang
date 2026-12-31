-- Giá bán lẻ mới (áp dụng trước 11h30 05/01/2027): bằng giá niêm yết, bỏ giá gạch ngang. Đơn đã đặt giữ giá cũ (order_items lưu giá lúc đặt).
UPDATE products SET price = 40000, compare_price = NULL WHERE sku = 'CF-ROB-250';
UPDATE products SET price = 160000, compare_price = NULL,
  short_desc = 'Mua theo ký cho gia đình, văn phòng: 4 túi cà phê Robusta DaLa 250 g, giá 160.000đ/kg.',
  benefits = '["4 túi 250 g, mở dần từng túi", "160.000đ/kg", "Mua lẻ đến 10 kg mỗi đơn"]',
  seo_desc = 'Cà phê Robusta Đắk Lắk DaLa 1kg, 4 túi 250g, giá 160.000đ/kg.'
WHERE sku = 'CF-ROB-1KG';
UPDATE products SET price = 420000, compare_price = NULL WHERE sku = 'SET-TET-NHUY';
