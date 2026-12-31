import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capRetail } from '../src/lib/catalog.js';

const products = [
  { sku: 'CF-ROB-250', name: 'Cà phê', kind: 'main', max_retail_qty: 40, unit: 'túi', weight: '250 g' },
  { sku: 'CF-ROB-1KG', name: 'Cà phê 1 kg', kind: 'combo', combo_items: [{ sku: 'CF-ROB-250', qty: 4 }], max_retail_qty: 10, unit: 'kg' },
  { sku: 'SET', name: 'Set Tết', kind: 'gift', max_retail_qty: 20, unit: 'hộp' },
];
const bySku = new Map(products.map((p) => [p.sku, p]));

test('dưới giới hạn thì giữ nguyên', () => {
  const q = new Map([['SET', 20], ['CF-ROB-250', 8], ['CF-ROB-1KG', 8]]);
  const e = []; capRetail(q, bySku, e);
  assert.deepEqual([...q], [['SET', 20], ['CF-ROB-250', 8], ['CF-ROB-1KG', 8]]);
  assert.equal(e.length, 0);
});

test('Set Tết quá 20 hộp bị giảm và nhắc báo giá sỉ', () => {
  const q = new Map([['SET', 25]]);
  const e = []; capRetail(q, bySku, e);
  assert.equal(q.get('SET'), 20);
  assert.match(e[0], /20 hộp.*báo giá sỉ/);
});

test('cà phê tính gộp túi lẻ và gói 1 kg', () => {
  const q = new Map([['CF-ROB-250', 10], ['CF-ROB-1KG', 9]]); // 10 + 36 = 46 túi
  const e = []; capRetail(q, bySku, e);
  const total = (q.get('CF-ROB-250') || 0) + (q.get('CF-ROB-1KG') || 0) * 4;
  assert.ok(total <= 40);
  assert.equal(q.get('CF-ROB-1KG'), 9);
  assert.match(e[0], /40 túi \(10 kg\)/);
});
