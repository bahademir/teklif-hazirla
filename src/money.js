// Tutarlar tamsayı kuruş olarak tutulur; ondalıklı sayı hataları birikmez.

const MAX_KURUS = 99_999_999_999;

// "1.250,50", "1250,50", "1250.50" ve "1.250" kabul edilir. Geçersizse null döner.
export function parseAmount(text) {
  const value = String(text ?? '').trim();
  let normalized;

  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(value)) {
    // Türkçe yazım: nokta binlik, virgül ondalık
    normalized = value.replaceAll('.', '').replace(',', '.');
  } else if (/^\d+\.\d{1,2}$/.test(value)) {
    normalized = value;
  } else {
    return null;
  }

  const [whole, fraction = ''] = normalized.split('.');
  const kurus = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return kurus <= MAX_KURUS ? kurus : null;
}

export function formatMoney(kurus, currency = 'TL') {
  const code = currency === 'TL' ? 'TRY' : currency;
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: code }).format(kurus / 100);
}
