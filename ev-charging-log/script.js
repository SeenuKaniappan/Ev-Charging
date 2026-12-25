'use strict';

const SESSIONS_KEY = 'evChargingLog.sessions.v1';
const SETTINGS_KEY = 'evChargingLog.settings.v1';
const DEFAULT_SETTINGS = { batteryKwh: 45, homeTariff: 15, outsideTariff: 15, chargerKw: 3.3, meterReading: '' };

let sessions = load(SESSIONS_KEY, []);
let settings = Object.assign({}, DEFAULT_SETTINGS, load(SETTINGS_KEY, {}));
let editingId = null;
const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth(); // 0-11

const $ = (id) => document.getElementById(id);

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) { return fallback; }
}
function saveAll() {
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
function round2(n) { return Math.round(n * 100) / 100; }
function fmtMoney(n) {
  const v = round2(n);
  return '₹' + (Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
}
function fmtNum(n) {
  const v = round2(n);
  return Number.isInteger(v) ? String(v) : String(v);
}
function tariffFor(location) {
  return location === 'outside' ? Number(settings.outsideTariff) : Number(settings.homeTariff);
}
function durationMinutes(startTime, endTime) {
  if (!startTime || !endTime) return null;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  let mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins < 0) mins += 24 * 60; // overnight charging
  return mins;
}
function calculate(startSoc, endSoc, location, tariffUsed) {
  const increase = endSoc - startSoc;
  const units = round2((increase / 100) * Number(settings.batteryKwh));
  const tariff = tariffUsed != null ? Number(tariffUsed) : tariffFor(location);
  const cost = round2(units * tariff);
  const costPerPercent = increase > 0 ? round2(cost / increase) : 0;
  return { increase, units, cost, costPerPercent, tariff };
}
function fmtDuration(mins) {
  if (mins == null) return '—';
  const h = Math.floor(mins / 60), m = mins % 60;
  if (h === 0) return m + ' min';
  return m === 0 ? h + ' hrs' : h + ' hrs ' + m + ' min';
}
function fmtDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(t) {
  if (!t) return '—';
  const [h, m] = t.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ':' + String(m).padStart(2, '0') + ' ' + suffix;
}
function monthKey(year, month) { return year + '-' + String(month + 1).padStart(2, '0'); }
function monthName(year, month) {
  return new Date(year, month, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function readForm() {
  return {
    date: $('date').value,
    startTime: $('startTime').value,
    endTime: $('endTime').value || null,
    startSoc: $('startSoc').value === '' ? null : Number($('startSoc').value),
    endSoc: $('endSoc').value === '' ? null : Number($('endSoc').value),
    location: $('location').value
  };
}
function validate(v) {
  if (!v.date) return 'Please choose a date.';
  if (!v.startTime) return 'Please enter the start time.';
  if (v.startSoc == null || v.startSoc < 0 || v.startSoc > 100) return 'Start battery % must be between 0 and 100.';
  if ((v.endTime && v.endSoc == null) || (!v.endTime && v.endSoc != null)) {
    return 'Enter both end time and end battery %, or leave both blank if still charging.';
  }
  if (v.endSoc != null && (v.endSoc < 0 || v.endSoc > 100)) return 'End battery % must be between 0 and 100.';
  if (v.endSoc != null && v.endSoc < v.startSoc) return 'End battery % cannot be less than start battery %.';
  return null;
}
function buildSession(v, existing) {
  const finished = v.endSoc != null && v.endTime;
  // Snapshot the tariff: keep the saved tariff when editing a finished session,
  // so changing Settings never changes an already-saved entry's cost.
  const tariffUsed = finished
    ? (existing && existing.tariffUsed != null && existing.location === v.location ? existing.tariffUsed : tariffFor(v.location))
    : null;
  const calc = finished ? calculate(v.startSoc, v.endSoc, v.location, tariffUsed) : null;
  return {
    id: existing ? existing.id : Date.now(),
    date: v.date,
    startTime: v.startTime,
    endTime: v.endTime,
    startSoc: v.startSoc,
    endSoc: v.endSoc,
    location: v.location,
    tariffUsed: tariffUsed,
    unitsKwh: calc ? calc.units : null,
    costInr: calc ? calc.cost : null,
    durationMin: finished ? durationMinutes(v.startTime, v.endTime) : null
  };
}

function updatePreview() {
  const v = readForm();
  const box = $('preview');
  if (v.startSoc == null || v.endSoc == null) {
    box.textContent = 'Still charging? Save with start details only, then finish it later.';
    return;
  }
  if (v.endSoc < v.startSoc) {
    box.textContent = 'End battery % cannot be less than start battery %.';
    return;
  }
  const c = calculate(v.startSoc, v.endSoc, v.location, null);
  const dur = durationMinutes(v.startTime, v.endTime);
  box.textContent = '+' + c.increase + '% · ' + fmtNum(c.units) + ' units · ' + fmtMoney(c.cost) +
    ' · ' + fmtMoney(c.costPerPercent) + ' per %' + (dur != null ? ' · ' + fmtDuration(dur) : '');
}

function renderFinish() {
  const panel = $('finishPanel');
  const open = sessions.filter((s) => s.endSoc == null || !s.endTime)
    .sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));
  if (!open.length) { panel.classList.add('hidden'); panel.innerHTML = ''; return; }
  panel.classList.remove('hidden');
  panel.innerHTML = '<h2>⚡ Charging in progress</h2>' + open.map((s) =>
    '<div class="session" data-finish-id="' + s.id + '">' +
      '<div class="session-top"><span class="session-title">' + fmtDate(s.date) + ' · started ' + fmtTime(s.startTime) + ' at ' + s.startSoc + '%</span>' +
      '<span class="badge progress">' + (s.location === 'home' ? 'Home' : 'Outside') + '</span></div>' +
      '<div class="grid2">' +
        '<label>End time<input type="time" class="finish-end-time"></label>' +
        '<label>End battery %<input type="number" class="finish-end-soc" min="0" max="100" step="1" inputmode="numeric" placeholder="80"></label>' +
      '</div>' +
      '<div class="actions"><button type="button" class="primary finish-btn">Finish Session</button></div>' +
      '<p class="message finish-message"></p>' +
    '</div>'
  ).join('');
  panel.querySelectorAll('.finish-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrap = btn.closest('[data-finish-id]');
      const id = Number(wrap.getAttribute('data-finish-id'));
      const endTime = wrap.querySelector('.finish-end-time').value;
      const endSocRaw = wrap.querySelector('.finish-end-soc').value;
      const msg = wrap.querySelector('.finish-message');
      const s = sessions.find((x) => x.id === id);
      if (!s) return;
      if (!endTime || endSocRaw === '') { msg.textContent = 'Enter end time and end battery %.'; return; }
      const endSoc = Number(endSocRaw);
      if (endSoc < s.startSoc || endSoc > 100) { msg.textContent = 'End battery % must be between ' + s.startSoc + ' and 100.'; return; }
      const updated = buildSession(
        { date: s.date, startTime: s.startTime, endTime: endTime, startSoc: s.startSoc, endSoc: endSoc, location: s.location },
        null
      );
      updated.id = s.id;
      sessions = sessions.map((x) => (x.id === id ? updated : x));
      saveAll();
      renderAll();
      $('formMessage').textContent = 'Session finished: +' + (endSoc - s.startSoc) + '% · ' +
        fmtNum(updated.unitsKwh) + ' units · ' + fmtMoney(updated.costInr) + '.';
    });
  });
}

