import { developersMd } from '../lib/developers.js';

export const prerender = false;
export const GET = ({ url }) => new Response(developersMd(url.origin), { headers: { 'content-type': 'text/markdown; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } });
