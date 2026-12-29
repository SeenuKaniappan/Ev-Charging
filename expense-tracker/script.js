'use strict';
var APP_VERSION = '1.3';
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
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); return true; }
  catch (e) { return false; }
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
    breakdown +
    (e.receiptThumb ? '<img class="entry-thumb" src="' + e.receiptThumb + '" alt="Receipt photo">' : '') +
    actions +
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
  pendingReceiptThumb = null;
  var prev = document.getElementById('receiptPreview');
  if (prev) { prev.classList.add('hidden'); prev.removeAttribute('src'); }
  var amt = document.getElementById('expAmount');
  if (amt) amt.classList.remove('highlight');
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
  if (!saveEntries(entries) && entry.receiptThumb) {
    delete entry.receiptThumb;
    saveEntries(entries);
    toast('Saved without receipt photo — phone storage full');
  }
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
    var existing = editingId ? entries.find(function (e) { return e.id === editingId; }) : null;
    upsert({
      type: 'expense', date: $('expDate').value, category: $('expCategory').value,
      description: $('expDesc').value.trim(), amount: amount,
      payment: $('expPayment').value, paid: $('expPaid').value === 'yes',
      receiptThumb: pendingReceiptThumb || (existing && existing.receiptThumb) || undefined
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

  initAutoFill();
  renderAll();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(function (reg) { if (reg.update) reg.update(); }).catch(function () { /* offline cache unavailable */ });
  }
}

document.addEventListener('DOMContentLoaded', init);


/* ---------- Voice + photo auto-fill (v1.2 iPhone fixes) ---------- */
var pendingReceiptThumb = null;
var recognition = null;