function monthTotals(year, month) {
  const key = monthKey(year, month);
  const rows = sessions.filter((s) => s.date && s.date.startsWith(key) && s.costInr != null);
  return {
    cost: round2(rows.reduce((a, s) => a + s.costInr, 0)),
    units: round2(rows.reduce((a, s) => a + (s.unitsKwh || 0), 0)),
    count: rows.length,
    home: round2(rows.filter((s) => s.location === 'home').reduce((a, s) => a + s.costInr, 0)),
    outside: round2(rows.filter((s) => s.location === 'outside').reduce((a, s) => a + s.costInr, 0))
  };
}
function renderSummary() {
  $('monthLabel').textContent = monthName(viewYear, viewMonth);
  const t = monthTotals(viewYear, viewMonth);
  $('statCost').textContent = fmtMoney(t.cost);
  $('statUnits').textContent = fmtNum(t.units) + ' kWh';
  $('statSessions').textContent = String(t.count);
  $('statSplit').textContent = fmtMoney(t.home) + ' / ' + fmtMoney(t.outside);
  let html = '';
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mt = monthTotals(d.getFullYear(), d.getMonth());
    html += '<li><span>' + monthName(d.getFullYear(), d.getMonth()) + '</span><strong>' +
      fmtMoney(mt.cost) + ' · ' + fmtNum(mt.units) + ' units · ' + mt.count + ' sessions</strong></li>';
  }
  $('lastSix').innerHTML = html;
}

