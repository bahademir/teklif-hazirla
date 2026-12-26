import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, calculateQuote, checkLogoFile, createQuote, distributeDiscount,
  lineTotal, nextQuoteNumber, validateQuote,
} from '../src/quote.js';

const item = (price, vat = 20, quantity = '1') => ({ description: 'İş', quantity, unit: 'adet', price, vat });

function quoteWith(items, discount = { type: 'percent', value: '' }) {
  return { ...createQuote({ id: '1', number: 'TKL-2026-001', date: '2026-12-26' }), items, discount };
}

const sum = (list) => list.reduce((a, b) => a + b, 0);

test('satır toplamı kuruşa yuvarlanır', () => {
  assert.equal(lineTotal(item('0,99', 20, '1,5')), 149); // 148,5 kuruş
  assert.equal(lineTotal(item('33,33', 20, '3')), 9999);
  assert.equal(lineTotal(item('abc')), 0);
});

test('KDV yuvarlaması oran matrahı üzerinden yapılır', () => {
  // Satır satır yuvarlansaydı 3 x 0,01 = 0,03 olurdu
  const totals = calculateQuote(quoteWith([item('0,03'), item('0,03'), item('0,03')]));
  assert.equal(totals.vatTotal, 2);
  assert.equal(totals.grandTotal, 11);
});

test('indirim dağılımında kuruş kaybolmaz', () => {
  assert.deepEqual(distributeDiscount([100, 100, 100], 100), [34, 33, 33]);
  assert.deepEqual(distributeDiscount([0, 0], 0), [0, 0]);
  const shares = distributeDiscount([99_999_999_999, 12_345, 1], 77_777_777_777);
  assert.equal(sum(shares), 77_777_777_777);
});

test('yüzde indirim KDV öncesi oransal uygulanır', () => {
  const totals = calculateQuote(quoteWith([item('1.000'), item('500', 10)], { type: 'percent', value: '10' }));
  assert.equal(totals.discount, 15000);
  assert.deepEqual(totals.vatRows, [
    { rate: 10, base: 45000, vat: 4500 },
    { rate: 20, base: 90000, vat: 18000 },
  ]);
  assert.equal(totals.grandTotal, 157500);
});

test('tutar indirimi satırlara dağıtılır', () => {
  const totals = calculateQuote(quoteWith([item('100'), item('100', 10), item('100', 1)], { type: 'amount', value: '100' }));
  assert.equal(totals.discount, 10000);
  assert.equal(sum(totals.vatRows.map((row) => row.base)), 20000);
});

test('karışık KDV dökümü oran sırasıyla gelir', () => {
  const totals = calculateQuote(quoteWith([item('100', 20), item('100', 0), item('100', 1), item('200', 20)]));
  assert.deepEqual(totals.vatRows.map((row) => [row.rate, row.base, row.vat]), [
    [0, 10000, 0],
    [1, 10000, 100],
    [20, 30000, 6000],
  ]);
  assert.equal(totals.grandTotal, 56100);
});

test('indirim ara toplamı aşamaz', () => {
  for (const discount of [{ type: 'amount', value: '500' }, { type: 'percent', value: '150' }]) {
    const totals = calculateQuote(quoteWith([item('100')], discount));
    assert.equal(totals.discount, 10000);
    assert.equal(totals.discountCapped, true);
    assert.equal(totals.grandTotal, 0);
  }
});

test('teklif numarası artar, yeni yılda baştan başlar', () => {
  assert.equal(nextQuoteNumber([], 2026), 'TKL-2026-001');
  assert.equal(nextQuoteNumber(['TKL-2026-001', 'TKL-2026-007', 'elle-yazilan'], 2026), 'TKL-2026-008');
  assert.equal(nextQuoteNumber(['TKL-2026-007'], 2027), 'TKL-2027-001');
  assert.equal(nextQuoteNumber(['TKL-2026-999'], 2026), 'TKL-2026-1000');
});

test('geçerlilik tarihi yıl sonunu aşabilir', () => {
  assert.equal(addDays('2026-12-26', 15), '2027-01-10');
  assert.equal(addDays('', 15), null);
});

test('eksik alanlar bildirilir', () => {
  const blank = createQuote({ id: '1', number: 'TKL-2026-001', date: '2026-12-26' });
  assert.deepEqual(Object.keys(validateQuote(blank)), ['customer.name', 'items.0.description']);

  const quote = quoteWith([item('100'), item('yüz', 20, '0')]);
  quote.customer.name = 'Örnek';
  assert.deepEqual(Object.keys(validateQuote(quote)), ['items.1.quantity', 'items.1.price']);

  quote.items.pop();
  assert.deepEqual(validateQuote(quote), {});
});

test('logo türü ve boyutu denetlenir', () => {
  assert.equal(checkLogoFile({ type: 'image/png', size: 500 * 1024 }), '');
  assert.notEqual(checkLogoFile({ type: 'image/svg+xml', size: 10 }), '');
  assert.notEqual(checkLogoFile({ type: 'image/png', size: 500 * 1024 + 1 }), '');
});
