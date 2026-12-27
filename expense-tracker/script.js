'use strict';
var APP_VERSION = '1.0';
var STORAGE_KEY = 'seenu-expense-tracker-v1';

var CATEGORIES = [
  'Groceries & Purchases', 'Bills & Utilities', 'Food & Dining',
  'Transport & EV', 'Medical', 'Family & Kids', 'Shopping',
  'Subscriptions', 'Travel', 'Other'
];
/* Home chart groups */
var CHART_GROUPS = [
  ['Groceries', ['Groceries & Purchases']],
  ['Bills', ['Bills & Utilities']],
  ['Food', ['Food & Dining']],
  ['Transport/EV', ['Transport & EV']],
  ['Medical', ['Medical']],
  ['Family', ['Family & Kids']],
  ['Shopping', ['Shopping']],
  ['Other', ['Subscriptions', 'Travel', 'Other']]
];

function seedData() {
  return [
    { id: 'seed-1', type: 'expense', date: '2026-12-11', category: 'Bills & Utilities',
      description: 'Tata AIA premium', amount: 3223, payment: 'Bank transfer', paid: true, seed: true },
    { id: 'seed-2', type: 'expense', date: '2026-12-16', category: 'Bills & Utilities',
      description: 'MyGate maintenance', amount: 3500, payment: 'UPI', paid: true, seed: true },
    { id: 'seed-3', type: 'purchase', date: '2026-12-27', category: 'Groceries & Purchases',
      description: 'Pothys Retail Kancheepuram', amount: 1501, payment: 'UPI', paid: true, seed: true,
      breakdown: { Vegetables: 624.61, Fruits: 560.43, 'Personal care': 181.30, Snacks: 134.40 } },
    { id: 'seed-4', type: 'expense', date: '2026-12-28', category: 'Bills & Utilities',
      description: 'Airtel Black', amount: 2767.10, payment: 'UPI', paid: false, seed: true }
  ];
}

var memoryFallback = null;
function loadEntries() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      var seed = seedData();
      saveEntries(seed);
      return seed;
    }
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    if (memoryFallback === null) memoryFallback = seedData();
    return memoryFallback;
  }
}
function saveEntries(entries) {
  memoryFallback = entries;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); } catch (e) { /* phone storage unavailable */ }
}

var entries = loadEntries();
var editingId = null;

function inr(n) {
  var v = Math.round((Number(n) || 0) * 100) / 100;
  var opts = Number.isInteger(v)
    ? { maximumFractionDigits: 0 }
    : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return '₹' + v.toLocaleString('en-IN', opts);
}
function todayStr(d) {
  d = d || new Date();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}
