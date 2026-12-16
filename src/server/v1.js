// API đối tác /api/v1/*: xác thực bằng khoá API, mỗi nhóm dữ liệu một quyền (scope). Tài liệu: /developers, /openapi.json
import { HttpError, json, readBody } from '../lib/util.js';
import { authenticate, SCOPES, listOrders, getOrder, updateOrder, listCustomers, getCustomer, listProducts, updateStock, reportSummary, listAffiliates } from '../lib/partner.js';
import { WEBHOOK_EVENTS } from '../lib/webhooks.js';
import BUILD from '../generated/build-info.json';

export async function v1Api(request, env, url, p, m) {
  if (p === '/' && m === 'GET') return json({ name: 'DaLa Partner API', version: 'v1', build: BUILD.version, docs: '/developers', openapi: '/openapi.json', mcp: '/mcp' });
  const key = await authenticate(env, request);
  const q = Object.fromEntries(url.searchParams);
  let mm;

  if (p === '/me' && m === 'GET') return json({ name: key.name, scopes: key.scopes, all_scopes: SCOPES, webhook_events: WEBHOOK_EVENTS });

  if (p === '/orders' && m === 'GET') return json(await listOrders(env, key, q));
  if ((mm = p.match(/^\/orders\/([A-Za-z]{2}\d{6})$/))) {
    if (m === 'GET') return json(await getOrder(env, key, mm[1]));
    if (m === 'PATCH') return json(await updateOrder(env, key, mm[1], await readBody(request)));
  }

  if (p === '/customers' && m === 'GET') return json(await listCustomers(env, key, q));
  if ((mm = p.match(/^\/customers\/(\d+)$/)) && m === 'GET') return json(await getCustomer(env, key, mm[1]));

  if (p === '/products' && m === 'GET') return json(await listProducts(env, key, q));
  if ((mm = p.match(/^\/products\/([A-Za-z0-9._-]+)\/stock$/)) && m === 'PATCH') return json(await updateStock(env, key, mm[1], await readBody(request)));

  if (p === '/reports/summary' && m === 'GET') return json(await reportSummary(env, key, q));
  if (p === '/affiliates' && m === 'GET') return json(await listAffiliates(env, key, q));

  throw new HttpError(404, 'Không tìm thấy');
}
