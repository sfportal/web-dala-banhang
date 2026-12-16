import { developersMd } from '../lib/developers.js';
import { mdToHtml } from '../lib/docs.js';
import { esc } from '../lib/util.js';

export const prerender = false;

const CSS = `*{box-sizing:border-box}body{margin:0;font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f2a1c;background:#f7f5ee}
a{color:#2f6b2a}code{background:#ecefe4;padding:1px 5px;border-radius:4px;font-size:.9em;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
pre{background:#1f2a1c;color:#eef3e6;padding:14px 16px;border-radius:12px;overflow-x:auto;font-size:.86rem;line-height:1.55}pre code{background:none;padding:0;color:inherit;font-size:inherit}
.wrap{max-width:980px;margin:0 auto;padding:28px 20px 80px}.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}
.top a.logo{font-weight:800;text-decoration:none;font-size:1.1rem}.top small{color:#6b7466}h1{font-size:1.9rem;line-height:1.25;margin:.2em 0 .6em}
h2{font-size:1.4rem;margin:2em 0 .5em;padding-top:.6em;border-top:1px solid #e3e0d4}h3{font-size:1.1rem;margin:1.4em 0 .4em}
.toc{background:#fff;border:1px solid #e3e0d4;border-radius:12px;padding:12px 18px;margin:16px 0}.toc ol{margin:6px 0;padding-left:20px;columns:2}.toc li{margin:2px 0}
.tbl{overflow-x:auto;margin:10px 0}table{border-collapse:collapse;width:100%;background:#fff;font-size:.94rem}th,td{border:1px solid #e3e0d4;padding:7px 10px;text-align:left;vertical-align:top}th{background:#eef1e6}
@media(max-width:640px){.toc ol{columns:1}}`;

export function GET({ url }) {
  const { html, toc } = mdToHtml(developersMd(url.origin));
  const nav = `<nav class="toc"><b>Mục lục</b><ol>${toc.map((x) => `<li><a href="#${x.id}">${esc(x.t.replace(/^\d+\.\s*/, '').replace(/`/g, ''))}</a></li>`).join('')}</ol></nav>`;
  return new Response(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DaLa cho nhà phát triển: API, Webhook, MCP</title><meta name="description" content="Tài liệu tích hợp DaLa cho hệ thống bên thứ ba: API cửa hàng, API đối tác có khoá, webhook có chữ ký và máy chủ MCP cho AI agent.">
<link rel="canonical" href="${esc(url.origin)}/developers"><link rel="alternate" type="text/markdown" href="/developers.md"><link rel="icon" type="image/png" href="/assets/img/favicon.png"><style>${CSS}</style></head><body><main class="wrap">
<div class="top"><a class="logo" href="/">DaLa</a><small><a href="/developers.md">Markdown</a> · <a href="/openapi.json">OpenAPI</a> · <a href="/llms.txt">llms.txt</a></small></div>
${html.replace(/(<\/h1>)/, `$1${nav}`)}
</main></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