var CATEGORY_KEYWORDS = [
  ['Transport & EV', ['petrol','diesel','fuel','ev charging','charging','toll','parking','cab','taxi','auto fare','bus fare','train ticket']],
  ['Groceries & Purchases', ['grocery','groceries','vegetable','vegetables','fruits','milk','rice','provisions','supermarket','kirana']],
  ['Medical', ['medical','medicine','pharmacy','hospital','doctor','clinic','tablet','ointment','lab test']],
  ['Bills & Utilities', ['bill','electricity','eb bill','water bill','broadband','wifi','mobile recharge','recharge','maintenance','gas cylinder','rent','insurance premium','premium']],
  ['Food & Dining', ['food','restaurant','hotel food','biryani','breakfast','lunch','dinner','coffee','tea','snacks','swiggy','zomato','bakery']],
  ['Family & Kids', ['pampers','diaper','school','kids','baby','toys','tuition']],
  ['Shopping', ['shopping','purchase','clothes','dress','shirt','shoes','amazon','flipkart','pothys']],
  ['Subscriptions', ['subscription','netflix','spotify','youtube premium','prime']],
  ['Travel', ['travel','flight','hotel stay','trip','tour']]
];
function guessCategory(text) {
  var t = ' ' + String(text || '').toLowerCase() + ' ';
  for (var i = 0; i < CATEGORY_KEYWORDS.length; i++) {
    var words = CATEGORY_KEYWORDS[i][1];
    for (var j = 0; j < words.length; j++) {
      if (t.indexOf(words[j]) >= 0) return CATEGORY_KEYWORDS[i][0];
    }
  }
  return null;
}
function kolkataToday(offsetDays) {
  var parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  var y, m, d;
  parts.forEach(function (p) { if (p.type === 'year') y = +p.value; if (p.type === 'month') m = +p.value; if (p.type === 'day') d = +p.value; });
  var dt = new Date(Date.UTC(y, m - 1, d + (offsetDays || 0)));
  return dt.toISOString().slice(0, 10);
}
var NUM_WORDS = { zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90 };
function spokenNumber(text) {
  var tokens = String(text).toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
  var best = null, current = 0, seen = false;
  for (var i = 0; i < tokens.length; i++) {
    var w = tokens[i];
    if (w in NUM_WORDS) { current += NUM_WORDS[w]; seen = true; }
    else if (w === 'hundred') { current = (current || 1) * 100; seen = true; }
    else if (w === 'thousand') { current = (current || 1) * 1000; seen = true; }
    else if (w === 'lakh') { current = (current || 1) * 100000; seen = true; }
    else if (w === 'and' && seen) { /* continue */ }
    else { if (seen && current > 0 && (best === null)) best = current; current = 0; seen = false; }
  }
  if (seen && current > 0 && best === null) best = current;
  return best;
}
function parseAmountFromText(text) {
  var t = String(text || '');
  var m = t.match(/(?:₹|rs\.?|rupees?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
          t.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:₹|rs\.?|rupees?|inr)\b/i);
  if (m) return Number(m[1].replace(/,/g, ''));
  var nums = t.match(/\d[\d,]*(?:\.\d{1,2})?/g);
  if (nums && nums.length) {
    /* ignore date-like fragments handled by caller; first plausible number */
    for (var i = 0; i < nums.length; i++) {
      var v = Number(nums[i].replace(/,/g, ''));
      if (v > 0 && v < 10000000) return v;
    }
  }
  return spokenNumber(t);
}
function parseVoiceText(text) {
  var raw = String(text || '').trim();
  var lower = raw.toLowerCase();
  var date = kolkataToday(0);
  if (/\byesterday\b/.test(lower)) date = kolkataToday(-1);
  else if (/\btomorrow\b/.test(lower)) date = kolkataToday(1);
  var dm = lower.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/);
  if (dm) {
    var yr = dm[3].length === 2 ? 2000 + Number(dm[3]) : Number(dm[3]);
    date = yr + '-' + String(dm[2]).padStart(2, '0') + '-' + String(dm[1]).padStart(2, '0');
  }
  var amount = parseAmountFromText(dm ? raw.replace(dm[0], ' ') : raw);
  var desc = raw
    .replace(/(?:₹|rs\.?|rupees?|inr)?\s*[\d,]+(?:\.\d{1,2})?\s*(?:₹|rs\.?|rupees?|inr)?/i, ' ')
    .replace(/\b(add|expense|purchase|today|yesterday|tomorrow|paid|for|rupees?)\b/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  if (desc) desc = desc.charAt(0).toUpperCase() + desc.slice(1);
  return { amount: amount, category: guessCategory(raw), date: date, description: desc };
}
function amountsInLine(line) {
  var out = [], re = /(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)/gi, m;
  while ((m = re.exec(line)) !== null) {
    var v = Number(m[1].replace(/,/g, ''));
    if (v > 0 && v < 10000000) out.push(v);
  }
  return out;
}
function parseReceiptText(text) {
  var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
  var total = null;
  var totalRe = /(grand\s*total|total\s*(amount|payable|due)?|amount\s*(payable|due|paid)|net\s*(amount|payable|total)|balance\s*due)/i;
  lines.forEach(function (line) {
    if (totalRe.test(line) && !/sub\s*total/i.test(line)) {
      var vals = amountsInLine(line);
      if (vals.length) total = Math.max.apply(null, vals);
    }
  });
  if (total === null) {
    var all = [];
    lines.forEach(function (line) {
      if (/phone|mobile|gst|gstin|bill\s*no|invoice\s*no|date|time/i.test(line)) return;
      amountsInLine(line).forEach(function (v) { if (v >= 10) all.push(v); });
    });
    if (all.length) total = Math.max.apply(null, all);
  }
  var date = null;
  var full = lines.join(' ');
  var dm = full.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
  if (dm) {
    var yr = dm[3].length === 2 ? 2000 + Number(dm[3]) : Number(dm[3]);
    if (Number(dm[2]) >= 1 && Number(dm[2]) <= 12 && Number(dm[1]) >= 1 && Number(dm[1]) <= 31)
      date = yr + '-' + String(dm[2]).padStart(2, '0') + '-' + String(dm[1]).padStart(2, '0');
  }
  if (!date) {
    var months = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12 };
    var mm = full.match(/\b(\d{1,2})[\s\-](jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-](\d{2,4})\b/i);
    if (mm) {
      var y2 = mm[3].length === 2 ? 2000 + Number(mm[3]) : Number(mm[3]);
      date = y2 + '-' + String(months[mm[2].toLowerCase()]).padStart(2, '0') + '-' + String(mm[1]).padStart(2, '0');
    }
  }
  var shop = '';
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i];
    if (l.length < 3) continue;
    if (/total|amount|gst|phone|mobile|date|time|bill|invoice|cash|card|upi|thank|welcome/i.test(l)) continue;
    if (/^[\d\s\W]+$/.test(l)) continue;
    shop = l.replace(/\s+/g, ' ').slice(0, 60);
    break;
  }
  var items = lines.filter(function (l) {
    return l !== shop && /[a-z]/i.test(l) && !totalRe.test(l) &&
      !/gst|phone|mobile|date|time|thank|welcome|cash|upi|card/i.test(l);
  }).slice(0, 3).join(', ');
  var desc = shop || 'Receipt expense';
  if (items && items.toLowerCase().indexOf(shop.toLowerCase()) < 0) desc += ' — ' + items;
  return { amount: total, date: date, shop: shop, category: guessCategory(full),
           description: desc.slice(0, 140) };
}
function fillExpenseForm(parsed, sourceLabel) {
  if (parsed.amount) {
    $('expAmount').value = parsed.amount;
    $('expAmount').classList.add('highlight');
    setTimeout(function () { $('expAmount').classList.remove('highlight'); }, 4000);
  }
  if (parsed.category) $('expCategory').value = parsed.category;
  if (parsed.date) $('expDate').value = parsed.date;
  if (parsed.description) $('expDesc').value = parsed.description;
  toast(sourceLabel + ' filled — check amount, then Save');
  $('expAmount').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function applyVoiceText(autoSave) {
  var text = $('voiceText').value.trim();
  if (!text) { setStatus('voiceStatus', '⚠️ Box is empty. Tap box, tap 🎤 on iPhone keyboard, say “500 petrol today”, then Fill form.', true); return false; }
  var parsed = parseVoiceText(text);
  if (!parsed.amount) { setStatus('voiceStatus', '⚠️ Amount not found, nothing saved. Say/type amount first, like “500 petrol today”, then tap Fill again.', true); return false; }
  if (autoSave) return autoSaveVoiceEntry(parsed, text);
  setStatus('voiceStatus', '✅ Heard: “' + text + '” — form filled below. Check amount, then Save.');
  fillExpenseForm(parsed, 'Voice');
  return true;
}
/* Hold-release flow (Seenu): release = audio OFF, then update tracker directly. */
var lastAutoSavedId = null;
var undoTimer = null;
function setFabStatus(msg) {
  var el = $('fabStatus'); if (!el) return;
  if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
  el.textContent = msg;
  el.classList.remove('hidden');
}
function autoSaveVoiceEntry(parsed, rawText) {
  if (editingId) { /* never overwrite an entry being edited */
    setStatus('voiceStatus', '✅ Heard: “' + rawText + '” — form filled. You are editing an entry, so check and tap Save Changes.');
    fillExpenseForm(parsed, 'Voice');
    return true;
  }
  showScreen('add');
  $('voicePanel').classList.remove('hidden');
  fillExpenseForm(parsed, 'Voice');
  var entry = {
    type: 'expense', date: parsed.date || todayStr(),
    category: parsed.category || 'Other',
    description: parsed.description || 'Voice expense',
    amount: parsed.amount, payment: $('expPayment').value || 'UPI', paid: true
  };
  upsert(entry);
  lastAutoSavedId = entry.id;
  var msg = '✅ Audio off — tracker updated: ' + inr(entry.amount) + ' ' + entry.description +
    ' (' + entry.category + ')';
  setStatus('voiceStatus', msg + '. Wrong? Tap Undo, or Edit/Delete in History.');
  setFabStatus(''); /* confirmation lives in Undo bar so it never covers Undo */
  $('undoText').textContent = msg;
  $('undoBar').classList.remove('hidden');
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = setTimeout(function () {
    $('undoBar').classList.add('hidden');
    setFabStatus('');
  }, 10000);
  resetExpenseForm();
  showScreen('home');
  return true;
}
function speechCtor() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }
function isIOS() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function setStatus(id, msg, isError) {
  var el = $(id); if (!el) return;
  el.textContent = msg;
  el.classList.toggle('error', !!isError);
}
var IPHONE_VOICE_STEPS = 'iPhone way (works always): 1) Tap the box below. 2) Tap 🎤 mic on the iPhone keyboard. ' +
  '3) Say “500 petrol today”. 4) Tap “Fill form from text”.';
