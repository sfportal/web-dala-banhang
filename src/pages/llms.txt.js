// Tóm tắt website cho trợ lý AI (ChatGPT, Claude, Perplexity, Gemini…), theo quy ước llms.txt. Giá lấy từ danh mục đang bán; không có giá sỉ.
import { env } from 'cloudflare:workers';
import { loadCatalog } from '../lib/catalog.js';
import { getSettings } from '../lib/db.js';
export async function GET({ url }) {
  const site = (env.SITE_URL || url.origin).replace(/\/$/, '');
  const [cat, s] = await Promise.all([loadCatalog(env), getSettings(env)]);
  const shop = s.shop || {};
  const vnd = (n) => Number(n || 0).toLocaleString('vi-VN') + 'đ';
  const t0 = s.affiliate?.tiers?.[0];
  const lines = [
    `# DaLa – ${shop.legal_name || 'HTX DaLa'}`,
    '',
    `> Cà phê Robusta Tây Nguyên – Đắk Lắk rang xay nguyên chất và Set quà Tết Như Ý (5 đặc sản Đắk Lắk trong hộp mây tre). Bán lẻ giao toàn quốc; đại lý, quán, văn phòng, doanh nghiệp nhận báo giá sỉ riêng.`,
    '',
    `Liên hệ: ${[shop.hotline && `hotline, Zalo ${shop.hotline}`, shop.email, shop.address].filter(Boolean).join(' · ')}`,
    '',
    '## Sản phẩm (giá bán lẻ hiện hành)',
    ...cat.products.map((p) => `- [${p.name}${p.subtitle ? ` – ${p.subtitle}` : ''}](${site}/san-pham/${p.slug}): ${vnd(p.effective_price)}${p.ref_price ? ` (giá niêm yết ${vnd(p.ref_price)})` : ''}. ${p.short_desc || ''}`),
    '',
    '## Mua hàng',
    '- Thanh toán chuyển khoản VietQR hoặc COD; giao toàn quốc, phí ship tính theo địa chỉ khi thanh toán.',
    `- Mua lẻ tối đa 20 hộp quà Tết và 10 kg cà phê mỗi đơn. Số lượng lớn hơn: giá sỉ theo bậc, không công khai; gửi yêu cầu tại [Bán sỉ](${site}/ban-si).`,
    `- [Chính sách giao hàng, đổi trả, thanh toán](${site}/chinh-sach)`,
    '',
    '## Cộng tác viên',
    `- [Đăng ký cộng tác viên](${site}/ctv): hoa hồng ${t0?.direct ?? 10}% trên đơn bán lẻ qua link, mã giới thiệu; thưởng theo mốc mùa Tết và theo số ký cà phê mỗi tháng.`,
    '',
    '## Trang khác',
    `- [Câu chuyện DaLa](${site}/cau-chuyen)`,
    `- [Liên hệ](${site}/lien-he)`,
    `- Danh mục máy đọc được (JSON): ${site}/api/catalog`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