function renderHistory() {
  const box = $('history');
  if (!sessions.length) {
    box.innerHTML = '<p class="empty">No charging sessions yet. Add your first session above.</p>';
    return;
  }
  const sorted = sessions.slice().sort((a, b) =>
    (b.date + (b.startTime || '')).localeCompare(a.date + (a.startTime || '')));
  box.innerHTML = sorted.map((s) => {
    const finished = s.endSoc != null && s.endTime;
    const increase = finished ? s.endSoc - s.startSoc : null;
    const costPerPercent = finished && increase > 0 ? round2(s.costInr / increase) : null;
    return '<div class="session">' +
      '<div class="session-top"><span class="session-title">' + fmtDate(s.date) + '</span>' +
      '<span class="badge' + (finished ? '' : ' progress') + '">' + (finished ? (s.location === 'home' ? 'Home' : 'Outside') : 'Charging…') + '</span></div>' +
      '<div class="session-meta">' +
        fmtTime(s.startTime) + ' → ' + (finished ? fmtTime(s.endTime) : '—') +
        ' · ' + s.startSoc + '%' + (finished ? ' → ' + s.endSoc + '% (+' + increase + '%)' : '') +
        (finished ? '<br>' + fmtNum(s.unitsKwh) + ' units · ' + fmtMoney(s.costInr) +
          ' · ' + fmtMoney(costPerPercent) + ' per % · ' + fmtDuration(s.durationMin) +
          ' · tariff ' + fmtMoney(s.tariffUsed) + '/unit' : '<br>Finish this session from the panel at the top.') +
      '</div>' +
      '<div class="session-actions">' +
        '<button type="button" class="secondary small" data-edit="' + s.id + '" aria-label="Edit session on ' + fmtDate(s.date) + '">Edit</button>' +
        '<button type="button" class="danger small" data-delete="' + s.id + '" aria-label="Delete session on ' + fmtDate(s.date) + '">Delete</button>' +
      '</div></div>';
  }).join('');
  box.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => startEdit(Number(btn.getAttribute('data-edit'))));
  });
  box.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-delete'));
      const s = sessions.find((x) => x.id === id);
      if (!s) return;
      if (!confirm('Delete the session on ' + fmtDate(s.date) + '?')) return;
      sessions = sessions.filter((x) => x.id !== id);
      if (editingId === id) cancelEdit();
      saveAll();
      renderAll();
    });
  });
}

function renderAll() { renderFinish(); renderSummary(); renderHistory(); updatePreview(); }

function resetForm() {
  const d = new Date();
  $('date').value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  $('startTime').value = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  $('endTime').value = '';
  $('startSoc').value = '';
  $('endSoc').value = '';
  $('location').value = 'home';
}
function startEdit(id) {
  const s = sessions.find((x) => x.id === id);
  if (!s) return;
  editingId = id;
  $('date').value = s.date;
  $('startTime').value = s.startTime || '';
  $('endTime').value = s.endTime || '';
  $('startSoc').value = s.startSoc;
  $('endSoc').value = s.endSoc == null ? '' : s.endSoc;
  $('location').value = s.location;
  $('formTitle').textContent = 'Edit Charging Session';
  $('saveBtn').textContent = 'Save Changes';
  $('cancelEditBtn').classList.remove('hidden');
  $('formMessage').textContent = '';
  updatePreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function cancelEdit() {
  editingId = null;
  $('formTitle').textContent = 'Add Charging Session';
  $('saveBtn').textContent = 'Save Session';
  $('cancelEditBtn').classList.add('hidden');
  resetForm();
  updatePreview();
}

$('sessionForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = readForm();
  const err = validate(v);
  if (err) { $('formMessage').textContent = err; return; }
  if (editingId != null) {
    const existing = sessions.find((x) => x.id === editingId);
    const updated = buildSession(v, existing);
    sessions = sessions.map((x) => (x.id === editingId ? updated : x));
    saveAll();
    cancelEdit();
    renderAll();
    $('formMessage').textContent = 'Session updated.';
  } else {
    const s = buildSession(v, null);
    sessions.push(s);
    saveAll();
    const finished = s.endSoc != null;
    resetForm();
    renderAll();
    $('formMessage').textContent = finished
      ? 'Session saved: +' + (s.endSoc - s.startSoc) + '% · ' + fmtNum(s.unitsKwh) + ' units · ' + fmtMoney(s.costInr) + '.'
      : 'Charging started. Finish it later from the panel at the top.';
  }
});
$('cancelEditBtn').addEventListener('click', cancelEdit);
['date', 'startTime', 'endTime', 'startSoc', 'endSoc', 'location'].forEach((id) => {
  $(id).addEventListener('input', updatePreview);
  $(id).addEventListener('change', updatePreview);
});
$('prevMonth').addEventListener('click', () => {
  viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } renderSummary();
});
$('nextMonth').addEventListener('click', () => {
  viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } renderSummary();
});

function fillSettings() {
  $('batteryKwh').value = settings.batteryKwh;
  $('homeTariff').value = settings.homeTariff;
  $('outsideTariff').value = settings.outsideTariff;
  $('chargerKw').value = settings.chargerKw;
  $('meterReading').value = settings.meterReading == null ? '' : settings.meterReading;
}
$('settingsForm').addEventListener('submit', (e) => {
  e.preventDefault();
  settings = {
    batteryKwh: Number($('batteryKwh').value) || DEFAULT_SETTINGS.batteryKwh,
    homeTariff: Number($('homeTariff').value) || 0,
    outsideTariff: Number($('outsideTariff').value) || 0,
    chargerKw: Number($('chargerKw').value) || 0,
    meterReading: $('meterReading').value
  };
  saveAll();
  $('settingsMessage').textContent = 'Settings saved. Already-saved sessions keep their original cost.';
  updatePreview();
});

resetForm();
fillSettings();
renderAll();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
