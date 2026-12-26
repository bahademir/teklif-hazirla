// Arayüz: formu modele, modeli kâğıda bağlar.
import { formatMoney, parseAmount } from './money.js';
import * as q from './quote.js';
import { loadState, saveState } from './storage.js';

const PAPER_WIDTH = 794; // 96 dpi'da A4 genişliği

const $ = (selector) => document.querySelector(selector);
const form = $('#quote-form');

// Depolama tamamen kapalıysa window.localStorage erişimi bile hata verir
let storage = null;
try {
  storage = window.localStorage;
} catch {
  // Kayıt olmadan çalışmaya devam edilir
}

const state = loadState(storage);
let quote;
let deleted = null; // geri alma için: { quote, index, placeholderId }
let showErrors = false;

// Metinler her zaman textContent olarak eklenir, HTML olarak yorumlanmaz
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function today() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function formatDate(isoDate) {
  return isoDate ? isoDate.split('-').reverse().join('.') : '';
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function nextNumber() {
  return q.nextQuoteNumber(state.quotes.map((item) => item.number), today().slice(0, 4));
}

function newQuote() {
  const created = q.createQuote({ id: newId(), number: nextNumber(), date: today() });
  // Gönderen bilgisi her teklifte yeniden yazılmasın
  if (quote && !quote.isSample) created.sender = { ...quote.sender };
  return created;
}

function sampleQuote() {
  return {
    ...q.createQuote({ id: newId(), number: nextNumber(), date: today() }),
    isSample: true,
    sender: { name: 'Örnek Gönderen', email: 'gonderen@example.com', phone: '0500 000 00 00' },
    customer: { name: 'Örnek Müşteri Ltd. Şti.', email: 'musteri@example.com', address: 'Örnek adres, Karabük' },
    items: [
      { description: 'Web sitesi tasarımı', quantity: '1', unit: 'adet', price: '12.000', vat: 20 },
      { description: 'Video kurgu', quantity: '6', unit: 'saat', price: '750', vat: 20 },
      { description: 'Sosyal medya yönetimi', quantity: '2', unit: 'ay', price: '4.500', vat: 10 },
    ],
    discount: { type: 'percent', value: '5' },
    note: 'Bu bir örnek tekliftir. Ödemenin yarısı başlangıçta, kalanı teslimde alınır.',
  };
}

function save() {
  state.activeId = quote.id;
  $('#save-warning').hidden = saveState(storage, state);
}

function openQuote(next) {
  quote = next;
  showErrors = false;
  if (!state.quotes.includes(quote)) state.quotes.push(quote);
  fillForm();
  update();
}

// Boş teklif açıkken yenisi eklenmez, onun yerine geçilir
function replaceBlank(next) {
  if (quote && q.isBlankQuote(quote)) {
    next.number = quote.number; // boş teklifin numarası boşa gitmesin
    state.quotes.splice(state.quotes.indexOf(quote), 1, next);
  }
  openQuote(next);
}

/* Form */

const getPath = (object, path) => path.split('.').reduce((value, key) => value[key], object);

function setPath(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const parent = keys.reduce((target, key) => target[key], object);
  parent[last] = value;
}

function fillForm() {
  renderItems();
  for (const field of form.querySelectorAll('[data-field]')) {
    field.value = getPath(quote, field.dataset.field);
  }
  $('#logo-error').textContent = '';
  $('#logo').value = '';
}

function renderItems() {
  const rows = quote.items.map((item, i) => {
    const row = $('#item-template').content.firstElementChild.cloneNode(true);
    row.querySelector('legend').textContent = `Satır ${i + 1}`;
    for (const field of row.querySelectorAll('[data-item]')) {
      field.dataset.field = `items.${i}.${field.dataset.item}`;
      field.value = item[field.dataset.item];
    }
    for (const button of row.querySelectorAll('[data-action]')) {
      button.dataset.index = i;
      button.setAttribute('aria-label', `${i + 1}. satır: ${button.textContent}`);
    }
    row.querySelector('[data-action="up"]').disabled = i === 0;
    row.querySelector('[data-action="down"]').disabled = i === quote.items.length - 1;
    row.querySelector('[data-action="remove"]').disabled = quote.items.length === 1;
    return row;
  });
  $('#items').replaceChildren(...rows);
}

function handleItemAction(action, index) {
  const { items } = quote;
  let target = index;
  if (action === 'remove') {
    items.splice(index, 1);
    target = Math.min(index, items.length - 1);
  } else {
    target = index + (action === 'up' ? -1 : 1);
    [items[index], items[target]] = [items[target], items[index]];
  }
  renderItems();
  update();

  // Liste yeniden çizildiği için odak geri verilir
  const button = $(`[data-action="${action}"][data-index="${target}"]`);
  if (action !== 'remove' && !button.disabled) button.focus();
  else $(`[data-field="items.${target}.description"]`).focus();
}

function renderErrors() {
  const errors = showErrors ? q.validateQuote(quote) : {};
  for (const field of form.querySelectorAll('[data-field]')) {
    const message = errors[field.dataset.field];
    const label = field.closest('label');
    label.querySelector('.error')?.remove();
    field.toggleAttribute('aria-invalid', Boolean(message));
    if (message) label.append(el('span', { className: 'error', textContent: message }));
  }
  return errors;
}

/* Kâğıt */

function renderParty(target, name, lines) {
  target.replaceChildren(
    el('strong', { textContent: name }),
    ...lines.filter(Boolean).map((line) => el('span', { textContent: line })),
  );
}

function renderPreview() {
  const totals = q.calculateQuote(quote);
  const money = (kurus) => formatMoney(kurus, quote.currency);
  const { sender, customer } = quote;

  const logo = $('#p-logo');
  logo.hidden = !state.logo;
  if (state.logo) logo.src = state.logo;

  renderParty($('#p-sender'), sender.name || 'Adınız', [sender.email, sender.phone]);
  renderParty($('#p-customer'), customer.name || 'Müşteri adı', [customer.email, customer.address]);
  $('#p-number').textContent = quote.number;
  $('#p-date').textContent = formatDate(quote.date);

  const days = Number.parseInt(quote.validDays, 10);
  const until = days > 0 ? q.addDays(quote.date, days) : null;
  $('#p-valid').textContent = until ? `${days} gün (${formatDate(until)} tarihine kadar)` : '';
  $('#p-valid-row').hidden = !until;

  const rows = quote.items.flatMap((item, i) => {
    if (q.isEmptyItem(item)) return [];
    const price = parseAmount(item.price);
    return el(
      'tr',
      {},
      el('td', { textContent: item.description }),
      el('td', { className: 'num', textContent: `${item.quantity} ${item.unit}` }),
      el('td', { className: 'num', textContent: price === null ? '' : money(price) }),
      el('td', { className: 'num', textContent: `%${item.vat}` }),
      el('td', { className: 'num', textContent: money(totals.lineTotals[i]) }),
    );
  });
  if (rows.length === 0) {
    const hint = 'Henüz satır yok. Formdan açıklama ve birim fiyat girin ya da "Örnekle dene" düğmesine basın.';
    rows.push(el('tr', { className: 'empty' }, el('td', { colSpan: 5, textContent: hint })));
  }
  $('#p-items').replaceChildren(...rows);

  const summary = [['Ara toplam', money(totals.subtotal)]];
  if (totals.discount > 0) {
    summary.push(['İndirim', `-${money(totals.discount)}`]);
    summary.push(['İndirimli toplam', money(totals.netTotal)]);
  }
  for (const row of totals.vatRows) {
    summary.push([`KDV %${row.rate} (matrah ${money(row.base)})`, money(row.vat)]);
  }
  summary.push(['Genel toplam', money(totals.grandTotal)]);
  $('#p-totals').replaceChildren(
    ...summary.map(([label, value]) =>
      el('div', {}, el('dt', { textContent: label }), el('dd', { textContent: value })),
    ),
  );

  $('#p-note').textContent = quote.note;
  $('#discount-warning').hidden = !totals.discountCapped;
}

/* Kayıtlı teklifler */

function renderList() {
  $('#list-count').textContent = state.quotes.length;
  const rows = state.quotes.toReversed().map((item) => {
    const name = item.customer.name.trim() || 'Müşteri adı yok';
    const total = formatMoney(q.calculateQuote(item).grandTotal, item.currency);
    const button = (action, text) => {
      const node = el('button', { type: 'button', textContent: text });
      node.dataset.list = action;
      node.dataset.id = item.id;
      node.setAttribute('aria-label', `${item.number}: ${text}`);
      return node;
    };
    const open = button('open', 'Aç');
    if (item === quote) open.setAttribute('aria-current', 'true');
    return el(
      'li',
      {},
      el('span', { textContent: `${item.number}, ${name}, ${total}` }),
      open,
      button('copy', 'Çoğalt'),
      button('delete', 'Sil'),
    );
  });
  $('#quote-list').replaceChildren(...rows);
}

function handleListAction(action, id) {
  const index = state.quotes.findIndex((item) => item.id === id);
  const target = state.quotes[index];

  if (action === 'open') {
    openQuote(target);
  } else if (action === 'copy') {
    openQuote({ ...structuredClone(target), id: newId(), number: nextNumber(), date: today() });
  } else {
    state.quotes.splice(index, 1);
    deleted = { quote: target, index, placeholderId: '' };
    if (state.quotes.length === 0) {
      const placeholder = newQuote();
      deleted.placeholderId = placeholder.id;
      openQuote(placeholder);
    } else if (target === quote) {
      openQuote(state.quotes[Math.max(index - 1, 0)]);
    } else {
      update();
    }
    $('#undo-text').textContent = `${target.number} silindi.`;
    $('#undo').hidden = false;
    $('#undo-button').focus();
  }
}

function undoDelete() {
  if (!deleted) return;
  const placeholder = state.quotes.find((item) => item.id === deleted.placeholderId);
  if (placeholder && q.isBlankQuote(placeholder)) {
    state.quotes.splice(state.quotes.indexOf(placeholder), 1);
  }
  state.quotes.splice(deleted.index, 0, deleted.quote);
  openQuote(deleted.quote);
  deleted = null;
  $('#undo').hidden = true;
}

function update() {
  renderPreview();
  renderErrors();
  renderList();
  $('#intro').hidden = !q.isBlankQuote(quote);
  $('#logo-remove').hidden = !state.logo;
  save();
}

/* Görünüm */

function showTab(name) {
  document.body.dataset.tab = name;
  for (const button of document.querySelectorAll('[data-tab-button]')) {
    button.setAttribute('aria-pressed', String(button.dataset.tabButton === name));
  }
  fitPaper();
}

// A4 kâğıdı ekrandaki alana sığacak kadar küçültülür
function fitPaper() {
  const desk = $('#desk');
  const style = getComputedStyle(desk);
  const width = desk.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  if (width > 0) $('#paper').style.zoom = Math.min(1, width / PAPER_WIDTH);
}

function printQuote() {
  showErrors = true;
  const errors = renderErrors();
  if (Object.keys(errors).length === 0) {
    window.print();
    return;
  }
  showTab('edit');
  form.querySelector('[aria-invalid]')?.focus();
}

/* Olaylar */

form.addEventListener('submit', (event) => event.preventDefault());

form.addEventListener('input', (event) => {
  const { field } = event.target.dataset;
  if (!field) return;
  const value = field.endsWith('.vat') ? Number(event.target.value) : event.target.value;
  setPath(quote, field, value);
  update();
});

form.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button?.dataset.action) handleItemAction(button.dataset.action, Number(button.dataset.index));
  if (button?.dataset.list) handleListAction(button.dataset.list, button.dataset.id);
});

