export const prerender = false;
export function GET({ url }) {
  const o = url.origin;
  return new Response(`# DaLa

> Cửa hàng trái cây Tây Nguyên chế biến (bột chuối xanh, chanh leo sấy thăng hoa, cốt chanh leo). Có API công khai, API đối tác có khoá, webhook và máy chủ MCP.

## Cho nhà phát triển và AI agent
- [Tài liệu tích hợp (Markdown)](${o}/developers.md): API cửa hàng, API đối tác v1, webhook, MCP
- [OpenAPI 3.1](${o}/openapi.json)
- [Máy chủ MCP](${o}/mcp): Streamable HTTP; công cụ công khai không cần khoá, công cụ nghiệp vụ cần khoá API
- [Danh mục sản phẩm (JSON)](${o}/api/catalog): giá và tồn kho hiện hành

## Cho khách hàng
- [Sản phẩm](${o}/san-pham)
- [Truy xuất lô hàng](${o}/truy-xuat)
- [Chính sách giao hàng, đổi trả, thanh toán](${o}/chinh-sach)
- [Liên hệ](${o}/lien-he)
`, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
