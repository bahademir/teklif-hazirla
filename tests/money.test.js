import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, parseAmount } from '../src/money.js';

test('Türkçe ve noktalı yazım kuruşa çevrilir', () => {
  assert.equal(parseAmount('1.250,50'), 125050);
  assert.equal(parseAmount('1250.50'), 125050);
  assert.equal(parseAmount('1250,5'), 125050);
  assert.equal(parseAmount(' 1.250 '), 125000);
  assert.equal(parseAmount('1.000.000'), 100000000);
  assert.equal(parseAmount('0'), 0);
});

test('ondalık hatası olmadan okunur', () => {
  assert.equal(parseAmount('0,29'), 29);
  assert.equal(parseAmount('1,15'), 115);
});

test('geçersiz girdi null döner', () => {
  for (const text of ['', 'abc', '-5', '1,250.50', '12,345', '1.25.0', '1..5', '12 TL', ',5', null]) {
    assert.equal(parseAmount(text), null, `girdi: ${text}`);
  }
  assert.equal(parseAmount('9'.repeat(20)), null);
});

test('para tr-TR biçiminde yazılır', () => {
  assert.match(formatMoney(125050, 'TL'), /1\.250,50/);
  assert.match(formatMoney(5, 'USD'), /0,05/);
});