function setupVoiceUI() {
  var supported = !!speechCtor();
  if (!supported) {
    /* No dead Speak button on iPhone Safari/PWA: primary action is keyboard dictation. */
    ['homeSpeakBtn', 'speakBtn'].forEach(function (id) {
      var b = $(id); if (!b) return;
      b.innerHTML = '⌨️🎤<span>Type / dictate expense</span><small>iPhone keyboard mic</small>';
    });
    var again = $('speakAgainBtn'); if (again) again.classList.add('hidden');
    $('voiceSteps').textContent = IPHONE_VOICE_STEPS;
  } else {
    $('voiceSteps').textContent = 'Tap Speak and say amount + expense. If mic fails, ' + IPHONE_VOICE_STEPS;
  }
  return supported;
}
function voiceFallback(msg) {
  setStatus('voiceStatus', msg + ' ' + IPHONE_VOICE_STEPS, true);
  $('voiceSteps').textContent = IPHONE_VOICE_STEPS;
  setTimeout(function () { try { $('voiceText').focus(); } catch (e) {} }, 50);
}
function startVoice() {
  showScreen('add');
  $('voicePanel').classList.remove('hidden');
  var SR = speechCtor();
  if (!SR) {
    /* Focus inside the tap handler so iOS opens keyboard + its mic key. */
    setStatus('voiceStatus', '🎤 Use your iPhone keyboard mic — tap the box, tap 🎤 on keyboard, speak, then Fill form.');
    $('voiceSteps').textContent = IPHONE_VOICE_STEPS;
    try { $('voiceText').focus(); } catch (e) {}
    $('voicePanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  try {
    if (recognition) { try { recognition.abort(); } catch (e) {} }
    recognition = new SR();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    setStatus('voiceStatus', '🎤 Listening… say amount and expense, e.g. “500 petrol today”.');
    recognition.onresult = function (ev) {
      var transcript = '', finalText = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        transcript += ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript;
      }
      $('voiceText').value = transcript;
      if (transcript) setStatus('voiceStatus', '🎤 Heard: “' + transcript + '”');
      if (finalText) applyVoiceText();
    };
    recognition.onerror = function (ev) {
      var code = (ev && ev.error) || 'unknown';
      var plain = {
        'not-allowed': 'Microphone permission denied for this app/browser.',
        'service-not-allowed': 'Voice service not allowed in this browser (common in iPhone home-screen app).',
        'no-speech': 'No speech heard. Speak closer, or use keyboard mic.',
        'network': 'Voice service needs internet and it failed.',
        'audio-capture': 'Microphone not available.',
        'aborted': 'Listening stopped.'
      }[code] || ('Mic problem (' + code + ').');
      voiceFallback('⚠️ ' + plain);
    };
    recognition.onend = function () {
      if ($('voiceStatus').textContent.indexOf('Listening') >= 0)
        voiceFallback('⚠️ Listening ended without words.');
    };
    recognition.start(); /* synchronous, inside tap gesture — iOS requirement */
  } catch (e) {
    voiceFallback('⚠️ Voice could not start in this browser.');
  }
}
/* --- Receipt OCR: pinned Tesseract 5.1.1, explicit worker/core/lang paths --- */
var TESS_VERSION = '5.1.1';
var TESS_BASE = 'https://cdn.jsdelivr.net/npm/tesseract.js@' + TESS_VERSION + '/dist/';
var lastReceiptFile = null;
var ocrBusy = false;
function withTimeout(promise, ms, label) {
  return Promise.race([promise, new Promise(function (_, reject) {
    setTimeout(function () { reject(new Error(label + ' timed out — check internet, then tap Retry reading')); }, ms);
  })]);
}
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return withTimeout(new Promise(function (resolve, reject) {
    var s = document.createElement('script');
    s.src = TESS_BASE + 'tesseract.min.js';
    s.onload = function () { window.Tesseract ? resolve(window.Tesseract) : reject(new Error('OCR engine load failed')); };
    s.onerror = function () { reject(new Error('OCR engine could not download — check internet, then tap Retry reading')); };
    document.head.appendChild(s);
  }), 60000, 'OCR download');
}
function loadImageFromFile(file) {
  return new Promise(function (resolve, reject) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () { resolve({ img: img, url: url }); };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      reject(new Error('This photo format could not be opened here (HEIC?). Take a screenshot of the bill or choose a JPG/PNG photo, then Scan again'));
    };
    img.src = url;
  });
}
function scaledDataUrl(img, maxDim, quality) {
  var scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  var canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  var ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}
