// Dạng dữ liệu trả cho đối tác (API v1, webhook, MCP): tên trường ổn định, thời gian ISO 8601 UTC,
// không lộ giá vốn, giá sỉ, ghi chú nội bộ hay khoá bí mật.
import { parseJson } from './util.js';

export const iso = (s) => (s ? String(s).replace(' ', 'T') + (/Z$|[+-]\d\d:?\d\d$/.test(String(s)) ? '' : 'Z') : null);
export const maskPhone = (p) => (p ? String(p).replace(/^(\d{3})\d{4}/, '$1****') : null);

/** pii=false: ẩn tên, số điện thoại, email, địa chỉ chi tiết (khoá API không có quyền customers:read) */
export function serializeOrder(o, items = [], { pii = true } = {}) {
  return {
    code: o.code,
    channel: o.channel,
    external_id: o.external_id || null,
    status: o.status,
    payment_method: o.payment_method,
    payment_status: o.payment_status,
    subtotal: o.subtotal,
    discount: o.discount,
    shipping_fee: o.shipping_fee,
    total: o.total,
    paid_amount: o.paid_amount || 0,
    voucher_code: o.voucher_code || null,
    points_used: o.points_used || 0,
    affiliate_code: o.aff_code || null,
    customer: pii
      ? { id: o.customer_id || null, name: o.name, phone: o.phone, email: o.email || null }
      : { id: o.customer_id || null, phone: maskPhone(o.phone) },
    shipping: {
      ...(pii ? { address: o.address || null, ward: o.ward || null, district: o.district || null } : {}),
      province: o.province || null,
      carrier: o.shipping_carrier || null,
      service: o.shipping_service || null,
      tracking_code: o.tracking_code || null,
      tracking_url: o.tracking_url || null,
      status_text: o.ship_status_text || null,
      eta_from: o.eta_from || null,
      eta_to: o.eta_to || null,
    },
    utm: { source: o.utm_source || null, medium: o.utm_medium || null, campaign: o.utm_campaign || null },
    note: pii ? o.note || null : null,
    items: items.map((i) => ({ sku: i.sku, name: i.name, price: i.price, qty: i.qty })),
    created_at: iso(o.created_at),
    updated_at: iso(o.updated_at),
    paid_at: iso(o.paid_at),
    completed_at: iso(o.completed_at),
  };
}

export function serializeCustomer(c) {
  return {
    id: c.id, phone: c.phone, name: c.name || null, email: c.email || null, province: c.province || null, address: c.address || null,
    source: c.source || null, affiliate_code: c.aff_code || null, tags: c.tags || null,
    orders_count: c.orders_count || 0, total_spent: c.total_spent || 0, points: c.points || 0,
    first_order_at: iso(c.first_order_at), last_order_at: iso(c.last_order_at), created_at: iso(c.created_at),
  };
}

export function serializeProduct(p) {
  return {
    sku: p.sku, slug: p.slug, name: p.name, subtitle: p.subtitle || null, line: p.line, kind: p.kind,
    price: p.price, compare_price: p.compare_price || null, effective_price: p.effective_price ?? p.price,
    stock: p.stock, active: !!p.active,
    flash: p.flash ? { price: p.flash.price, left: p.flash.left, ends_at: iso(p.flash.ends_at) } : null,
    combo_items: parseJson(p.combo_items, null) || null,
    weight_g: p.weight_g, image: p.image || null, short_desc: p.short_desc || null,
  };
}
