'use strict';

const SESSIONS_KEY = 'evChargingLog.sessions.v1';
const SETTINGS_KEY = 'evChargingLog.settings.v1';
const DEFAULT_SETTINGS = { batteryKwh: 45, homeTariff: 15, outsideTariff: 15, chargerKw: 3.3, meterReading: '', carModel: 'Tata Nexon EV 45', carName: 'Tata Nexon EV 45', customCarName: '' };
// Major EV car models sold worldwide: [brand, [[model name, battery kWh], ...]]
// Battery figures are the commonly published nominal pack sizes.
const EV_MODELS = [
  ['Tata', [['Tata Nexon EV 45', 45], ['Tata Nexon EV 40.5', 40.5], ['Tata Punch EV 25', 25], ['Tata Punch EV 35', 35], ['Tata Tiago EV 19.2', 19.2], ['Tata Tiago EV 24', 24], ['Tata Tigor EV 26', 26], ['Tata Curvv EV 45', 45], ['Tata Curvv EV 55', 55], ['Tata Harrier EV 65', 65], ['Tata Harrier EV 75', 75]]],
  ['MG', [['MG ZS EV 50.3', 50.3], ['MG Comet EV 17.3', 17.3], ['MG Windsor EV 38', 38], ['MG Windsor EV Pro 52.9', 52.9], ['MG4 51', 51], ['MG4 64', 64]]],
  ['Mahindra', [['Mahindra XUV400 34.5', 34.5], ['Mahindra XUV400 39.4', 39.4], ['Mahindra BE 6 59', 59], ['Mahindra BE 6 79', 79], ['Mahindra XEV 9e 59', 59], ['Mahindra XEV 9e 79', 79]]],
  ['Hyundai', [['Hyundai Kona Electric 39.2', 39.2], ['Hyundai Ioniq 5 72.6', 72.6], ['Hyundai Ioniq 5 84', 84], ['Hyundai Creta Electric 42', 42], ['Hyundai Creta Electric 51.4', 51.4]]],
  ['Kia', [['Kia EV6 77.4', 77.4], ['Kia EV9 99.8', 99.8], ['Kia Niro EV 64.8', 64.8]]],
  ['BYD', [['BYD Atto 3 49.92', 49.92], ['BYD Atto 3 60.48', 60.48], ['BYD Seal 61.44', 61.44], ['BYD Seal 82.56', 82.56], ['BYD eMAX 7 55.4', 55.4], ['BYD eMAX 7 71.8', 71.8], ['BYD Dolphin 44.9', 44.9], ['BYD Dolphin 60.4', 60.4]]],
  ['Tesla', [['Tesla Model 3 Standard 57.5', 57.5], ['Tesla Model 3 Long Range 75', 75], ['Tesla Model Y Standard 57.5', 57.5], ['Tesla Model Y Long Range 75', 75], ['Tesla Model S 100', 100], ['Tesla Model X 100', 100]]],
  ['Nissan', [['Nissan Leaf 40', 40], ['Nissan Leaf 62', 62]]],
  ['Renault', [['Renault Zoe 52', 52]]],
  ['Volkswagen', [['Volkswagen ID.4 82', 82], ['Volkswagen ID.3 58', 58]]],
  ['Skoda', [['Skoda Enyaq 82', 82]]],
  ['BMW', [['BMW i4 83.9', 83.9], ['BMW iX 111.5', 111.5], ['Mini Cooper SE 32.6', 32.6]]],
  ['Mercedes-Benz', [['Mercedes EQS 107.8', 107.8]]],
  ['Audi', [['Audi Q8 e-tron 114', 114]]],
  ['Volvo', [['Volvo EX30 69', 69]]],
  ['Polestar', [['Polestar 2 78', 78]]],
  ['Citroen', [['Citroen eC3 29.2', 29.2]]],
  ['Wuling', [['Wuling Air EV 17.3', 17.3], ['Wuling Air EV 26.7', 26.7]]],
  ['VinFast', [['VinFast VF e34 41.9', 41.9], ['VinFast VF7 75.3', 75.3], ['VinFast VF6 59.6', 59.6]]],
  ['XPeng', [['XPeng G6 66', 66], ['XPeng G6 87.5', 87.5]]],
  ['Zeekr', [['Zeekr 001 100', 100]]],
  ['NIO', [['NIO ET5 75', 75], ['NIO ET5 100', 100]]],
  ['Lucid', [['Lucid Air 112', 112]]],
  ['Rivian', [['Rivian R1T 135', 135]]],
  ['Ford', [['Ford Mustang Mach-E 70', 70], ['Ford Mustang Mach-E 91', 91]]],
  ['Chevrolet', [['Chevrolet Bolt EV 65', 65]]],
  ['Honda', [['Honda e:N1 68.8', 68.8]]],
  ['Toyota', [['Toyota bZ4X 71.4', 71.4]]],
  ['Lexus', [['Lexus RZ 71.4', 71.4]]],
  ['Peugeot', [['Peugeot e-208 50', 50]]],
  ['Fiat', [['Fiat 500e 42', 42]]],
  ['Porsche', [['Porsche Taycan 93.4', 93.4]]],
  ['Jaguar', [['Jaguar I-Pace 90', 90]]]
];
const CUSTOM_MODEL = '__custom__';
const PROVIDERS = ['Home', 'Tata Power EZ Charge', 'Statiq', 'ChargeZone', 'Zeon Charging', 'Jio-bp Pulse', 'BPCL', 'IOCL', 'HPCL', 'Kazam', 'Relux Electric', 'Shell Recharge', 'Ather Grid', 'Tesla', 'ChargePoint', 'Ionity', 'Other'];
let chargeType = 'AC';
let providerTouched = false;
let chargeTypeTouched = false;
let endSocBeforeFull = '';
let pickedLat = null;
let pickedLng = null;
const LOCATIONS_KEY = 'evChargingLog.locations.v1';
let savedLocations = load(LOCATIONS_KEY, []);
if (!Array.isArray(savedLocations)) savedLocations = [];
function modelKwh(name) {
  for (const [, models] of EV_MODELS) {
    for (const [n, kwh] of models) if (n === name) return kwh;
  }
  return null;
}


