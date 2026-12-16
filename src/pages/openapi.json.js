import { openapiSpec } from '../lib/openapi.js';
import BUILD from '../generated/build-info.json';

export const prerender = false;
export const GET = ({ url }) => new Response(JSON.stringify(openapiSpec(url.origin, BUILD.version), null, 2), {
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' },
});
