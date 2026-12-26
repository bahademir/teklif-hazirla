// localStorage okuma ve yazma. Bozuk veri uygulamayı durdurmaz.
import { CURRENCIES, UNITS, VAT_RATES, createItem, createQuote } from './quote.js';

const KEY = 'teklif-hazirla';
const LOGO_PATTERN = /^data:image\/(png|jpeg|webp);base64,/;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Varsayılan nesnedeki metin alanlarını, kayıtta metin varsa ondan alır
function pickStrings(defaults, raw) {
  const result = { ...defaults };
  if (!isObject(raw)) return result;
  for (const [key, value] of Object.entries(defaults)) {
    if (typeof value === 'string' && typeof raw[key] === 'string') result[key] = raw[key];
  }
  return result;
}

function normalizeItem(raw) {
  const item = pickStrings(createItem(), raw);
  if (!UNITS.includes(item.unit)) item.unit = UNITS[0];
  if (VAT_RATES.includes(raw?.vat)) item.vat = raw.vat;
  return item;
}

function normalizeQuote(raw) {
  const quote = pickStrings(createQuote({ id: '', number: '', date: '' }), raw);
  if (!CURRENCIES.includes(quote.currency)) quote.currency = CURRENCIES[0];
  quote.sender = pickStrings(quote.sender, raw.sender);
  quote.customer = pickStrings(quote.customer, raw.customer);
  quote.discount = pickStrings(quote.discount, raw.discount);
  if (quote.discount.type !== 'amount') quote.discount.type = 'percent';
  if (Array.isArray(raw.items) && raw.items.length > 0) quote.items = raw.items.map(normalizeItem);
  quote.isSample = raw.isSample === true;
  return quote;
}

export function loadState(storage) {
  const empty = { quotes: [], activeId: '', logo: '' };
  try {
    const text = storage.getItem(KEY);
    if (!text) return empty;
    try {
      const data = JSON.parse(text);
      return {
        quotes: data.quotes.filter((q) => isObject(q) && q.id).map(normalizeQuote),
        activeId: String(data.activeId ?? ''),
        logo: LOGO_PATTERN.test(data.logo) ? data.logo : '',
      };
    } catch {
      // Okunamayan kayıt üzerine yazılmadan önce kenara alınır
      storage.setItem(`${KEY}.bozuk`, text);
      return empty;
    }
  } catch {
    return empty;
  }
}

export function saveState(storage, state) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