let sessions = load(SESSIONS_KEY, []);
const savedSettings = load(SETTINGS_KEY, {});
const isFirstRun = Object.keys(savedSettings).length === 0 && load(SESSIONS_KEY, []).length === 0;
let settings = Object.assign({}, DEFAULT_SETTINGS, savedSettings);
if (!savedSettings.carModel && !savedSettings.carName) {
  // Existing user from before car selection: keep their battery size.
  if (Number(settings.batteryKwh) === 45) {
    settings.carModel = 'Tata Nexon EV 45'; settings.carName = 'Tata Nexon EV 45';
  } else {
    settings.carModel = CUSTOM_MODEL; settings.carName = 'Custom / Other'; settings.customCarName = '';
  }
}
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
function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
function calculate(startSoc, endSoc, location, tariffUsed, unitsOverride, totalCostOverride) {
  const increase = endSoc - startSoc;
  const units = unitsOverride != null && unitsOverride > 0
    ? round2(unitsOverride)
    : round2((increase / 100) * Number(settings.batteryKwh));
  const tariff = tariffUsed != null ? Number(tariffUsed) : tariffFor(location);
  const cost = totalCostOverride != null && totalCostOverride >= 0
    ? round2(totalCostOverride)
    : round2(units * tariff);
  const costPerPercent = increase > 0 ? round2(cost / increase) : 0;
  const pricePerKwh = units > 0 ? round2(cost / units) : 0;
  return { increase, units, cost, costPerPercent, tariff, pricePerKwh };
}
function providerLabel(s) {
  if (!s || !s.provider) return '';
  return s.provider === 'Other' ? (s.providerOther || 'Other') : s.provider;
}
// km driven + cost/km per session, from consecutive odometer readings (chronological)
function odometerStats() {
  const map = {};
  const chrono = sessions.slice().sort((a, b) =>
    ((a.date || '') + (a.startTime || '')).localeCompare((b.date || '') + (b.startTime || '')));
  let prevOdo = null;
  chrono.forEach((s) => {
    const odo = s.odometerKm != null && s.odometerKm !== '' ? Number(s.odometerKm) : null;
    if (odo != null && odo > 0) {
      if (prevOdo != null && odo > prevOdo) {
        const km = odo - prevOdo;
        map[s.id] = { kmDriven: km, costPerKm: s.costInr != null && km > 0 ? round2(s.costInr / km) : null };
      }
      if (prevOdo == null || odo > prevOdo) prevOdo = odo;
    }
  });
  return map;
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

function numOrNull(id) { return $(id).value === '' ? null : Number($(id).value); }
function readForm() {
  return {
    date: $('date').value,
    startTime: $('startTime').value,
    endTime: $('endTime').value || null,
    startSoc: numOrNull('startSoc'),
    endSoc: numOrNull('endSoc'),
    location: $('location').value,
    provider: $('provider').value || null,
    providerOther: $('provider').value === 'Other' ? $('providerOther').value.trim() : '',
    chargeType: chargeType,
    odometerKm: numOrNull('odometerKm'),
    chargedToFull: $('chargedToFull').checked,
    note: $('note').value.trim(),
    locationName: $('locationName').value.trim(),
    unitsOverride: numOrNull('unitsOverride'),
    totalCostOverride: numOrNull('totalCostOverride'),
    latitude: pickedLat,
    longitude: pickedLng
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
  if (v.odometerKm != null && (isNaN(v.odometerKm) || v.odometerKm < 0)) return 'Odometer must be 0 or more.';
  if (v.unitsOverride != null && (isNaN(v.unitsOverride) || v.unitsOverride <= 0)) return 'Actual units must be more than 0, or leave it blank.';
  if (v.totalCostOverride != null && (isNaN(v.totalCostOverride) || v.totalCostOverride < 0)) return 'Total cost paid must be 0 or more, or leave it blank.';
  return null;
}
function buildSession(v, existing) {
  const finished = v.endSoc != null && v.endTime;
  // Snapshot the tariff: keep the saved tariff when editing a finished session,
  // so changing Settings never changes an already-saved entry's cost.
  const tariffUsed = finished
    ? (existing && existing.tariffUsed != null && existing.location === v.location ? existing.tariffUsed : tariffFor(v.location))
    : null;
  const calc = finished ? calculate(v.startSoc, v.endSoc, v.location, tariffUsed, v.unitsOverride, v.totalCostOverride) : null;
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
    durationMin: finished ? durationMinutes(v.startTime, v.endTime) : null,
    provider: v.provider || null,
    providerOther: v.providerOther || '',
    chargeType: v.chargeType || null,
    odometerKm: v.odometerKm != null ? v.odometerKm : null,
    chargedToFull: !!v.chargedToFull,
    note: v.note || '',
    locationName: v.locationName || '',
    unitsOverride: v.unitsOverride != null ? v.unitsOverride : null,
    totalCostOverride: v.totalCostOverride != null ? v.totalCostOverride : null,
    latitude: v.latitude != null ? v.latitude : null,
    longitude: v.longitude != null ? v.longitude : null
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
  const c = calculate(v.startSoc, v.endSoc, v.location, null, v.unitsOverride, v.totalCostOverride);
  const dur = durationMinutes(v.startTime, v.endTime);
  box.textContent = '+' + c.increase + '% · ' + fmtNum(c.units) + ' units · ' + fmtMoney(c.cost) +
    ' · ' + fmtMoney(c.pricePerKwh) + '/kWh · ' + fmtMoney(c.costPerPercent) + ' per %' +
    (dur != null ? ' · ' + fmtDuration(dur) : '');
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
        { date: s.date, startTime: s.startTime, endTime: endTime, startSoc: s.startSoc, endSoc: endSoc, location: s.location,
          provider: s.provider || null, providerOther: s.providerOther || '', chargeType: s.chargeType || null,
          odometerKm: s.odometerKm != null ? s.odometerKm : null, chargedToFull: endSoc === 100,
          note: s.note || '', locationName: s.locationName || '',
          unitsOverride: s.unitsOverride != null ? s.unitsOverride : null,
          totalCostOverride: s.totalCostOverride != null ? s.totalCostOverride : null,
          latitude: s.latitude != null ? s.latitude : null, longitude: s.longitude != null ? s.longitude : null },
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

function monthKm(rows) {
  const chrono = rows.slice().sort((a, b) =>
    ((a.date || '') + (a.startTime || '')).localeCompare((b.date || '') + (b.startTime || '')));
  let prev = null, km = 0, readings = 0;
  chrono.forEach((s) => {
    const odo = s.odometerKm != null && s.odometerKm !== '' ? Number(s.odometerKm) : null;
    if (odo != null && odo > 0) {
      readings++;
      if (prev != null && odo > prev) km += odo - prev;
      if (prev == null || odo > prev) prev = odo;
    }
  });
  return readings >= 2 && km > 0 ? km : null;
}
function monthTotals(year, month) {
  const key = monthKey(year, month);
  const rows = sessions.filter((s) => s.date && s.date.startsWith(key) && s.costInr != null);
  return {
    cost: round2(rows.reduce((a, s) => a + s.costInr, 0)),
    units: round2(rows.reduce((a, s) => a + (s.unitsKwh || 0), 0)),
    count: rows.length,
    home: round2(rows.filter((s) => s.location === 'home').reduce((a, s) => a + s.costInr, 0)),
    outside: round2(rows.filter((s) => s.location === 'outside').reduce((a, s) => a + s.costInr, 0)),
    km: monthKm(rows)
  };
}
function renderSummary() {
  $('monthLabel').textContent = monthName(viewYear, viewMonth);
  const t = monthTotals(viewYear, viewMonth);
  $('statCost').textContent = fmtMoney(t.cost);
  $('statUnits').textContent = fmtNum(t.units) + ' kWh';
  $('statSessions').textContent = String(t.count);
  $('statSplit').textContent = fmtMoney(t.home) + ' / ' + fmtMoney(t.outside);
  $('statKm').textContent = t.km != null ? t.km.toLocaleString('en-IN') + ' km' : '—';
  $('statCostPerKm').textContent = t.km != null && t.km > 0 ? fmtMoney(round2(t.cost / t.km)) + '/km' : '—';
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
  const odoMap = odometerStats();
  box.innerHTML = sorted.map((s) => {
    const finished = s.endSoc != null && s.endTime;
    const increase = finished ? s.endSoc - s.startSoc : null;
    const costPerPercent = finished && increase > 0 ? round2(s.costInr / increase) : null;
    const pricePerKwh = finished && s.unitsKwh > 0 ? round2(s.costInr / s.unitsKwh) : null;
    const extraBits = [];
    const prov = providerLabel(s);
    if (prov) extraBits.push(esc(prov));
    if (s.chargeType && s.chargeType !== 'unsure') extraBits.push(s.chargeType);
    if (s.locationName) {
      extraBits.push(s.latitude != null && s.longitude != null
        ? '📍 <a href="https://www.google.com/maps?q=' + s.latitude + ',' + s.longitude + '" target="_blank" rel="noopener">' + esc(s.locationName) + '</a>'
        : '📍 ' + esc(s.locationName));
    } else if (s.latitude != null && s.longitude != null) {
      extraBits.push('📍 <a href="https://www.google.com/maps?q=' + s.latitude + ',' + s.longitude + '" target="_blank" rel="noopener">View on map</a>');
    }
    if (s.odometerKm != null && s.odometerKm !== '') extraBits.push('Odometer ' + Number(s.odometerKm).toLocaleString('en-IN') + ' km');
    const os = odoMap[s.id];
    if (os) extraBits.push(os.kmDriven.toLocaleString('en-IN') + ' km since last charge' +
      (os.costPerKm != null ? ' · ' + fmtMoney(os.costPerKm) + '/km' : ''));
    if (s.note) extraBits.push('📝 ' + esc(s.note));
    return '<div class="session">' +
      '<div class="session-top"><span class="session-title">' + fmtDate(s.date) + '</span>' +
      '<span class="badge' + (finished ? '' : ' progress') + '">' + (finished ? (s.location === 'home' ? 'Home' : 'Outside') : 'Charging…') + '</span></div>' +
      '<div class="session-meta">' +
        fmtTime(s.startTime) + ' → ' + (finished ? fmtTime(s.endTime) : '—') +
        ' · ' + s.startSoc + '%' + (finished ? ' → ' + s.endSoc + '% (+' + increase + '%)' : '') +
        (finished ? '<br>' + fmtNum(s.unitsKwh) + ' units · ' + fmtMoney(s.costInr) +
          ' · ' + fmtMoney(pricePerKwh) + '/kWh · ' + fmtMoney(costPerPercent) + ' per % · ' + fmtDuration(s.durationMin) +
          (s.totalCostOverride != null ? ' · actual paid' : ' · tariff ' + fmtMoney(s.tariffUsed) + '/unit') : '<br>Finish this session from the panel at the top.') +
        (extraBits.length ? '<br>' + extraBits.join(' · ') : '') +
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
  $('endSoc').disabled = false;
  $('location').value = 'home';
  providerTouched = false;
  chargeTypeTouched = false;
  pickedLat = null;
  pickedLng = null;
  setProvider('Home');
  setChargeType('AC');
  $('chargedToFull').checked = false;
  $('odometerKm').value = '';
  $('locationName').value = '';
  $('unitsOverride').value = '';
  $('totalCostOverride').value = '';
  $('note').value = '';
  $('scanMessage').textContent = '';
  $('mapMessage').textContent = '';
  $('moreDetails').open = false;
  renderSavedLocations();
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
  providerTouched = true;
  chargeTypeTouched = true;
  pickedLat = s.latitude != null ? s.latitude : null;
  pickedLng = s.longitude != null ? s.longitude : null;
  setProvider(s.provider || '');
  $('providerOther').value = s.providerOther || '';
  syncProviderOther();
  setChargeType(s.chargeType || (s.location === 'home' ? 'AC' : 'unsure'));
  $('chargedToFull').checked = !!s.chargedToFull;
  $('endSoc').disabled = !!s.chargedToFull;
  $('odometerKm').value = s.odometerKm != null ? s.odometerKm : '';
  $('locationName').value = s.locationName || '';
  $('unitsOverride').value = s.unitsOverride != null ? s.unitsOverride : '';
  $('totalCostOverride').value = s.totalCostOverride != null ? s.totalCostOverride : '';
  $('note').value = s.note || '';
  $('moreDetails').open = !!(s.provider || s.odometerKm != null || s.note || s.locationName ||
    s.unitsOverride != null || s.totalCostOverride != null || s.chargedToFull);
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
  if (v.locationName) rememberLocation(v.locationName);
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
['date', 'startTime', 'endTime', 'startSoc', 'endSoc', 'location', 'provider', 'odometerKm',
 'unitsOverride', 'totalCostOverride'].forEach((id) => {
  $(id).addEventListener('input', updatePreview);
  $(id).addEventListener('change', updatePreview);
});
$('prevMonth').addEventListener('click', () => {
  viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } renderSummary();
});
$('nextMonth').addEventListener('click', () => {
  viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } renderSummary();
});

function buildCarOptions(sel, withPlaceholder) {
  sel.innerHTML = '';
  if (withPlaceholder) {
    const ph = document.createElement('option');
    ph.value = '';
    ph.textContent = 'Select your car model';
    sel.appendChild(ph);
  }
  EV_MODELS.forEach(([brand, models]) => {
    const group = document.createElement('optgroup');
    group.label = brand;
    models.forEach(([name, kwh]) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name + ' (' + kwh + ' kWh)';
      group.appendChild(opt);
    });
    sel.appendChild(group);
  });
  const custom = document.createElement('option');
  custom.value = CUSTOM_MODEL;
  custom.textContent = 'Custom / Other (type your car name)';
  sel.appendChild(custom);
}
function renderCarLine() {
  const name = settings.carName || 'Custom / Other';
  $('carLine').textContent = name + ' · ' + fmtNum(Number(settings.batteryKwh)) + ' kWh';
}
function syncCarFields() {
  const isCustom = settings.carModel === CUSTOM_MODEL;
  $('carModel').value = isCustom ? CUSTOM_MODEL : settings.carModel;
  if ($('carModel').value !== settings.carModel) $('carModel').value = CUSTOM_MODEL;
  $('customCarWrap').classList.toggle('hidden', !isCustom);
  $('customCarName').value = settings.customCarName || '';
  renderCarLine();
}
function fillSettings() {
  buildCarOptions($('carModel'), false);
  $('batteryKwh').value = settings.batteryKwh;
  $('homeTariff').value = settings.homeTariff;
  $('outsideTariff').value = settings.outsideTariff;
  $('chargerKw').value = settings.chargerKw;
  $('meterReading').value = settings.meterReading == null ? '' : settings.meterReading;
  syncCarFields();
}
function filterCarOptions(searchInput, sel) {
  const q = searchInput.value.trim().toLowerCase();
  sel.querySelectorAll('optgroup').forEach((group) => {
    let anyVisible = false;
    group.querySelectorAll('option').forEach((opt) => {
      const show = !q || opt.textContent.toLowerCase().includes(q) || group.label.toLowerCase().includes(q);
      opt.hidden = !show;
      if (show) anyVisible = true;
    });
    group.hidden = !anyVisible;
  });
}
$('carSearch').addEventListener('input', () => filterCarOptions($('carSearch'), $('carModel')));
$('carModel').addEventListener('change', () => {
  const value = $('carModel').value;
  if (value === CUSTOM_MODEL) {
    settings.carModel = CUSTOM_MODEL;
    settings.customCarName = $('customCarName').value.trim();
    settings.carName = settings.customCarName || 'Custom / Other';
    // Keep the battery kWh already typed below for custom cars.
    settings.batteryKwh = Number($('batteryKwh').value) || settings.batteryKwh;
  } else {
    settings.carModel = value;
    settings.carName = value;
    settings.batteryKwh = modelKwh(value);
    $('batteryKwh').value = settings.batteryKwh;
  }
  saveAll();
  syncCarFields();
  updatePreview();
  $('settingsMessage').textContent = 'Car saved: ' + settings.carName + ' · ' + fmtNum(Number(settings.batteryKwh)) + ' kWh.';
});
$('customCarName').addEventListener('input', () => {
  if (settings.carModel !== CUSTOM_MODEL) return;
  settings.customCarName = $('customCarName').value.trim();
  settings.carName = settings.customCarName || 'Custom / Other';
  saveAll();
  renderCarLine();
});
$('batteryKwh').addEventListener('change', () => {
  // Manually changing battery size away from the selected model makes it a custom car,
  // keeping the model name so the user can edit it.
  const typed = Number($('batteryKwh').value);
  if (settings.carModel !== CUSTOM_MODEL && typed && typed !== modelKwh(settings.carModel)) {
    settings.customCarName = settings.carName;
    settings.carModel = CUSTOM_MODEL;
    settings.batteryKwh = typed;
    saveAll();
    syncCarFields();
    $('settingsMessage').textContent = 'Battery size changed, so this is now a Custom car. You can edit the car name above.';
  }
});
$('settingsForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const selectedModel = $('carModel').value;
  const customName = $('customCarName').value.trim();
  settings = {
    batteryKwh: Number($('batteryKwh').value) || DEFAULT_SETTINGS.batteryKwh,
    homeTariff: Number($('homeTariff').value) || 0,
    outsideTariff: Number($('outsideTariff').value) || 0,
    chargerKw: Number($('chargerKw').value) || 0,
    meterReading: $('meterReading').value,
    carModel: selectedModel,
    customCarName: selectedModel === CUSTOM_MODEL ? customName : (settings.customCarName || ''),
    carName: selectedModel === CUSTOM_MODEL ? (customName || 'Custom / Other') : selectedModel
  };
  syncCarFields();
  saveAll();
  $('settingsMessage').textContent = 'Settings saved. Already-saved sessions keep their original cost.';
  updatePreview();
});

function setupFirstRun() {
  buildCarOptions($('firstCarModel'), true);
  $('firstCarModel').value = '';
  document.body.classList.add('first-run-active');
  $('firstRun').classList.remove('hidden');
  $('firstCarSearch').addEventListener('input', () => filterCarOptions($('firstCarSearch'), $('firstCarModel')));
  $('firstCarModel').addEventListener('change', () => {
    const value = $('firstCarModel').value;
    $('firstCustomWrap').classList.toggle('hidden', value !== CUSTOM_MODEL);
    if (value && value !== CUSTOM_MODEL) $('firstBatteryKwh').value = modelKwh(value);
    $('firstMessage').textContent = '';
  });
  $('firstContinueBtn').addEventListener('click', () => {
    const value = $('firstCarModel').value;
    const kwh = Number($('firstBatteryKwh').value);
    if (!value) { $('firstMessage').textContent = 'Please select your car model.'; return; }
    if (value === CUSTOM_MODEL && !$('firstCustomCarName').value.trim()) {
      $('firstMessage').textContent = 'Please type your car name.'; return;
    }
    if (!kwh || kwh <= 0) { $('firstMessage').textContent = 'Please enter battery capacity in kWh.'; return; }
    if (value === CUSTOM_MODEL) {
      settings.carModel = CUSTOM_MODEL;
      settings.customCarName = $('firstCustomCarName').value.trim();
      settings.carName = settings.customCarName;
    } else if (kwh !== modelKwh(value)) {
      settings.carModel = CUSTOM_MODEL;
      settings.customCarName = value;
      settings.carName = value;
    } else {
      settings.carModel = value;
      settings.carName = value;
      settings.customCarName = '';
    }
    settings.batteryKwh = kwh;
    saveAll();
    document.body.classList.remove('first-run-active');
    $('firstRun').classList.add('hidden');
    fillSettings();
    renderAll();
  });
}


// ---------- More details: provider, AC/DC, charged-to-full ----------
function buildProviderOptions() {
  const sel = $('provider');
  sel.innerHTML = '<option value="">Select provider (optional)</option>' +
    PROVIDERS.map((name) => '<option value="' + esc(name) + '">' + esc(name) + '</option>').join('');
}
function setProvider(name) { $('provider').value = name || ''; syncProviderOther(); }
function syncProviderOther() {
  $('providerOtherWrap').classList.toggle('hidden', $('provider').value !== 'Other');
}
function setChargeType(type) {
  chargeType = type || 'unsure';
  document.querySelectorAll('[data-charge-type]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-charge-type') === chargeType);
  });
}
buildProviderOptions();
setChargeType('AC');
document.querySelectorAll('[data-charge-type]').forEach((btn) => {
  btn.addEventListener('click', () => {
    chargeTypeTouched = true;
    setChargeType(btn.getAttribute('data-charge-type'));
  });
});
$('provider').addEventListener('change', () => { providerTouched = true; syncProviderOther(); });
$('location').addEventListener('change', () => {
  const loc = $('location').value;
  if (!providerTouched) setProvider(loc === 'home' ? 'Home' : '');
  if (!chargeTypeTouched) setChargeType(loc === 'home' ? 'AC' : 'unsure');
});
$('chargedToFull').addEventListener('change', () => {
  if ($('chargedToFull').checked) {
    endSocBeforeFull = $('endSoc').value;
    $('endSoc').value = 100;
    $('endSoc').disabled = true;
  } else {
    $('endSoc').value = endSocBeforeFull;
    $('endSoc').disabled = false;
  }
  updatePreview();
});
$('endSoc').addEventListener('input', () => {
  if ($('endSoc').value !== '100' && $('chargedToFull').checked) $('chargedToFull').checked = false;
});

