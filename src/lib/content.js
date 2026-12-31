// Nội dung tĩnh: chân dung khách hàng, câu chuyện, câu hỏi thường gặp (cà phê Robusta và quà Tết DaLa)
// wholesale: nhóm khách mua sỉ → không hiện giá sỉ, dẫn tới trang /ban-si để nhận báo giá
export const PERSONAS = [
  { id: 'gia-dinh', ico: '🏠', label: 'Gia đình', who: 'Mua 1–10 kg · dùng hằng ngày', quote: 'Sáng nào cũng cần một phin cà phê ngon, mua lại theo tháng.',
    needs: ['Robusta rang xay nguyên chất', 'Túi 250 g dễ dùng, mở dần từng túi', 'Mua theo ký, giao tận nhà'] },
  { id: 'qua-bieu', ico: '🧧', label: 'Quà biếu Tết', who: 'Biếu cha mẹ, người thân, bạn bè', quote: 'Quà Tết phải có lời chúc, có đặc sản quê mình.',
    needs: ['Hộp mây tre, năm đặc sản Đắk Lắk', 'Lời chúc An Khang, May Mắn, Mỹ Mãn in trên nhãn', 'Mua lẻ 1–20 hộp, giao toàn quốc'] },
  { id: 'van-phong', ico: '💼', label: 'Văn phòng', who: 'Mua 11–50 kg · pha cho cả phòng', quote: 'Cần cà phê đều vị, đặt định kỳ, có hoá đơn.',
    needs: ['Giá theo bậc số lượng', 'Đặt định kỳ, giao một hoặc nhiều nơi', 'Thanh toán ngay hoặc thanh toán sau'], wholesale: true },
  { id: 'doanh-nghiep', ico: '🏢', label: 'Doanh nghiệp đặt quà', who: 'Từ 21 hộp · quà khách hàng, nhân viên', quote: 'Cần báo giá nhanh, ảnh hàng thật, giao đúng hẹn trước Tết.',
    needs: ['Giá giảm theo số hộp, đặt càng nhiều càng lợi', 'Giao nhiều địa chỉ, xuất hoá đơn', 'Báo giá kèm ảnh hàng thật'], wholesale: true },
  { id: 'quan-dai-ly', ico: '☕', label: 'Quán, đại lý', who: 'Từ 51 kg · quán cà phê, đại lý', quote: 'Cần nguồn Robusta ổn định, giá mỗi ký tốt nhất.',
    needs: ['Giá mỗi ký thấp nhất bảng', 'Nguồn hàng Tây Nguyên – Đắk Lắk ổn định', 'Báo giá riêng cho đơn lớn'], wholesale: true },
];

export const JOURNEY = [
  { ico: '🌄', title: 'Đại ngàn Tây Nguyên', text: 'Cà phê Robusta từ vùng Đắk Lắk, nơi cây cà phê gắn với đời sống bao thế hệ.' },
  { ico: '🔥', title: 'Rang xay nguyên chất', text: 'Hạt Robusta rang xay nguyên chất, đóng túi 250 g mang thương hiệu DaLa.' },
  { ico: '🧺', title: 'Hộp quà mây tre', text: 'Mùa Tết, cà phê cùng mật ong, hạt điều, hạt macca và táo vào hộp nan tre Như Ý.' },
  { ico: '🤝', title: 'Cộng tác viên, đại lý', text: 'Khách lẻ mua qua website hoặc cộng tác viên; quán, đại lý, doanh nghiệp nhận báo giá sỉ.' },
  { ico: '🚚', title: 'Giao tận nơi', text: 'DaLa đóng gói, giao hàng toàn quốc và thu tiền, chăm sóc khách sau mua.' },
];

export const FAQS = [
  ['Cà phê DaLa là loại gì?', 'Cà phê Robusta từ Tây Nguyên – Đắk Lắk, rang xay nguyên chất, đóng túi 250 g. Giá niêm yết 160.000đ/kg; mua lẻ trên website 38.000đ/túi (152.000đ/kg).'],
  ['Pha cà phê phin thế nào cho ngon?', 'Tráng phin bằng nước sôi, cho 20–25 g cà phê, gài nắp nhẹ. Rót khoảng 20 ml nước 92–96°C, chờ 30 giây cho cà phê nở, rồi rót đầy phin và chờ nhỏ giọt hết. Thêm sữa hoặc đá tùy thích.'],
  ['Trong Set quà Tết Như Ý có gì?', 'Năm món trong hộp mây tre: mật ong An Khang, hạt điều May Mắn, hạt macca Mỹ Mãn, cà phê Robusta 250 g và táo. Giá niêm yết 420.000đ, mua lẻ trên website 398.000đ/hộp.'],
  ['Tôi muốn mua nhiều, có giá sỉ không?', 'Có. Từ 21 hộp quà Tết hoặc từ 11 kg cà phê một đơn là giá sỉ theo bậc số lượng. Bạn gửi yêu cầu ở trang Bán sỉ hoặc gọi, nhắn Zalo, DaLa báo giá riêng kèm ảnh hàng thật.'],
  ['Tôi có thể thanh toán bằng cách nào?', 'Hai cách: chuyển khoản qua mã VietQR (hệ thống tự xác nhận khi tiền về) hoặc trả tiền mặt khi nhận hàng (COD).'],
  ['Phí giao hàng tính thế nào?', 'Phí được tính tự động theo địa chỉ, khối lượng và kích thước kiện hàng qua các hãng vận chuyển. Hộp quà có hũ thủy tinh và chai mật ong được đóng gói chống sốc.'],
  ['Làm cộng tác viên DaLa có mất phí không?', 'Không mất phí, không cần vốn, không ôm hàng. Bạn nhận link và mã giới thiệu riêng, hoa hồng 10% trên đơn lẻ khách mua qua bạn, cộng thưởng theo mốc. DaLa giao hàng, thu tiền và chăm sóc khách.'],
];

export const LINE_LABEL = { caphe: 'Cà phê', qua: 'Quà Tết', combo: 'Combo', khac: 'Khác' };
