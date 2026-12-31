// Điểm vào Worker: Astro xử lý HTTP (thêm header bảo mật), cron đồng bộ thanh toán SePay, nhả hoa hồng, huỷ đơn quá hạn
import { handle } from '@astrojs/cloudflare/handler';
import { cronTick } from './lib/orders.js';

const SECURITY = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(self), payment=()',
  'content-security-policy': "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'",
  'x-frame-options': 'SAMEORIGIN',
};

export default {
  async fetch(request, env, ctx) {
    const res = await handle(request, env, ctx);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY)) if (!out.headers.has(k)) out.headers.set(k, v);
    return out;
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cronTick(env).then((r) => console.log('cron', JSON.stringify(r))).catch((e) => console.error('cron', e)));
  },
};
