import { env } from 'cloudflare:workers';
export function GET({ url }) {
  const site = (env.SITE_URL || url.origin).replace(/\/$/, '');
  return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /thanh-toan\nDisallow: /don-hang/\nDisallow: /lo/\nDisallow: /tai-lieu\nDisallow: /tai-khoan\n\n# Tóm tắt cho trợ lý AI: ${site}/llms.txt\nSitemap: ${site}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
