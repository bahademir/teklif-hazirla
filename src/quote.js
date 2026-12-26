// Teklif hesapları. Arayüze bağlı değildir.
import { parseAmount } from './money.js';

export const UNITS = ['adet', 'saat', 'gün', 'ay'];
export const VAT_RATES = [0, 1, 10, 20];
export const CURRENCIES = ['TL', 'USD', 'EUR'];
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_LOGO_BYTES = 500 * 1024;

export function createItem() {
  return { description: '', quantity: '1', unit: 'adet', price: '', vat: 20 };
}

export function createQuote({ id, number, date }) {
  return {
    id,
    number,
    date,
    validDays: '15',
    currency: 'TL',
    note: '',
    sender: { name: '', email: '', phone: '' },
    customer: { name: '', email: '', address: '' },
    items: [createItem()],
    discount: { type: 'percent', value: '' },
    isSample: false,
  };
}

export function isEmptyItem(item) {
  return item.description.trim() === '' && item.price.trim() === '';
}

export function isBlankQuote(quote) {
  const texts = [quote.note, quote.discount.value, ...Object.values(quote.customer)];
  return texts.every((text) => text.trim() === '') && quote.items.every(isEmptyItem);
}

// Adet de iki ondalığa kadar olabilir (1,5 saat), bu yüzden yüzde biri cinsinden okunur.
export function lineTotal(item) {
  const quantity = parseAmount(item.quantity) ?? 0;
  const price = parseAmount(item.price) ?? 0;
  const total = Math.round((quantity * price) / 100);
  return Number.isSafeInteger(total) ? total : 0;
}

// İstenen indirim. Ara toplamı aşarsa ara toplamla sınırlanır.
export function discountAmount(subtotal, discount) {
  const value = parseAmount(discount.value) ?? 0;
  // Yüzdede value yüzde birliktir: "12,5" -> 1250
  const requested = discount.type === 'percent' ? Math.round((subtotal * value) / 10000) : value;
  return { amount: Math.min(requested, subtotal), capped: requested > subtotal };
}

// İndirimi satır tutarlarıyla orantılı böler. Artan kuruşlar en büyük kalanlı satırlara verilir.
export function distributeDiscount(totals, discount) {
  const sum = totals.reduce((a, b) => a + b, 0);
  if (sum === 0) return totals.map(() => 0);

  // Çarpım güvenli tamsayı sınırını aşabildiği için BigInt
  const products = totals.map((total) => BigInt(total) * BigInt(discount));
  const shares = products.map((product) => Number(product / BigInt(sum)));
  const remainders = products.map((product) => Number(product % BigInt(sum)));

  let left = discount - shares.reduce((a, b) => a + b, 0);
  const order = totals.map((_, i) => i).sort((a, b) => remainders[b] - remainders[a] || a - b);
  for (const i of order) {
    if (left === 0) break;
    shares[i] += 1;
    left -= 1;
  }
  return shares;
}

export function calculateQuote(quote) {
  const totals = quote.items.map(lineTotal);
  const subtotal = totals.reduce((a, b) => a + b, 0);
  const { amount: discount, capped } = discountAmount(subtotal, quote.discount);
  const shares = distributeDiscount(totals, discount);

  // KDV, aynı orandaki satırların indirimli matrahı toplandıktan sonra yuvarlanır
  const bases = new Map();
  quote.items.forEach((item, i) => {
    bases.set(item.vat, (bases.get(item.vat) ?? 0) + totals[i] - shares[i]);
  });
  const vatRows = [...bases]
    .filter(([, base]) => base > 0)
    .sort(([a], [b]) => a - b)
    .map(([rate, base]) => ({ rate, base, vat: Math.round((base * rate) / 100) }));

  const netTotal = subtotal - discount;
  const vatTotal = vatRows.reduce((sum, row) => sum + row.vat, 0);

  return {
    lineTotals: totals,
    subtotal,
    discount,
    discountCapped: capped,
    netTotal,
    vatRows,
    vatTotal,
    grandTotal: netTotal + vatTotal,
  };
}

// TKL-2026-001 biçimi. Sıra her yıl baştan başlar.
export function nextQuoteNumber(numbers, year) {
  const pattern = new RegExp(`^TKL-${year}-(\\d+)$`);
  const last = numbers.reduce((max, number) => {
    const match = pattern.exec(number.trim());
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `TKL-${year}-${String(last + 1).padStart(3, '0')}`;
}

// "2026-12-26" biçimindeki tarihe gün ekler. Geçersizse null döner.
export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export function checkLogoFile({ type, size }) {
  if (!LOGO_TYPES.includes(type)) return 'Logo PNG, JPG ya da WebP olmalı.';
  if (size > MAX_LOGO_BYTES) return 'Logo en çok 500 KB olabilir.';
  return '';
}

// Hataları alan adı -> mesaj olarak döndürür. Boş nesne: yazdırılabilir.
export function validateQuote(quote) {
  const errors = {};
  if (!quote.customer.name.trim()) errors['customer.name'] = 'Müşteri adını yazın.';
  if (!quote.number.trim()) errors.number = 'Teklif numarasını yazın.';

  quote.items.forEach((item, i) => {
    // Hiç doldurulmamış satır hata sayılmaz, kâğıda da basılmaz
    if (isEmptyItem(item)) return;
    if (!item.description.trim()) errors[`items.${i}.description`] = 'Açıklama yazın.';
    if (!parseAmount(item.quantity)) errors[`items.${i}.quantity`] = 'Sıfırdan büyük bir adet yazın.';
    if (parseAmount(item.price) === null) {
      errors[`items.${i}.price`] = 'Fiyatı 1.250,50 biçiminde yazın.';
    }
  });

  if (quote.items.every(isEmptyItem)) {
    errors['items.0.description'] = 'En az bir satırı doldurun.';
  }

  const discount = quote.discount.value.trim();
  if (discount && parseAmount(discount) === null) {
    errors['discount.value'] = 'İndirimi sayı olarak yazın.';
  }
  return errors;
}