// ---------- Saved custom locations ----------
function rememberLocation(name) {
  const clean = String(name || '').trim();
  if (!clean) return;
  if (!savedLocations.some((x) => x.toLowerCase() === clean.toLowerCase())) {
    savedLocations.push(clean);
    localStorage.setItem(LOCATIONS_KEY, JSON.stringify(savedLocations));
  }
  renderSavedLocations();
}
function renderSavedLocations() {
  const box = $('savedLocations');
  if (!box) return;
  if (!savedLocations.length) { box.innerHTML = ''; return; }
  box.innerHTML = savedLocations.map((name) =>
    '<span class="chip" data-loc="' + esc(name) + '">' + esc(name) +
    '<button type="button" class="chip-x" data-loc-del="' + esc(name) + '" aria-label="Remove saved location ' + esc(name) + '">×</button></span>'
  ).join('');
  box.querySelectorAll('[data-loc]').forEach((chip) => {
    chip.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-loc-del')) return;
      $('locationName').value = chip.getAttribute('data-loc');
      pickedLat = null; pickedLng = null;
    });
  });
  box.querySelectorAll('[data-loc-del]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const name = btn.getAttribute('data-loc-del');
      savedLocations = savedLocations.filter((x) => x !== name);
      localStorage.setItem(LOCATIONS_KEY, JSON.stringify(savedLocations));
      renderSavedLocations();
    });
  });
}