function makeThumbnail(file) {
  return loadImageFromFile(file).then(function (r) {
    var thumb = null;
    try { thumb = scaledDataUrl(r.img, 800, 0.7); } catch (e) {}
    URL.revokeObjectURL(r.url);
    return thumb;
  }).catch(function () { return null; });
}
function runOcr(imageDataUrl) {
  return loadTesseract().then(function (Tesseract) {
    var worker = null;
    var job = Tesseract.createWorker('eng', 1, {
      workerPath: TESS_BASE + 'worker.min.js',
      corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@' + TESS_VERSION,
      langPath: 'https://tessdata.projectnaptha.com/4.0.0_fast',
      gzip: true,
      logger: function (m) {
        if (!m || !m.status) return;
        var pct = typeof m.progress === 'number' ? Math.round(m.progress * 100) : null;
        var label = {
          'loading tesseract core': 'Loading reading engine',
          'initializing tesseract': 'Starting reading engine',
          'loading language traineddata': 'Downloading English reading data (first time only)',
          'initializing api': 'Preparing reader',
          'recognizing text': 'Reading photo'
        }[m.status] || m.status;
        if (pct !== null) {
          $('scanProgressWrap').classList.remove('hidden');
          $('scanProgress').style.width = Math.max(5, pct) + '%';
          setStatus('scanStatus', '📷 ' + label + '… ' + pct + '%');
        } else setStatus('scanStatus', '📷 ' + label + '…');
      },
      errorHandler: function (err) { console.warn('OCR worker error', err); }
    }).then(function (w) {
      worker = w;
      return worker.recognize(imageDataUrl);
    }).then(function (result) {
      var done = function () { return result; };
      return worker.terminate().then(done, done);
    }, function (err) {
      if (worker) return worker.terminate().then(function () { throw err; }, function () { throw err; });
      throw err;
    });
    return withTimeout(job, 150000, 'Photo reading');
  });
}
function handleReceiptFile(file) {
  if (!file || ocrBusy) return;
  lastReceiptFile = file;
  ocrBusy = true;
  showScreen('add');
  $('scanPanel').classList.remove('hidden');
  $('scanAgainBtn').classList.remove('hidden');
  $('retryScanBtn').classList.add('hidden');
  setStatus('scanStatus', '📷 Photo received (' + Math.max(1, Math.round(file.size / 1024)) + ' KB). Preparing smaller copy for reading…');
  $('scanProgressWrap').classList.remove('hidden');
  $('scanProgress').style.width = '5%';
  loadImageFromFile(file).then(function (r) {
    var preview = $('receiptPreview');
    preview.src = r.url;
    preview.classList.remove('hidden');
    try { pendingReceiptThumb = scaledDataUrl(r.img, 800, 0.7); } catch (e) { pendingReceiptThumb = null; }
    var ocrImage;
    try { ocrImage = scaledDataUrl(r.img, 1600, 0.85); } /* iOS memory: never OCR full 12MP photo */
    catch (e) { throw new Error('Photo too large for this phone memory — take photo again a little farther, then Scan again'); }
    setStatus('scanStatus', '📷 Photo ready. Reading bill on this phone… first time downloads reading engine, please wait.');
    return runOcr(ocrImage);
  }).then(function (result) {
    $('scanProgress').style.width = '100%';
    var text = result && result.data ? result.data.text : '';
    if (!text || !text.trim()) throw new Error('No text found in photo — clearer, straight, full-bill photo needed');
    var parsed = parseReceiptText(text);
    if (!parsed.amount) {
      setStatus('scanStatus', '⚠️ Photo read, but total amount not found. Type amount manually — photo is kept. Or Scan again with clearer photo.', true);
      $('retryScanBtn').classList.remove('hidden');
      if (parsed.description) $('expDesc').value = parsed.description;
      if (parsed.date) $('expDate').value = parsed.date;
      if (parsed.category) $('expCategory').value = parsed.category;
      return;
    }
    setStatus('scanStatus', '✅ Receipt read. Amount ₹' + parsed.amount + ' highlighted — verify it matches the bill, then Save.');
    fillExpenseForm(parsed, 'Receipt');
  }).catch(function (err) {
    $('scanProgress').style.width = '0%';
    setStatus('scanStatus', '⚠️ Could not read this photo: ' + ((err && err.message) || err) +
      '. Photo preview is kept — fill form manually, or tap Retry reading / Scan again.', true);
    $('retryScanBtn').classList.remove('hidden');
  }).then(function () { ocrBusy = false; });
}