$('#add-item').addEventListener('click', () => {
  quote.items.push(q.createItem());
  renderItems();
  update();
  $(`[data-field="items.${quote.items.length - 1}.description"]`).focus();
});

$('#logo').addEventListener('change', (event) => {
  const [file] = event.target.files;
  if (!file) return;
  const error = q.checkLogoFile(file);
  $('#logo-error').textContent = error;
  if (error) {
    event.target.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    state.logo = reader.result;
    update();
  };
  reader.onerror = () => {
    $('#logo-error').textContent = 'Dosya okunamadı.';
  };
  reader.readAsDataURL(file);
});

$('#logo-remove').addEventListener('click', () => {
  state.logo = '';
  $('#logo').value = '';
  update();
});

$('#new-quote').addEventListener('click', () => {
  replaceBlank(newQuote());
  showTab('edit');
});
$('#try-sample').addEventListener('click', () => replaceBlank(sampleQuote()));
$('#undo-button').addEventListener('click', undoDelete);
$('#print').addEventListener('click', printQuote);

for (const button of document.querySelectorAll('[data-tab-button]')) {
  button.addEventListener('click', () => showTab(button.dataset.tabButton));
}

new ResizeObserver(fitPaper).observe($('#desk'));

openQuote(state.quotes.find((item) => item.id === state.activeId) ?? state.quotes.at(-1) ?? newQuote());