// ---------- Scan receipt (Premium, OCR via Tesseract.js CDN) ----------
const PROVIDER_ALIASES = [
  ['Tata Power EZ Charge', ['tata power', 'ez charge']],
  ['Statiq', ['statiq']],
  ['ChargeZone', ['chargezone', 'charge zone']],
  ['Zeon Charging', ['zeon']],
  ['Jio-bp Pulse', ['jio-bp', 'jio bp', 'pulse']],
  ['BPCL', ['bpcl', 'bharat petroleum']],
  ['IOCL', ['iocl', 'indian oil']],
  ['HPCL', ['hpcl', 'hindustan petroleum']],
  ['Kazam', ['kazam']],
  ['Relux Electric', ['relux']],
  ['Shell Recharge', ['shell']],
  ['Ather Grid', ['ather']],
  ['Tesla', ['tesla']],
  ['ChargePoint', ['chargepoint', 'charge point']],
  ['Ionity', ['ionity']]
];
function parseReceiptText(text) {
  const raw = String(text || '');
  const lower = raw.toLowerCase();
  const out = { units: null, totalCost: null, provider: null, chargeType: null };
  const unitsMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:kwh|units?)\b/);
  if (unitsMatch) out.units = Number(unitsMatch[1]);
  const totalMatch = lower.match(/(?:total(?:\s*amount)?|amount\s*paid|paid|bill\s*amount|grand\s*total)[^\d]{0,25}(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/);
  if (totalMatch) {
    out.totalCost = Number(totalMatch[1].replace(/,/g, ''));
  } else {
    const amounts = [];
    const re = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/g;
    let m;
    while ((m = re.exec(lower)) !== null) amounts.push(Number(m[1].replace(/,/g, '')));
    if (amounts.length) out.totalCost = Math.max.apply(null, amounts);
  }
  for (const [name, aliases] of PROVIDER_ALIASES) {
    if (aliases.some((a) => lower.includes(a))) { out.provider = name; break; }
  }
  if (/\bdc\b|fast charg/.test(lower)) out.chargeType = 'DC';
  else if (/\bac\b/.test(lower)) out.chargeType = 'AC';
  return out;
}
function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="' + src + '"]');
    if (existing) {
      if (existing.dataset.loaded) resolve();
      else { existing.addEventListener('load', resolve); existing.addEventListener('error', reject); }
      return;
    }
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => { el.dataset.loaded = '1'; resolve(); };
    el.onerror = reject;
    document.head.appendChild(el);
  });
}
$('scanBtn').addEventListener('click', () => $('scanFile').click());
$('scanFile').addEventListener('change', async () => {
  const file = $('scanFile').files && $('scanFile').files[0];
  $('scanFile').value = '';
  if (!file) return;
  const msg = $('scanMessage');
  if (navigator.onLine === false) {
    msg.textContent = 'Scan needs internet. Please enter manually.';
    return;
  }
  msg.textContent = 'Reading receipt… please wait.';
  try {
    await loadScriptOnce('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
    if (typeof Tesseract === 'undefined') throw new Error('ocr unavailable');
    const result = await Tesseract.recognize(file, 'eng');
    const text = result && result.data ? result.data.text : '';
    const parsed = parseReceiptText(text);
    if (parsed.units == null && parsed.totalCost == null && !parsed.provider) {
      msg.textContent = 'Could not read this receipt clearly. Please enter manually.';
      return;
    }
    $('moreDetails').open = true;
    if (parsed.units != null) $('unitsOverride').value = parsed.units;
    if (parsed.totalCost != null) $('totalCostOverride').value = parsed.totalCost;
    if (parsed.provider) {
      providerTouched = true;
      setProvider(parsed.provider);
      if (parsed.provider !== 'Home') {
        $('location').value = 'outside';
        if (!chargeTypeTouched && !parsed.chargeType) setChargeType('unsure');
      }
    }
    if (parsed.chargeType) { chargeTypeTouched = true; setChargeType(parsed.chargeType); }
    updatePreview();
    msg.textContent = 'Receipt read. Please check units, cost and provider, then tap Save.';
  } catch (e) {
    msg.textContent = 'Scan needs internet. Please enter manually.';
  }
});

// ---------- Select from map (Leaflet + OpenStreetMap, needs internet) ----------
let leafletMap = null;
let leafletMarker = null;
let mapLat = null;
let mapLng = null;
let mapPlaceName = '';
function setMapPin(lat, lng, moveMap) {
  mapLat = lat; mapLng = lng;
  if (leafletMarker) leafletMarker.setLatLng([lat, lng]);
  if (moveMap && leafletMap) leafletMap.setView([lat, lng], Math.max(leafletMap.getZoom(), 14));
  $('mapPlace').textContent = 'Finding place name…';
  reverseGeocode(lat, lng);
}
async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lng + '&zoom=16');
    const data = await res.json();
    const a = data.address || {};
    mapPlaceName = a.amenity || a.road || a.neighbourhood || a.suburb || a.village || a.town || a.city ||
      (data.display_name ? data.display_name.split(',').slice(0, 2).join(',') : '');
    $('mapPlace').textContent = mapPlaceName
      ? 'Place: ' + mapPlaceName
      : 'Place name not found. You can still use this pin and type a name.';
  } catch (e) {
    mapPlaceName = '';
    $('mapPlace').textContent = 'Place name not found. You can still use this pin and type a name.';
  }
}
$('mapBtn').addEventListener('click', async () => {
  const msg = $('mapMessage');
  if (navigator.onLine === false) {
    msg.textContent = 'Map needs internet. Please type the location name manually.';
    return;
  }
  msg.textContent = 'Opening map…';
  try {
    if (!document.querySelector('link[data-leaflet]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.dataset.leaflet = '1';
      document.head.appendChild(link);
    }
    await loadScriptOnce('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
    if (typeof L === 'undefined') throw new Error('map unavailable');
  } catch (e) {
    msg.textContent = 'Map needs internet. Please type the location name manually.';
    return;
  }
  msg.textContent = '';
  $('mapModal').classList.remove('hidden');
  const startLat = pickedLat != null ? pickedLat : 12.8342; // Kanchipuram area default
  const startLng = pickedLng != null ? pickedLng : 79.7036;
  if (!leafletMap) {
    leafletMap = L.map('mapBox').setView([startLat, startLng], pickedLat != null ? 15 : 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors'
    }).addTo(leafletMap);
    leafletMarker = L.marker([startLat, startLng], { draggable: true }).addTo(leafletMap);
    leafletMap.on('click', (e) => setMapPin(e.latlng.lat, e.latlng.lng, false));
    leafletMarker.on('dragend', () => {
      const ll = leafletMarker.getLatLng();
      setMapPin(ll.lat, ll.lng, false);
    });
  } else {
    leafletMap.setView([startLat, startLng], pickedLat != null ? 15 : 12);
    leafletMarker.setLatLng([startLat, startLng]);
  }
  setTimeout(() => leafletMap.invalidateSize(), 60);
  setMapPin(startLat, startLng, false);
  if (pickedLat == null && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => setMapPin(pos.coords.latitude, pos.coords.longitude, true),
      () => { /* permission denied: keep default view */ },
      { timeout: 8000 }
    );
  }
});
$('mapCancelBtn').addEventListener('click', () => $('mapModal').classList.add('hidden'));
$('mapUseBtn').addEventListener('click', () => {
  if (mapLat == null) { $('mapModal').classList.add('hidden'); return; }
  pickedLat = Math.round(mapLat * 1000000) / 1000000;
  pickedLng = Math.round(mapLng * 1000000) / 1000000;
  if (mapPlaceName) {
    $('locationName').value = mapPlaceName;
    rememberLocation(mapPlaceName);
  }
  $('mapMessage').textContent = 'Location selected from map' + (mapPlaceName ? ': ' + mapPlaceName : '') + '.';
  $('mapModal').classList.add('hidden');
});


resetForm();
fillSettings();
renderAll();
if (isFirstRun) setupFirstRun();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