/* --- v1.3 floating buttons: hold 🎤 to talk, release = audio off + update tracker --- */
var hold = null; /* {start, transcript, finalText, error, released, tapMode, finalized, rec} */
function vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {} }
function fabMicEl() { return $('fabMicBtn'); }
function setMicVisual(mode) {
  var b = fabMicEl(); if (!b) return;
  b.classList.toggle('listening', mode === 'listening');
  b.classList.toggle('dictate', mode === 'dictate');
  b.querySelector('span').textContent = mode === 'listening' ? 'Release' : 'Hold';
}
function openDictatePanel(reason) {
  showScreen('add');
  $('voicePanel').classList.remove('hidden');
  $('voiceSteps').textContent = IPHONE_VOICE_STEPS;
  setStatus('voiceStatus', reason);
  setFabStatus(reason);
  try { $('voiceText').focus(); } catch (e) {}
  $('voicePanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function finalizeHold() {
  if (!hold || hold.finalized) return;
  hold.finalized = true;
  var text = (hold.finalText || hold.transcript || '').trim();
  var err = hold.error;
  hold = null;
  setMicVisual('');
  if (err && !text) {
    openDictatePanel('⚠️ ' + err + ' Use iPhone keyboard mic: tap box, tap 🎤 on keyboard, speak, then Fill form.');
    return;
  }
  if (!text) {
    openDictatePanel('⚠️ Nothing heard, nothing saved. Hold 🎤 and speak, or tap box and use keyboard 🎤.');
    return;
  }
  $('voiceText').value = text;
  setFabStatus('🔇 Audio off — updating tracker…');
  var ok = applyVoiceText(true);
  if (!ok) {
    showScreen('add');
    $('voicePanel').classList.remove('hidden');
    setFabStatus('⚠️ Amount not clear, nothing saved. Correct the text, then Fill form.');
    try { $('voiceText').focus(); } catch (e) {}
  }
}
function startHoldRecognition() {
  var SR = speechCtor();
  var rec = new SR();
  rec.lang = 'en-IN';
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 1;
  hold.rec = rec;
  recognition = rec;
  rec.onresult = function (ev) {
    if (!hold) return;
    var interim = '', finals = '';
    for (var i = 0; i < ev.results.length; i++) {
      var t = ev.results[i][0].transcript;
      if (ev.results[i].isFinal) finals += t; else interim += t;
    }
    if (finals) hold.finalText = finals;
    hold.transcript = (finals + interim).trim();
    $('voiceText').value = hold.transcript;
    setFabStatus('🎤 Listening… release to update tracker' +
      (hold.transcript ? ' — “' + hold.transcript + '”' : ''));
  };
  rec.onerror = function (ev) {
    if (!hold) return;
    var code = (ev && ev.error) || 'unknown';
    if (code === 'aborted' && hold.released) return;
    hold.error = {
      'not-allowed': 'Microphone permission denied for this app/browser.',
      'service-not-allowed': 'Voice service not allowed in this browser.',
      'no-speech': 'No speech heard.',
      'network': 'Voice service needs internet and it failed.',
      'audio-capture': 'Microphone not available.'
    }[code] || ('Mic problem (' + code + ').');
    if (hold.released) finalizeHold();
  };
  rec.onend = function () {
    if (!hold) return;
    if (hold.released) { finalizeHold(); return; }
    if (!hold.error && hold.tapMode) return;
    if (!hold.error) { /* engine stopped early while still holding: restart once per end */
      try { rec.start(); } catch (e) { hold.error = 'Listening stopped early.'; }
    }
  };
  rec.start(); /* synchronous inside pointerdown gesture */
}
function micPointerDown(ev) {
  ev.preventDefault();
  var b = fabMicEl();
  try { b.setPointerCapture(ev.pointerId); } catch (e) {}
  if (hold && hold.tapMode) { /* second tap stops tap-to-talk and updates tracker */
    hold.released = true;
    setFabStatus('🔇 Audio off — updating tracker…');
    setMicVisual('');
    try { hold.rec.stop(); } catch (e) { finalizeHold(); }
    setTimeout(finalizeHold, 1200);
    return;
  }
  if (hold) return;
  hold = { start: Date.now(), transcript: '', finalText: '', error: null,
           released: false, tapMode: false, finalized: false, rec: null };
  vibrate(30);
  if (!speechCtor()) {
    /* iPhone Safari: hold cannot enable in-app audio. Never a dead button. */
    setMicVisual('dictate');
    openDictatePanel('🎤 Hold voice is not supported in iPhone browser — tap 🎤 on the iPhone keyboard and speak, then Fill form.');
    return;
  }
  setMicVisual('listening');
  setFabStatus('🎤 Listening… release to update tracker');
  showScreen('add');
  $('voicePanel').classList.remove('hidden');
  $('voiceText').value = '';
  setStatus('voiceStatus', '🎤 Listening… keep holding, speak, then release. Audio stops on release and tracker updates.');
  try { startHoldRecognition(); }
  catch (e) {
    hold.error = 'Voice could not start in this browser.';
    finalizeHold();
  }
}
function micPointerUp(ev) {
  ev.preventDefault();
  if (!hold) return;
  var heldMs = Date.now() - hold.start;
  if (!speechCtor()) {
    hold = null;
    setMicVisual('');
    return; /* dictate panel already open + focused from pointerdown */
  }
  if (heldMs < 350 && !hold.released) {
    /* Simple tap = tap-to-talk (same as Speak flow, tap again to stop+update) */
    hold.tapMode = true;
    setFabStatus('🎤 Listening… speak, then tap 🎤 again to stop and update tracker');
    setStatus('voiceStatus', '🎤 Listening… speak, then tap the round 🎤 again. Audio stops and tracker updates.');
    return;
  }
  if (hold.tapMode) return; /* release of the stopping tap */
  hold.released = true; /* release = audio OFF immediately */
  setMicVisual('');
  vibrate(20);
  setFabStatus('🔇 Audio off — updating tracker…');
  setStatus('voiceStatus', '🔇 Audio off — updating tracker…');
  try { hold.rec.stop(); } catch (e) { finalizeHold(); return; }
  setTimeout(finalizeHold, 1200); /* fallback if onend never fires */
}
function micPointerCancel(ev) {
  ev.preventDefault();
  if (!hold) return;
  if (!speechCtor()) { hold = null; setMicVisual(''); return; }
  if (hold.tapMode) return;
  hold.released = true;
  hold.error = hold.error || 'Hold cancelled — nothing saved automatically.';
  var text = (hold.finalText || hold.transcript || '').trim();
  setMicVisual('');
  try { hold.rec.abort(); } catch (e) {}
  if (text) { $('voiceText').value = text; }
  hold = null;
  openDictatePanel('⚠️ Hold cancelled. Nothing saved. Text kept in box — check it, then Fill form.');
}
function initFabButtons() {
  var mic = fabMicEl(), scan = $('fabScanBtn');
  if (!mic || !scan) return;
  mic.addEventListener('pointerdown', micPointerDown);
  mic.addEventListener('pointerup', micPointerUp);
  mic.addEventListener('pointercancel', micPointerCancel);
  mic.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
  mic.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
  mic.addEventListener('keydown', function (ev) {
    if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) micPointerDown(ev);
  });
  mic.addEventListener('keyup', function (ev) {
    if (ev.key === ' ' || ev.key === 'Enter') micPointerUp(ev);
  });
  scan.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
  scan.addEventListener('click', function () {
    showScreen('add');
    $('scanPanel').classList.remove('hidden');
    setStatus('scanStatus', '📷 Take a clear, straight photo of the full bill. Or cancel and tap Choose photo.');
    setFabStatus('📷 Opening camera…');
    setTimeout(function () { setFabStatus(''); }, 2500);
    $('receiptCamera').click(); /* inside tap gesture */
  });
  $('undoBtn').addEventListener('click', function () {
    if (!lastAutoSavedId) return;
    entries = entries.filter(function (e) { return e.id !== lastAutoSavedId; });
    lastAutoSavedId = null;
    saveEntries(entries);
    renderAll();
    $('undoBar').classList.add('hidden');
    setFabStatus('↩️ Undone — entry removed from tracker.');
    toast('Undone — entry removed');
    setTimeout(function () { setFabStatus(''); }, 3000);
  });
}