function monthOf(dateStr) { return String(dateStr || '').slice(0, 7); }
function monthLabel(ym) {
  var parts = ym.split('-');
  var names = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return names[Number(parts[1]) - 1] + ' ' + parts[0];
}
function prettyDate(dateStr) {
  var p = String(dateStr).split('-');
  if (p.length !== 3) return dateStr;
  var names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return Number(p[2]) + ' ' + names[Number(p[1]) - 1] + ' ' + p[0];
}
function sum(list) { return list.reduce(function (a, e) { return a + (Number(e.amount) || 0); }, 0); }
function paidInMonth(ym) { return entries.filter(function (e) { return e.paid && monthOf(e.date) === ym; }); }
function dueEntries() { return entries.filter(function (e) { return !e.paid; }); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function $(id) { return document.getElementById(id); }
function toast(msg) {
  var t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  setTimeout(function () { t.classList.add('hidden'); }, 2400);
}

function entryHtml(e, withActions) {
  var badges = e.paid ? '<span class="badge">Paid</span>' : '<span class="badge due">Due</span>';
  if (e.seed) badges += ' <span class="badge seed">Starting data</span>';
  var breakdown = '';
  if (e.breakdown) {
    var parts = Object.keys(e.breakdown).filter(function (k) { return Number(e.breakdown[k]) > 0; })
      .map(function (k) { return esc(k) + ' ' + inr(e.breakdown[k]); });
    if (parts.length) breakdown = '<div class="entry-meta">' + parts.join(' · ') + '</div>';
  }
  var actions = withActions
    ? '<div class="entry-actions"><button data-edit="' + e.id + '">Edit</button>' +
      '<button class="del" data-del="' + e.id + '">Delete</button></div>'
    : '';
  return '<div class="entry"><div class="entry-main">' +
    '<div class="entry-desc">' + esc(e.description) + '</div>' +
    '<div class="entry-meta">' + prettyDate(e.date) + ' · ' + esc(e.category) + ' · ' + esc(e.payment || '') + '</div>' +
    breakdown + actions +
    '</div><div class="entry-amt">' + inr(e.amount) + '<div>' + badges + '</div></div></div>';
}

function chartHtml(ym) {
  var paid = paidInMonth(ym);
  var rows = CHART_GROUPS.map(function (g) {
    var total = sum(paid.filter(function (e) { return g[1].indexOf(e.category) >= 0; }));
    return { label: g[0], total: total };
  });
  var max = Math.max.apply(null, rows.map(function (r) { return r.total; }).concat([1]));
  return rows.map(function (r) {
    var pct = Math.round(r.total / max * 100);
    return '<div class="bar-row"><div>' + r.label + '</div>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="bar-amt">' + inr(r.total) + '</div></div>';
  }).join('');
}

function renderHome() {
  var now = new Date();
  var ym = monthOf(todayStr(now));
  $('headerMonth').textContent = monthLabel(ym);
  var paid = paidInMonth(ym);
  $('monthTotal').textContent = inr(sum(paid));
  $('monthCount').textContent = paid.length + (paid.length === 1 ? ' paid entry' : ' paid entries') + ' in ' + monthLabel(ym);
  var today = todayStr(now);
  $('todayTotal').textContent = inr(sum(entries.filter(function (e) { return e.paid && e.date === today; })));
  var due = dueEntries();
  $('dueTotal').textContent = inr(sum(due));
  $('dueCount').textContent = due.length ? due.length + (due.length === 1 ? ' bill due' : ' bills due') : 'No due bills';
  $('categoryChart').innerHTML = chartHtml(ym);
  $('dueCard').style.display = due.length ? '' : 'none';
  $('dueList').innerHTML = due.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    .map(function (e) { return entryHtml(e, false); }).join('');
}

function renderHistory() {
  var q = ($('searchBox').value || '').toLowerCase().trim();
  var list = entries.slice().sort(function (a, b) {
    return a.date === b.date ? (a.id < b.id ? 1 : -1) : (a.date < b.date ? 1 : -1);
  }).filter(function (e) {
    if (!q) return true;
    var hay = (e.description + ' ' + e.category + ' ' + e.date + ' ' + (e.payment || '')).toLowerCase();
    return hay.indexOf(q) >= 0;
  });
  $('historyList').innerHTML = list.length
    ? list.map(function (e) { return entryHtml(e, true); }).join('')
    : '<div class="empty">No entries found.</div>';
}

function renderReport() {
  var ym = $('reportMonth').value || monthOf(todayStr());
  var paid = paidInMonth(ym);
  var due = entries.filter(function (e) { return !e.paid && monthOf(e.date) === ym; });
  $('reportTotal').textContent = inr(sum(paid));
  $('reportSub').textContent = monthLabel(ym) + ' · ' + paid.length + ' paid entries' +
    (due.length ? ' · Due ' + inr(sum(due)) : '');
  $('reportCategories').innerHTML = chartHtml(ym);
  var months = {};
  entries.forEach(function (e) {
    var m = monthOf(e.date);
    if (!months[m]) months[m] = { paid: 0, due: 0 };
    if (e.paid) months[m].paid += Number(e.amount) || 0; else months[m].due += Number(e.amount) || 0;
  });
  var keys = Object.keys(months).sort().reverse();
  $('allMonths').innerHTML = keys.length ? keys.map(function (m) {
    return '<div class="month-row"><div>' + monthLabel(m) +
      (months[m].due ? '<div class="entry-meta">Due ' + inr(months[m].due) + '</div>' : '') +
      '</div><strong>' + inr(months[m].paid) + '</strong></div>';
  }).join('') : '<div class="empty">No entries yet.</div>';
}

function renderAll() { renderHome(); renderHistory(); renderReport(); }

function showScreen(name) {
  document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
  $('screen-' + name).classList.add('active');
  document.querySelectorAll('.bottom-nav button').forEach(function (b) {
    b.classList.toggle('active', b.dataset.screen === name);
  });
  window.scrollTo(0, 0);
}

function resetExpenseForm() {
  editingId = null;
  $('expenseForm').reset();
  $('expDate').value = todayStr();
  $('expenseFormTitle').textContent = 'Add Expense';
  $('expSaveBtn').textContent = 'Save Expense';
  $('expCancelBtn').classList.add('hidden');
}
function resetPurchaseForm() {
  editingId = null;
  $('purchaseForm').reset();
  $('purDate').value = todayStr();
  $('purSumHint').textContent = '';
  $('purchaseFormTitle').textContent = 'Add Purchase';
  $('purSaveBtn').textContent = 'Save Purchase';
  $('purCancelBtn').classList.add('hidden');
}

function upsert(entry) {
  if (editingId) {
    var i = entries.findIndex(function (e) { return e.id === editingId; });
    if (i >= 0) { entry.id = editingId; entry.seed = entries[i].seed; entries[i] = entry; }
  } else {
    entry.id = 'e' + Date.now() + Math.floor(Math.random() * 1000);
    entries.push(entry);
  }
  saveEntries(entries);
  renderAll();
}

function purchasePartsSum() {
  var total = 0;
  document.querySelectorAll('.pur-part').forEach(function (input) {
    total += Number(input.value) || 0;
  });
  return Math.round(total * 100) / 100;
}
function updatePurchaseHint() {
  var parts = purchasePartsSum();
  var total = Number($('purTotal').value) || 0;
  if (parts > 0 && total === 0) {
    $('purTotal').value = parts;
    total = parts;
  }
  $('purSumHint').textContent = parts > 0
    ? 'Category amounts total: ' + inr(parts) +
      (Math.abs(parts - total) > 0.5 ? ' · Bill total is ' + inr(total) + ' (difference kept as entered)' : '')
    : '';
}

function buildCsv() {
  var head = ['Date', 'Type', 'Category', 'Description / Store', 'Amount (INR)', 'Payment', 'Paid?',
    'Vegetables', 'Fruits', 'Groceries', 'Snacks', 'Personal care', 'Other'];
  function cell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  var rows = entries.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (e) {
    var b = e.breakdown || {};
    return [e.date, e.type, e.category, e.description, e.amount, e.payment || '', e.paid ? 'Yes' : 'No',
      b.Vegetables || '', b.Fruits || '', b.Groceries || '', b.Snacks || '', b['Personal care'] || '', b.Other || '']
      .map(cell).join(',');
  });
  return '﻿' + [head.map(cell).join(',')].concat(rows).join('\r\n');
}

