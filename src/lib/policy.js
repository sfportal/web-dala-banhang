// Chính sách bán lẻ, CTV mùa Tết 2027 và cà phê (theo file chính sách DaLa 31/12/2026, các mức là đề xuất chờ DaLa chốt)
export const GIFT_ITEMS = [
  { name: 'Mật ong', wish: 'An Khang', to: 'Trao cha mẹ, ông bà', img: '/assets/img/qua-mat-ong.webp' },
  { name: 'Hạt điều', wish: 'May Mắn', to: 'Trao bạn bè, đồng nghiệp', img: '/assets/img/qua-hat-dieu.webp' },
  { name: 'Hạt macca', wish: 'Mỹ Mãn', to: 'Trao vợ chồng trẻ, nhà mới', img: '/assets/img/qua-macca.webp' },
  { name: 'Cà phê Robusta 250 g', wish: '', note: 'Đậm vị Robusta', to: 'Trao đối tác, người đi làm', img: '/assets/img/qua-ca-phe.webp' },
  { name: 'Táo', wish: '', note: 'Món thứ năm', to: 'Ảnh đang cập nhật', img: null },
];

// Thưởng mốc (DaLa đối soát và chi thủ công, chưa tự động hoá)
export const CTV_BONUS = {
  tet: [{ from: 30, bonus: 200000 }, { from: 80, bonus: 600000 }, { from: 150, bonus: 1500000 }],   // hộp lẻ cộng dồn mùa Tết
  coffee: [{ from: 20, pct: 1 }, { from: 50, pct: 2 }, { from: 100, pct: 3 }],                      // kg bán lẻ trực tiếp trong tháng
  tet_period: '01/01–05/02/2027',
};

// Ngưỡng chuyển sang giá sỉ (giá sỉ không công khai)
export const WHOLESALE_FROM = { gift: 21, coffee_kg: 11 };

// Truy xuất nguồn gốc (trang /truy-xuat, /lo/{mã}, API /api/lot): sản phẩm chưa có QR truy xuất trên bao bì nên tạm ẩn.
// Khi DaLa có truy xuất thật, đổi thành true là mở lại (code giữ nguyên).
export const TRACE_ENABLED = false;