function initAutoFill() {
  initFabButtons();
  setupVoiceUI();
  $('speakBtn').addEventListener('click', startVoice);
  $('speakAgainBtn').addEventListener('click', startVoice);
  $('homeSpeakBtn').addEventListener('click', startVoice);
  $('voiceParseBtn').addEventListener('click', function () { applyVoiceText(false); });
  function openScan() {
    showScreen('add');
    $('scanPanel').classList.remove('hidden');
    setStatus('scanStatus', '📷 Tap Take photo or Choose photo. Clear, straight photo of full bill reads best.');
    $('scanPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('scanBtn').addEventListener('click', openScan);
  $('homeScanBtn').addEventListener('click', openScan);
  $('scanAgainBtn').addEventListener('click', openScan);
  $('retryScanBtn').addEventListener('click', function () {
    if (lastReceiptFile) handleReceiptFile(lastReceiptFile);
    else openScan();
  });
  $('takePhotoBtn').addEventListener('click', function () { $('receiptCamera').click(); });
  $('choosePhotoBtn').addEventListener('click', function () { $('receiptFile').click(); });
  $('receiptCamera').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; handleReceiptFile(f); });
  $('receiptFile').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; handleReceiptFile(f); });
}

/* Exposed for headless tests */
window.__expenseTracker = {
  version: APP_VERSION,
  getEntries: function () { return entries; },
  setEntries: function (list) { entries = list; saveEntries(entries); renderAll(); },
  paidInMonth: paidInMonth, dueEntries: dueEntries, sum: sum,
  buildCsv: buildCsv, inr: inr, seedData: seedData,
  parseVoiceText: parseVoiceText, parseReceiptText: parseReceiptText, guessCategory: guessCategory,
  speechSupported: function () { return !!speechCtor(); }, isIOS: isIOS, handleReceiptFile: handleReceiptFile,
  holdActive: function () { return !!hold; }, lastAutoSavedId: function () { return lastAutoSavedId; },
  autoSaveVoiceEntry: autoSaveVoiceEntry
};