function exportCsv() {
  var csv = buildCsv();
  var name = 'Seenu-Expense-Tracker-' + todayStr() + '.csv';
  var file = null;
  try { file = new File([csv], name, { type: 'text/csv' }); } catch (e) { file = null; }
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Seenu Expense Tracker CSV' })
      .then(function () { toast('CSV shared'); })
      .catch(function () { /* user cancelled */ });
    return;
  }
  var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  toast('CSV downloaded — save it in Google Drive');
}

function init() {
  var sel = $('expCategory');
  CATEGORIES.forEach(function (c) {
    var o = document.createElement('option');
    o.textContent = c;
    sel.appendChild(o);
  });
  resetExpenseForm();
  resetPurchaseForm();
  $('reportMonth').value = monthOf(todayStr());

  document.querySelectorAll('.bottom-nav button').forEach(function (b) {
    b.addEventListener('click', function () { showScreen(b.dataset.screen); });
  });

  $('expenseForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var amount = Number($('expAmount').value);
    if (!(amount > 0)) { toast('Enter amount'); return; }
    upsert({
      type: 'expense', date: $('expDate').value, category: $('expCategory').value,
      description: $('expDesc').value.trim(), amount: amount,
      payment: $('expPayment').value, paid: $('expPaid').value === 'yes'
    });
    resetExpenseForm();
    toast('Expense saved');
    showScreen('home');
  });
  $('expCancelBtn').addEventListener('click', resetExpenseForm);

  document.querySelectorAll('.pur-part').forEach(function (input) {
    input.addEventListener('input', updatePurchaseHint);
  });
  $('purTotal').addEventListener('input', updatePurchaseHint);

  $('purchaseForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var total = Number($('purTotal').value);
    if (!(total > 0)) { toast('Enter total amount'); return; }
    var breakdown = {};
    document.querySelectorAll('.pur-part').forEach(function (input) {
      var v = Number(input.value) || 0;
      if (v > 0) breakdown[input.dataset.key] = v;
    });
    upsert({
      type: 'purchase', date: $('purDate').value, category: 'Groceries & Purchases',
      description: $('purStore').value.trim(), amount: total,
      payment: $('purPayment').value, paid: $('purPaid').value === 'yes',
      breakdown: breakdown
    });
    resetPurchaseForm();
    toast('Purchase saved');
    showScreen('home');
  });
  $('purCancelBtn').addEventListener('click', resetPurchaseForm);

  $('searchBox').addEventListener('input', renderHistory);
  $('historyList').addEventListener('click', function (ev) {
    var editId = ev.target.dataset && ev.target.dataset.edit;
    var delId = ev.target.dataset && ev.target.dataset.del;
    if (delId) {
      var target = entries.find(function (e) { return e.id === delId; });
      if (target && confirm('Delete "' + target.description + '" ' + inr(target.amount) + '?')) {
        entries = entries.filter(function (e) { return e.id !== delId; });
        saveEntries(entries);
        renderAll();
        toast('Deleted');
      }
    }
    if (editId) {
      var e = entries.find(function (x) { return x.id === editId; });
      if (!e) return;
      editingId = e.id;
      if (e.type === 'purchase') {
        $('purStore').value = e.description;
        $('purDate').value = e.date;
        $('purTotal').value = e.amount;
        $('purPayment').value = e.payment || 'UPI';
        $('purPaid').value = e.paid ? 'yes' : 'no';
        document.querySelectorAll('.pur-part').forEach(function (input) {
          input.value = (e.breakdown && e.breakdown[input.dataset.key]) || '';
        });
        updatePurchaseHint();
        $('purchaseFormTitle').textContent = 'Edit Purchase';
        $('purSaveBtn').textContent = 'Save Changes';
        $('purCancelBtn').classList.remove('hidden');
        showScreen('purchase');
      } else {
        $('expAmount').value = e.amount;
        $('expCategory').value = e.category;
        $('expDate').value = e.date;
        $('expDesc').value = e.description;
        $('expPayment').value = e.payment || 'UPI';
        $('expPaid').value = e.paid ? 'yes' : 'no';
        $('expenseFormTitle').textContent = 'Edit Expense';
        $('expSaveBtn').textContent = 'Save Changes';
        $('expCancelBtn').classList.remove('hidden');
        showScreen('add');
      }
    }
  });

  $('reportMonth').addEventListener('change', renderReport);
  $('exportBtn').addEventListener('click', exportCsv);

  renderAll();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
  }
}

document.addEventListener('DOMContentLoaded', init);

/* Exposed for headless tests */
window.__expenseTracker = {
  version: APP_VERSION,
  getEntries: function () { return entries; },
  setEntries: function (list) { entries = list; saveEntries(entries); renderAll(); },
  paidInMonth: paidInMonth, dueEntries: dueEntries, sum: sum,
  buildCsv: buildCsv, inr: inr, seedData: seedData
};
