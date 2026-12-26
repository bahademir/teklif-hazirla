import test from 'node:test';
import assert from 'node:assert/strict';
import { loadState, saveState } from '../src/storage.js';

function memoryStorage(initial) {
  const data = new Map(initial ? [['teklif-hazirla', initial]] : []);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

const empty = { quotes: [], activeId: '', logo: '' };

test('bozuk kayıt boş duruma döner ve yedeklenir', () => {
  for (const text of ['{yarım', 'null', '{"quotes":5}']) {
    const storage = memoryStorage(text);
    assert.deepEqual(loadState(storage), empty);
    assert.equal(storage.getItem('teklif-hazirla.bozuk'), text);
  }
});

test('eksik ya da yanlış türde alanlar varsayılana döner', () => {
  const stored = { quotes: [null, { id: 'a', currency: 'XXX', items: [{ vat: 99, price: 5 }] }], logo: 'javascript:1' };
  const state = loadState(memoryStorage(JSON.stringify(stored)));
  assert.equal(state.quotes.length, 1);
  assert.equal(state.quotes[0].currency, 'TL');
  assert.equal(state.quotes[0].items[0].vat, 20);
  assert.equal(state.quotes[0].items[0].price, '');
  assert.equal(state.logo, '');
});

test('kaydedilen durum geri okunur, depolama yoksa hata fırlatmaz', () => {
  const storage = memoryStorage();
  const state = { ...empty, activeId: 'a' };
  assert.equal(saveState(storage, state), true);
  assert.deepEqual(loadState(storage), state);
  assert.equal(saveState(null, state), false);
  assert.deepEqual(loadState(null), empty);
});
