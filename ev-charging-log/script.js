'use strict';

const SESSIONS_KEY = 'evChargingLog.sessions.v1';
const corruptedStorageKeys = {};
const SETTINGS_KEY = 'evChargingLog.settings.v1';
// Safe storage: localStorage throws in some contexts (iPhone test file opened
// from Files/chat preview = opaque/file origin, private mode, blocked storage).
// Never let that break the app — fall back to in-memory storage for the session.
const memoryStore = {};
let storagePersistent = true;
function storageGet(key) {
  try { return localStorage.getItem(key); }
  catch (e) { storagePersistent = false; return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null; }
}
function storageSet(key, value) {
  memoryStore[key] = value;
  try { localStorage.setItem(key, value); return true; }
  catch (e) { storagePersistent = false; return false; }
}
function storageRemove(key) {
  delete memoryStore[key];
  try { localStorage.removeItem(key); } catch (e) { storagePersistent = false; }
}
const DEFAULT_SETTINGS = { batteryKwh: 45, homeTariff: 15, outsideTariff: 15, chargerKw: 3.3, meterReading: '', vehicleType: 'car', carModel: 'Tata Nexon EV 45', carName: 'Tata Nexon EV 45', customCarName: '', chargingLossAcPct: 10, chargingLossDcPct: 5, petrolPriceInr: 105, petrolMileageKmL: 15, petrolCarMileageKmL: 15, petrolTwoWheelerMileageKmL: 45, lowBatteryEnabled: true, lowBatteryLimitPct: 20, lowBatteryNotify: true, lowBatteryRemind2h: true, lowBatteryDismissedSig: '', lowBatteryNotifiedSig: '', lowBatteryNotifiedAt: 0, electricityBoardName: 'TNEB / TNPDCL', electricityPaymentUrl: 'https://www.tnebnet.org/awp/login', electricityAppUrl: '' };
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

// EV scooters sold in India: [brand, [[model name, battery kWh], ...]]
// Battery figures are commonly published nominal pack sizes; variants listed separately.
const SCOOTER_MODELS = [
  ['Ola Electric', [['Ola S1 Pro 4', 4], ['Ola S1 Pro+ 5.2', 5.2], ['Ola S1 Air 3', 3], ['Ola S1 X 2', 2], ['Ola S1 X 3', 3], ['Ola S1 X 4', 4]]],
  ['Ather', [['Ather 450X 3.7', 3.7], ['Ather 450S 2.9', 2.9], ['Ather Rizta S 2.9', 2.9], ['Ather Rizta Z 3.7', 3.7]]],
  ['TVS', [['TVS iQube 2.2', 2.2], ['TVS iQube 3.1', 3.1], ['TVS iQube S 3.5', 3.5], ['TVS iQube ST 3.5', 3.5], ['TVS iQube ST 5.3', 5.3], ['TVS X 4.4', 4.4], ['TVS Orbiter 3.1', 3.1]]],
  ['Bajaj', [['Bajaj Chetak C2501 2.5', 2.5], ['Bajaj Chetak 3001 3', 3], ['Bajaj Chetak 3202 3.2', 3.2], ['Bajaj Chetak 3501 3.5', 3.5], ['Bajaj Chetak 3502 3.5', 3.5]]],
  ['Hero Vida', [['Hero Vida V1 Plus 3.44', 3.44], ['Hero Vida V1 Pro 3.94', 3.94], ['Hero Vida VX2 Go 2.2', 2.2], ['Hero Vida VX2 Plus 3.4', 3.4], ['Hero Vida VX2 Plus 4.4', 4.4]]],
  ['Ampere', [['Ampere Magnus EX 2.3', 2.3], ['Ampere Magnus G Max 3', 3], ['Ampere Primus 3', 3], ['Ampere Nexus 3', 3], ['Ampere Nexus ST 3.5', 3.5], ['Ampere Zeal EX 2.3', 2.3], ['Ampere Reo 1.44', 1.44]]],
  ['Okinawa', [['Okinawa PraisePro 2.08', 2.08], ['Okinawa iPraise+ 3.6', 3.6], ['Okinawa Okhi-90 3.6', 3.6]]],
  ['Pure EV', [['Pure EV ePluto 7G 1.8', 1.8], ['Pure EV ePluto 7G Max 3.5', 3.5], ['Pure EV eTrance Neo 3', 3]]],
  ['Simple Energy', [['Simple One 5', 5], ['Simple Dot One 3.7', 3.7]]],
  ['River', [['River Indie 4', 4]]],
  ['Bounce', [['Bounce Infinity E1 1.9', 1.9]]],
  ['Honda', [['Honda Activa e: 3', 3]]],
  ['Suzuki', [['Suzuki e-Access 3.07', 3.07]]],
  ['EeVe', [['EeVe Soul 2.16', 2.16]]],
  ['Lectrix', [['Lectrix LXS 2.3', 2.3], ['Lectrix SX25 1.3', 1.3]]],
  ['BattRE', [['BattRE One 1.44', 1.44], ['BattRE Storie 3.1', 3.1]]],
  ['Komaki', [['Komaki Venice Eco 3', 3], ['Komaki Venice Ultra 3.6', 3.6], ['Komaki SE 3', 3], ['Komaki LY 3.6', 3.6]]],
  ['BGauss', [['BGauss D15 3.2', 3.2]]]
];
// EV bikes / motorcycles sold in India.
const BIKE_MODELS = [
  ['Ola Electric', [['Ola Roadster X 2.5', 2.5], ['Ola Roadster X 3.5', 3.5], ['Ola Roadster X 4.5', 4.5], ['Ola Roadster X+ 4.5', 4.5], ['Ola Roadster X+ 9.1', 9.1], ['Ola Roadster 4.5', 4.5], ['Ola Roadster 6', 6]]],
  ['Revolt', [['Revolt RV1 2.2', 2.2], ['Revolt RV1+ 3.24', 3.24], ['Revolt RV400 3.24', 3.24], ['Revolt RV BlazeX 3.24', 3.24], ['Revolt RVX 3.24', 3.24]]],
  ['Ultraviolette', [['Ultraviolette F77 Mach 2 7.1', 7.1], ['Ultraviolette F77 Mach 2 Recon 10.3', 10.3], ['Ultraviolette F77 SuperStreet 7.1', 7.1], ['Ultraviolette X-47 7.5', 7.5], ['Ultraviolette X-47 11', 11]]],
  ['Matter', [['Matter Aera 5000 5', 5], ['Matter Aera 5000+ 5', 5]]],
  ['Tork', [['Tork Kratos 4', 4], ['Tork Kratos R 4', 4]]],
  ['Oben', [['Oben Rorr EZ Sigma 3.4', 3.4], ['Oben Rorr EZ Sigma 4.4', 4.4], ['Oben Rorr EVO 3.4', 3.4]]],
  ['Raptee', [['Raptee T30 5.4', 5.4]]],
  ['Pure EV', [['Pure EV ecoDryft 3', 3], ['Pure EV ecoDryft 350 3.5', 3.5], ['Pure EV eTryst 350 3.5', 3.5]]],
  ['Komaki', [['Komaki Ranger 4', 4], ['Komaki MX16 Pro 5', 5]]],
  ['Royal Enfield', [['Royal Enfield Flying Flea C6 3.91', 3.91]]]
];
const VEHICLE_MODELS = { car: EV_MODELS, scooter: SCOOTER_MODELS, bike: BIKE_MODELS };
const VEHICLE_LABELS = { car: 'Car', scooter: 'Scooter', bike: 'Bike' };
function modelsForType(type) { return VEHICLE_MODELS[type] || EV_MODELS; }
function typeOfModel(name) {
  for (const type of Object.keys(VEHICLE_MODELS)) {
    for (const [, models] of VEHICLE_MODELS[type]) if (models.some(([n]) => n === name)) return type;
  }
  return null;
}
const CUSTOM_MODEL = '__custom__';
const PROVIDERS = ['Home', 'Tata Power EZ Charge', 'Statiq', 'ChargeZone', 'Zeon Charging', 'Jio-bp Pulse', 'BPCL', 'IOCL', 'HPCL', 'Kazam', 'Relux Electric', 'Shell Recharge', 'Ather Grid', 'Tesla', 'ChargePoint', 'Ionity', 'Other'];
let chargeType = 'AC';
// v3.27 charger power per session: choice is 'unsure', 'custom', or a
// chip value as string (e.g. '3.3', '60'). Saved as chargerPowerKw.
const CHARGER_POWERS = { AC: [3.3, 7.4, 11, 22], DC: [30, 50, 60, 120, 150, 240] };
let chargerPowerChoice = 'unsure';
let chargerPowerTouched = false;
let providerTouched = false;
let chargeTypeTouched = false;
let endSocBeforeFull = '';
let pickedLat = null;
let pickedLng = null;

// ---- Stored-data sanitization (v3.9 stability) ----
// localStorage / backup files can contain malformed or hostile records
// (old app versions, corrupted storage, edited backup files). Anything
// loaded is cleaned here so one bad record can never crash the app,
// show NaN, or inject HTML. Valid records are preserved as-is.
function isValidDateStr(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return false;
  // Compare calendar components in UTC. Parsing local midnight and then
  // calling toISOString() shifts the date back a day in timezones ahead of
  // UTC (for example IST), which wrongly rejected every valid local date.
  const parts = d.split('-').map(Number);
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.getUTCFullYear() === parts[0] &&
    dt.getUTCMonth() === parts[1] - 1 &&
    dt.getUTCDate() === parts[2];
}
function localDateStr(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
    '-' + String(d.getDate()).padStart(2, '0');
}
function localTimeStr(d) {
  d = d || new Date();
  return String(d.getHours()).padStart(2, '0') + ':' +
    String(d.getMinutes()).padStart(2, '0');
}
function isValidTimeStr(t) {
  if (!/^\d{2}:\d{2}$/.test(t || '')) return false;
  const parts = t.split(':').map(Number);
  return parts[0] >= 0 && parts[0] <= 23 && parts[1] >= 0 && parts[1] <= 59;
}
function safeSessionId(raw, fallback) {
  if (typeof raw === 'number' && isFinite(raw)) return raw;
  if (typeof raw === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw)) return raw;
  return fallback;
}
function sanitizeSessionRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const date = String(raw.date || '');
  const startTime = String(raw.startTime || '').slice(0, 5);
  const startSoc = Number(raw.startSoc);
  if (!isValidDateStr(date) || !isValidTimeStr(startTime)) return null;
  if (!isFinite(startSoc) || startSoc < 0 || startSoc > 100) return null;
  const endSoc = raw.endSoc == null || raw.endSoc === '' ? null : Number(raw.endSoc);
  const endTime = raw.endTime ? String(raw.endTime).slice(0, 5) : null;
  // v3.40: endSoc without endTime is the charging target while still
  // charging (manual/auto estimate). endTime without endSoc is invalid.
  if (endTime != null && endSoc == null) return null;
  if (endSoc != null && (!isFinite(endSoc) || endSoc <= startSoc || endSoc > 100)) return null;
  if (endTime != null && !isValidTimeStr(endTime)) return null;
  const num = (v) => (v == null || v === '' || !isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));
  const str = (v, max) => String(v == null ? '' : v).slice(0, max || 200);
  const lat = raw.latitude == null || raw.latitude === '' || !isFinite(Number(raw.latitude)) ? null : Number(raw.latitude);
  const lng = raw.longitude == null || raw.longitude === '' || !isFinite(Number(raw.longitude)) ? null : Number(raw.longitude);
  const latOk = lat != null && lat >= -90 && lat <= 90 ? lat : null;
  const lngOk = lng != null && lng >= -180 && lng <= 180 ? lng : null;
  return {
    id: safeSessionId(raw.id, 'restored-' + date + '-' + startTime.replace(':', '') + '-' + startSoc),
    date: date,
    startTime: startTime,
    endTime: endTime,
    startSoc: startSoc,
    endSoc: endSoc,
    location: raw.location === 'outside' ? 'outside' : 'home',
    tariffUsed: num(raw.tariffUsed),
    unitsKwh: num(raw.unitsKwh),
    costInr: num(raw.costInr),
    durationMin: num(raw.durationMin),
    provider: raw.provider ? str(raw.provider, 80) : null,
    providerOther: str(raw.providerOther, 80),
    chargeType: ['AC', 'DC', 'unsure'].includes(raw.chargeType) ? raw.chargeType : null,
    chargerPowerKw: (num(raw.chargerPowerKw) > 0 && num(raw.chargerPowerKw) <= 1000)
      ? num(raw.chargerPowerKw) : null,
    odometerKm: num(raw.odometerKm),
    chargedToFull: !!raw.chargedToFull,
    note: str(raw.note, 500),
    locationName: str(raw.locationName, 200),
    vehicleId: (typeof raw.vehicleId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.vehicleId))
      ? raw.vehicleId
      : (typeof raw.vehicleId === 'number' && isFinite(raw.vehicleId) ? String(raw.vehicleId) : null),
    batteryKwhSnapshot: num(raw.batteryKwhSnapshot) || null,
    vehicleNameSnapshot: str(raw.vehicleNameSnapshot, 120),
    vehicleTypeSnapshot: str(raw.vehicleTypeSnapshot, 20),
    chargingLossPct: num(raw.chargingLossPct),
    batteryAddedKwh: num(raw.batteryAddedKwh),
    consumedKwh: num(raw.consumedKwh),
    consumedEstimated: raw.consumedEstimated == null ? null : !!raw.consumedEstimated,
    unitsOverride: num(raw.unitsOverride) || null,
    totalCostOverride: num(raw.totalCostOverride),
    latitude: latOk != null && lngOk != null ? latOk : null,
    longitude: latOk != null && lngOk != null ? lngOk : null,
    // Rollback data-safety: preserve (but do not use) fields written by
    // v3.38/v3.39 so downgrading never strips a user's saved session data.
    targetSoc: num(raw.targetSoc),
    liveAnchorSoc: num(raw.liveAnchorSoc),
    liveAnchorAt: num(raw.liveAnchorAt),
    liveEstimateOff: raw.liveEstimateOff === true,
    liveRateSnapshot: num(raw.liveRateSnapshot),
    liveLossPct: num(raw.liveLossPct),
    carCalibSpeedPerHour: num(raw.carCalibSpeedPerHour),
    carCalibRemainingMin: num(raw.carCalibRemainingMin),
    carCalibSoc: num(raw.carCalibSoc),
    carCalibAt: num(raw.carCalibAt),
    carCalibTargetSoc: num(raw.carCalibTargetSoc),
    estimatedHours: (num(raw.estimatedHours) != null && num(raw.estimatedHours) <= 72) ? Math.floor(num(raw.estimatedHours)) : null,
    estimatedMinutes: (num(raw.estimatedMinutes) != null && num(raw.estimatedMinutes) <= 59) ? Math.floor(num(raw.estimatedMinutes)) : null,
    estimatedDurationMin: (num(raw.estimatedDurationMin) > 0 && num(raw.estimatedDurationMin) <= 72 * 60 + 59) ? num(raw.estimatedDurationMin) : null,
    updatedAt: num(raw.updatedAt) || Date.now()
  };
}
function sanitizeVehicleRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const type = VEHICLE_MODELS[raw.type] ? raw.type
    : (VEHICLE_MODELS[raw.vehicleType] ? raw.vehicleType : 'car');
  const model = typeof raw.model === 'string' ? raw.model.slice(0, 120)
    : (typeof raw.carModel === 'string' ? raw.carModel.slice(0, 120) : '');
  const name = (typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim()
    : (typeof raw.carName === 'string' && raw.carName.trim() ? raw.carName.trim()
      : (model && model !== CUSTOM_MODEL ? model : 'My Vehicle'))).slice(0, 120);
  const fuel = ['electric','petrol','diesel','cng','hybrid'].includes(raw.fuel) ? raw.fuel : 'electric';
  const kwhRaw = raw.batteryKwh != null ? raw.batteryKwh : raw.batteryKwhSnapshot;
  const batteryKwh = isFinite(Number(kwhRaw)) && Number(kwhRaw) > 0 ? Number(kwhRaw)
    : (fuel === 'electric' || fuel === 'hybrid' ? (modelKwh(model) || DEFAULT_SETTINGS.batteryKwh) : null);
  const posOrNull = (v) => (v != null && v !== '' && isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null);
  const id = (typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.id)) ? raw.id
    : (typeof raw.id === 'number' && isFinite(raw.id) ? String(raw.id) : null);
  return {
    id: id,
    name: name,
    type: type,
    brand: typeof raw.brand === 'string' ? raw.brand.slice(0, 80) : (brandOfModelSafe(model, type) || ''),
    model: model || CUSTOM_MODEL,
    batteryKwh: batteryKwh,
    // v3.17: per-vehicle petrol comparison mileage; null = type default
    // (car 15 km/litre, scooter/bike 45 km/litre from Settings).
    petrolMileageKmL: isFinite(Number(raw.petrolMileageKmL)) && Number(raw.petrolMileageKmL) > 0
      ? Number(raw.petrolMileageKmL) : null,
    // v3.30 My Garage fields. Old vehicles migrate as electric.
    fuel: fuel,
    plate: typeof raw.plate === 'string' ? raw.plate.trim().slice(0, 20) : '',
    tankLitres: posOrNull(raw.tankLitres) > 0 ? posOrNull(raw.tankLitres) : null,
    purchaseDate: isValidDateStr(raw.purchaseDate) ? raw.purchaseDate : '',
    odometerKm: posOrNull(raw.odometerKm),
    // v3.42 Vehicle Health Card fields (optional; old vehicles get null/'').
    nextServiceKm: posOrNull(raw.nextServiceKm) > 0 ? posOrNull(raw.nextServiceKm) : null,
    nextServiceDate: isValidDateStr(raw.nextServiceDate) ? raw.nextServiceDate : '',
    insuranceExpiryDate: isValidDateStr(raw.insuranceExpiryDate) ? raw.insuranceExpiryDate : '',
    tyreRotationLastKm: posOrNull(raw.tyreRotationLastKm),
    tyreRotationLastDate: isValidDateStr(raw.tyreRotationLastDate) ? raw.tyreRotationLastDate : '',
    tyreRotationIntervalKm: posOrNull(raw.tyreRotationIntervalKm) > 0 ? posOrNull(raw.tyreRotationIntervalKm) : null,
    // v3.44 Service Booking Helper fields (optional; no personal defaults).
    serviceCentreName: typeof raw.serviceCentreName === 'string' ? raw.serviceCentreName.trim().slice(0, 120) : '',
    serviceCentrePhone: typeof raw.serviceCentrePhone === 'string' ? raw.serviceCentrePhone.trim().slice(0, 24) : '',
    serviceCentreWhatsapp: typeof raw.serviceCentreWhatsapp === 'string' ? raw.serviceCentreWhatsapp.trim().slice(0, 24) : '',
    serviceCentreMapLink: typeof raw.serviceCentreMapLink === 'string' && /^https:\/\/[^\s]+$/i.test(raw.serviceCentreMapLink.trim())
      ? raw.serviceCentreMapLink.trim().slice(0, 500) : '',
    // v3.45: optional address (from map search or manual); old data gets ''.
    serviceCentreAddress: typeof raw.serviceCentreAddress === 'string' ? raw.serviceCentreAddress.trim().slice(0, 300) : '',
    servicePreferredDate: isValidDateStr(raw.servicePreferredDate) ? raw.servicePreferredDate : '',
    isDefault: raw.isDefault === true
  };
}
function brandOfModelSafe(name, type) {
  const lists = type && VEHICLE_MODELS[type] ? [VEHICLE_MODELS[type]] : Object.values(VEHICLE_MODELS);
  for (const list of lists) for (const [brand, models] of list) if (models.some(([n]) => n === name)) return brand;
  return null;
}

const GARAGE_RECORD_TYPES = ['Service','Insurance','PUC','RC','Tyre','Repair','Accessory','Other'];
const GARAGE_DOC_TYPES = ['RC','Insurance','PUC','Driving Licence','Other'];
function sanitizeGarageRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!isValidDateStr(raw.date)) return null;
  const num = (v) => (v == null || v === '' || !isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));
  const id = (typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.id)) ? raw.id : null;
  const vehicleId = (typeof raw.vehicleId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.vehicleId)) ? raw.vehicleId : null;
  if (!vehicleId) return null;
  return { id: id, vehicleId: vehicleId,
    type: GARAGE_RECORD_TYPES.includes(raw.type) ? raw.type : 'Other',
    date: raw.date, odometerKm: num(raw.odometerKm), cost: num(raw.cost),
    nextDueDate: isValidDateStr(raw.nextDueDate) ? raw.nextDueDate : '',
    nextDueKm: num(raw.nextDueKm), notes: String(raw.notes || '').slice(0, 500) };
}
function sanitizeGarageDocument(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = (typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.id)) ? raw.id : null;
  const vehicleId = (typeof raw.vehicleId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.vehicleId)) ? raw.vehicleId : null;
  if (!vehicleId) return null;
  const link = typeof raw.link === 'string' && /^https:\/\/[^\s]+$/i.test(raw.link.trim())
    ? raw.link.trim().slice(0, 500) : '';
  return { id: id, vehicleId: vehicleId,
    type: GARAGE_DOC_TYPES.includes(raw.type) ? raw.type : 'Other',
    expiryDate: isValidDateStr(raw.expiryDate) ? raw.expiryDate : '',
    link: link, notes: String(raw.notes || '').slice(0, 500) };
}
function sanitizeGarageList(rawList, fn, prefix) {
  const seen = new Set();
  return (Array.isArray(rawList) ? rawList : []).map(fn).filter(Boolean).filter((x) => {
    if (!x.id) x.id = prefix + '-' + (seen.size + 1);
    if (seen.has(x.id)) return false;
    seen.add(x.id); return true;
  });
}
const TRIP_PURPOSES = ['Office','Family','Highway','Other'];
function sanitizeTripRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!isValidDateStr(raw.date)) return null;
  const num = (v) => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));
  const id = (typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.id)) ? raw.id : null;
  const vehicleId = (typeof raw.vehicleId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.vehicleId)) ? raw.vehicleId : null;
  if (!vehicleId) return null;
  const startOdo = num(raw.startOdometerKm), endOdo = num(raw.endOdometerKm);
  const startSoc = num(raw.startSoc), endSoc = num(raw.endSoc);
  const charged = num(raw.chargedDuringPct) || 0;
  if (startOdo == null || endOdo == null || endOdo <= startOdo) return null;
  if (startSoc == null || endSoc == null || startSoc < 0 || startSoc > 100 || endSoc < 0 || endSoc > 100) return null;
  if (charged < 0 || charged > 200 || startSoc - endSoc + charged <= 0) return null;
  const pos = (v) => (num(v) != null && num(v) > 0 ? num(v) : null);
  return { id: id, vehicleId: vehicleId, date: raw.date,
    fromPlace: String(raw.fromPlace || '').slice(0, 120),
    toPlace: String(raw.toPlace || '').slice(0, 120),
    purpose: TRIP_PURPOSES.includes(raw.purpose) ? raw.purpose : '',
    tripType: raw.tripType === 'round' ? 'round' : 'oneway',
    startOdometerKm: startOdo, endOdometerKm: endOdo,
    startSoc: startSoc, endSoc: endSoc, chargedDuringPct: charged,
    notes: String(raw.notes || '').slice(0, 500),
    batteryKwhSnapshot: pos(raw.batteryKwhSnapshot),
    rateUsed: num(raw.rateUsed) != null && num(raw.rateUsed) >= 0 ? num(raw.rateUsed) : null,
    chargingLossPct: num(raw.chargingLossPct) != null && num(raw.chargingLossPct) >= 0 && num(raw.chargingLossPct) <= 50 ? num(raw.chargingLossPct) : null,
    createdAt: pos(raw.createdAt) || Date.now(),
    updatedAt: pos(raw.updatedAt) || Date.now() };
}
const CARPOOL_STATUSES = ['received','partial','pending'];
const CARPOOL_PAYMENT_MODES = ['upi','cash','other'];
function sanitizeCarpoolRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!isValidDateStr(raw.date)) return null;
  const num = (v) => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));
  const seats = num(raw.seats);
  const amountPerPerson = num(raw.amountPerPerson);
  const amountReceived = num(raw.amountReceived);
  if (seats == null || Math.floor(seats) !== seats || seats < 1 || seats > 20) return null;
  if (amountPerPerson == null || amountPerPerson < 0) return null;
  if (amountReceived == null || amountReceived < 0) return null;
  const totalRaw = num(raw.totalExpected);
  const totalExpected = totalRaw != null && totalRaw >= 0
    ? Math.round(totalRaw * 100) / 100
    : Math.round(seats * amountPerPerson * 100) / 100;
  const id = (typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.id)) ? raw.id : null;
  const vehicleId = (typeof raw.vehicleId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw.vehicleId)) ? raw.vehicleId : null;
  const pos = (v) => (num(v) != null && num(v) > 0 ? num(v) : null);
  return { id: id, vehicleId: vehicleId, date: raw.date,
    tripType: raw.tripType === 'round' ? 'round' : 'oneway',
    fromPlace: String(raw.fromPlace || '').slice(0, 120),
    toPlace: String(raw.toPlace || '').slice(0, 120),
    seats: seats,
    amountPerPerson: Math.round(amountPerPerson * 100) / 100,
    totalExpected: totalExpected,
    amountReceived: Math.round(amountReceived * 100) / 100,
    paymentMode: CARPOOL_PAYMENT_MODES.includes(raw.paymentMode) ? raw.paymentMode : 'other',
    status: CARPOOL_STATUSES.includes(raw.status) ? raw.status : 'pending',
    note: String(raw.note || '').slice(0, 500),
    createdAt: pos(raw.createdAt) || Date.now(),
    updatedAt: pos(raw.updatedAt) || Date.now() };
}
function isSafeAppUrl(u) {
  return !!u && !/\s/.test(u) && /^(https|intent|[a-z][a-z0-9+.-]*):\/\//i.test(u) &&
    !/^(javascript|data|file|vbscript):/i.test(u);
}
function sanitizeSettingsRecord(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = Object.assign({}, DEFAULT_SETTINGS, src);
  const pos = (v, fb) => (isFinite(Number(v)) && Number(v) > 0 ? Number(v) : fb);
  const nonNeg = (v, fb) => (isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : fb);
  out.batteryKwh = pos(src.batteryKwh, DEFAULT_SETTINGS.batteryKwh);
  out.homeTariff = nonNeg(src.homeTariff, DEFAULT_SETTINGS.homeTariff);
  out.outsideTariff = nonNeg(src.outsideTariff, DEFAULT_SETTINGS.outsideTariff);
  out.chargerKw = nonNeg(src.chargerKw, DEFAULT_SETTINGS.chargerKw);
  out.chargingLossAcPct = Math.min(50, nonNeg(src.chargingLossAcPct, DEFAULT_SETTINGS.chargingLossAcPct));
  out.chargingLossDcPct = Math.min(50, nonNeg(src.chargingLossDcPct, DEFAULT_SETTINGS.chargingLossDcPct));
  out.petrolPriceInr = pos(src.petrolPriceInr, DEFAULT_SETTINGS.petrolPriceInr);
  // v3.17 migration: legacy petrolMileageKmL was the (car) comparison mileage.
  out.petrolCarMileageKmL = pos(src.petrolCarMileageKmL,
    pos(src.petrolMileageKmL, DEFAULT_SETTINGS.petrolCarMileageKmL));
  out.petrolTwoWheelerMileageKmL = pos(src.petrolTwoWheelerMileageKmL,
    DEFAULT_SETTINGS.petrolTwoWheelerMileageKmL);
  out.petrolMileageKmL = out.petrolCarMileageKmL; // legacy field kept in sync
  out.meterReading = src.meterReading == null ? '' : String(src.meterReading).slice(0, 30);
  out.vehicleType = VEHICLE_MODELS[src.vehicleType] ? src.vehicleType : null;
  out.carModel = typeof src.carModel === 'string' ? src.carModel.slice(0, 120) : '';
  out.carName = typeof src.carName === 'string' ? src.carName.slice(0, 120) : '';
  out.customCarName = typeof src.customCarName === 'string' ? src.customCarName.slice(0, 120) : '';
  // Multiple vehicles (v3.11). Legacy single-vehicle fields stay in sync
  // with the selected vehicle for backward compatibility.
  const seenVeh = new Set();
  out.vehicles = (Array.isArray(src.vehicles) ? src.vehicles : [])
    .map(sanitizeVehicleRecord).filter(Boolean)
    .filter((v) => {
      if (!v.id) v.id = 'vehicle-' + (seenVeh.size + 1);
      if (seenVeh.has(v.id)) return false;
      seenVeh.add(v.id); return true;
    });
  out.selectedVehicleId = typeof src.selectedVehicleId === 'string' &&
    out.vehicles.some((v) => v.id === src.selectedVehicleId) ? src.selectedVehicleId : null;
  out.garageRecords = sanitizeGarageList(src.garageRecords, sanitizeGarageRecord, 'garage-record');
  out.garageDocuments = sanitizeGarageList(src.garageDocuments, sanitizeGarageDocument, 'garage-doc');
  out.trips = sanitizeGarageList(src.trips, sanitizeTripRecord, 'trip');
  // Carpool (v3.50). Old data without carpools gets an empty list.
  out.carpools = sanitizeGarageList(src.carpools, sanitizeCarpoolRecord, 'carpool');
  // Low battery warning (v3.36)
  out.lowBatteryEnabled = src.lowBatteryEnabled !== false;
  out.lowBatteryLimitPct = isFinite(Number(src.lowBatteryLimitPct)) && Number(src.lowBatteryLimitPct) >= 1 && Number(src.lowBatteryLimitPct) <= 99
    ? Math.round(Number(src.lowBatteryLimitPct)) : 20;
  out.lowBatteryNotify = src.lowBatteryNotify !== false;
  out.lowBatteryRemind2h = src.lowBatteryRemind2h !== false;
  out.lowBatteryDismissedSig = typeof src.lowBatteryDismissedSig === 'string' ? src.lowBatteryDismissedSig.slice(0, 200) : '';
  out.lowBatteryNotifiedSig = typeof src.lowBatteryNotifiedSig === 'string' ? src.lowBatteryNotifiedSig.slice(0, 200) : '';
  out.lowBatteryNotifiedAt = isFinite(Number(src.lowBatteryNotifiedAt)) && Number(src.lowBatteryNotifiedAt) > 0 ? Number(src.lowBatteryNotifiedAt) : 0;
  // Electricity bill payment (v3.48): board name + https payment link only.
  // No password/consumer number is ever stored. Old data gets defaults.
  out.electricityBoardName = typeof src.electricityBoardName === 'string' && src.electricityBoardName.trim()
    ? src.electricityBoardName.trim().slice(0, 80) : DEFAULT_SETTINGS.electricityBoardName;
  out.electricityPaymentUrl = typeof src.electricityPaymentUrl === 'string' && /^https:\/\/[^\s]+$/i.test(src.electricityPaymentUrl.trim())
    ? src.electricityPaymentUrl.trim().slice(0, 500) : DEFAULT_SETTINGS.electricityPaymentUrl;
  // v3.49 optional app link: blank = auto (official TNEB app). Allow
  // https / intent / app schemes, never script-bearing schemes.
  out.electricityAppUrl = typeof src.electricityAppUrl === 'string' && isSafeAppUrl(src.electricityAppUrl.trim())
    ? src.electricityAppUrl.trim().slice(0, 500) : '';
  return out;
}
function vehicleIcon(type) { return type === 'scooter' ? '🛵' : (type === 'bike' ? '🏍️' : '🚗'); }
function vehicleFromLegacyFields(s) {
  return sanitizeVehicleRecord({
    id: 'vehicle-main',
    name: s.carName || s.customCarName || s.carModel || 'My Vehicle',
    type: s.vehicleType || typeOfModel(s.carModel) || 'car',
    brand: brandOfModelSafe(s.carModel, s.vehicleType) || '',
    model: s.carModel || CUSTOM_MODEL,
    batteryKwh: s.batteryKwh
  });
}
function ensureVehicles(s) {
  if (!Array.isArray(s.vehicles) || !s.vehicles.length) {
    s.vehicles = [vehicleFromLegacyFields(s)];
  }
  if (!s.selectedVehicleId || !s.vehicles.some((v) => v.id === s.selectedVehicleId)) {
    s.selectedVehicleId = s.vehicles[0].id;
  }
  if (!Array.isArray(s.garageRecords)) s.garageRecords = [];
  if (!Array.isArray(s.garageDocuments)) s.garageDocuments = [];
  if (!Array.isArray(s.trips)) s.trips = [];
  if (!Array.isArray(s.carpools)) s.carpools = [];
  const defaults = s.vehicles.filter((v) => v.isDefault);
  if (!defaults.length) {
    const d = s.vehicles.find((v) => v.id === s.selectedVehicleId) || s.vehicles[0];
    if (d) d.isDefault = true;
  } else if (defaults.length > 1) {
    defaults.slice(1).forEach((v) => { v.isDefault = false; });
  }
  return s;
}
function getVehicle(id) {
  ensureVehicles(settings);
  return settings.vehicles.find((v) => v.id === id) || null;
}
function selectedVehicle() {
  ensureVehicles(settings);
  return getVehicle(settings.selectedVehicleId) || settings.vehicles[0];
}
function syncLegacyFromVehicle(v) {
  if (!v) return;
  settings.vehicleType = v.type;
  settings.carModel = v.model;
  settings.carName = v.name;
  settings.customCarName = v.model === CUSTOM_MODEL ? v.name : (settings.customCarName || '');
  settings.batteryKwh = v.batteryKwh;
}
function updateSelectedVehicleFromLegacy() {
  const v = selectedVehicle();
  if (!v) return;
  v.type = settings.vehicleType || v.type;
  v.model = settings.carModel || v.model;
  v.name = settings.carName || v.name;
  v.brand = brandOfModelSafe(v.model, v.type) || v.brand || '';
  v.batteryKwh = Number(settings.batteryKwh) > 0 ? Number(settings.batteryKwh) : v.batteryKwh;
}
function sessionVehicle(s) {
  return (s && s.vehicleId && getVehicle(s.vehicleId)) || null;
}
function sessionVehicleName(s) {
  const v = sessionVehicle(s);
  return (v && v.name) || s.vehicleNameSnapshot || settings.carName || 'Vehicle';
}
function sessionVehicleIcon(s) {
  const v = sessionVehicle(s);
  return vehicleIcon((v && v.type) || s.vehicleTypeSnapshot || settings.vehicleType);
}

const LOCATIONS_KEY = 'evChargingLog.locations.v1';
let savedLocations = load(LOCATIONS_KEY, [], (v) => Array.isArray(v));
if (!Array.isArray(savedLocations)) savedLocations = [];
savedLocations = savedLocations
  .filter((x) => typeof x === 'string' && x.trim())
  .map((x) => x.trim().slice(0, 200))
  .filter((x, i, arr) => arr.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
function modelKwh(name) {
  for (const type of Object.keys(VEHICLE_MODELS)) {
    for (const [, models] of VEHICLE_MODELS[type]) {
      for (const [n, kwh] of models) if (n === name) return kwh;
    }
  }
  return null;
}


const rawStoredSessions = load(SESSIONS_KEY, [], (v) => Array.isArray(v));
let sessions = [];
{
  const seenIds = new Set();
  let droppedRecords = 0;
  (Array.isArray(rawStoredSessions) ? rawStoredSessions : []).forEach((raw, i) => {
    const clean = sanitizeSessionRecord(raw);
    if (!clean) { droppedRecords++; return; }
    if (seenIds.has(String(clean.id))) clean.id = 'recovered-' + i + '-' + clean.date;
    seenIds.add(String(clean.id));
    sessions.push(clean);
  });
  if (droppedRecords > 0) {
    // Keep the original raw value preserved (recovery banner) and do not
    // overwrite it until the user acknowledges - same as corrupted JSON.
    preserveCorruptedValue(SESSIONS_KEY, storageGet(SESSIONS_KEY));
  }
}
const savedSettings = load(SETTINGS_KEY, {}, (v) => !!v && typeof v === 'object' && !Array.isArray(v));
const hadSavedSettings = Object.keys(savedSettings).length > 0;
const isFirstRun = !hadSavedSettings && sessions.length === 0;
let settings = sanitizeSettingsRecord(savedSettings);
if (!savedSettings.carModel && !savedSettings.carName) {
  // Existing user from before car selection: keep their battery size.
  if (Number(settings.batteryKwh) === 45) {
    settings.carModel = 'Tata Nexon EV 45'; settings.carName = 'Tata Nexon EV 45';
  } else {
    settings.carModel = CUSTOM_MODEL; settings.carName = 'Custom / Other'; settings.customCarName = '';
  }
}
if (!settings.vehicleType || !VEHICLE_MODELS[settings.vehicleType]) {
  settings.vehicleType = typeOfModel(settings.carModel) || 'car';
}
// v3.11 migration: existing settings vehicle becomes vehicles[0]; existing
// sessions (no vehicleId) are assigned to it. Ids/records preserved.
let migratedVehicleData = false;
if (!Array.isArray(settings.vehicles) || !settings.vehicles.length) migratedVehicleData = true;
ensureVehicles(settings);
syncLegacyFromVehicle(selectedVehicle());
sessions.forEach((s) => {
  if (!s.vehicleId) { s.vehicleId = settings.selectedVehicleId; migratedVehicleData = true; }
});
let vehicleFilter = 'all';
let historySearchText = '';
let historyExpandedMonths = null; // Set of month keys; null = latest month only
let historyVisibleCounts = {}; // month key -> entries shown (20 at a time)
let historyLatestMonthSeen = null;
let formVehicleId = settings.selectedVehicleId;
let editingVehicleId = null;
let garageVehicleId = null;
let garageTab = 'overview';
let editingGarageRecordId = null;
let editingGarageDocumentId = null;
let editingId = null;
// Carpool (v3.50) state. Declared early: renderSummary/renderAll run
// before the Carpool section below is reached.
let tripsCarpoolTab = 'trips';
let editingCarpoolId = null;
let carpoolStatus = 'received';
let carpoolStatusTouched = false;
let carpoolReceivedTouched = false;
let carpoolLastTotal = 0;
let cpViewYear = new Date().getFullYear();
let cpViewMonth = new Date().getMonth();
const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth(); // 0-11

const $ = (id) => document.getElementById(id);

// Corrupted-storage protection (v3.4): if saved data cannot be read, the raw
// value is preserved under a recovery key and the original key is NOT
// overwritten until the user acknowledges the recovery banner.
function preserveCorruptedValue(key, raw) {
  const recoveryKey = key + '.corrupt-backup';
  try {
    if (!storageGet(recoveryKey)) storageSet(recoveryKey, raw);
  } catch (e) { /* memory fallback already holds it via storageSet */ }
  corruptedStorageKeys[key] = recoveryKey;
}
function load(key, fallback, isValid) {
  const raw = storageGet(key);
  if (!raw) return fallback;
  try {
    const value = JSON.parse(raw);
    if (isValid && !isValid(value)) throw new Error('unexpected shape');
    return value;
  } catch (e) {
    preserveCorruptedValue(key, raw);
    return fallback;
  }
}
function hasCorruptedStorage() { return Object.keys(corruptedStorageKeys).length > 0; }
function acknowledgeCorruptedStorage() {
  // User action: preserved raw copies stay under their recovery keys;
  // normal saving may resume and overwrite the unreadable originals.
  Object.keys(corruptedStorageKeys).forEach((k) => delete corruptedStorageKeys[k]);
  const banner = document.getElementById('recoveryBanner');
  if (banner) banner.remove();
}
function showRecoveryBannerIfNeeded() {
  if (!hasCorruptedStorage() || document.getElementById('recoveryBanner')) return;
  const banner = document.createElement('section');
  banner.id = 'recoveryBanner';
  banner.className = 'recovery-banner';
  banner.setAttribute('role', 'alert');
  banner.innerHTML = '<strong>Saved data could not be read.</strong> ' +
    'Your old data has been preserved safely in the app and will not be overwritten. ' +
    'The app is showing an empty list for now. Restore a backup file in Settings &gt; Backup &amp; Restore, ' +
    'or tap below to continue with a fresh list (the preserved copy is kept).' +
    '<br><button type="button" class="secondary" id="recoveryAckBtn">Keep preserved copy and continue</button>';
  const main = document.querySelector('main') || document.body;
  main.insertBefore(banner, main.firstChild);
  document.getElementById('recoveryAckBtn').addEventListener('click', acknowledgeCorruptedStorage);
}
function saveAll() {
  // Returns false if persistent storage is unavailable; never throws.
  // Never overwrite a corrupted (unreadable) original until the user
  // acknowledges the recovery banner; the raw value is preserved separately.
  let a = true, b = true;
  if (!corruptedStorageKeys[SESSIONS_KEY]) a = storageSet(SESSIONS_KEY, JSON.stringify(sessions));
  else a = false;
  if (!corruptedStorageKeys[SETTINGS_KEY]) b = storageSet(SETTINGS_KEY, JSON.stringify(settings));
  else b = false;
  return a && b;
}
const SAVE_FAIL_MSG = '⚠️ Not saved permanently on this phone/browser. Your change is shown now but may be lost after closing. Please use Backup & Restore / Export now, and check storage/private mode.';
function warnSaveFailure() {
  try {
    let banner = document.getElementById('saveFailureBanner');
    if (!banner) {
      banner = document.createElement('section');
      banner.id = 'saveFailureBanner'; banner.className = 'recovery-banner'; banner.setAttribute('role','alert');
      const main = document.querySelector('main') || document.body;
      main.insertBefore(banner, main.firstChild);
    }
    banner.textContent = SAVE_FAIL_MSG;
  } catch (e) {}
  return false;
}
function saveAllOrWarn() { const ok = saveAll(); if (!ok) warnSaveFailure(); return ok; }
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
function lossPctFor(location, chargeType, opts) {
  if (opts && opts.lossPct != null && isFinite(Number(opts.lossPct))) return Number(opts.lossPct);
  if (chargeType === 'DC') return Number(settings.chargingLossDcPct != null ? settings.chargingLossDcPct : 5);
  if (chargeType === 'AC') return Number(settings.chargingLossAcPct != null ? settings.chargingLossAcPct : 10);
  // Not sure: home charging is normally AC; outside public charging is often DC.
  return location === 'outside'
    ? Number(settings.chargingLossDcPct != null ? settings.chargingLossDcPct : 5)
    : Number(settings.chargingLossAcPct != null ? settings.chargingLossAcPct : 10);
}
// Battery energy added != electricity consumed. Consumed is the actual
// bill/meter units when entered; otherwise it is estimated from battery
// energy added plus charging loss, and must be labelled as estimated.
function calculate(startSoc, endSoc, location, tariffUsed, unitsOverride, totalCostOverride, opts) {
  opts = opts || {};
  const increase = round2(Number(endSoc) - Number(startSoc));
  const capacity = opts.batteryKwh != null && Number(opts.batteryKwh) > 0
    ? Number(opts.batteryKwh) : Number(settings.batteryKwh);
  const batteryAddedKwh = round2((increase / 100) * capacity);
  const lossPct = lossPctFor(location, opts.chargeType, opts);
  const hasActualUnits = unitsOverride != null && Number(unitsOverride) > 0;
  const consumedKwh = hasActualUnits
    ? round2(Number(unitsOverride))
    : round2(batteryAddedKwh * (1 + lossPct / 100));
  const consumedEstimated = !hasActualUnits;
  const tariff = tariffUsed != null ? Number(tariffUsed) : tariffFor(location);
  const cost = totalCostOverride != null && Number(totalCostOverride) >= 0
    ? round2(Number(totalCostOverride))
    : round2(consumedKwh * tariff);
  const costPerPercent = increase > 0 ? round2(cost / increase) : 0;
  const pricePerKwh = consumedKwh > 0 ? round2(cost / consumedKwh) : 0;
  return { increase, batteryAddedKwh, consumedKwh, consumedEstimated, lossPct,
    batteryKwh: capacity, units: consumedKwh, cost, costPerPercent, tariff, pricePerKwh };
}
// ---- v3.41 charging time estimate (manual hr/min or auto from kWh) ----
// Manual estimated hr/min always wins. Blank = auto estimate.
// AC (car-dashboard style, Seenu's Nexon 45 kWh at home 3.3 kW:
// 63% -> 100% in 7 hr 30 min, so effective power 16.65/7.5 = 2.22 kW
// = 0.673 x charger kW):
//   hours = ((target-start)/100 * battery kWh) / (charger kW * 0.673)
// This scales with battery size and charger power for every vehicle.
// DC keeps the existing Settings charging-loss logic:
//   hours = ((target-start)/100 * battery kWh) / (charger kW * (1-loss%))
const AC_DASHBOARD_ESTIMATE_FACTOR = 0.673;
function isAcChargingEstimate(location, chargeType) {
  if (chargeType === 'DC') return false;
  if (chargeType === 'AC') return true;
  // Not sure: home charging is normally AC; outside is often DC
  // (same assumption as lossPctFor).
  return location !== 'outside';
}
function autoEstimateDurationMin(startSoc, targetSoc, batteryKwh, chargerKw, lossPct, chargeType, location) {
  const start = Number(startSoc), target = Number(targetSoc);
  const kwh = Number(batteryKwh), kw = Number(chargerKw), loss = Number(lossPct);
  if (!isFinite(start) || !isFinite(target) || target <= start) return null;
  if (!isFinite(kwh) || kwh <= 0 || !isFinite(kw) || kw <= 0) return null;
  let effectiveKw;
  if (isAcChargingEstimate(location, chargeType)) {
    effectiveKw = kw * AC_DASHBOARD_ESTIMATE_FACTOR;
  } else {
    if (!isFinite(loss) || loss < 0 || loss >= 100) return null;
    effectiveKw = kw * (1 - loss / 100);
  }
  if (!(effectiveKw > 0)) return null;
  const mins = (((target - start) / 100) * kwh) / effectiveKw * 60;
  // Round to whole minutes so the dashboard case finishes at 9:42 PM,
  // not 9:41 PM (449.8 min -> 450 min = 7 hr 30 min).
  return isFinite(mins) && mins > 0 ? Math.max(1, Math.round(mins)) : null;
}
function fmtEstimateDuration(totalMin) {
  const mins = Math.max(0, Math.round(Number(totalMin) || 0));
  const h = Math.floor(mins / 60), m = mins % 60;
  if (h > 0) return h + ' hr ' + String(m).padStart(2, '0') + ' min';
  return m + ' min';
}
function manualEstimateDurationMin(src) {
  if (!src) return null;
  const h = src.estimatedHours, m = src.estimatedMinutes;
  if (h == null && m == null) {
    const d = Number(src.estimatedDurationMin);
    return isFinite(d) && d > 0 ? d : null;
  }
  const total = (Number(h) || 0) * 60 + (Number(m) || 0);
  return total > 0 ? total : null;
}
function sessionEstimateAt(session, nowMs) {
  if (!session || session.endTime) return null;
  const startMs = Date.parse(session.date + 'T' + (session.startTime || '00:00') + ':00');
  if (!isFinite(startMs)) return null;
  const startSoc = Number(session.startSoc);
  const targetSoc = session.endSoc != null && Number(session.endSoc) > startSoc
    ? Number(session.endSoc) : 100;
  if (!isFinite(startSoc) || targetSoc <= startSoc) return null;
  let durationMin = manualEstimateDurationMin(session);
  let auto = false, batteryKwh = null, chargerKw = null, lossPct = null;
  if (durationMin == null) {
    const vehicle = getVehicle(session.vehicleId) || selectedVehicle();
    batteryKwh = Number(session.batteryKwhSnapshot) > 0
      ? Number(session.batteryKwhSnapshot)
      : (vehicle && Number(vehicle.batteryKwh) > 0 ? Number(vehicle.batteryKwh) : Number(settings.batteryKwh));
    chargerKw = Number(session.chargerPowerKw) > 0
      ? Number(session.chargerPowerKw) : Number(settings.chargerKw);
    lossPct = session.chargingLossPct != null && isFinite(Number(session.chargingLossPct))
      ? Number(session.chargingLossPct)
      : lossPctFor(session.location, session.chargeType, null);
    durationMin = autoEstimateDurationMin(startSoc, targetSoc, batteryKwh, chargerKw, lossPct, session.chargeType, session.location);
    auto = durationMin != null;
  }
  if (durationMin == null || !(durationMin > 0)) return null;
  const finishMs = startMs + durationMin * 60000;
  const now = nowMs != null ? Number(nowMs) : Date.now();
  const ratio = Math.max(0, Math.min(1, (now - startMs) / (durationMin * 60000)));
  const soc = startSoc + (targetSoc - startSoc) * ratio;
  return { session: session, startSoc: startSoc, targetSoc: targetSoc,
    soc: soc, socRounded: Math.round(soc), durationMin: durationMin,
    startMs: startMs, finishMs: finishMs,
    remainingMin: Math.max(0, (finishMs - now) / 60000),
    active: now >= startMs && now < finishMs, auto: auto,
    batteryKwh: batteryKwh, chargerKw: chargerKw, lossPct: lossPct,
    estimateBasis: auto ? (isAcChargingEstimate(session.location, session.chargeType) ? 'ac-dashboard' : 'dc-loss') : 'manual' };
}
function activeChargingEstimate(nowMs) {
  const vehicle = lowBatteryVehicle();
  if (!vehicle) return null;
  const list = sessions
    .filter((x) => (x.vehicleId || settings.selectedVehicleId) === vehicle.id && !x.endTime)
    .map((x) => sessionEstimateAt(x, nowMs))
    .filter((x) => x && x.active)
    .sort((a, b) => b.startMs - a.startMs);
  return list.length ? Object.assign({ vehicle: vehicle }, list[0]) : null;
}
// Energy view of a saved session, including legacy sessions saved before
// v3.6 (no snapshot): battery added is derived, consumed is the stored
// unitsKwh, and it is treated as estimated unless actual units were entered.
function sessionEnergy(s) {
  const finished = s && s.endSoc != null && s.endTime;
  if (!finished) return { batteryAddedKwh: null, consumedKwh: null, consumedEstimated: false };
  const increase = Number(s.endSoc) - Number(s.startSoc);
  let batteryAdded = s.batteryAddedKwh != null && isFinite(Number(s.batteryAddedKwh))
    ? Number(s.batteryAddedKwh) : null;
  if (batteryAdded == null && increase > 0) {
    const cap = s.batteryKwhSnapshot != null && Number(s.batteryKwhSnapshot) > 0
      ? Number(s.batteryKwhSnapshot) : Number(settings.batteryKwh);
    if (cap > 0) batteryAdded = round2((increase / 100) * cap);
  }
  const consumed = s.consumedKwh != null && isFinite(Number(s.consumedKwh))
    ? Number(s.consumedKwh)
    : (s.unitsKwh != null && isFinite(Number(s.unitsKwh)) ? Number(s.unitsKwh) : null);
  const estimated = s.consumedEstimated != null ? !!s.consumedEstimated
    : !(s.unitsOverride != null && Number(s.unitsOverride) > 0);
  return { batteryAddedKwh: batteryAdded, consumedKwh: consumed, consumedEstimated: estimated };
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
  const prevByVehicle = {};
  chrono.forEach((s) => {
    const key = s.vehicleId || s.vehicleNameSnapshot || 'vehicle-main';
    const prevOdo = prevByVehicle[key] != null ? prevByVehicle[key] : null;
    const odo = s.odometerKm != null && s.odometerKm !== '' ? Number(s.odometerKm) : null;
    if (odo != null && odo > 0) {
      if (prevOdo != null && odo > prevOdo) {
        const km = odo - prevOdo;
        map[s.id] = { kmDriven: km, costPerKm: s.costInr != null && km > 0 ? round2(s.costInr / km) : null };
      }
      if (prevOdo == null || odo > prevOdo) prevByVehicle[key] = odo;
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
function fmtUnitsPerPercent(units, increase) {
  if (units == null || !isFinite(Number(units)) || !(increase > 0)) return '—';
  const v = Number(units) / increase;
  if (!isFinite(v)) return '—';
  return v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '.0');
}
function fmtTimePerPercent(durationMin, increase) {
  if (durationMin == null || !isFinite(Number(durationMin)) || !(increase > 0)) return '—';
  const mins = Number(durationMin) / increase;
  if (!isFinite(mins) || mins < 0) return '—';
  if (mins < 1) return Math.round(mins * 60) + ' sec';
  if (mins < 60) {
    const v = Math.round(mins * 10) / 10;
    return (Number.isInteger(v) ? String(v) : String(v)) + ' min';
  }
  const h = Math.floor(mins / 60), m = Math.round(mins % 60);
  return m === 0 ? h + ' hrs' : h + ' hrs ' + m + ' min';
}
function fmtDate(iso) {
  if (!isValidDateStr(iso)) return '—';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(t) {
  if (!t || !isValidTimeStr(t)) return '—';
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
    estimatedHours: $('estimatedHours') ? numOrNull('estimatedHours') : null,
    estimatedMinutes: $('estimatedMinutes') ? numOrNull('estimatedMinutes') : null,
    location: $('location').value,
    provider: $('provider').value || null,
    providerOther: $('provider').value === 'Other' ? $('providerOther').value.trim() : '',
    chargeType: chargeType,
    chargerPowerKw: selectedChargerPowerKw(),
    chargerPowerChoice: chargerPowerChoice,
    odometerKm: numOrNull('odometerKm'),
    chargedToFull: $('chargedToFull').checked,
    note: $('note').value.trim(),
    locationName: $('locationName').value.trim(),
    unitsOverride: numOrNull('unitsOverride'),
    totalCostOverride: numOrNull('totalCostOverride'),
    latitude: pickedLat,
    longitude: pickedLng,
    vehicleId: formVehicleId || settings.selectedVehicleId
  };
}
function todayLocalStr() { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function newSessionId() {
  let id;
  do {
    id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('s-'+Date.now()+'-'+Math.random().toString(36).slice(2,10));
  } while (sessions.some((x)=>String(x.id)===String(id)));
  return id;
}
function validate(v) {
  if (!v.date || !isValidDateStr(v.date)) return 'Please choose a valid date.';
  if (v.date > todayLocalStr()) return 'Charging date cannot be in the future. Please choose today or an earlier date.';
  if (!v.startTime || !isValidTimeStr(v.startTime)) return 'Please enter a valid start time.';
  if (v.endTime && !isValidTimeStr(v.endTime)) return 'Please enter a valid end time.';
  if (v.startSoc == null || !isFinite(v.startSoc) || v.startSoc < 0 || v.startSoc > 100) return 'Start battery % must be a number between 0 and 100.';
  if (v.endTime && v.endSoc == null) {
    return 'Enter end battery % with end time, or leave end time blank if still charging.';
  }
  if (v.estimatedHours != null && (!isFinite(v.estimatedHours) || v.estimatedHours < 0 || v.estimatedHours > 72 || Math.floor(v.estimatedHours) !== v.estimatedHours)) {
    return 'Estimated time hours must be a whole number from 0 to 72, or leave it blank.';
  }
  if (v.estimatedMinutes != null && (!isFinite(v.estimatedMinutes) || v.estimatedMinutes < 0 || v.estimatedMinutes > 59 || Math.floor(v.estimatedMinutes) !== v.estimatedMinutes)) {
    return 'Estimated time minutes must be a whole number from 0 to 59, or leave it blank.';
  }
  if ((v.estimatedHours != null || v.estimatedMinutes != null) &&
      ((Number(v.estimatedHours) || 0) * 60 + (Number(v.estimatedMinutes) || 0)) <= 0) {
    return 'Estimated time must be more than 0, or leave both hour and minute blank for auto estimate.';
  }
  if (v.endSoc != null && (!isFinite(v.endSoc) || v.endSoc < 0 || v.endSoc > 100)) return 'End battery % must be a number between 0 and 100.';
  if (v.endSoc != null && v.endSoc <= v.startSoc) return 'End battery % must be more than start battery %.';
  const formVehicle = getVehicle(v.vehicleId) || selectedVehicle();
  if (!formVehicle || !isFinite(Number(formVehicle.batteryKwh)) || Number(formVehicle.batteryKwh) <= 0) return 'Battery capacity for the selected vehicle must be more than 0 kWh.';
  const tariff = tariffFor(v.location);
  if (!isFinite(tariff) || tariff < 0) return 'Electricity rate in Settings must be 0 or more.';
  if (v.odometerKm != null && (!isFinite(v.odometerKm) || v.odometerKm < 0)) return 'Vehicle kilometre reading (odometer) must be 0 or more.';
  if (v.unitsOverride != null && (!isFinite(v.unitsOverride) || v.unitsOverride <= 0)) return 'Actual units from meter must be more than 0, or leave it blank.';
  if (v.totalCostOverride != null && (!isFinite(v.totalCostOverride) || v.totalCostOverride < 0)) return 'Total cost paid must be 0 or more, or leave it blank.';
  if (v.chargerPowerChoice === 'custom' &&
      (v.chargerPowerKw == null || !isFinite(v.chargerPowerKw) || v.chargerPowerKw <= 0 || v.chargerPowerKw > 1000)) {
    return 'Custom charger power must be more than 0 kW, or choose Not sure.';
  }
  return null;
}
function buildSession(v, existing) {
  const finished = v.endSoc != null && v.endTime;
  const tariffUsed = finished
    ? (existing && existing.tariffUsed != null && existing.location === v.location ? existing.tariffUsed : tariffFor(v.location))
    : null;
  // Snapshot vehicle/capacity/loss so later Settings changes never
  // recalculate this session. Legacy sessions (pre-v3.6, no snapshot)
  // keep their original numbers: capacity is derived from stored units
  // where possible and loss defaults to 0 for them on edit.
  const vehicle = getVehicle(v.vehicleId) || selectedVehicle();
  const vehicleChanged = !!(existing && existing.vehicleId && vehicle && existing.vehicleId !== vehicle.id);
  const legacy = !!(existing && existing.batteryKwhSnapshot == null && existing.costInr != null);
  let capacity = !vehicleChanged && existing && existing.batteryKwhSnapshot != null && Number(existing.batteryKwhSnapshot) > 0
    ? Number(existing.batteryKwhSnapshot) : null;
  if (capacity == null && legacy && existing.unitsOverride == null &&
      existing.endSoc > existing.startSoc && existing.unitsKwh > 0) {
    capacity = round2(existing.unitsKwh / ((existing.endSoc - existing.startSoc) / 100));
  }
  if (capacity == null || !(capacity > 0)) capacity = vehicle ? Number(vehicle.batteryKwh) : Number(settings.batteryKwh);
  const lossPct = existing && existing.chargingLossPct != null && isFinite(Number(existing.chargingLossPct))
    ? Number(existing.chargingLossPct)
    : (legacy ? 0 : lossPctFor(v.location, v.chargeType, null));
  const calc = finished ? calculate(v.startSoc, v.endSoc, v.location, tariffUsed,
    v.unitsOverride, v.totalCostOverride,
    { batteryKwh: capacity, lossPct: lossPct, chargeType: v.chargeType }) : null;
  return {
    id: existing ? existing.id : newSessionId(),
    date: v.date,
    startTime: v.startTime,
    endTime: v.endTime,
    startSoc: v.startSoc,
    endSoc: v.endSoc,
    location: v.location,
    tariffUsed: tariffUsed,
    vehicleId: vehicle ? vehicle.id : settings.selectedVehicleId,
    batteryKwhSnapshot: capacity,
    vehicleNameSnapshot: !vehicleChanged && existing && existing.vehicleNameSnapshot
      ? existing.vehicleNameSnapshot : (vehicle ? vehicle.name : (settings.carName || settings.carModel || '')),
    vehicleTypeSnapshot: !vehicleChanged && existing && existing.vehicleTypeSnapshot
      ? existing.vehicleTypeSnapshot : (vehicle ? vehicle.type : (settings.vehicleType || 'car')),
    chargingLossPct: lossPct,
    batteryAddedKwh: calc ? calc.batteryAddedKwh : null,
    consumedKwh: calc ? calc.consumedKwh : null,
    consumedEstimated: calc ? calc.consumedEstimated : null,
    unitsKwh: calc ? calc.consumedKwh : null,
    costInr: calc ? calc.cost : null,
    durationMin: finished ? durationMinutes(v.startTime, v.endTime) : null,
    provider: v.provider || null,
    providerOther: v.providerOther || '',
    chargeType: v.chargeType || null,
    chargerPowerKw: (v.chargerPowerKw != null && isFinite(Number(v.chargerPowerKw)) && Number(v.chargerPowerKw) > 0)
      ? round2(Number(v.chargerPowerKw)) : null,
    odometerKm: v.odometerKm != null ? v.odometerKm : null,
    chargedToFull: !!v.chargedToFull,
    note: v.note || '',
    locationName: v.locationName || '',
    unitsOverride: v.unitsOverride != null ? v.unitsOverride : null,
    totalCostOverride: v.totalCostOverride != null ? v.totalCostOverride : null,
    latitude: v.latitude != null ? v.latitude : null,
    longitude: v.longitude != null ? v.longitude : null,
    // Rollback data-safety: keep v3.38/v3.39 fields on edit/finish.
    targetSoc: existing && existing.targetSoc != null ? existing.targetSoc : null,
    liveAnchorSoc: existing && existing.liveAnchorSoc != null ? existing.liveAnchorSoc : null,
    liveAnchorAt: existing && existing.liveAnchorAt != null ? existing.liveAnchorAt : null,
    liveEstimateOff: !!(existing && existing.liveEstimateOff),
    liveRateSnapshot: existing && existing.liveRateSnapshot != null ? existing.liveRateSnapshot : null,
    liveLossPct: existing && existing.liveLossPct != null ? existing.liveLossPct : null,
    carCalibSpeedPerHour: existing && existing.carCalibSpeedPerHour != null ? existing.carCalibSpeedPerHour : null,
    carCalibRemainingMin: existing && existing.carCalibRemainingMin != null ? existing.carCalibRemainingMin : null,
    carCalibSoc: existing && existing.carCalibSoc != null ? existing.carCalibSoc : null,
    carCalibAt: existing && existing.carCalibAt != null ? existing.carCalibAt : null,
    carCalibTargetSoc: existing && existing.carCalibTargetSoc != null ? existing.carCalibTargetSoc : null,
    estimatedHours: Object.prototype.hasOwnProperty.call(v, 'estimatedHours')
      ? (v.estimatedHours != null ? Math.floor(Number(v.estimatedHours)) : null)
      : (existing && existing.estimatedHours != null ? existing.estimatedHours : null),
    estimatedMinutes: Object.prototype.hasOwnProperty.call(v, 'estimatedMinutes')
      ? (v.estimatedMinutes != null ? Math.floor(Number(v.estimatedMinutes)) : null)
      : (existing && existing.estimatedMinutes != null ? existing.estimatedMinutes : null),
    estimatedDurationMin: Object.prototype.hasOwnProperty.call(v, 'estimatedHours') || Object.prototype.hasOwnProperty.call(v, 'estimatedMinutes')
      ? (((Number(v.estimatedHours) || 0) * 60 + (Number(v.estimatedMinutes) || 0)) > 0
        ? (Number(v.estimatedHours) || 0) * 60 + (Number(v.estimatedMinutes) || 0) : null)
      : (existing && existing.estimatedDurationMin != null ? existing.estimatedDurationMin : null),
    updatedAt: Date.now()
  };
}

function odometerWarning(v) {
  if (!v || v.odometerKm == null || !isFinite(Number(v.odometerKm)) || Number(v.odometerKm) <= 0) return '';
  const vid = v.vehicleId || settings.selectedVehicleId;
  let prev = null;
  sessions.forEach((x) => {
    if ((x.vehicleId || settings.selectedVehicleId) !== vid) return;
    if (typeof editingId !== 'undefined' && editingId != null && String(x.id) === String(editingId)) return;
    const o = x.odometerKm != null && x.odometerKm !== '' ? Number(x.odometerKm) : null;
    if (o != null && o > 0 && (prev == null || o > prev)) prev = o;
  });
  if (prev == null) return '';
  const cur = Number(v.odometerKm);
  if (cur < prev) return ' ⚠️ Kilometre reading is lower than your last reading (' +
    prev.toLocaleString('en-IN') + ' km) — please check for a typing mistake.';
  if (cur - prev > 5000) return ' ⚠️ Kilometre reading jumped ' +
    (cur - prev).toLocaleString('en-IN') + ' km from your last reading (' +
    prev.toLocaleString('en-IN') + ' km) — please check for a typing mistake.';
  return '';
}
function updateEstimateHint(v) {
  const hint = $('estimateHint');
  if (!hint) return;
  const manual = manualEstimateDurationMin(v);
  const target = v.endSoc != null ? Number(v.endSoc) : 100;
  if (manual != null) {
    hint.textContent = 'Estimated time: ' + fmtEstimateDuration(manual) + ' to reach ' +
      fmtNum(target) + '%. Home battery oval will increase every 1%.';
    return;
  }
  const vehicle = getVehicle(v.vehicleId) || selectedVehicle();
  const kwh = vehicle && Number(vehicle.batteryKwh) > 0 ? Number(vehicle.batteryKwh) : Number(settings.batteryKwh);
  const kw = Number(v.chargerPowerKw) > 0 ? Number(v.chargerPowerKw) : Number(settings.chargerKw);
  const loss = lossPctFor(v.location, v.chargeType, null);
  const autoMin = autoEstimateDurationMin(v.startSoc, target, kwh, kw, loss, v.chargeType, v.location);
  const acEstimate = isAcChargingEstimate(v.location, v.chargeType);
  hint.textContent = autoMin != null
    ? 'Auto estimate' + (acEstimate ? ' (car-dashboard style)' : ' (DC)') + ': ' + fmtEstimateDuration(autoMin) +
      ' to reach ' + fmtNum(target) + '% based on ' + fmtNum(kwh) + ' kWh battery + ' + fmtNum(kw) + ' kW ' +
      (acEstimate ? 'AC charger' : 'DC charger (' + fmtNum(loss) + '% charging loss)') +
      '. Enter hr/min to override.'
    : 'End time and end battery level (%) are optional — add them later if still charging. If estimated time is blank, the app estimates it from battery kWh and charger power.';
}
function updatePreview() {
  const v = readForm();
  const box = $('preview');
  updateEstimateHint(v);
  if (v.startSoc == null || !isFinite(v.startSoc)) {
    box.textContent = 'Still charging? Save with start details only, then finish it later.' + odometerWarning(v);
    return;
  }
  if (v.endSoc == null) {
    const manual = manualEstimateDurationMin(v);
    box.textContent = (manual != null
      ? 'Charging estimate: ' + fmtNum(v.startSoc) + '% → 100% in ' + fmtEstimateDuration(manual) + '. '
      : 'Still charging? Save with start details only, then finish it later. ') + odometerWarning(v);
    return;
  }
  if (v.endSoc <= v.startSoc) {
    box.textContent = 'End battery level (%) must be more than start battery level (%).';
    return;
  }
  const pv = getVehicle(v.vehicleId) || selectedVehicle();
  const c = calculate(v.startSoc, v.endSoc, v.location, null, v.unitsOverride, v.totalCostOverride,
    { chargeType: v.chargeType, batteryKwh: pv ? pv.batteryKwh : settings.batteryKwh });
  const dur = durationMinutes(v.startTime, v.endTime);
  box.textContent = (pv ? vehicleIcon(pv.type) + ' ' + pv.name + ' · ' : '') + '+' + c.increase + '% · Battery added ' + fmtNum(c.batteryAddedKwh) + ' kWh' +
    ' · Electricity ' + (c.consumedEstimated ? 'used (estimated) ' : 'used (actual) ') +
    fmtNum(c.consumedKwh) + ' units · ' + (v.totalCostOverride != null ? 'Actual paid ' : 'Estimated cost ') + fmtMoney(c.cost) +
    ' · ' + fmtMoney(c.pricePerKwh) + '/unit · ' + fmtMoney(c.costPerPercent) + ' per %' +
    (c.consumedEstimated ? ' · incl. ' + fmtNum(c.lossPct) + '% charging loss estimate' : '') +
    (dur != null ? ' · ' + fmtDuration(dur) : '') +
    (chargerLabel(v.chargeType, v.chargerPowerKw) ? ' · ' + chargerLabel(v.chargeType, v.chargerPowerKw) : '') +
    odometerWarning(v);
}

function renderFinish() {
  const panel = $('finishPanel');
  const open = sessions.filter((s) => s.endSoc == null || !s.endTime)
    .sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));
  if (!open.length) { panel.classList.add('hidden'); panel.innerHTML = ''; return; }
  panel.classList.remove('hidden');
  panel.innerHTML = '<h2>⚡ Charging in progress</h2>' + open.map((s) =>
    '<div class="session" data-finish-id="' + esc(s.id) + '">' +
      '<div class="session-top"><span class="session-title">' + fmtDate(s.date) + ' · started ' + fmtTime(s.startTime) + ' at ' + s.startSoc + '%</span>' +
      '<span class="badge progress">' + (s.location === 'home' ? 'Home' : 'Outside') + '</span></div>' +
      '<div class="grid2">' +
        '<label>End time<input type="time" class="finish-end-time"></label>' +
        '<label>End battery %<input type="number" class="finish-end-soc" min="0" max="100" step="1" inputmode="numeric" placeholder="80"></label>' +
      '</div>' +
       '<div class="actions"><button type="button" class="primary finish-btn">Finish Session</button>' +
      (reminderForSession(s.id) ? '<button type="button" class="secondary finish-snooze-btn">Snooze 15 min</button>' : '') + '</div>' +
      '<p class="message finish-message"></p>' +
    '</div>'
  ).join('');
  panel.querySelectorAll('.finish-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrap = btn.closest('[data-finish-id]');
      const id = wrap.getAttribute('data-finish-id');
      const endTime = wrap.querySelector('.finish-end-time').value;
      const endSocRaw = wrap.querySelector('.finish-end-soc').value;
      const msg = wrap.querySelector('.finish-message');
      const s = sessions.find((x) => String(x.id) === id);
      if (!s) return;
      if (!endTime || endSocRaw === '') { msg.textContent = 'Enter end time and end battery %.'; return; }
      const endSoc = Number(endSocRaw);
      if (!isFinite(endSoc) || endSoc <= s.startSoc || endSoc > 100) { msg.textContent = 'End battery % must be more than ' + s.startSoc + ' and up to 100.'; return; }
      const updated = buildSession(
        { date: s.date, startTime: s.startTime, endTime: endTime, startSoc: s.startSoc, endSoc: endSoc, location: s.location,
          provider: s.provider || null, providerOther: s.providerOther || '', chargeType: s.chargeType || null,
          chargerPowerKw: s.chargerPowerKw != null ? s.chargerPowerKw : null,
          odometerKm: s.odometerKm != null ? s.odometerKm : null, chargedToFull: endSoc === 100,
          note: s.note || '', locationName: s.locationName || '',
          unitsOverride: s.unitsOverride != null ? s.unitsOverride : null,
          totalCostOverride: s.totalCostOverride != null ? s.totalCostOverride : null,
          latitude: s.latitude != null ? s.latitude : null, longitude: s.longitude != null ? s.longitude : null,
          vehicleId: s.vehicleId || settings.selectedVehicleId },
        s
      );
      updated.id = s.id;
      sessions = sessions.map((x) => (String(x.id) === id ? updated : x));
      const savedOk1 = saveAllOrWarn();
      scheduleDriveAutoSync();
      renderAll();
      cancelReminder(s.id);
      showHomeMessage('✅ Session finished: +' + (endSoc - s.startSoc) + '% · ' +
        fmtNum(updated.consumedKwh) + ' units used' + (updated.consumedEstimated ? ' (estimated)' : '') + ' · ' + fmtMoney(updated.costInr) + '.');
      if (!savedOk1) showHomeMessage(SAVE_FAIL_MSG);
    });
  });
  panel.querySelectorAll('.finish-snooze-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrap = btn.closest('[data-finish-id]');
      if (wrap) { snoozeReminder(wrap.getAttribute('data-finish-id'), 15); renderFinish(); }
    });
  });
}


// ---- Charging reminder (v3.12, message updated v3.13, Premium; free to test in test build) ----
// A reminder is tied to an in-progress (finish-later) session + vehicle.
// Android: real local notification via AlarmManager (native bridge).
// Web/PWA: Notification API while the app is open + in-app due banner;
// background notification on iPhone browser is limited by iOS.
const REMINDERS_KEY = 'evChargingLog.reminders.v1';
function sanitizeReminderRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const sessionId = typeof raw.sessionId === 'string' && raw.sessionId ? raw.sessionId
    : (typeof raw.sessionId === 'number' && isFinite(raw.sessionId) ? String(raw.sessionId) : null);
  const fireAt = Number(raw.fireAt);
  if (!sessionId || !isFinite(fireAt) || fireAt <= 0) return null;
  const durationMin = isFinite(Number(raw.durationMin)) && Number(raw.durationMin) > 0
    ? Math.min(10080, Math.round(Number(raw.durationMin))) : 60;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : 'reminder-' + sessionId,
    sessionId: sessionId,
    vehicleId: typeof raw.vehicleId === 'string' ? raw.vehicleId : null,
    vehicleName: typeof raw.vehicleName === 'string' ? raw.vehicleName.slice(0, 120) : '',
    fireAt: fireAt,
    durationMin: durationMin,
    status: raw.status === 'due' ? 'due' : 'scheduled',
    createdAt: isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : fireAt,
    notifiedAt: isFinite(Number(raw.notifiedAt)) && Number(raw.notifiedAt) > 0 ? Number(raw.notifiedAt) : null
  };
}
let reminders = [];
{
  const rawReminders = load(REMINDERS_KEY, [], (v) => Array.isArray(v));
  const seen = new Set();
  (Array.isArray(rawReminders) ? rawReminders : []).forEach((raw) => {
    const clean = sanitizeReminderRecord(raw);
    if (clean && !seen.has(clean.sessionId)) { seen.add(clean.sessionId); reminders.push(clean); }
  });
}
let reminderDurationMin = 60; // selected chip in Add form
let reminderCustom = false;
function saveReminders() { storageSet(REMINDERS_KEY, JSON.stringify(reminders)); }
function reminderForSession(sessionId) {
  return reminders.find((r) => String(r.sessionId) === String(sessionId)) || null;
}
function reminderMessage() {
  return 'Reminder: your vehicle is charging.';
}
function nativeReminderSchedule(r) {
  try {
    const bridge = window.AndroidReminder;
    if (bridge && typeof bridge.schedule === 'function') {
      return String(bridge.schedule(String(r.sessionId), Number(r.fireAt),
        'EV Charging Log', reminderMessage(), r.vehicleName || ''));
    }
  } catch (e) {}
  return '';
}
function nativeReminderCancel(sessionId) {
  try {
    const bridge = window.AndroidReminder;
    if (bridge && typeof bridge.cancel === 'function') bridge.cancel(String(sessionId));
  } catch (e) {}
}
function createReminder(session, durationMin, nowMs) {
  if (!session || session.endSoc != null) return null;
  const mins = Math.max(1, Math.min(10080, Math.round(Number(durationMin) || 60)));
  const now = nowMs != null ? Number(nowMs) : Date.now();
  const vehicle = getVehicle(session.vehicleId) || selectedVehicle();
  const r = {
    id: 'reminder-' + session.id,
    sessionId: String(session.id),
    vehicleId: session.vehicleId || (vehicle ? vehicle.id : null),
    vehicleName: session.vehicleNameSnapshot || (vehicle ? vehicle.name : ''),
    fireAt: now + mins * 60000,
    durationMin: mins,
    status: 'scheduled',
    createdAt: now,
    notifiedAt: null
  };
  reminders = reminders.filter((x) => String(x.sessionId) !== String(session.id));
  reminders.push(r);
  saveReminders();
  r.nativeResult = nativeReminderSchedule(r);
  renderReminders();
  return r;
}
function cancelReminder(sessionId) {
  const before = reminders.length;
  reminders = reminders.filter((x) => String(x.sessionId) !== String(sessionId));
  if (reminders.length !== before) saveReminders();
  nativeReminderCancel(sessionId);
  renderReminders();
}
function snoozeReminder(sessionId, minutes, nowMs) {
  const r = reminderForSession(sessionId);
  if (!r) return null;
  const mins = Math.max(1, Math.round(Number(minutes) || 15));
  const now = nowMs != null ? Number(nowMs) : Date.now();
  r.fireAt = now + mins * 60000;
  r.durationMin = mins;
  r.status = 'scheduled';
  r.notifiedAt = null;
  saveReminders();
  r.nativeResult = nativeReminderSchedule(r);
  renderReminders();
  return r;
}
function pruneReminders() {
  const before = reminders.length;
  reminders = reminders.filter((r) => {
    const s = sessions.find((x) => String(x.id) === String(r.sessionId));
    return s && s.endSoc == null;
  });
  if (reminders.length !== before) saveReminders();
}
function webNotifyReminder(r) {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    const title = 'EV Charging Log';
    const opts = { body: reminderMessage(), tag: 'ev-reminder-' + r.sessionId, icon: 'icon.svg', badge: 'icon.svg' };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((reg) => {
        if (reg && reg.showNotification) reg.showNotification(title, opts);
        else new Notification(title, opts);
      }).catch(() => { try { new Notification(title, opts); } catch (e) {} });
    } else {
      new Notification(title, opts);
    }
    return true;
  } catch (e) { return false; }
}
function checkReminders(nowMs) {
  pruneReminders();
  const now = nowMs != null ? Number(nowMs) : Date.now();
  let changed = false;
  reminders.forEach((r) => {
    if (r.status === 'scheduled' && r.fireAt <= now) {
      r.status = 'due';
      r.notifiedAt = now;
      changed = true;
      if (!window.AndroidReminder) webNotifyReminder(r);
    }
  });
  if (changed) saveReminders();
  renderReminders(now);
  return reminders.filter((r) => r.status === 'due');
}
function fmtCountdown(ms) {
  if (ms <= 0) return 'due now';
  const mins = Math.ceil(ms / 60000);
  if (mins < 60) return 'in ' + mins + ' min';
  const h = Math.floor(mins / 60), m = mins % 60;
  return 'in ' + h + ' hr' + (m ? ' ' + m + ' min' : '');
}
function fmtClock(ms) {
  const d = new Date(ms);
  return fmtTime(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
}
function renderReminders(nowMs) {
  const card = $('reminderCard');
  if (!card) return;
  pruneReminders();
  if (!reminders.length) { card.classList.add('hidden'); card.innerHTML = ''; card.classList.remove('due'); return; }
  const now = nowMs != null ? Number(nowMs) : Date.now();
  const anyDue = reminders.some((r) => r.status === 'due' || r.fireAt <= now);
  card.classList.remove('hidden');
  card.classList.toggle('due', anyDue);
  card.innerHTML = '<h2>' + (anyDue ? '🔔 Charging reminder' : '🔔 Reminder set') + '</h2>' +
    reminders.slice().sort((a, b) => a.fireAt - b.fireAt).map((r) => {
      const due = r.status === 'due' || r.fireAt <= now;
      const s = sessions.find((x) => String(x.id) === String(r.sessionId));
      return '<div class="reminder-item" data-reminder-id="' + esc(r.sessionId) + '">' +
        '<strong>' + (due ? esc(reminderMessage())
          : 'Reminder at ' + fmtClock(r.fireAt) + ' (' + fmtCountdown(r.fireAt - now) + ') · ' + esc(r.vehicleName || 'Vehicle')) + '</strong>' +
        (s ? '<div class="hint">Started ' + fmtTime(s.startTime) + ' at ' + s.startSoc + '% · ' + (s.location === 'home' ? 'Home' : 'Outside') + '</div>' : '') +
        '<div class="actions">' +
          '<button type="button" class="secondary small" data-reminder-snooze="' + esc(r.sessionId) + '">Snooze 15 min</button>' +
          '<button type="button" class="secondary small" data-reminder-cancel="' + esc(r.sessionId) + '">Cancel reminder</button>' +
        '</div></div>';
    }).join('');
  card.querySelectorAll('[data-reminder-snooze]').forEach((btn) => {
    btn.addEventListener('click', () => snoozeReminder(btn.getAttribute('data-reminder-snooze'), 15));
  });
  card.querySelectorAll('[data-reminder-cancel]').forEach((btn) => {
    btn.addEventListener('click', () => cancelReminder(btn.getAttribute('data-reminder-cancel')));
  });
}
function syncReminderForm() {
  const enabled = $('reminderEnabled');
  if (!enabled) return;
  $('reminderOptions').classList.toggle('hidden', !enabled.checked);
  $('reminderCustomWrap').classList.toggle('hidden', !reminderCustom);
  document.querySelectorAll('[data-reminder-min]').forEach((btn) => {
    const v = btn.getAttribute('data-reminder-min');
    btn.classList.toggle('active', reminderCustom ? v === 'custom' : Number(v) === reminderDurationMin);
  });
  const mins = reminderCustom ? Number($('reminderCustomMin').value) : reminderDurationMin;
  const hint = $('reminderHint');
  if (hint) {
    hint.textContent = enabled.checked && isFinite(mins) && mins > 0
      ? 'Reminder at ' + fmtClock(Date.now() + mins * 60000) + ' if you save this as still charging (end % blank). ⭐ Premium feature — free to test in this test version.'
      : '⭐ Premium feature — free to test in this test version. Works when end battery % is left blank (still charging).';
  }
}
function readReminderForm() {
  const enabled = !!($('reminderEnabled') && $('reminderEnabled').checked);
  const raw = reminderCustom ? $('reminderCustomMin').value : reminderDurationMin;
  const mins = Number(raw);
  const valid = raw !== '' && raw != null && isFinite(mins) && Number.isInteger(mins) && mins >= 1 && mins <= 10080;
  return { enabled: enabled, durationMin: valid ? mins : null, invalid: enabled && !valid, custom: reminderCustom };
}
function resetReminderForm() {
  reminderDurationMin = 60; reminderCustom = false;
  if ($('reminderEnabled')) $('reminderEnabled').checked = false;
  if ($('reminderCustomMin')) $('reminderCustomMin').value = '';
  syncReminderForm();
}
// Android notification tap / snooze sync back into the page.
window.__evReminderOpen = function (sessionId) {
  try { showScreen('home'); } catch (e) {}
  checkReminders();
  const panel = $('finishPanel');
  if (panel) { try { if (panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }
};
window.__evReminderSnoozed = function (sessionId, fireAt) {
  const r = reminderForSession(sessionId);
  if (r && isFinite(Number(fireAt))) {
    r.fireAt = Number(fireAt); r.status = 'scheduled'; r.notifiedAt = null;
    saveReminders(); renderReminders();
  }
};

// Auto-populate (v3.34): latest known odometer/battery for a vehicle from
// its last trip end or last charging session, whichever is newer. Values
// are only pre-filled in forms and stay editable; edits never use this.
function lastSessionForVehicle(vehicleId) {
  return sessions.filter((x) => (x.vehicleId || settings.selectedVehicleId) === vehicleId)
    .slice().sort((a, b) => ((b.date || '') + (b.startTime || '')).localeCompare((a.date || '') + (a.startTime || '')))[0] || null;
}
function latestVehicleState(vehicleId) {
  const cands = [];
  const lt = (settings.trips || []).filter((t) => t.vehicleId === vehicleId)
    .slice().sort((a, b) => (b.date + '|' + (b.createdAt || 0)).localeCompare(a.date + '|' + (a.createdAt || 0)))[0];
  if (lt) cands.push({ odo: lt.endOdometerKm, soc: lt.endSoc, source: 'trip',
    ts: lt.createdAt || Date.parse(lt.date + 'T23:59:00') || 0 });
  const ls = lastSessionForVehicle(vehicleId);
  if (ls) cands.push({ odo: ls.odometerKm,
    soc: ls.endSoc != null ? ls.endSoc : ls.startSoc, source: 'charging',
    ts: Date.parse(ls.date + 'T' + (ls.endTime || ls.startTime || '00:00') + ':00') || 0 });
  cands.sort((a, b) => (b.ts - a.ts) || ((b.odo || 0) - (a.odo || 0)));
  if (cands.length) return cands[0];
  const v = getVehicle(vehicleId);
  return { odo: v && v.odometerKm != null ? v.odometerKm : '', soc: '', source: 'vehicle' };
}
function periodTotals(rows) {
  const odoMap = odometerStats();
  let km = 0, costForKm = 0;
  rows.forEach((s) => {
    const os = odoMap[s.id];
    if (os && os.kmDriven > 0) { km += os.kmDriven; costForKm += (s.costInr || 0); }
  });
  return {
    cost: round2(rows.reduce((a, s) => a + s.costInr, 0)),
    units: round2(rows.reduce((a, s) => a + (sessionEnergy(s).consumedKwh || 0), 0)),
    batteryAdded: round2(rows.reduce((a, s) => a + (sessionEnergy(s).batteryAddedKwh || 0), 0)),
    anyEstimated: rows.some((s) => sessionEnergy(s).consumedEstimated),
    count: rows.length,
    home: round2(rows.filter((s) => s.location === 'home').reduce((a, s) => a + s.costInr, 0)),
    outside: round2(rows.filter((s) => s.location === 'outside').reduce((a, s) => a + s.costInr, 0)),
    km: km > 0 ? km : null,
    costForKm: round2(costForKm),
    costPerKm: km > 0 ? round2(costForKm / km) : null
  };
}
function filteredByVehicle(rows, filter) {
  const f = filter === undefined ? vehicleFilter : filter;
  if (!f || f === 'all') return rows;
  return rows.filter((s) => (s.vehicleId || settings.selectedVehicleId) === f);
}
// Trips fallback (v3.34): Total km / Avg cost per km normally need km
// between two charging sessions. With fewer than 2 sessions that is
// unknown, so use the period's Trips totals instead (labelled "from
// Trips"). When charging-derived km exists it wins — never add both,
// that would double-count the same driving.
function tripPeriodTotals(prefix, filter) {
  const f = filter === undefined ? vehicleFilter : filter;
  const list = (settings.trips || []).filter((t) => t.date && t.date.startsWith(prefix) &&
    (!f || f === 'all' || (t.vehicleId || settings.selectedVehicleId) === f));
  let km = 0, cost = 0;
  list.forEach((t) => { const c = tripCalc(t); if (c.distanceKm > 0) { km += c.distanceKm; cost += c.estCost; } });
  return { count: list.length, km: km > 0 ? round2(km) : null, cost: round2(cost),
    costPerKm: km > 0 ? round2(cost / km) : null };
}
function withTripKmFallback(totals, prefix, filter) {
  if (totals.km != null) { totals.kmSource = 'charging'; return totals; }
  const tt = tripPeriodTotals(prefix, filter);
  if (tt.km != null) {
    totals.km = tt.km;
    totals.costForKm = tt.cost;
    totals.costPerKm = tt.costPerKm;
    totals.kmSource = 'trips';
  } else totals.kmSource = null;
  return totals;
}
function monthTotals(year, month, filter) {
  const key = monthKey(year, month);
  return withTripKmFallback(periodTotals(filteredByVehicle(
    sessions.filter((s) => s.date && s.date.startsWith(key) && s.costInr != null), filter)), key, filter);
}
function yearTotals(year, filter) {
  return withTripKmFallback(periodTotals(filteredByVehicle(
    sessions.filter((s) => s.date && s.date.startsWith(String(year) + '-') && s.costInr != null), filter)),
    String(year) + '-', filter);
}
function petrolMileageForVehicle(vehicle) {
  // Per-vehicle mileage wins; otherwise type default from Settings
  // (car 15 km/litre, scooter/bike 45 km/litre unless user changed them).
  if (vehicle && Number(vehicle.petrolMileageKmL) > 0) return Number(vehicle.petrolMileageKmL);
  const type = vehicle ? vehicle.type : (settings.vehicleType || 'car');
  if (type === 'scooter' || type === 'bike') {
    return Number(settings.petrolTwoWheelerMileageKmL) > 0
      ? Number(settings.petrolTwoWheelerMileageKmL) : 45;
  }
  return Number(settings.petrolCarMileageKmL) > 0 ? Number(settings.petrolCarMileageKmL)
    : (Number(settings.petrolMileageKmL) > 0 ? Number(settings.petrolMileageKmL) : 15);
}
function petrolSavings(km, evCost, vehicle) {
  const price = Number(settings.petrolPriceInr) > 0 ? Number(settings.petrolPriceInr) : 105;
  const mileage = petrolMileageForVehicle(vehicle || null);
  const petrolCost = round2((km / mileage) * price);
  return { petrolCost, saved: round2(petrolCost - evCost), price, mileage };
}
// Vehicle-wise savings for a set of sessions: each vehicle uses its own
// petrol mileage; the total is only the sum of vehicle-wise figures.
function petrolSavingsByVehicle(rows) {
  ensureVehicles(settings);
  const parts = settings.vehicles.map((v) => {
    const vt = periodTotals(rows.filter((x) => (x.vehicleId || settings.selectedVehicleId) === v.id));
    const ps = vt.km != null && vt.km > 0 ? petrolSavings(vt.km, vt.costForKm, v) : null;
    return { vehicle: v, km: vt.km, evCost: vt.costForKm,
      petrolCost: ps ? ps.petrolCost : 0, saved: ps ? ps.saved : 0,
      price: ps ? ps.price : (Number(settings.petrolPriceInr) || 105),
      mileage: petrolMileageForVehicle(v) };
  }).filter((x) => x.km != null && x.km > 0);
  return { parts: parts,
    km: parts.reduce((a, x) => a + x.km, 0),
    evCost: round2(parts.reduce((a, x) => a + x.evCost, 0)),
    petrolCost: round2(parts.reduce((a, x) => a + x.petrolCost, 0)),
    saved: round2(parts.reduce((a, x) => a + x.saved, 0)) };
}
// ---- v3.46: Home Option C savings + Power BI style Dashboard ----
// Savings so far = total km driven x (petrol Rs/km - EV Rs/km).
// Total km basis, in order: vehicle current odometer, else Trips total,
// else charging-record km. EV Rs/km from Trips, else charging records,
// else a labelled estimate from home rate. Petrol Rs/km = petrol price
// (Settings, default Rs105/litre) / mileage (Settings, car default
// 15 km/litre) = Rs7.00/km by default. Per-km figures are rounded to
// 2 decimals before multiplying, so the shown maths matches exactly
// (e.g. 19,754 km x (7.00 - 1.94) = Rs99,955).
var dashPeriod = 'month';
function petrolPerKm(vehicle) {
  const price = Number(settings.petrolPriceInr) > 0 ? Number(settings.petrolPriceInr) : 105;
  const mileage = petrolMileageForVehicle(vehicle || null);
  return round2(price / mileage);
}
function evCostPerKmForVehicle(vehicle) {
  if (!vehicle) return { perKm: null, source: null };
  let km = 0, cost = 0;
  (settings.trips || []).filter((t) => t.vehicleId === vehicle.id).forEach((t) => {
    try { const c = tripCalc(t); if (c.distanceKm > 0) { km += c.distanceKm; cost += c.estCost; } } catch (e) {}
  });
  if (km > 0) return { perKm: round2(cost / km), source: 'Trips' };
  const rows = sessions.filter((s) => (s.vehicleId || settings.selectedVehicleId) === vehicle.id && s.costInr != null);
  const pt = periodTotals(rows);
  if (pt.costPerKm != null) return { perKm: pt.costPerKm, source: 'charging records' };
  const kmPerKwh = (vehicle.type === 'scooter' || vehicle.type === 'bike') ? 25 : 8;
  const loss = Number(settings.chargingLossAcPct != null ? settings.chargingLossAcPct : 10);
  const tariff = Number(settings.homeTariff) || 0;
  if (tariff > 0) return { perKm: round2(tariff * (1 + loss / 100) / kmPerKwh), source: 'estimated from home rate' };
  return { perKm: null, source: null };
}
function savingsSoFar() {
  ensureVehicles(settings);
  const vehicles = vehicleFilter !== 'all' && getVehicle(vehicleFilter)
    ? [getVehicle(vehicleFilter)] : settings.vehicles;
  const parts = [];
  vehicles.forEach((v) => {
    let km = null, basis = null;
    const odo = healthCurrentOdometer(v);
    if (odo != null && odo > 0) { km = odo; basis = 'odometer'; }
    if (km == null) {
      let tripKm = 0;
      (settings.trips || []).filter((t) => t.vehicleId === v.id).forEach((t) => {
        try { const c = tripCalc(t); if (c.distanceKm > 0) tripKm += c.distanceKm; } catch (e) {}
      });
      if (tripKm > 0) { km = round2(tripKm); basis = 'Trips total'; }
    }
    if (km == null) {
      const rows = sessions.filter((s) => (s.vehicleId || settings.selectedVehicleId) === v.id && s.costInr != null);
      const pt = periodTotals(rows);
      if (pt.km != null && pt.km > 0) { km = pt.km; basis = 'charging records'; }
    }
    if (km == null || !(km > 0)) return;
    const ev = evCostPerKmForVehicle(v);
    if (ev.perKm == null) return;
    const petrol = petrolPerKm(v);
    const savedPerKm = round2(petrol - ev.perKm);
    parts.push({ vehicle: v, km: km, basis: basis, evPerKm: ev.perKm, evSource: ev.source,
      petrolPerKm: petrol, savedPerKm: savedPerKm, saved: round2(km * savedPerKm) });
  });
  if (!parts.length) return null;
  const km = parts.reduce((a, x) => a + x.km, 0);
  const saved = round2(parts.reduce((a, x) => a + x.saved, 0));
  return { parts: parts, km: km, saved: saved,
    savedPerKm: km > 0 ? round2(saved / km) : 0,
    evPerKm: parts.length === 1 ? parts[0].evPerKm : null,
    petrolPerKm: parts.length === 1 ? parts[0].petrolPerKm : null,
    basis: parts.map((x) => x.vehicle.name + ': ' + x.km.toLocaleString('en-IN') +
      ' km (' + x.basis + ') x (' + fmtMoney(x.petrolPerKm) + '/km petrol - ' +
      fmtMoney(x.evPerKm) + '/km EV from ' + x.evSource + ')').join('; ') };
}
function fmtSavedAmount(saved) {
  return saved >= 0 ? '₹' + Math.round(saved).toLocaleString('en-IN')
    : '-₹' + Math.round(-saved).toLocaleString('en-IN');
}
function renderHomeSavings(monthT) {
  const val = $('homeSavingsValue'), sub = $('homeSavingsSub');
  if (!val || !sub) return;
  const s = savingsSoFar();
  if (s) {
    val.textContent = fmtSavedAmount(s.saved);
    sub.textContent = s.saved >= 0
      ? fmtMoney(s.savedPerKm) + '/km saved · ' + s.km.toLocaleString('en-IN') + ' km'
      : fmtMoney(-s.savedPerKm) + '/km more than petrol · ' + s.km.toLocaleString('en-IN') + ' km';
  } else {
    val.textContent = '₹0';
    sub.textContent = 'Add a trip to see savings';
  }
  if ($('homeMonthLabel')) $('homeMonthLabel').textContent =
    monthName(viewYear, viewMonth).toUpperCase();
  if ($('homeMonthValue')) $('homeMonthValue').textContent = fmtMoney(monthT.cost);
  // v3.52 Design D: green monthly card also shows carpool received for
  // the selected month and Net = charging cost - carpool received.
  // Display only: hero total cost and savings calculations unchanged.
  try {
    const cp = carpoolMonthSummary(viewYear, viewMonth);
    const net = round2(monthT.cost - cp.received);
    if ($('homeMonthCarpool')) $('homeMonthCarpool').textContent = '−' + fmtMoney(cp.received);
    if ($('homeMonthNet')) $('homeMonthNet').textContent =
      net < 0 ? '+' + fmtMoney(-net) : fmtMoney(net);
    if ($('homeMonthNetWord')) $('homeMonthNetWord').textContent =
      net < 0 ? 'extra received 🎉' : (net > 0 ? 'to pay' : 'fully covered ✓');
  } catch (e) {}
  if ($('homeMonthSub')) $('homeMonthSub').textContent = monthT.costPerKm != null
    ? fmtMoney(monthT.costPerKm) + '/km' + (monthT.kmSource === 'trips' ? ' · from Trips' : '')
    : 'Add km to see cost/km';
}
function dashPeriodData() {
  const nowD = new Date();
  if (dashPeriod === 'year') {
    const y = nowD.getFullYear();
    return { label: String(y), totals: yearTotals(y),
      prevCost: yearTotals(y - 1).cost, prevLabel: String(y - 1),
      prefix: String(y) + '-' };
  }
  if (dashPeriod === 'all') {
    const rows = filteredByVehicle(sessions.filter((s) => s.costInr != null));
    return { label: 'All time', totals: withTripKmFallback(periodTotals(rows), ''),
      prevCost: null, prevLabel: '', prefix: '' };
  }
  const y = nowD.getFullYear(), m = nowD.getMonth();
  const prev = new Date(y, m - 1, 1);
  return { label: monthName(y, m), totals: monthTotals(y, m),
    prevCost: monthTotals(prev.getFullYear(), prev.getMonth()).cost,
    prevLabel: monthName(prev.getFullYear(), prev.getMonth()),
    prefix: monthKey(y, m) };
}
function renderDashboard() {
  const wrap = $('reportsDashboard');
  if (!wrap) return;
  ensureVehicles(settings);
  document.querySelectorAll('[data-dash-period]').forEach((b) =>
    b.classList.toggle('active', b.getAttribute('data-dash-period') === dashPeriod));
  const d = dashPeriodData();
  const t = d.totals;
  const vehicle = vehicleFilter !== 'all' && getVehicle(vehicleFilter)
    ? getVehicle(vehicleFilter) : selectedVehicle();
  if ($('dashSubtitle')) $('dashSubtitle').textContent =
    d.label + (vehicle ? ' · ' + vehicle.name : '');
  if ($('dashCost')) $('dashCost').textContent = fmtMoney(t.cost);
  if ($('dashCostSub')) {
    if (d.prevCost != null && d.prevCost > 0) {
      const pct = Math.round((t.cost - d.prevCost) / d.prevCost * 100);
      $('dashCostSub').textContent = (pct <= 0 ? '▼ ' + Math.abs(pct) + '% vs ' : '▲ ' + pct + '% vs ') +
        d.prevLabel + ' (' + fmtMoney(d.prevCost) + ')';
    } else if (d.prevCost != null) {
      $('dashCostSub').textContent = 'No cost in ' + d.prevLabel;
    } else $('dashCostSub').textContent = t.count + ' session' + (t.count === 1 ? '' : 's') + ' total';
  }
  const ev = evCostPerKmForVehicle(vehicle);
  const cpk = t.costPerKm != null ? t.costPerKm : ev.perKm;
  if ($('dashCpk')) $('dashCpk').textContent = cpk != null ? fmtMoney(cpk) + '/km' : '—';
  if ($('dashCpkSub')) $('dashCpkSub').textContent =
    'Petrol ' + fmtMoney(petrolPerKm(vehicle)) + '/km' +
    (t.costPerKm == null && ev.source ? ' · EV ' + ev.source : '');
  // km per 1% from Trips in period, else all Trips
  let tripKm = 0, tripPct = 0;
  (settings.trips || []).filter((x) => x.date && x.date.startsWith(d.prefix) &&
    (vehicleFilter === 'all' || x.vehicleId === vehicleFilter)).forEach((x) => {
    try { const c = tripCalc(x); if (c.distanceKm > 0 && c.batteryUsedPct > 0) { tripKm += c.distanceKm; tripPct += c.batteryUsedPct; } } catch (e) {}
  });
  if (!(tripPct > 0)) {
    (settings.trips || []).filter((x) => vehicleFilter === 'all' || x.vehicleId === vehicleFilter)
      .forEach((x) => {
        try { const c = tripCalc(x); if (c.distanceKm > 0 && c.batteryUsedPct > 0) { tripKm += c.distanceKm; tripPct += c.batteryUsedPct; } } catch (e) {}
      });
  }
  const kmPerPct = tripPct > 0 ? Math.round(tripKm / tripPct * 10) / 10 : null;
  if ($('dashKm')) $('dashKm').textContent = t.km != null ? t.km.toLocaleString('en-IN') + ' km' : '—';
  if ($('dashKmSub')) $('dashKmSub').textContent =
    (kmPerPct != null ? kmPerPct + ' km per 1%' : 'Add a trip for km per 1%') +
    (t.kmSource === 'trips' ? ' · from Trips' : '');
  const reading = lowBatteryReading();
  if ($('dashBattery')) $('dashBattery').textContent = reading ? fmtNum(reading.soc) + '%' : '--%';
  if ($('dashBatterySub')) $('dashBatterySub').textContent = reading
    ? 'about ' + lowBatteryRangeKm(reading) + ' km range (est.)'
    : 'Add charging or trip entry';
  // Last 6 months bar chart (pure CSS bars, same style as Home)
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const md = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ d: md, mt: monthTotals(md.getFullYear(), md.getMonth()) });
  }
  const max = Math.max.apply(null, months.map((x) => x.mt.cost).concat([1]));
  if ($('dashChart')) $('dashChart').innerHTML = months.map((x, idx) => {
    const h = Math.max(4, Math.round((x.mt.cost / max) * 100));
    const mon = x.d.toLocaleString('en-IN', { month: 'short' });
    const title = monthName(x.d.getFullYear(), x.d.getMonth()) + ': ' + fmtMoney(x.mt.cost);
    return '<div class="chart-col' + (idx === 5 ? ' current' : '') + '" title="' + esc(title) + '">' +
      '<em>' + (x.mt.cost ? '₹' + Math.round(x.mt.cost).toLocaleString('en-IN') : '₹0') + '</em>' +
      '<div class="chart-bar" style="height:' + h + '%"></div><small>' + mon + '</small></div>';
  }).join('');
  const splitTotal = t.home + t.outside;
  const homePct = splitTotal > 0 ? Math.round(t.home / splitTotal * 100) : 0;
  const outPct = splitTotal > 0 ? 100 - homePct : 0;
  if ($('dashSplitHome')) $('dashSplitHome').style.width = homePct + '%';
  if ($('dashSplitOutside')) $('dashSplitOutside').style.width = outPct + '%';
  if ($('dashSplitText')) $('dashSplitText').textContent = splitTotal > 0
    ? 'Home ' + homePct + '% (' + fmtMoney(t.home) + ') · Outside ' + outPct + '% (' + fmtMoney(t.outside) + ')'
    : 'No charging cost in this period yet';
  // Vehicle health summary
  if (vehicle) {
    const h = vehicleHealth(vehicle);
    if ($('dashHealthTitle')) $('dashHealthTitle').textContent =
      'Vehicle Health' + (h.score != null ? ' ' + h.score + '%' : '');
    if ($('dashHealthLines')) $('dashHealthLines').innerHTML = h.items
      .filter((i) => ['service', 'insurance', 'puc'].includes(i.key))
      .map((i) => esc(i.icon + ' ' + i.title + ': ' + i.badge +
        (i.key === 'puc' && i.status === 'na' ? ' (not required for EV)' : ''))).join('<br>');
  }
  const s = savingsSoFar();
  if ($('dashInsight')) {
    if (t.km != null && t.km > 0 && cpk != null) {
      const saved = round2(t.km * round2(petrolPerKm(vehicle) - cpk));
      $('dashInsight').textContent = saved >= 0
        ? '💡 You saved about ' + fmtSavedAmount(saved) + ' vs petrol in ' + d.label.toLowerCase() + '.'
        : '💡 EV cost was about ' + fmtSavedAmount(-saved) + ' more than petrol in ' + d.label.toLowerCase() + '.';
    } else if (s) {
      $('dashInsight').textContent = s.saved >= 0
        ? '💡 Savings so far vs petrol: ' + fmtSavedAmount(s.saved) + ' (' + s.km.toLocaleString('en-IN') + ' km).'
        : '💡 EV cost so far is ' + fmtSavedAmount(-s.saved) + ' more than petrol (' + s.km.toLocaleString('en-IN') + ' km).';
    } else {
      $('dashInsight').textContent = '💡 Add a trip or odometer reading to see your savings vs petrol.';
    }
  }
  if ($('dashBasis')) $('dashBasis').textContent = s
    ? 'Savings so far basis: ' + s.basis + ' = ' + fmtSavedAmount(s.saved) +
      '. Petrol price/mileage can be changed in Settings.'
    : 'Savings basis: add vehicle odometer (Garage) or a Trip, then savings = km x (petrol Rs/km - EV Rs/km).';
}
document.querySelectorAll('[data-dash-period]').forEach((btn) =>
  btn.addEventListener('click', () => { dashPeriod = btn.getAttribute('data-dash-period'); renderDashboard(); }));
function openDashboard() {
  showScreen('reports');
  renderDashboard();
  const el = $('reportsDashboard');
  if (el && el.scrollIntoView) setTimeout(() => el.scrollIntoView({ block: 'start' }), 60);
}
if ($('homeSavingsCard')) $('homeSavingsCard').addEventListener('click', openDashboard);
if ($('homeMonthCard')) $('homeMonthCard').addEventListener('click', openDashboard);
if ($('dashCostCard')) $('dashCostCard').addEventListener('click', () => showScreen('history'));
if ($('dashCpkCard')) $('dashCpkCard').addEventListener('click', () => showScreen('history'));
if ($('dashKmCard')) $('dashKmCard').addEventListener('click', () => showScreen('trips'));
if ($('dashBatteryCard')) $('dashBatteryCard').addEventListener('click', () => showScreen('garage'));
if ($('dashHealthCard')) $('dashHealthCard').addEventListener('click', () => {
  const v = vehicleFilter !== 'all' && getVehicle(vehicleFilter)
    ? getVehicle(vehicleFilter) : selectedVehicle();
  showScreen('garage');
  if (v && typeof openGarageVehicle === 'function') openGarageVehicle(v.id);
});
function renderSummary() {
  $('monthLabel').textContent = monthName(viewYear, viewMonth);
  const t = monthTotals(viewYear, viewMonth);
  try { renderHomeSavings(t); } catch (e) {}
  try { renderHomeCarpool(); } catch (e) {}
  try { renderDashboard(); } catch (e) {}
  $('statCost').textContent = fmtMoney(t.cost);
  $('heroCost').textContent = fmtMoney(t.cost);
  const filterVehicle = vehicleFilter !== 'all' ? getVehicle(vehicleFilter) : null;
  $('heroMonth').textContent = monthName(viewYear, viewMonth).toUpperCase() + ' TOTAL COST' +
    (filterVehicle ? ' · ' + filterVehicle.name.toUpperCase() : (settings.vehicles.length > 1 ? ' · ALL VEHICLES' : ''));
  $('heroMeta').textContent = fmtNum(t.units) + ' units used' + (t.anyEstimated ? ' (estimated)' : '') + ' · ' + t.count + ' session' + (t.count === 1 ? '' : 's') +
    (t.km != null ? ' · ' + t.km.toLocaleString('en-IN') + ' km' : '');
  $('statUnits').textContent = fmtNum(t.units) + ' units';
  $('statSessions').textContent = String(t.count);
  $('statSplit').textContent = fmtMoney(t.home) + ' / ' + fmtMoney(t.outside);
  $('statHome').textContent = fmtMoney(t.home);
  $('statOutside').textContent = fmtMoney(t.outside);
  $('statKm').textContent = t.km != null ? t.km.toLocaleString('en-IN') + ' km' : '—';
  const cpk = t.costPerKm != null ? fmtMoney(t.costPerKm) + '/km' : '—';
  $('statCostPerKm').textContent = cpk;
  $('reportCostPerKm').textContent = cpk;
  const kmSourceText = t.kmSource === 'trips' ? 'from Trips' : '';
  if ($('statKmSource')) $('statKmSource').textContent = kmSourceText;
  if ($('statCostPerKmSource')) $('statCostPerKmSource').textContent = kmSourceText;
  if ($('reportCostPerKmSource')) $('reportCostPerKmSource').textContent = kmSourceText;
  // Savings estimate only when odometer distance is known; assumption stated.
  if (t.km != null && t.km > 0) {
    // All-vehicles: vehicle-wise savings (car/scooter mileages differ);
    // single/filtered vehicle: that vehicle's own mileage.
    const monthRows = sessions.filter((x) => x.date &&
      x.date.startsWith(monthKey(viewYear, viewMonth)) && x.costInr != null);
    const byVeh = petrolSavingsByVehicle(vehicleFilter === 'all' ? monthRows
      : monthRows.filter((x) => (x.vehicleId || settings.selectedVehicleId) === vehicleFilter));
    if (t.kmSource === 'trips' && !byVeh.parts.length) {
      // Distance from Trips: savings from trip km + estimated trip cost.
      const v = filterVehicle || getVehicle(settings.selectedVehicleId);
      const ps = petrolSavings(t.km, t.costForKm, v);
      byVeh.parts = [{ vehicle: v || { name: 'Vehicle' }, km: t.km, evCost: t.costForKm,
        petrolCost: ps.petrolCost, saved: ps.saved, mileage: ps.mileage }];
      byVeh.saved = ps.saved;
    }
    const saved = byVeh.saved;
    $('savingsValue').textContent = saved >= 0
      ? '₹' + Math.round(saved).toLocaleString('en-IN') + ' saved'
      : '₹' + Math.round(-saved).toLocaleString('en-IN') + ' more than petrol';
    $('savingsNote').textContent = 'Estimate for ' + monthName(viewYear, viewMonth) + ' (petrol ₹' +
      fmtNum(Number(settings.petrolPriceInr) || 105) + '/litre): ' +
      byVeh.parts.map((x) => x.vehicle.name + ' ' + x.km.toLocaleString('en-IN') + ' km at ' +
        fmtNum(x.mileage) + ' km/litre = ₹' + Math.round(x.petrolCost).toLocaleString('en-IN') +
        ' petrol vs ' + fmtMoney(x.evCost) + ' EV').join('; ') +
      (t.kmSource === 'trips' ? '. Distance and EV cost from Trips (estimated).' : '.');
  } else {
    $('savingsValue').textContent = 'Add kilometre readings';
    $('savingsNote').textContent = 'Add vehicle kilometre readings in charging entries to see your estimated petrol savings here.';
  }
  const yt = yearTotals(viewYear);
  if ($('reportYearTotal')) {
    const yearRows = filteredByVehicle(sessions.filter((x) => x.date &&
      x.date.startsWith(String(viewYear) + '-') && x.costInr != null));
    const ySave = petrolSavingsByVehicle(yearRows);
    $('reportYearTotal').textContent =
      fmtMoney(yt.cost) + ' · ' + fmtNum(yt.units) + ' units used · ' + yt.count + ' sessions (' + viewYear + ')' +
      (ySave.km > 0 ? ' · ' + (ySave.saved >= 0
        ? 'est. saved vs petrol ₹' + Math.round(ySave.saved).toLocaleString('en-IN')
        : 'est. ₹' + Math.round(-ySave.saved).toLocaleString('en-IN') + ' more than petrol') +
        ' (vehicle-wise estimate, petrol ₹' + fmtNum(Number(settings.petrolPriceInr) || 105) +
        '/litre; ' + ySave.parts.map((x) => x.vehicle.name + ' ' + fmtNum(x.mileage) + ' km/litre').join(', ') + ')' : '');
  }
  const breakdown = $('vehicleBreakdown');
  if (breakdown) {
    if (vehicleFilter === 'all' && settings.vehicles.length > 1) {
      breakdown.classList.remove('hidden');
      breakdown.innerHTML = '<h3>This month by vehicle</h3>' + settings.vehicles.map((v) => {
        const vt = monthTotals(viewYear, viewMonth, v.id);
        const pct = t.cost > 0 ? Math.round((vt.cost / t.cost) * 100) : 0;
        return '<div class="vehicle-break-row"><div class="rowline"><strong>' + vehicleIcon(v.type) + ' ' + esc(v.name) +
          '</strong><strong>' + fmtMoney(vt.cost) + '</strong></div>' +
          '<div class="vehicle-bar"><i style="width:' + pct + '%"></i></div>' +
          '<small>' + fmtNum(vt.units) + ' units used · ' + vt.count + ' session' + (vt.count === 1 ? '' : 's') + '</small></div>';
      }).join('');
    } else { breakdown.classList.add('hidden'); breakdown.innerHTML = ''; }
  }
  const done = filteredByVehicle(sessions.filter((x) => x.costInr != null && sessionEnergy(x).consumedKwh > 0));
  if (done.length) {
    const byP = {};
    done.forEach((x) => {
      const n = providerLabel(x) || (x.location === 'home' ? 'Home' : 'Outside');
      if (!byP[n]) byP[n] = { cost: 0, units: 0 };
      byP[n].cost += x.costInr; byP[n].units += sessionEnergy(x).consumedKwh;
    });
    const best = Object.keys(byP).map((n) => ({ n, per: byP[n].cost / byP[n].units }))
      .sort((a, b) => a.per - b.per)[0];
    $('reportCheapest').textContent = best.n + ' ' + fmtMoney(round2(best.per)) + '/unit';
  } else $('reportCheapest').textContent = '—';
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ d, mt: monthTotals(d.getFullYear(), d.getMonth()) });
  }
  const max = Math.max.apply(null, months.map((x) => x.mt.cost).concat([1]));
  $('lastSix').innerHTML = months.map((x, idx) => {
    const h = Math.max(4, Math.round((x.mt.cost / max) * 100));
    const mon = x.d.toLocaleString('en-IN', { month: 'short' });
    const title = monthName(x.d.getFullYear(), x.d.getMonth()) + ': ' + fmtMoney(x.mt.cost) +
      ' · ' + fmtNum(x.mt.units) + ' units used · ' + x.mt.count + ' sessions';
    return '<div class="chart-col' + (idx === 5 ? ' current' : '') + '" title="' + title + '">' +
      '<em>' + (x.mt.cost ? '₹' + Math.round(x.mt.cost).toLocaleString('en-IN') : '₹0') + '</em>' +
      '<div class="chart-bar" style="height:' + h + '%"></div><small>' + mon + '</small></div>';
  }).join('');
}

function historySearchMatches(s, query) {
  if (!query) return true;
  const hay = [s.locationName, providerLabel(s), s.provider, s.providerOther, s.note,
    sessionVehicleName(s), s.location, s.chargeType,
    s.chargerPowerKw != null ? s.chargerPowerKw + ' kW' : '', s.date, fmtDate(s.date)]
    .filter(Boolean).join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}
function historyMonthLabel(key) {
  const m = /^(\d{4})-(\d{2})$/.exec(key || '');
  return m ? monthName(Number(m[1]), Number(m[2]) - 1) : 'Unknown date';
}
function renderHistory() {
  const box = $('history');
  if (!box) return;
  if (!sessions.length) {
    box.innerHTML = '<p class="empty">No charging sessions yet. Add your first session above.</p>';
    return;
  }
  const query = historySearchText.trim();
  const sorted = filteredByVehicle(sessions.slice())
    .filter((s) => historySearchMatches(s, query))
    .sort((a, b) => ((b.date || '') + (b.startTime || '')).localeCompare((a.date || '') + (a.startTime || '')));
  if (!sorted.length) {
    box.innerHTML = query
      ? '<p class="empty">No charging sessions match your search. Try a different location, provider or note.</p>'
      : '<p class="empty">No charging sessions for this vehicle yet.</p>';
    return;
  }
  const odoMap = odometerStats();
  const cardHtml = (s) => {
    const finished = s.endSoc != null && s.endTime;
    const increase = finished && s.startSoc != null ? s.endSoc - s.startSoc : null;
    const costPerPercent = finished && increase > 0 && isFinite(s.costInr) ? round2(s.costInr / increase) : null;
    const energy = sessionEnergy(s);
    const pricePerKwh = finished && energy.consumedKwh > 0 && isFinite(s.costInr) ? round2(s.costInr / energy.consumedKwh) : null;
    const prov = providerLabel(s);
    const startPlace = s.locationName || prov || '';
    const startSub = 'Charging started' + (startPlace ? ' · ' + esc(startPlace) : '');
    const finishSub = finished
      ? 'Charging finished' + (increase != null ? ' · +' + increase + '%' : '') +
        (s.durationMin != null ? ' · ' + fmtDuration(s.durationMin) : '')
      : 'Charging in progress · finish this session from the panel at the top';
    const extraBits = [];
    if (finished && energy.batteryAddedKwh != null) extraBits.push('Battery energy added ' + fmtNum(energy.batteryAddedKwh) + ' kWh');
    if (finished) extraBits.push(energy.consumedEstimated
      ? 'Electricity used estimated' + (s.chargingLossPct != null ? ', including ' + fmtNum(Number(s.chargingLossPct)) + '% charging loss' : '')
      : 'Electricity used actual, from bill/meter');
    if (chargerLabel(s.chargeType, s.chargerPowerKw)) extraBits.push(chargerLabel(s.chargeType, s.chargerPowerKw));
    if (prov && prov !== startPlace) extraBits.push(esc(prov));
    if (isFinite(Number(s.latitude)) && isFinite(Number(s.longitude)) &&
        Math.abs(Number(s.latitude)) <= 90 && Math.abs(Number(s.longitude)) <= 180 &&
        s.latitude != null && s.longitude != null) {
      extraBits.push('📍 <a href="https://www.google.com/maps?q=' + Number(s.latitude) + ',' + Number(s.longitude) +
        '" target="_blank" rel="noopener">' + esc(s.locationName || 'View on map') + '</a>');
    } else if (s.locationName && s.locationName !== startPlace) {
      extraBits.push('📍 ' + esc(s.locationName));
    }
    if (s.odometerKm != null && s.odometerKm !== '' && isFinite(Number(s.odometerKm))) {
      extraBits.push('Vehicle reading ' + Number(s.odometerKm).toLocaleString('en-IN') + ' km');
    }
    const os = odoMap[s.id];
    if (os) extraBits.push(os.kmDriven.toLocaleString('en-IN') + ' km since last charge' +
      (os.costPerKm != null ? ' · ' + fmtMoney(os.costPerKm) + '/km' : ''));
    if (s.note) extraBits.push('📝 ' + esc(s.note));
    const badge = finished
      ? (s.location === 'home' ? '🏠 Home' : '⚡ Outside')
      : 'Charging…';
    return '<div class="session">' +
      '<div class="session-top"><span class="session-title">' + fmtDate(s.date) + '</span>' +
      '<span class="session-badges">' +
      (settings.vehicles.length > 1 ? '<span class="badge vehicle-badge">' + sessionVehicleIcon(s) + ' ' + esc(sessionVehicleName(s)) + '</span>' : '') +
      '<span class="badge' + (finished ? '' : ' progress') + '">' + badge + '</span></span></div>' +
      '<div class="timeline">' +
        '<div class="tl-point"><strong>' + fmtTime(s.startTime) +
          (s.startSoc != null ? ' · ' + s.startSoc + '%' : '') + '</strong>' +
          '<span>' + startSub + '</span></div>' +
        '<div class="tl-point' + (finished ? '' : ' tl-progress') + '"><strong>' +
          (finished ? fmtTime(s.endTime) + ' · ' + s.endSoc + '%' : 'Charging in progress') + '</strong>' +
          '<span>' + finishSub + '</span></div>' +
      '</div>' +
      '<div class="session-stats">' +
        '<div class="session-stat"><small>' + (s.totalCostOverride != null ? 'ACTUAL PAID' : 'EST. COST') + '</small><strong>' +
          (finished && isFinite(s.costInr) ? fmtMoney(s.costInr) : '—') + '</strong></div>' +
        '<div class="session-stat"><small>' + (energy.consumedEstimated ? 'UNITS USED (EST.)' : 'UNITS USED (ACTUAL)') + '</small><strong>' +
          (finished && energy.consumedKwh != null ? fmtNum(energy.consumedKwh) + ' units' : '—') + '</strong></div>' +
        '<div class="session-stat"><small>RATE</small><strong>' +
          (pricePerKwh != null ? fmtMoney(pricePerKwh) + '/unit' : '—') + '</strong></div>' +
      '</div>' +
      (finished && increase > 0
        ? '<div class="session-stats session-stats-per">' +
          '<div class="session-stat"><small>COST / 1%</small><strong>' +
            (costPerPercent != null ? fmtMoney(costPerPercent) : '—') + '</strong></div>' +
          '<div class="session-stat"><small>UNITS / 1%</small><strong>' +
            fmtUnitsPerPercent(energy.consumedKwh, increase) + '</strong></div>' +
          '<div class="session-stat"><small>TIME / 1%</small><strong>' +
            fmtTimePerPercent(s.durationMin, increase) + '</strong></div>' +
          '</div>'
        : '') +
      (extraBits.length ? '<div class="session-meta">' + extraBits.join(' · ') + '</div>' : '') +
      '<div class="session-actions">' +
        '<button type="button" class="secondary small" data-edit="' + esc(s.id) + '" aria-label="Edit session on ' + fmtDate(s.date) + '">Edit</button>' +
        '<button type="button" class="danger small" data-delete="' + esc(s.id) + '" aria-label="Delete session on ' + fmtDate(s.date) + '">Delete</button>' +
      '</div></div>';
  };
  // Group filtered entries by month, newest month first.
  const groups = [];
  const byKey = {};
  sorted.forEach((s) => {
    const key = /^\d{4}-\d{2}/.test(s.date || '') ? s.date.slice(0, 7) : 'unknown';
    if (!byKey[key]) { byKey[key] = { key, rows: [] }; groups.push(byKey[key]); }
    byKey[key].rows.push(s);
  });
  if (historyExpandedMonths === null) historyExpandedMonths = new Set([groups[0].key]);
  else if (historyLatestMonthSeen && groups[0].key !== historyLatestMonthSeen) historyExpandedMonths.add(groups[0].key);
  historyLatestMonthSeen = groups[0].key;
  box.innerHTML = groups.map((g) => {
    const cost = round2(g.rows.reduce((a, s) => a + (isFinite(Number(s.costInr)) && s.costInr != null ? Number(s.costInr) : 0), 0));
    const kwh = round2(g.rows.reduce((a, s) => {
      const e = sessionEnergy(s);
      return a + (e.consumedKwh != null && isFinite(Number(e.consumedKwh)) ? Number(e.consumedKwh) : 0);
    }, 0));
    // While searching, expand every month with matches so results are visible.
    const expanded = query ? true : historyExpandedMonths.has(g.key);
    const visible = Math.min(historyVisibleCounts[g.key] || 20, g.rows.length);
    const shown = expanded ? g.rows.slice(0, visible) : [];
    const remaining = g.rows.length - visible;
    return '<div class="history-month" data-history-month="' + esc(g.key) + '">' +
      '<button type="button" class="history-month-head" data-history-toggle="' + esc(g.key) +
        '" aria-expanded="' + (expanded ? 'true' : 'false') + '">' +
        '<span><strong>' + esc(historyMonthLabel(g.key)) + '</strong>' +
        '<span class="history-month-meta">' + g.rows.length + ' session' + (g.rows.length === 1 ? '' : 's') +
        ' · ' + fmtMoney(cost) + ' · ' + fmtNum(kwh) + ' units</span></span>' +
        '<span class="history-month-chevron" aria-hidden="true">' + (expanded ? '⌃' : '⌄') + '</span></button>' +
      shown.map(cardHtml).join('') +
      (expanded && remaining > 0
        ? '<button type="button" class="history-show-more" data-history-more="' + esc(g.key) + '">Show more ' +
          esc(historyMonthLabel(g.key)) + ' entries (' + remaining + ' more) ↓</button>'
        : '') +
      '</div>';
  }).join('');
  box.querySelectorAll('[data-history-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-history-toggle');
      if (historyExpandedMonths === null) historyExpandedMonths = new Set();
      if (historyExpandedMonths.has(key)) historyExpandedMonths.delete(key);
      else historyExpandedMonths.add(key);
      renderHistory();
    });
  });
  box.querySelectorAll('[data-history-more]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-history-more');
      historyVisibleCounts[key] = (historyVisibleCounts[key] || 20) + 20;
      renderHistory();
    });
  });
  box.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => startEdit(btn.getAttribute('data-edit')));
  });
  box.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-delete');
      const s = sessions.find((x) => String(x.id) === id);
      if (!s) return;
      if (!confirm('Delete the session on ' + fmtDate(s.date) + '?')) return;
      sessions = sessions.filter((x) => String(x.id) !== id);
      cancelReminder(id);
      if (String(editingId) === id) cancelEdit();
      const savedOk2 = saveAllOrWarn();
      scheduleDriveAutoSync();
      renderAll();
      if (!savedOk2) showHomeMessage(SAVE_FAIL_MSG);
    });
  });
}

function renderAll() { try { renderVehicleHealthAlert(); } catch (e) {} try { renderLowBattery(); } catch (e) {} renderReminders(); renderFinish(); renderSummary(); renderHistory(); updatePreview(); try { syncVehicleChips(); syncLocationChips(); renderVehicleFilters(); renderVehicleList(); renderGarage(); renderTrips(); renderCarpool(); } catch (e) {} try { renderBackupStatus(); } catch (e) {} }
function renderVehicleFilters() {
  ensureVehicles(settings);
  if (vehicleFilter !== 'all' && !getVehicle(vehicleFilter)) vehicleFilter = 'all';
  ['homeVehicleFilter', 'historyVehicleFilter', 'reportsVehicleFilter'].forEach((id) => {
    const box = $(id);
    if (!box) return;
    if (settings.vehicles.length <= 1) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    box.classList.remove('hidden');
    const chip = (value, label) => '<button type="button" class="chip' +
      (vehicleFilter === value ? ' active' : '') + '" data-vehicle-filter="' + esc(value) + '">' + label + '</button>';
    box.innerHTML = chip('all', 'All') + settings.vehicles.map((v) =>
      chip(v.id, vehicleIcon(v.type) + ' ' + esc(v.name))).join('');
    box.querySelectorAll('[data-vehicle-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vehicleFilter = btn.getAttribute('data-vehicle-filter');
        historyVisibleCounts = {};
        historyExpandedMonths = null;
        renderVehicleFilters(); renderSummary(); renderHistory();
        try { renderPremiumReports(); } catch (e) {}
      });
    });
  });
}

function resetForm() {
  formVehicleId = settings.selectedVehicleId;
  const d = new Date();
  $('date').value = localDateStr(d);
  $('startTime').value = localTimeStr(d);
  clearFieldErrors();
  $('endTime').value = '';
  $('endSoc').value = '';
  $('endSoc').disabled = false;
  if ($('estimatedHours')) $('estimatedHours').value = '';
  if ($('estimatedMinutes')) $('estimatedMinutes').value = '';
  providerTouched = false;
  chargeTypeTouched = false;
  pickedLat = null;
  pickedLng = null;
  chargerPowerTouched = false;
  $('chargedToFull').checked = false;
  applyChargingAutoFill();
  $('unitsOverride').value = '';
  $('totalCostOverride').value = '';
  $('note').value = '';
  $('scanMessage').textContent = '';
  $('mapMessage').textContent = '';
  hideLocSuggestions();
  $('moreDetails').open = false;
  resetReminderForm();
  renderSavedLocations();
}
// Pre-fill a NEW charging entry from the last trip/session for the chosen
// vehicle: start battery % and odometer, plus last place/provider/charger
// type & power. Everything stays editable. Never called while editing.
function applyChargingAutoFill() {
  if (editingId != null) return;
  const state = latestVehicleState(formVehicleId);
  $('startSoc').value = state.soc != null && state.soc !== '' ? state.soc : '';
  $('odometerKm').value = state.odo != null && state.odo !== '' ? state.odo : '';
  const ls = lastSessionForVehicle(formVehicleId);
  if (ls) {
    $('location').value = ls.location === 'outside' ? 'outside' : 'home';
    setProvider(ls.provider || ($('location').value === 'home' ? 'Home' : ''));
    $('providerOther').value = ls.providerOther || '';
    syncProviderOther();
    $('locationName').value = ls.locationName || '';
    setChargeType(ls.chargeType || ($('location').value === 'home' ? 'AC' : 'unsure'));
    if (ls.chargerPowerKw != null) setChargerPowerFromSession(ls);
    else if (chargeType === 'AC') applyDefaultChargerPower();
    else { chargerPowerChoice = 'unsure'; renderChargerPowerChips(); }
  } else {
    $('location').value = 'home';
    setProvider('Home');
    $('providerOther').value = '';
    $('locationName').value = '';
    setChargeType('AC');
    applyDefaultChargerPower();
  }
  if (typeof syncLocationChips === 'function') syncLocationChips();
}
function startEdit(id) {
  const s = sessions.find((x) => String(x.id) === String(id));
  if (!s) return;
  editingId = s.id;
  formVehicleId = s.vehicleId || settings.selectedVehicleId;
  $('date').value = s.date;
  $('startTime').value = s.startTime || '';
  $('endTime').value = s.endTime || '';
  $('startSoc').value = s.startSoc;
  $('endSoc').value = s.endSoc == null ? '' : s.endSoc;
  if ($('estimatedHours')) $('estimatedHours').value = s.estimatedHours == null ? '' : s.estimatedHours;
  if ($('estimatedMinutes')) $('estimatedMinutes').value = s.estimatedMinutes == null ? '' : s.estimatedMinutes;
  $('location').value = s.location;
  providerTouched = true;
  chargeTypeTouched = true;
  pickedLat = s.latitude != null ? s.latitude : null;
  pickedLng = s.longitude != null ? s.longitude : null;
  setProvider(s.provider || '');
  $('providerOther').value = s.providerOther || '';
  syncProviderOther();
  chargerPowerTouched = true;
  setChargerPowerFromSession(s);
  setChargeType(s.chargeType || (s.location === 'home' ? 'AC' : 'unsure'));
  $('chargedToFull').checked = !!s.chargedToFull;
  $('endSoc').disabled = !!s.chargedToFull;
  $('odometerKm').value = s.odometerKm != null ? s.odometerKm : '';
  $('locationName').value = s.locationName || '';
  $('unitsOverride').value = s.unitsOverride != null ? s.unitsOverride : '';
  $('totalCostOverride').value = s.totalCostOverride != null ? s.totalCostOverride : '';
  $('note').value = s.note || '';
  $('moreDetails').open = !!(s.provider || s.chargerPowerKw != null || s.odometerKm != null || s.note || s.locationName ||
    s.unitsOverride != null || s.totalCostOverride != null || s.chargedToFull);
  $('formTitle').textContent = 'Edit Charging Session';
  $('saveBtn').textContent = 'Save Changes';
  $('cancelEditBtn').classList.remove('hidden');
  $('formMessage').textContent = '';
  const existingReminder = !s.endTime ? reminderForSession(s.id) : null;
  resetReminderForm();
  if (existingReminder) {
    $('reminderEnabled').checked = true;
    if ([30, 60, 120].includes(existingReminder.durationMin)) reminderDurationMin = existingReminder.durationMin;
    else { reminderCustom = true; $('reminderCustomMin').value = existingReminder.durationMin; }
    syncReminderForm();
  }
  syncVehicleChips();
  updatePreview();
  showScreen('add');
}
function cancelEdit() {
  editingId = null;
  $('formTitle').textContent = 'Add Charging';
  $('saveBtn').textContent = 'Save Charging';
  $('cancelEditBtn').classList.add('hidden');
  resetForm();
  updatePreview();
}

function ensureAddDefaults() {
  // A fresh Add form should never be blocked by an empty date/start time.
  // Do not overwrite an edit, or values the user deliberately entered.
  if (editingId != null) return;
  const d = new Date();
  if (!$('date').value || !isValidDateStr($('date').value)) $('date').value = localDateStr(d);
  if (!$('startTime').value || !isValidTimeStr($('startTime').value)) $('startTime').value = localTimeStr(d);
}
function clearFieldErrors() {
  ['date', 'startTime', 'endTime', 'startSoc', 'endSoc', 'estimatedHours', 'estimatedMinutes', 'reminderCustomMin', 'odometerKm', 'unitsOverride', 'totalCostOverride', 'chargerPowerCustom'].forEach((id) => {
    const el = $(id);
    if (el) { el.classList.remove('field-error'); el.removeAttribute('aria-invalid'); }
  });
}
function showFormError(err, fieldIdOverride) {
  clearFieldErrors();
  const msg = $('formMessage');
  msg.textContent = err;
  msg.classList.add('error');
  let fieldId = fieldIdOverride || null;
  if (!fieldId && /both end time and end battery/i.test(err)) {
    fieldId = $('endTime').value && !$('endSoc').value ? 'endSoc' : 'endTime';
  }
  if (!fieldId) {
    fieldId = /reminder minutes/i.test(err) ? 'reminderCustomMin'
      : /date/i.test(err) ? 'date'
      : /start time/i.test(err) ? 'startTime'
      : /end time/i.test(err) ? 'endTime'
      : /estimated time hours/i.test(err) ? 'estimatedHours'
      : /estimated time/i.test(err) ? 'estimatedMinutes'
      : /end battery/i.test(err) ? 'endSoc'
      : /start battery/i.test(err) ? 'startSoc'
      : /odometer/i.test(err) ? 'odometerKm'
      : /actual units/i.test(err) ? 'unitsOverride'
      : /total cost/i.test(err) ? 'totalCostOverride'
      : /charger power/i.test(err) ? 'chargerPowerCustom' : null;
  }
  const el = fieldId ? $(fieldId) : msg;
  if (!el) return;
  if (fieldId) {
    el.classList.add('field-error');
    el.setAttribute('aria-invalid', 'true');
  }
  try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  if (fieldId) {
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) {} }
  }
}
function showHomeMessage(text) {
  const homeMsg = $('homeMessage');
  if (homeMsg) {
    homeMsg.textContent = text;
    homeMsg.classList.remove('hidden');
  }
  const formMsg = $('formMessage');
  if (formMsg) {
    formMsg.textContent = text;
    formMsg.classList.remove('error');
  }
}
$('sessionForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = readForm();
  if (!isChargeableVehicle(getVehicle(v.vehicleId))) {
    showFormError('Charging can be recorded only for an electric or hybrid vehicle. Choose an electric vehicle above, or add one in My Garage.');
    return;
  }
  const err = validate(v);
  if (err) { showFormError(err); return; }
  clearFieldErrors();
  if (v.locationName) rememberLocation(v.locationName);
  const reminderChoice = readReminderForm();
  if (reminderChoice.enabled && !v.endTime && !reminderChoice.durationMin) {
    showFormError('Enter reminder minutes (1 to 10080), or turn off Remind me.', 'reminderCustomMin'); return;
  }
  if (editingId != null) {
    const existing = sessions.find((x) => x.id === editingId);
    const updated = buildSession(v, existing);
    sessions = sessions.map((x) => (x.id === editingId ? updated : x));
    if (updated.endTime || !reminderChoice.enabled) cancelReminder(updated.id);
    else {
      const existingReminder = reminderForSession(updated.id);
      if (!existingReminder || existingReminder.durationMin !== reminderChoice.durationMin ||
          String(existingReminder.vehicleId) !== String(updated.vehicleId)) {
        createReminder(updated, reminderChoice.durationMin);
      }
    }
    const savedOk3 = saveAllOrWarn();
    scheduleDriveAutoSync();
    cancelEdit();
    renderAll();
    showHomeMessage(savedOk3 ? '✅ Session updated.' : SAVE_FAIL_MSG);
    showScreen('home');
  } else {
    const s = buildSession(v, null);
    sessions.push(s);
    let createdReminder = null;
    if (!s.endTime && reminderChoice.enabled && reminderChoice.durationMin) {
      createdReminder = createReminder(s, reminderChoice.durationMin);
    }
    const savedOk4 = saveAllOrWarn();
    scheduleDriveAutoSync();
    const finished = !!(s.endSoc != null && s.endTime);
    resetForm();
    renderAll();
    showHomeMessage(!savedOk4 ? SAVE_FAIL_MSG : (finished
      ? '✅ Session saved: +' + (s.endSoc - s.startSoc) + '% · Battery added ' + fmtNum(s.batteryAddedKwh) + ' kWh · Electricity used ' + fmtNum(s.consumedKwh) + ' units' + (s.consumedEstimated ? ' (estimated)' : ' (actual)') + ' · ' + (s.totalCostOverride != null ? 'Actual paid ' : 'Estimated cost ') + fmtMoney(s.costInr) +
        (chargerLabel(s.chargeType, s.chargerPowerKw) ? ' · ' + chargerLabel(s.chargeType, s.chargerPowerKw) : '') + '.'
      : '✅ Charging started. Finish it later from the panel below.' +
        (createdReminder ? ' Reminder set for ' + fmtClock(createdReminder.fireAt) + '.' : '')));
    showScreen('home');
  }
});
$('cancelEditBtn').addEventListener('click', cancelEdit);
['date', 'startTime', 'endTime', 'startSoc', 'endSoc', 'estimatedHours', 'estimatedMinutes', 'location', 'provider', 'odometerKm',
 'unitsOverride', 'totalCostOverride'].forEach((id) => {
  $(id).addEventListener('input', updatePreview);
  $(id).addEventListener('change', updatePreview);
});
if ($('reminderEnabled')) {
  $('reminderEnabled').addEventListener('change', () => {
    if ($('reminderEnabled').checked && typeof Notification !== 'undefined' &&
        Notification.permission === 'default' && !window.AndroidReminder) {
      try { Notification.requestPermission(); } catch (e) {}
    }
    syncReminderForm();
  });
  document.querySelectorAll('[data-reminder-min]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.getAttribute('data-reminder-min');
      if (v === 'custom') reminderCustom = true;
      else { reminderCustom = false; reminderDurationMin = Number(v); }
      syncReminderForm();
    });
  });
  $('reminderCustomMin').addEventListener('input', syncReminderForm);
  syncReminderForm();
}
$('prevMonth').addEventListener('click', () => {
  viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } renderSummary();
});
$('nextMonth').addEventListener('click', () => {
  viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } renderSummary();
});

const CUSTOM_BRAND = '__custom_brand__';
function allBrands(type) { return modelsForType(type).map(([brand]) => brand).sort((a, b) => a.localeCompare(b)); }
function brandOfModel(name, type) {
  const lists = type ? [modelsForType(type)] : Object.values(VEHICLE_MODELS);
  for (const list of lists) for (const [brand, models] of list) if (models.some(([n]) => n === name)) return brand;
  return null;
}
function buildBrandOptions(sel, type) {
  sel.innerHTML = '';
  const ph = document.createElement('option');
  ph.value = ''; ph.textContent = 'Select brand';
  sel.appendChild(ph);
  allBrands(type).forEach((brand) => {
    const opt = document.createElement('option');
    opt.value = brand; opt.textContent = brand;
    sel.appendChild(opt);
  });
  const custom = document.createElement('option');
  custom.value = CUSTOM_BRAND; custom.textContent = 'Custom / Other';
  sel.appendChild(custom);
}
function buildCarOptions(sel, withPlaceholder, brandFilter, type) {
  sel.innerHTML = '';
  const ph = document.createElement('option');
  ph.value = '';
  ph.textContent = brandFilter && brandFilter !== CUSTOM_BRAND
    ? 'Select ' + brandFilter + ' model' : 'Select your ' + (VEHICLE_LABELS[type] || 'vehicle').toLowerCase() + ' model';
  sel.appendChild(ph);
  const list = modelsForType(type);
  const groups = brandFilter && brandFilter !== CUSTOM_BRAND
    ? list.filter(([brand]) => brand === brandFilter)
    : [...list].sort((a, b) => a[0].localeCompare(b[0]));
  groups.forEach(([brand, models]) => {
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
  custom.textContent = 'Custom / Other (type your vehicle name)';
  sel.appendChild(custom);
}
// Shared brand + model + auto-suggest picker (first-run and Settings).
// onSelect(modelValue) fires when a model (or Custom) is chosen.
function setupCarPicker(ids, onSelect) {
  const search = $(ids.search), brandSel = $(ids.brand), modelSel = $(ids.model), sugg = $(ids.suggestions);
  const typeSel = ids.type ? $(ids.type) : null;
  let currentType = (typeSel && typeSel.value) || 'car';
  buildBrandOptions(brandSel, currentType);
  buildCarOptions(modelSel, true, '', currentType);

  function hideSuggestions() { sugg.classList.add('hidden'); sugg.innerHTML = ''; }
  function chooseBrand(brand) {
    brandSel.value = brand;
    if (brand === CUSTOM_BRAND) {
      buildCarOptions(modelSel, true, '', currentType);
      modelSel.value = CUSTOM_MODEL;
      onSelect(CUSTOM_MODEL, currentType);
    } else {
      buildCarOptions(modelSel, true, brand, currentType);
      modelSel.value = '';
    }
    hideSuggestions();
  }
  function chooseModel(name) {
    const brand = brandOfModel(name, currentType);
    if (brand) brandSel.value = brand;
    buildCarOptions(modelSel, true, brand || '', currentType);
    modelSel.value = name;
    search.value = name;
    hideSuggestions();
    onSelect(name, currentType);
  }
  function renderSuggestions() {
    const q = search.value.trim().toLowerCase();
    if (!q) { hideSuggestions(); return; }
    const items = [];
    allBrands(currentType).forEach((brand) => {
      if (brand.toLowerCase().includes(q)) {
        const count = modelsForType(currentType).find(([b]) => b === brand)[1].length;
        items.push({ type: 'brand', value: brand, label: brand, meta: count + (count === 1 ? ' model' : ' models') });
      }
    });
    modelsForType(currentType).forEach(([brand, models]) => models.forEach(([name, kwh]) => {
      if (name.toLowerCase().includes(q) || brand.toLowerCase().includes(q)) {
        items.push({ type: 'model', value: name, label: name, meta: kwh + ' kWh' });
      }
    }));
    const shown = items.slice(0, 8);
    if (!shown.length) {
      sugg.innerHTML = '<div class="car-suggestion"><span>No matching brand or model</span><small>Try Custom / Other</small></div>';
      sugg.classList.remove('hidden');
      return;
    }
    sugg.innerHTML = shown.map((it) =>
      '<button type="button" class="car-suggestion" role="option" data-sugg-type="' + it.type +
      '" data-sugg-value="' + esc(it.value) + '"><span>' + esc(it.label) +
      ' <span class="sugg-tag">' + (it.type === 'brand' ? 'Brand' : 'Model') + '</span></span><small>' +
      esc(it.meta) + '</small></button>').join('');
    sugg.classList.remove('hidden');
    sugg.querySelectorAll('[data-sugg-value]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.getAttribute('data-sugg-type') === 'brand') {
          search.value = btn.getAttribute('data-sugg-value');
          chooseBrand(btn.getAttribute('data-sugg-value'));
        } else {
          chooseModel(btn.getAttribute('data-sugg-value'));
        }
      });
    });
  }
  search.addEventListener('input', renderSuggestions);
  search.addEventListener('focus', renderSuggestions);
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = sugg.querySelector('[data-sugg-value]');
      if (first) { e.preventDefault(); first.click(); }
    }
    if (e.key === 'Escape') hideSuggestions();
  });
  document.addEventListener('click', (e) => {
    if (!sugg.contains(e.target) && e.target !== search) hideSuggestions();
  });
  brandSel.addEventListener('change', () => chooseBrand(brandSel.value));
  modelSel.addEventListener('change', () => {
    const value = modelSel.value;
    if (!value) return;
    if (value === CUSTOM_MODEL) { brandSel.value = CUSTOM_BRAND; onSelect(CUSTOM_MODEL, currentType); return; }
    const brand = brandOfModel(value, currentType);
    if (brand) brandSel.value = brand;
    search.value = value;
    onSelect(value, currentType);
  });
  if (typeSel) typeSel.addEventListener('change', () => {
    currentType = typeSel.value || 'car';
    search.value = '';
    buildBrandOptions(brandSel, currentType);
    buildCarOptions(modelSel, true, '', currentType);
    brandSel.value = '';
    modelSel.value = '';
    hideSuggestions();
    if (ids.onTypeChange) ids.onTypeChange(currentType);
  });
  return {
    getType() { return currentType; },
    // Pre-fill from a saved model name (or CUSTOM_MODEL) without firing onSelect.
    setValue(modelValue, type) {
      if (type && VEHICLE_MODELS[type]) currentType = type;
      else if (modelValue && modelValue !== CUSTOM_MODEL && typeOfModel(modelValue)) currentType = typeOfModel(modelValue);
      if (typeSel) typeSel.value = currentType;
      buildBrandOptions(brandSel, currentType);
      if (modelValue === CUSTOM_MODEL) {
        brandSel.value = CUSTOM_BRAND;
        buildCarOptions(modelSel, true, '', currentType);
        modelSel.value = CUSTOM_MODEL;
      } else if (modelValue && brandOfModel(modelValue, currentType)) {
        brandSel.value = brandOfModel(modelValue, currentType);
        buildCarOptions(modelSel, true, brandSel.value, currentType);
        modelSel.value = modelValue;
      } else {
        brandSel.value = '';
        buildCarOptions(modelSel, true, '', currentType);
        modelSel.value = '';
      }
    },
    chooseModel, chooseBrand
  };
}
function renderCarLine() {
  ensureVehicles(settings);
  const v = selectedVehicle();
  const name = (v && v.name) || settings.carName || 'Custom / Other';
  const kwh = v ? v.batteryKwh : settings.batteryKwh;
  $('carLine').textContent = settings.vehicles.length > 1
    ? settings.vehicles.length + ' vehicles · Selected: ' + name + ' · ' + fmtNum(Number(kwh)) + ' kWh'
    : name + ' · ' + fmtNum(Number(kwh)) + ' kWh';
}
let settingsPicker = null;
function syncCarFields() {
  const isCustom = settings.carModel === CUSTOM_MODEL;
  if (settingsPicker) settingsPicker.setValue(isCustom ? CUSTOM_MODEL : settings.carModel, settings.vehicleType);
  $('customCarWrap').classList.toggle('hidden', !isCustom);
  $('customCarName').value = settings.customCarName || '';
  renderCarLine();
}
function fillSettings() {
  if (!settingsPicker) {
    settingsPicker = setupCarPicker(
      { search: 'carSearch', brand: 'carBrand', model: 'carModel', suggestions: 'carSuggestions', type: 'vehicleType', onTypeChange: () => { $('settingsMessage').textContent = 'Vehicle type changed. Now select brand and model, then Save Settings.'; } },
      (value, type) => {
        settings.vehicleType = type || settings.vehicleType;
        if (value === CUSTOM_MODEL) {
          settings.carModel = CUSTOM_MODEL;
          settings.customCarName = $('customCarName').value.trim();
          settings.carName = settings.customCarName || 'Custom / Other';
          settings.batteryKwh = Number($('batteryKwh').value) || settings.batteryKwh;
        } else {
          settings.carModel = value;
          settings.carName = value;
          settings.batteryKwh = modelKwh(value);
          $('batteryKwh').value = settings.batteryKwh;
        }
        updateSelectedVehicleFromLegacy();
        const savedOk5 = saveAllOrWarn();
        syncCarFields();
        renderAll();
        $('settingsMessage').textContent = !savedOk5 ? SAVE_FAIL_MSG : 'Vehicle saved: ' + settings.carName + ' · ' + fmtNum(Number(settings.batteryKwh)) + ' kWh.';
      });
  }
  $('batteryKwh').value = settings.batteryKwh;
  $('homeTariff').value = settings.homeTariff;
  $('outsideTariff').value = settings.outsideTariff;
  $('chargerKw').value = settings.chargerKw;
  if ($('chargingLossAcPct')) $('chargingLossAcPct').value = settings.chargingLossAcPct != null ? settings.chargingLossAcPct : 10;
  if ($('chargingLossDcPct')) $('chargingLossDcPct').value = settings.chargingLossDcPct != null ? settings.chargingLossDcPct : 5;
  if ($('petrolPriceInr')) $('petrolPriceInr').value = settings.petrolPriceInr != null ? settings.petrolPriceInr : 105;
  if ($('petrolMileageKmL')) $('petrolMileageKmL').value =
    settings.petrolCarMileageKmL != null ? settings.petrolCarMileageKmL : 15;
  if ($('petrolTwoWheelerMileageKmL')) $('petrolTwoWheelerMileageKmL').value =
    settings.petrolTwoWheelerMileageKmL != null ? settings.petrolTwoWheelerMileageKmL : 45;
  if ($('petrolVehicleMileageKmL')) {
    // Blank = use type default (QA-317-01). Only an explicit per-vehicle
    // override is shown/stored, so changing the type mileage applies.
    const sv0 = selectedVehicle();
    const override0 = sv0 && Number(sv0.petrolMileageKmL) > 0 ? Number(sv0.petrolMileageKmL) : null;
    $('petrolVehicleMileageKmL').value = override0 != null ? override0 : '';
    $('petrolVehicleMileageKmL').placeholder =
      'Blank = type default (' + fmtNum(petrolMileageForVehicle(sv0)) + ' km/litre)';
  }
  $('meterReading').value = settings.meterReading == null ? '' : settings.meterReading;
  if ($('electricityBoardName')) $('electricityBoardName').value = settings.electricityBoardName || DEFAULT_SETTINGS.electricityBoardName;
  if ($('electricityPaymentUrl')) $('electricityPaymentUrl').value = settings.electricityPaymentUrl || DEFAULT_SETTINGS.electricityPaymentUrl;
  if ($('electricityAppUrl')) $('electricityAppUrl').value = settings.electricityAppUrl || '';
  syncPayElectricityBtn();
  try { syncLowBatterySettings(); } catch (e) {}
  syncCarFields();
}
$('customCarName').addEventListener('input', () => {
  if (settings.carModel !== CUSTOM_MODEL) return;
  settings.customCarName = $('customCarName').value.trim();
  settings.carName = settings.customCarName || 'Custom / Other';
  updateSelectedVehicleFromLegacy();
  const savedOk6 = saveAllOrWarn();
  renderCarLine();
  try { renderVehicleList(); syncVehicleChips(); } catch (e) {}
});
$('batteryKwh').addEventListener('change', () => {
  // Manually changing battery size away from the selected model makes it a custom car,
  // keeping the model name so the user can edit it.
  const typed = Number($('batteryKwh').value);
  if (settings.carModel !== CUSTOM_MODEL && typed && typed !== modelKwh(settings.carModel)) {
    settings.customCarName = settings.carName;
    settings.carModel = CUSTOM_MODEL;
    settings.batteryKwh = typed;
    updateSelectedVehicleFromLegacy();
    const savedOk7 = saveAllOrWarn();
    syncCarFields();
    try { renderVehicleList(); syncVehicleChips(); updatePreview(); } catch (e) {}
    $('settingsMessage').textContent = !savedOk7 ? SAVE_FAIL_MSG : 'Battery size changed, so this is now a Custom vehicle. You can edit the vehicle name above.';
  }
});
$('settingsForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const selectedModel = $('carModel').value || settings.carModel;
  if (!$('carModel').value) {
    $('settingsMessage').textContent = 'Please select a model for the chosen brand, or keep your current vehicle.';
    return;
  }
  const battery = Number($('batteryKwh').value);
  const homeT = Number($('homeTariff').value);
  const outsideT = Number($('outsideTariff').value);
  const lossAc = $('chargingLossAcPct') ? Number($('chargingLossAcPct').value) : 10;
  const lossDc = $('chargingLossDcPct') ? Number($('chargingLossDcPct').value) : 5;
  const petrolPrice = $('petrolPriceInr') ? Number($('petrolPriceInr').value) : 105;
  const petrolMileage = $('petrolMileageKmL') ? Number($('petrolMileageKmL').value) : 15;
  const petrolTwoMileage = $('petrolTwoWheelerMileageKmL')
    ? Number($('petrolTwoWheelerMileageKmL').value) : 45;
  const petrolVehicleRaw = $('petrolVehicleMileageKmL')
    ? String($('petrolVehicleMileageKmL').value).trim() : '';
  const petrolVehicleMileage = petrolVehicleRaw === '' ? null : Number(petrolVehicleRaw);
  if (!isFinite(battery) || battery <= 0) { $('settingsMessage').textContent = 'Battery capacity must be more than 0 kWh.'; return; }
  if (!isFinite(homeT) || homeT < 0 || !isFinite(outsideT) || outsideT < 0) { $('settingsMessage').textContent = 'Electricity rates must be 0 or more.'; return; }
  if (!isFinite(lossAc) || lossAc < 0 || lossAc > 50 || !isFinite(lossDc) || lossDc < 0 || lossDc > 50) { $('settingsMessage').textContent = 'Charging loss must be between 0% and 50%.'; return; }
  if (!isFinite(petrolPrice) || petrolPrice <= 0 || !isFinite(petrolMileage) || petrolMileage <= 0 ||
      !isFinite(petrolTwoMileage) || petrolTwoMileage <= 0 ||
      (petrolVehicleMileage != null && (!isFinite(petrolVehicleMileage) || petrolVehicleMileage <= 0))) {
    $('settingsMessage').textContent = 'Petrol price and mileage must be more than 0.'; return; }
  const boardName = $('electricityBoardName') ? $('electricityBoardName').value.trim().slice(0, 80) : '';
  const paymentUrl = $('electricityPaymentUrl') ? $('electricityPaymentUrl').value.trim() : '';
  const appUrl = $('electricityAppUrl') ? $('electricityAppUrl').value.trim() : '';
  if (appUrl && !isSafeAppUrl(appUrl)) {
    $('settingsMessage').textContent = 'Electricity app link looks invalid — use an https/app link, or leave it blank for the official TNEB app.';
    return;
  }
  if (paymentUrl && !/^https:\/\/[^\s]+$/i.test(paymentUrl)) {
    $('settingsMessage').textContent = 'Electricity payment link must start with https:// — please check it, or leave it blank for the TNEB default.';
    return;
  }
  const customName = $('customCarName').value.trim();
  settings = Object.assign({}, settings, {
    vehicleType: $('vehicleType').value || settings.vehicleType || 'car',
    batteryKwh: battery,
    homeTariff: homeT,
    outsideTariff: outsideT,
    chargerKw: Number($('chargerKw').value) || 0,
    meterReading: $('meterReading').value,
    chargingLossAcPct: lossAc,
    chargingLossDcPct: lossDc,
    petrolPriceInr: petrolPrice,
    petrolMileageKmL: petrolMileage,
    petrolCarMileageKmL: petrolMileage,
    petrolTwoWheelerMileageKmL: petrolTwoMileage,
    carModel: selectedModel,
    customCarName: selectedModel === CUSTOM_MODEL ? customName : (settings.customCarName || ''),
    carName: selectedModel === CUSTOM_MODEL ? (customName || 'Custom / Other') : selectedModel,
    electricityBoardName: boardName || DEFAULT_SETTINGS.electricityBoardName,
    electricityPaymentUrl: paymentUrl || DEFAULT_SETTINGS.electricityPaymentUrl,
    electricityAppUrl: appUrl
  });
  updateSelectedVehicleFromLegacy();
  // Per-vehicle petrol mileage (QA-317-01): blank clears the override and
  // uses the type default; a typed value is an explicit override (kept even
  // if it equals today's default, until the user clears the field).
  selectedVehicle().petrolMileageKmL = petrolVehicleMileage;
  syncCarFields();
  const savedOk8 = saveAllOrWarn();
  scheduleDriveAutoSync();
  $('settingsMessage').textContent = !savedOk8 ? SAVE_FAIL_MSG : 'Settings saved. Already-saved sessions keep their original cost.';
  syncPayElectricityBtn();
  updatePreview();
  renderAll();
});

function setupFirstRun() {
  document.body.classList.add('first-run-active');
  $('firstRun').classList.remove('hidden');
  const picker = setupCarPicker(
    { search: 'firstCarSearch', brand: 'firstCarBrand', model: 'firstCarModel', suggestions: 'firstCarSuggestions', type: 'firstVehicleType', onTypeChange: () => { $('firstBatteryKwh').value = ''; $('firstMessage').textContent = ''; } },
    (value, type) => { settings.vehicleType = type || 'car';
      $('firstCustomWrap').classList.toggle('hidden', value !== CUSTOM_MODEL);
      if (value && value !== CUSTOM_MODEL) $('firstBatteryKwh').value = modelKwh(value);
      $('firstMessage').textContent = '';
    });
  picker.setValue('', 'car');
  $('firstContinueBtn').addEventListener('click', () => {
    const value = $('firstCarModel').value;
    const kwh = Number($('firstBatteryKwh').value);
    if (!value) { $('firstMessage').textContent = 'Please select your vehicle model.'; return; }
    if (value === CUSTOM_MODEL && !$('firstCustomCarName').value.trim()) {
      $('firstMessage').textContent = 'Please type your vehicle name.'; return;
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
    settings.vehicleType = $('firstVehicleType').value || 'car';
    settings.batteryKwh = kwh;
    settings.vehicles = [sanitizeVehicleRecord({
      id: 'vehicle-main', name: settings.carName, type: settings.vehicleType,
      brand: brandOfModelSafe(settings.carModel, settings.vehicleType) || '',
      model: settings.carModel, batteryKwh: kwh
    })];
    settings.selectedVehicleId = 'vehicle-main';
    formVehicleId = 'vehicle-main';
    const saved = saveAll();
    // Always enter the app, even if saving or a render step fails.
    document.body.classList.remove('first-run-active');
    $('firstRun').classList.add('hidden');
    try { fillSettings(); } catch (e) { console.error('fillSettings failed', e); }
    try { renderAll(); } catch (e) { console.error('renderAll failed', e); }
    if (!saved) {
      $('formMessage').textContent =
        'Note: this phone/browser is not allowing the app to save data permanently ' +
        '(this can happen when the test file is opened from Files or a chat preview). ' +
        'You can use the app now, but entries may not remain after closing. ' +
        'Install the app / add it to Home Screen for permanent saving.';
    }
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
// ---- Charger power chips (v3.27) ----
function chargerLabel(type, kw) {
  const power = kw != null && isFinite(Number(kw)) && Number(kw) > 0
    ? ' · ' + fmtNum(Number(kw)) + ' kW' : '';
  if (type === 'AC' || type === 'DC') return type + ' charger' + power;
  return power ? fmtNum(Number(kw)) + ' kW charger' : '';
}
function selectedChargerPowerKw() {
  if (chargerPowerChoice === 'unsure') return null;
  if (chargerPowerChoice === 'custom') {
    const el = $('chargerPowerCustom');
    return !el || el.value === '' ? null : Number(el.value);
  }
  const n = Number(chargerPowerChoice);
  return isFinite(n) && n > 0 ? n : null;
}
function renderChargerPowerChips() {
  const wrap = $('chargerPowerWrap');
  const box = $('chargerPowerChips');
  if (!wrap || !box) return;
  // Not-sure type: hide power selection (saved as unknown), unless an
  // existing custom value is being preserved on edit.
  const show = chargeType === 'AC' || chargeType === 'DC' || chargerPowerChoice === 'custom';
  wrap.classList.toggle('hidden', !show);
  if (!show) return;
  const powers = CHARGER_POWERS[chargeType] || [];
  // A chip from the other type no longer applies.
  if (chargerPowerChoice !== 'unsure' && chargerPowerChoice !== 'custom' &&
      !powers.includes(Number(chargerPowerChoice))) {
    chargerPowerChoice = 'unsure';
  }
  const chip = (value, label) => '<button type="button" class="chip' +
    (chargerPowerChoice === value ? ' active' : '') +
    '" data-charger-power="' + value + '">' + label + '</button>';
  box.innerHTML = powers.map((kw) => chip(String(kw), fmtNum(kw) + ' kW')).join('') +
    chip('custom', 'Custom') + chip('unsure', 'Not sure');
  box.querySelectorAll('[data-charger-power]').forEach((btn) => {
    btn.addEventListener('click', () => {
      chargerPowerTouched = true;
      chargerPowerChoice = btn.getAttribute('data-charger-power');
      renderChargerPowerChips();
      if (chargerPowerChoice === 'custom') {
        try { $('chargerPowerCustom').focus(); } catch (e) {}
      }
      updatePreview();
    });
  });
  $('chargerPowerCustomWrap').classList.toggle('hidden', chargerPowerChoice !== 'custom');
}
function applyDefaultChargerPower() {
  // New AC entry: preselect Settings charger power (chip if it matches,
  // otherwise Custom with that value). No Settings value -> Not sure.
  const kw = Number(settings.chargerKw);
  if (chargeType === 'AC' && isFinite(kw) && kw > 0) {
    if (CHARGER_POWERS.AC.includes(kw)) {
      chargerPowerChoice = String(kw);
    } else {
      chargerPowerChoice = 'custom';
      $('chargerPowerCustom').value = kw;
    }
  } else {
    chargerPowerChoice = 'unsure';
    $('chargerPowerCustom').value = '';
  }
  renderChargerPowerChips();
}
function setChargerPowerFromSession(s) {
  const kw = s && s.chargerPowerKw != null && isFinite(Number(s.chargerPowerKw)) &&
    Number(s.chargerPowerKw) > 0 ? Number(s.chargerPowerKw) : null;
  if (kw == null) {
    chargerPowerChoice = 'unsure';
    $('chargerPowerCustom').value = '';
    return;
  }
  const powers = CHARGER_POWERS[s.chargeType] || [];
  if (powers.includes(kw)) {
    chargerPowerChoice = String(kw);
    $('chargerPowerCustom').value = '';
  } else {
    chargerPowerChoice = 'custom';
    $('chargerPowerCustom').value = kw;
  }
}
function setChargeType(type) {
  chargeType = type || 'unsure';
  document.querySelectorAll('[data-charge-type]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-charge-type') === chargeType);
  });
  renderChargerPowerChips();
}
buildProviderOptions();
setChargeType('AC');
document.querySelectorAll('[data-charge-type]').forEach((btn) => {
  btn.addEventListener('click', () => {
    chargeTypeTouched = true;
    const type = btn.getAttribute('data-charge-type');
    if (type === 'unsure') {
      // Explicit Not sure: power is unknown too.
      chargerPowerTouched = true;
      chargerPowerChoice = 'unsure';
    }
    setChargeType(type);
    // Switching back to AC without ever choosing power: restore the
    // Settings default chip. DC has no default -> Not sure.
    if (type === 'AC' && !chargerPowerTouched) applyDefaultChargerPower();
    updatePreview();
  });
});
if ($('chargerPowerCustom')) {
  $('chargerPowerCustom').addEventListener('input', updatePreview);
}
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
    storageSet(LOCATIONS_KEY, JSON.stringify(savedLocations));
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
      storageSet(LOCATIONS_KEY, JSON.stringify(savedLocations));
          renderSavedLocations();
    });
  });
}

// ---------- Location auto-suggest popup (saved + OpenStreetMap Nominatim) ----------
let locSuggestTimer = null;
let locSuggestSeq = 0;
let locSuggestItems = [];
function hideLocSuggestions() {
  locSuggestSeq++;
  locSuggestItems = [];
  const box = $('locationSuggestions');
  if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
}
function locShortName(item) {
  const a = item.address || {};
  let name = item.name || (item.display_name ? item.display_name.split(',')[0].trim() : '');
  const area = a.city || a.town || a.village || a.suburb || a.county || '';
  if (name && area && name.toLowerCase() !== area.toLowerCase() &&
      name.toLowerCase().indexOf(area.toLowerCase()) === -1) {
    name = name + ', ' + area;
  }
  return name;
}
function renderLocSuggestions(savedMatches, onlineItems, note) {
  const box = $('locationSuggestions');
  locSuggestItems = savedMatches.map((name) => ({ name: name, lat: null, lng: null, saved: true }))
    .concat(onlineItems);
  if (!locSuggestItems.length && !note) { hideLocSuggestions(); return; }
  let html = locSuggestItems.map((it, i) =>
    '<button type="button" class="loc-suggestion" role="option" data-loc-sugg="' + i + '">' +
    '<span><span class="loc-main">📍 ' + esc(it.name) + '</span>' +
    (it.sub ? '<span class="loc-sub">' + esc(it.sub) + '</span>' : '') + '</span>' +
    (it.saved ? '<span class="sugg-tag">Saved</span>' : '') + '</button>'
  ).join('');
  if (note) html += '<div class="loc-note">' + esc(note) + '</div>';
  box.innerHTML = html;
  box.classList.remove('hidden');
  box.querySelectorAll('[data-loc-sugg]').forEach((btn) => {
    btn.addEventListener('click', () => pickLocSuggestion(Number(btn.getAttribute('data-loc-sugg'))));
  });
}
function pickLocSuggestion(index) {
  const it = locSuggestItems[index];
  if (!it) return;
  $('locationName').value = it.name;
  pickedLat = it.lat != null ? Math.round(it.lat * 1000000) / 1000000 : null;
  pickedLng = it.lng != null ? Math.round(it.lng * 1000000) / 1000000 : null;
  hideLocSuggestions();
  if (!it.saved) rememberLocation(it.name);
}
async function fetchLocSuggestions(q, savedMatches) {
  const seq = ++locSuggestSeq;
  if (navigator.onLine === false) {
    renderLocSuggestions(savedMatches, [], 'Online suggestions need internet. You can type your own location name.');
    return;
  }
  renderLocSuggestions(savedMatches, [], 'Searching places…');
  try {
    const res = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&addressdetails=1&q=' +
      encodeURIComponent(q));
    if (!res.ok) throw new Error('search failed');
    const data = await res.json();
    if (seq !== locSuggestSeq || $('locationName').value.trim() !== q) return; // stale
    const items = (Array.isArray(data) ? data : []).map((item) => ({
      name: locShortName(item),
      sub: item.display_name || '',
      lat: item.lat != null ? Number(item.lat) : null,
      lng: item.lon != null ? Number(item.lon) : null,
      saved: false
    })).filter((it) => it.name);
    renderLocSuggestions(savedMatches, items,
      items.length ? '' : 'No places found. You can type your own location name.');
  } catch (e) {
    if (seq !== locSuggestSeq) return;
    renderLocSuggestions(savedMatches, [], 'Online suggestions need internet. You can type your own location name.');
  }
}
$('locationName').addEventListener('input', () => {
  const q = $('locationName').value.trim();
  pickedLat = null; pickedLng = null; // typing a name manually clears any picked pin
  clearTimeout(locSuggestTimer);
  if (q.length < 3) { hideLocSuggestions(); return; }
  const savedMatches = savedLocations.filter((x) => x.toLowerCase().indexOf(q.toLowerCase()) !== -1);
  locSuggestTimer = setTimeout(() => fetchLocSuggestions(q, savedMatches), 350);
});
$('locationName').addEventListener('keydown', (e) => {
  const box = $('locationSuggestions');
  const open = box && !box.classList.contains('hidden');
  if (e.key === 'Escape' && open) { hideLocSuggestions(); }
  if (e.key === 'Enter' && open && locSuggestItems.length) {
    e.preventDefault();
    pickLocSuggestion(0);
  }
});
document.addEventListener('click', (e) => {
  const box = $('locationSuggestions');
  if (box && !box.classList.contains('hidden') &&
      !box.contains(e.target) && e.target !== $('locationName')) {
    hideLocSuggestions();
  }
});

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
const CDN_SRI = {
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js': '',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js': 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
};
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
    if (CDN_SRI[src]) { el.integrity = CDN_SRI[src]; el.crossOrigin = 'anonymous'; }
    el.referrerPolicy = 'no-referrer';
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
  if (!/^image\//.test(file.type || '')) { msg.textContent = 'Please choose an image photo of the receipt.'; return; }
  if (file.size > 12 * 1024 * 1024) { msg.textContent = 'Receipt photo is too large (over 12 MB). Please choose a smaller photo or enter manually.'; return; }
  msg.textContent = 'Reading receipt… please wait.';
  try {
    await Promise.race([loadScriptOnce('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'),
      new Promise((_, reject) => setTimeout(() => reject(new Error('ocr timeout')), 30000))]);
    if (typeof Tesseract === 'undefined') throw new Error('ocr unavailable');
    const result = await Promise.race([Tesseract.recognize(file, 'eng'),
      new Promise((_, reject) => setTimeout(() => reject(new Error('ocr timeout')), 60000))]);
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
    msg.textContent = (e && /timeout/.test(e.message || ''))
      ? 'Receipt scan took too long. Please try a clearer/smaller photo or enter manually.'
      : 'Scan could not load/read the receipt. Check internet and photo clarity, or enter manually.';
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
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; link.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; link.crossOrigin='anonymous';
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



// ---------- Find Charging Stations (OpenStreetMap Overpass, free) ----------
const STATIONS_CACHE_KEY = 'evChargingLog.stationsCache.v1';
let stationState = { center: null, label: '', stations: [], radiusKm: 0, at: 0, filter: 'all' };
let stationMap = null;
let stationLayer = null;

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
const SOCKET_LABELS = {
  'socket:type2_combo': 'CCS2', 'socket:ccs': 'CCS', 'socket:ccs2': 'CCS2', 'socket:combo2': 'CCS2',
  'socket:type2': 'Type 2', 'socket:type2_cable': 'Type 2', 'socket:mennekes': 'Type 2',
  'socket:chademo': 'CHAdeMO', 'socket:type1': 'Type 1', 'socket:j1772': 'Type 1',
  'socket:type1_combo': 'CCS1', 'socket:combo1': 'CCS1',
  'socket:tesla_supercharger': 'Tesla / NACS', 'socket:nacs': 'Tesla / NACS',
  'socket:tesla_destination': 'Tesla / NACS', 'socket:tesla': 'Tesla / NACS',
  'socket:schuko': 'Socket (15A)', 'socket:domestic': 'Socket (15A)',
  'socket:indian_15a': 'Socket (15A)', 'socket:bs1363': 'Socket (15A)',
  'socket:indian_5a': 'Socket (5A)', 'socket:5a': 'Socket (5A)',
  'socket:type3': 'Type 3', 'socket:bharat_ac001': 'Bharat AC-001', 'socket:bharat_ac_001': 'Bharat AC-001',
  'socket:bharat_dc001': 'Bharat DC-001', 'socket:bharat_dc_001': 'Bharat DC-001',
  'socket:gb_t': 'GB/T', 'socket:gbt': 'GB/T', 'socket:gb_t_dc': 'GB/T', 'socket:gb_t_ac': 'GB/T',
  'socket:gbt_dc': 'GB/T', 'socket:gbt_ac': 'GB/T', 'socket:chademo_dc': 'CHAdeMO',
  'socket:cee_blue': 'CEE socket', 'socket:cee_red': 'CEE socket', 'socket:cee': 'CEE socket',
  'socket:lev': 'LEV', 'socket:type6': 'LEV', 'socket:type7': 'LEV'
};
function stationConnectors(tags) {
  const out = [];
  Object.keys(tags || {}).forEach((k) => {
    if (!k.startsWith('socket:') || k.endsWith(':output') || k.endsWith(':current') || k.endsWith(':voltage')) return;
    const v = String(tags[k]).toLowerCase();
    if (v === 'no' || v === '0') return;
    const label = SOCKET_LABELS[k] || k.slice(7).replace(/_/g, ' ');
    if (!out.includes(label)) out.push(label);
  });
  if (tags && (tags.battery_swap === 'yes' || tags['battery_swapping'] === 'yes')) out.push('Battery swap');
  return out;
}
function stationClass(tags, connectors) {
  const t = tags || {};
  const car = connectors.some((c) => ['CCS', 'CCS2', 'Type 2', 'Type 1', 'CHAdeMO', 'Tesla / NACS', 'CCS1', 'GB/T', 'Bharat DC-001'].includes(c)) ||
    t.motorcar === 'yes' || t.car === 'yes';
  const two = connectors.some((c) => ['Socket', 'Socket (15A)', 'Socket (5A)', 'Type 3', 'Bharat AC-001', 'Battery swap', 'CEE socket', 'LEV', 'Type 2'].includes(c)) ||
    t.motorcycle === 'yes' || t.moped === 'yes' || t.bicycle === 'yes';
  return { car, two };
}
function parseStation(el, center) {
  const tags = el.tags || {};
  const lat = el.lat != null ? el.lat : (el.center && el.center.lat);
  const lng = el.lon != null ? el.lon : (el.center && el.center.lon);
  if (lat == null || lng == null) return null;
  const connectors = stationConnectors(tags);
  const addr = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'], tags['addr:city']]
    .filter(Boolean).join(', ');
  return {
    id: el.type + '/' + el.id,
    name: tags.name || tags.operator || tags.brand || 'EV Charging Station',
    operator: tags.operator || tags.brand || '',
    address: addr,
    lat, lng,
    distanceKm: center ? haversineKm(center.lat, center.lng, lat, lng) : null,
    connectors,
    capacity: tags.capacity || '',
    power: (() => { const outs = Object.keys(tags).filter((k) => k.endsWith(':output')).map((k) => parseFloat(tags[k])).filter((n) => n > 0); return outs.length ? Math.max.apply(null, outs) + ' kW' : ''; })(),
    fee: tags.fee || '',
    hours: tags.opening_hours || '',
    cls: stationClass(tags, connectors)
  };
}

// Curated listed stations near Kanchipuram (OSM data is sparse there).
// Priority 4 verification 2026-12-27 (see STATION-DATA.md for source table):
// status 'confirmed' = operator's own current listing shows the station;
// status 'listed' = found in listings only, not confirmed operational.
// Unknown fields stay blank - never guess connector/power/hours.
// Corrections 2026-12-27: Zeon Regency Type 2 up to 22 kW (was 7.4), 1 point,
// open 24 hours, guests only (zeoncharging.com). Tata Power Enathur CCS2
// (was CCS); power reports conflict (7 / 25 / 30 kW) so power left blank.
// Ather Grid connector LEV (was Socket 15A). EV Bazaar full address added.
// Sripal listed open 24 hours. EVtron MM Legacy full address added; hotel
// site now mentions Relux partnership, connector not re-confirmed.
// Hotel Shri Ramanaas Melambi intentionally NOT added (Seenu, 2026-12-27).
const CURATED_STATIONS = [
  { name: 'Zeon Charging Station - Regency Kanchipuram by GRT Hotels', operator: 'Zeon', address: '487, Gandhi Rd, Ennaikaran, Kanchipuram 631501', lat: 12.828483, lng: 79.706708, connectors: ['Type 2'], power: '22 kW', capacity: 1, hours: 'Open 24 hours', access: 'Hotel guests only', status: 'confirmed', lastVerified: '2026-12-27', source: 'zeoncharging.com operator listing' },
  { name: 'EV Bazaar Charging Station', operator: 'EV Bazaar', address: '48A, 3, Sheikpet North St, Ennaikaran, Kanchipuram 631501', lat: 12.833608, lng: 79.706874, connectors: [], hours: '9 AM - 8 PM (Mon-Sat)', status: 'listed', lastVerified: '2026-12-27', source: 'Google/evbazaar.com listing; connector not listed' },
  { name: 'EV Scooter Charging Point', operator: '', address: '14/29, Kottai Kollai Subbarayar Street, Kanchipuram', lat: 12.829890, lng: 79.709769, connectors: [], status: 'listed', lastVerified: '2026-12-27', source: 'Google listing; connector not listed' },
  { name: 'Electric Vehicle Charging Station - Sripal Charger', operator: 'Sripal Charger', address: 'MDR666, Gem, Kanchipuram', lat: 12.823263, lng: 79.692992, connectors: ['Socket'], hours: 'Open 24 hours', status: 'listed', lastVerified: '2026-12-27', source: 'Google listing + electricpe.com socket' },
  { name: 'Ather Grid Charging Station', operator: 'Ather Grid', address: 'No 62 New, Kanchipuram Railway Station Rd, Kanchipuram 631501', lat: 12.847741, lng: 79.705293, connectors: ['LEV'], power: '3 kW', status: 'confirmed', lastVerified: '2026-12-27', source: 'atherenergy.com listing; Ather LEV connector' },
  { name: 'HP e-Charge Charging Station', operator: 'HPCL', address: 'Vandavasi Rd, Kanchipuram', lat: 12.807608, lng: 79.683322, connectors: [], status: 'listed', lastVerified: '2026-12-27', source: 'Google/hindustanpetroleum.com listing; connector not listed' },
  { name: 'Tata Power Charging Station - Enathur', operator: 'Tata Power', address: 'No. 2, RB Grand Residency, Bengaluru-Chennai Hwy, next to Saravana Bhavan, Enathur 631561', lat: 12.872522, lng: 79.735625, connectors: ['CCS2'], status: 'listed', lastVerified: '2026-12-27', source: 'tatapower.com listing; power reports conflict, left blank' },
  { name: 'Zeon Charging Station - Hotel Saravana Bhavan, Karai', operator: 'Zeon', address: 'No.2/3F, Semanthangal Village, Bengaluru-Chennai Highway NH45, near Meenakshi Medical College, Karai 631561', lat: 12.873272, lng: 79.734539, connectors: ['CCS2'], power: '120 kW', capacity: 2, hours: 'Open 24 hours', status: 'confirmed', lastVerified: '2026-12-27', source: 'zeoncharging.com operator listing' },
  { name: 'Wattsup Charge - Dindigul Thalappakatti, Meenakshi Nagar', operator: 'Wattsup Charge', address: 'Dindigul Thalappakatti Restaurant, Meenakshi Nagar, Enathur, Kanchipuram 631552', lat: 12.872784, lng: 79.730192, connectors: ['Type 2'], power: '7.4 kW', hours: 'Open 24 hours', status: 'listed', lastVerified: '2026-12-27', source: 'ecogears.in Jun 2026 + Google listing' },
  { name: 'EVtron Charging Station - MM Legacy', operator: 'EVtron', address: 'MM Legacy, A Bergamont Hotel, 551/1 Chennai-Bangalore Highway, Enathur, Kanchipuram 631552', lat: 12.870665, lng: 79.723524, connectors: ['Type 2'], status: 'listed', lastVerified: '2026-12-27', source: 'Google listing + electricpe.com Type 2; hotel site mentions Relux' }
];
function curatedNear(lat, lng, radiusKm) {
  return CURATED_STATIONS.map((c) => Object.assign({}, c, {
    id: 'listed/' + c.name, listed: true, capacity: c.capacity || '', fee: c.fee || '', hours: c.hours || '', power: c.power || '',
    distanceKm: haversineKm(lat, lng, c.lat, c.lng),
    cls: stationClass({}, c.connectors)
  })).filter((c) => c.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm);
}
function mergeStations(osmStations, curated) {
  const out = osmStations.slice();
  curated.forEach((c) => {
    const dup = out.some((s) => {
      const d = haversineKm(s.lat, s.lng, c.lat, c.lng);
      if (d < 0.05) return true; // same spot (50 m) = same station
      return d < 0.2 &&
        (s.name.toLowerCase().includes((c.operator || 'x').toLowerCase().split(' ')[0]) ||
         c.name.toLowerCase().includes(s.name.toLowerCase().split(' ')[0]));
    });
    if (!dup) out.push(c);
  });
  return out.sort((a, b) => a.distanceKm - b.distanceKm);
}
function googleMapsSearchUrl(center, queryText) {
  const q = (queryText || '').trim();
  if (q) return 'https://www.google.com/maps/search/' + encodeURIComponent('EV charging station near ' + q);
  if (center) return 'https://www.google.com/maps/search/' + encodeURIComponent('EV charging station') +
    '/@' + center.lat + ',' + center.lng + ',13z';
  return 'https://www.google.com/maps/search/EV+charging+station+near+me';
}
function updateMapsButton() {
  const btn = $('stationMapsBtn');
  if (!btn) return;
  const q = $('stationSearchInput') ? $('stationSearchInput').value.trim() : '';
  btn.href = googleMapsSearchUrl(stationState.center, q);
}

function stationReportText(s) {
  return 'Station report - EV Charging Log v' + APP_VERSION + '\n' +
    'Station: ' + s.name + '\n' +
    (s.operator ? 'Operator: ' + s.operator + '\n' : '') +
    (s.address ? 'Address: ' + s.address + '\n' : '') +
    'Location: ' + s.lat + ', ' + s.lng + '\n' +
    'Connectors shown: ' + (s.connectors && s.connectors.length ? s.connectors.join(', ') : 'not listed') + '\n' +
    'What is wrong? (wrong place / closed / connector wrong / price / other)\n' +
    'Please write here: ';
}
function stationReportUrl(s) {
  return 'mailto:support.evcharginglog@gmail.com' +
    '?subject=' + encodeURIComponent('Station incorrect: ' + s.name) +
    '&body=' + encodeURIComponent(stationReportText(s));
}
async function reportStationIncorrect(s) {
  const url = stationReportUrl(s);
  try { window.location.href = url; } catch (e) { /* fall through to copy */ }
  setTimeout(async () => {
    if (document.visibilityState === 'visible' && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(stationReportText(s));
        const status = $('stationStatus');
        if (status) status.textContent = 'Report copied. Paste it in email to support.evcharginglog@gmail.com';
      } catch (e) { /* mail app may have opened */ }
    }
  }, 1200);
}
function directionsUrl(s) {
  return 'https://www.google.com/maps/dir/?api=1&destination=' + s.lat + ',' + s.lng;
}
async function overpassFetch(lat, lng, radiusKm) {
  const q = '[out:json][timeout:25];(' +
    'node["amenity"="charging_station"](around:' + radiusKm * 1000 + ',' + lat + ',' + lng + ');' +
    'way["amenity"="charging_station"](around:' + radiusKm * 1000 + ',' + lat + ',' + lng + ');' +
    'relation["amenity"="charging_station"](around:' + radiusKm * 1000 + ',' + lat + ',' + lng + ');' +
    ');out center tags 80;';
  const endpoints = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  let lastErr = null;
  for (const url of endpoints) {
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 30000) : null;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(q),
        signal: ctrl ? ctrl.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('station search failed');
}
async function searchStations(lat, lng, label) {
  const status = $('stationStatus');
  if (navigator.onLine === false) {
    status.textContent = 'No internet. Connect to internet and tap Refresh.';
    return;
  }
  status.textContent = 'Searching charging stations near ' + label + '…';
  try {
    let radiusKm = 10;
    let stations = [];
    for (const r of [10, 25, 50]) {
      radiusKm = r;
      const data = await overpassFetch(lat, lng, radiusKm);
      const osm = (data.elements || []).map((el) => parseStation(el, { lat, lng })).filter(Boolean);
      stations = mergeStations(osm, curatedNear(lat, lng, radiusKm));
      if (stations.length >= 3) break;
    }
    stationState = { center: { lat, lng }, label, stations, radiusKm, at: Date.now(), filter: stationState.filter };
    storageSet(STATIONS_CACHE_KEY, JSON.stringify(stationState));
    renderStations();
  } catch (e) {
    status.textContent = 'Could not load stations. Check internet and tap Refresh to try again.';
  }
}
function visibleStations() {
  if (stationState.filter === 'car') return stationState.stations.filter((s) => s.cls.car);
  if (stationState.filter === 'two') return stationState.stations.filter((s) => s.cls.two);
  return stationState.stations;
}
function renderStations() {
  const status = $('stationStatus');
  const list = $('stationList');
  const all = stationState.stations;
  const shown = visibleStations();
  if (!stationState.center) { list.innerHTML = ''; return; }
  if (!all.length) {
    status.textContent = 'No stations in our list within ' + stationState.radiusKm + ' km of ' + stationState.label +
      '. Tap below to see all stations in Google Maps.';
    updateMapsButton();
    list.innerHTML = '';
    $('stationMap').classList.add('hidden');
    return;
  }
  const when = stationState.at ? new Date(stationState.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  status.textContent = shown.length + ' station' + (shown.length === 1 ? '' : 's') + ' near ' + stationState.label +
    ' (within ' + stationState.radiusKm + ' km' + (when ? ', updated ' + when : '') + ').' +
    (stationState.filter !== 'all' && shown.length < all.length
      ? ' Connector info is missing for some stations — tap All to see every station.' : '');
  list.innerHTML = shown.map((s, i) => {
    const meta = [];
    if (s.listed && s.status === 'confirmed') meta.push('✅ Confirmed operational');
    else if (s.listed) meta.push('📋 Listed station (not confirmed)');
    else meta.push('🗺️ OpenStreetMap listing');
    if (s.lastVerified) meta.push('Checked ' + esc(s.lastVerified));
    if (s.access) meta.push('⚠️ ' + esc(s.access));
    if (s.operator && s.operator !== s.name) meta.push(esc(s.operator));
    if (s.address) meta.push(esc(s.address));
    if (s.connectors.length) meta.push('🔌 ' + esc(s.connectors.join(', ')) + (s.power ? ' · ' + esc(s.power) : ''));
    if (s.capacity) meta.push(esc(s.capacity) + ' charging point' + (String(s.capacity) === '1' ? '' : 's'));
    if (s.hours) meta.push('🕐 ' + esc(s.hours));
    if (s.fee) meta.push(s.fee === 'no' ? 'Free' : 'Paid');
    return '<div class="station-item">' +
      '<div class="station-head"><strong>' + esc(s.name) + '</strong>' +
      '<span class="station-dist">' + (s.distanceKm != null ? s.distanceKm.toFixed(1) + ' km' : '') + '</span></div>' +
      (meta.length ? '<p class="station-meta">' + meta.join(' · ') + '</p>' : '') +
      '<div class="actions station-actions">' +
      '<a class="secondary station-dir" href="' + directionsUrl(s) + '" target="_blank" rel="noopener">🧭 Directions</a>' +
      '<button type="button" class="secondary" data-use-station="' + i + '">Use this location</button>' +
      '<button type="button" class="secondary" data-report-station="' + i + '">⚠️ Report incorrect</button>' +
      '</div></div>';
  }).join('');
  list.querySelectorAll('[data-use-station]').forEach((btn) => {
    btn.addEventListener('click', () => useStationLocation(shown[Number(btn.getAttribute('data-use-station'))]));
  });
  list.querySelectorAll('[data-report-station]').forEach((btn) => {
    btn.addEventListener('click', () => reportStationIncorrect(shown[Number(btn.getAttribute('data-report-station'))]));
  });
  updateMapsButton();
  renderStationMap(shown);
}
async function renderStationMap(shown) {
  const box = $('stationMap');
  if (!shown.length || !stationState.center) { box.classList.add('hidden'); return; }
  try {
    if (!document.querySelector('link[data-leaflet]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; link.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; link.crossOrigin='anonymous';
      link.dataset.leaflet = '1';
      document.head.appendChild(link);
    }
    await loadScriptOnce('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
    if (typeof L === 'undefined') throw new Error('map unavailable');
  } catch (e) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const c = stationState.center;
  if (!stationMap) {
    stationMap = L.map('stationMap').setView([c.lat, c.lng], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© OpenStreetMap contributors'
    }).addTo(stationMap);
  }
  if (stationLayer) stationLayer.remove();
  stationLayer = L.layerGroup().addTo(stationMap);
  L.circleMarker([c.lat, c.lng], { radius: 8, color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 })
    .bindPopup('You / search place').addTo(stationLayer);
  const bounds = [[c.lat, c.lng]];
  shown.forEach((s) => {
    bounds.push([s.lat, s.lng]);
    L.circleMarker([s.lat, s.lng], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#07805c', fillOpacity: 1 })
      .bindPopup('<strong>' + esc(s.name) + '</strong><br>' +
        (s.distanceKm != null ? s.distanceKm.toFixed(1) + ' km away<br>' : '') +
        '<a href="' + directionsUrl(s) + '" target="_blank" rel="noopener">🧭 Directions</a>')
      .addTo(stationLayer);
  });
  stationMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 });
  setTimeout(() => stationMap.invalidateSize(), 60);
}
function guessProvider(s) {
  const hay = (s.name + ' ' + s.operator).toLowerCase();
  const rules = [
    ['tata power', 'Tata Power EZ Charge'], ['statiq', 'Statiq'], ['chargezone', 'ChargeZone'],
    ['zeon', 'Zeon Charging'], ['jio', 'Jio-bp Pulse'], ['bpcl', 'BPCL'], ['bharat petroleum', 'BPCL'],
    ['iocl', 'IOCL'], ['indian oil', 'IOCL'], ['hpcl', 'HPCL'], ['hindustan petroleum', 'HPCL'],
    ['kazam', 'Kazam'], ['relux', 'Relux Electric'], ['shell', 'Shell Recharge'],
    ['ather', 'Ather Grid'], ['tesla', 'Tesla'], ['chargepoint', 'ChargePoint'], ['ionity', 'Ionity']
  ];
  for (const [needle, name] of rules) if (hay.includes(needle)) return name;
  return '';
}
function useStationLocation(s) {
  if (!s) return;
  pickedLat = Math.round(s.lat * 1000000) / 1000000;
  pickedLng = Math.round(s.lng * 1000000) / 1000000;
  $('locationName').value = s.name;
  rememberLocation(s.name);
  $('location').value = 'outside';
  const provider = guessProvider(s);
  providerTouched = true;
  if (provider) setProvider(provider);
  else { setProvider('Other'); $('providerOther').value = s.operator || s.name; }
  const details = $('moreDetails');
  if (details) details.open = true;
  $('formMessage').textContent = 'Charging station selected: ' + s.name + '. Now enter battery % and save.';
  showScreen('add');
}
$('stationNearBtn').addEventListener('click', () => {
  const status = $('stationStatus');
  if (!navigator.geolocation) {
    status.textContent = 'Location is not available on this phone. Type your area or city below and tap Search.';
    $('stationSearchInput').focus();
    return;
  }
  status.textContent = 'Finding your location…';
  navigator.geolocation.getCurrentPosition(
    (pos) => searchStations(pos.coords.latitude, pos.coords.longitude, 'you'),
    () => {
      status.textContent = 'Location permission denied. Type your area, city or PIN code below and tap Search.';
      $('stationSearchInput').focus();
    },
    { timeout: 10000 }
  );
});
async function stationManualSearch() {
  const q = $('stationSearchInput').value.trim();
  const status = $('stationStatus');
  if (!q) { status.textContent = 'Type your area, city or PIN code first.'; return; }
  if (navigator.onLine === false) { status.textContent = 'No internet. Connect to internet and try again.'; return; }
  status.textContent = 'Searching place "' + q + '"…';
  try {
    const res = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(q));
    const data = await res.json();
    if (!data.length) { status.textContent = 'Place not found. Try area name with city, e.g. "Anna Nagar, Chennai".'; return; }
    const label = data[0].display_name.split(',').slice(0, 2).join(',');
    searchStations(Number(data[0].lat), Number(data[0].lon), label);
  } catch (e) {
    status.textContent = 'Could not search that place. Check internet and try again.';
  }
}
$('stationSearchBtn').addEventListener('click', stationManualSearch);
$('stationSearchInput').addEventListener('input', updateMapsButton);
updateMapsButton();
$('stationSearchInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); stationManualSearch(); } });
$('stationRefreshBtn').addEventListener('click', () => {
  if (stationState.center) searchStations(stationState.center.lat, stationState.center.lng, stationState.label);
  else $('stationNearBtn').click();
});
document.querySelectorAll('[data-station-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    stationState.filter = btn.getAttribute('data-station-filter');
    document.querySelectorAll('[data-station-filter]').forEach((b) =>
      b.classList.toggle('active', b === btn));
    if (stationState.center) renderStations();
  });
});
// Show last results instantly if they are less than 6 hours old.
(function restoreStations() {
  try {
    const cached = JSON.parse(storageGet(STATIONS_CACHE_KEY) || 'null');
    const centerOk = cached && cached.center &&
      isFinite(Number(cached.center.lat)) && Math.abs(Number(cached.center.lat)) <= 90 &&
      isFinite(Number(cached.center.lng)) && Math.abs(Number(cached.center.lng)) <= 180;
    if (centerOk && Array.isArray(cached.stations) &&
        isFinite(Number(cached.at)) && Date.now() - Number(cached.at) < 6 * 3600 * 1000) {
      const cleanStations = cached.stations.filter((st) => st && typeof st === 'object' &&
        typeof st.name === 'string' && isFinite(Number(st.lat)) && Math.abs(Number(st.lat)) <= 90 &&
        isFinite(Number(st.lng)) && Math.abs(Number(st.lng)) <= 180)
        .map((st) => Object.assign({}, st, {
          lat: Number(st.lat), lng: Number(st.lng),
          connectors: Array.isArray(st.connectors) ? st.connectors.filter((c) => typeof c === 'string') : [],
          cls: st.cls && typeof st.cls === 'object'
            ? { car: !!st.cls.car, two: !!st.cls.two }
            : stationClass({}, Array.isArray(st.connectors) ? st.connectors : []),
          distanceKm: isFinite(Number(st.distanceKm)) ? Number(st.distanceKm) : null
        }));
      stationState = {
        center: { lat: Number(cached.center.lat), lng: Number(cached.center.lng) },
        label: typeof cached.label === 'string' ? cached.label.slice(0, 120) : '',
        stations: cleanStations,
        radiusKm: isFinite(Number(cached.radiusKm)) ? Number(cached.radiusKm) : 10,
        at: Number(cached.at),
        filter: ['all', 'car', 'two'].includes(cached.filter) ? cached.filter : 'all'
      };
      document.querySelectorAll('[data-station-filter]').forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-station-filter') === stationState.filter));
      renderStations();
    }
  } catch (e) { /* ignore bad cache */ }
})();
window.EVStations = { haversineKm, parseStation, stationConnectors, stationClass, directionsUrl, searchStations, guessProvider, CURATED_STATIONS, curatedNear, mergeStations, googleMapsSearchUrl, stationReportText, stationReportUrl, renderStations };


resetForm();

// Pay Electricity Bill (v3.49): try the electricity board mobile app
// first, fall back to the saved web payment link if this page is still
// visible after a short wait (app not installed / did not open).
// No published TNEB deep-link scheme was found: Android uses an intent
// for the official package com.tneb.tangedco, iPhone uses the official
// App Store page (shows Open if installed). Settings app link overrides.
function defaultElectricityAppUrl() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'intent://#Intent;package=com.tneb.tangedco;end';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'https://apps.apple.com/in/app/tneb-mobile-app-official/id1289553490';
  return '';
}
function syncPayElectricityBtn() {
  const note = $('payElectricityNote');
  if (note) note.textContent = 'Opens ' + (settings.electricityBoardName || DEFAULT_SETTINGS.electricityBoardName) + ' app, else website';
}
if ($('payElectricityBtn')) $('payElectricityBtn').addEventListener('click', () => {
  const webUrl = /^https:\/\/[^\s]+$/i.test(String(settings.electricityPaymentUrl || '').trim())
    ? String(settings.electricityPaymentUrl).trim() : DEFAULT_SETTINGS.electricityPaymentUrl;
  const savedApp = String(settings.electricityAppUrl || '').trim();
  const appUrl = isSafeAppUrl(savedApp) ? savedApp : defaultElectricityAppUrl();
  if (!appUrl) { window.open(webUrl, '_blank', 'noopener'); return; }
  let appOpened = false;
  const onHide = () => { if (document.visibilityState === 'hidden') appOpened = true; };
  document.addEventListener('visibilitychange', onHide);
  window.location.href = appUrl;
  setTimeout(() => {
    document.removeEventListener('visibilitychange', onHide);
    if (!appOpened && document.visibilityState !== 'hidden') window.location.href = webUrl;
  }, 1600);
});
syncPayElectricityBtn();

// Settings + Support live on the Settings screen.
$('settingsBtn').addEventListener('click', () => { fillSettings(); showScreen('settings'); });

if (migratedVehicleData && !isFirstRun) { try { saveAllOrWarn(); } catch (e) {} }
fillSettings();
pruneReminders();
reminders.forEach((r) => { if (r.status === 'scheduled' && r.fireAt > Date.now()) nativeReminderSchedule(r); });
if ($('historySearch')) $('historySearch').addEventListener('input', (e) => {
  historySearchText = e.target.value || '';
  historyVisibleCounts = {};
  renderHistory();
});

renderAll();
checkReminders();
setInterval(() => { checkReminders(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkReminders(); });
if (isFirstRun) setupFirstRun();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

// ---- Premium panel + Support & Feedback (v1.5) ----
const APP_VERSION = '3.52';
if ($('aboutVersion')) $('aboutVersion').textContent = APP_VERSION;
const SUPPORT_EMAIL = 'support.evcharginglog@gmail.com';

// ---- Premium entitlement layer (v3.7, Priority 3 payment readiness) ----
// NOT ACTIVE YET: no Play Console account/product exists, so payment cannot
// run. BILLING_MODE stays 'test': every feature keeps working for testing and
// no purchase can succeed or unlock anything. Switch to 'production' ONLY
// after Play Billing purchase/restore/cancel/pending tests pass with licence
// testers (see PAYMENT-READINESS.md). Never add a fake unlock path.
const PREMIUM_PRODUCT_ID = 'premium_lifetime_150';
const BILLING_MODE = 'test'; // 'test' | 'production'
const ENTITLEMENT_KEY = 'evChargingLog.entitlement.v1';
// Feature registry: what is free vs Premium (agreed 27 Dec 2026).
// Backup/restore, entry, history and station finding are FREE on purpose:
// data safety and basic use must never be paywalled.
const FEATURE_ACCESS = {
  chargingEntry: 'free', history: 'free', monthlyTotal: 'free',
  backupRestore: 'free', findStations: 'free', vehicleSelect: 'free',
  reportsChart: 'premium', petrolSavings: 'premium', costPerKmReport: 'premium',
  providerReport: 'premium', homeVsOutside: 'premium', scanReceipt: 'premium',
  exportDrive: 'premium', autoSyncDrive: 'premium',
  multipleVehicles: 'premium', chargingReminder: 'premium', noAds: 'premium', trips: 'premium'
};
// Entitlement states: 'unknown' (not checked with Play yet), 'free',
// 'premium', 'pending' (payment started, not completed - grants nothing).
let entitlement = { state: 'unknown', productId: null, tokenHash: null, verifiedAt: null };
(function loadEntitlementCache() {
  // Cached entitlement is only a hint for fast UI. In production the app must
  // re-query Play purchases on launch (queryEntitlement) and trust that, not
  // this cache: a stored boolean alone would be trivially editable.
  const cached = load(ENTITLEMENT_KEY, null,
    (v) => !!v && typeof v === 'object' && !Array.isArray(v) &&
      ['unknown', 'free', 'premium', 'pending'].includes(v.state));
  if (cached && BILLING_MODE === 'production') entitlement = cached;
})();
function hashPurchaseToken(token) {
  // Non-cryptographic fingerprint so the raw purchase token is never stored.
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  const str = String(token || '');
  for (let i = 0; i < str.length; i++) {
    h1 = Math.imul(h1 ^ str.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + str.charCodeAt(i), 31) >>> 0;
  }
  return h1.toString(16) + '-' + h2.toString(16);
}
function canUseFeature(feature, mode, state) {
  const access = FEATURE_ACCESS[feature];
  if (!access || access === 'free') return true;
  const m = mode || BILLING_MODE;
  if (m !== 'production') return true; // test build: try everything, no lockout
  return (state || entitlement.state) === 'premium';
}
function premiumGateNote(feature) {
  if (FEATURE_ACCESS[feature] !== 'premium') return '';
  return BILLING_MODE === 'production'
    ? '⭐ Premium feature — unlock with Premium ₹150 lifetime.'
    : '⭐ Premium feature — free to test in this test version.';
}
// Pure transition for a billing result from the native bridge. Only a
// verified purchase for our product id WITH a purchase token grants Premium.
// Pending grants nothing. Cancelled/failed never removes an existing Premium.
function applyPurchaseResult(result, current) {
  const cur = current || entitlement;
  const r = result || {};
  const keep = { state: cur.state, productId: cur.productId, tokenHash: cur.tokenHash, verifiedAt: cur.verifiedAt };
  switch (r.status) {
    case 'success':
    case 'already_owned':
    case 'restored':
      if (r.productId === PREMIUM_PRODUCT_ID && r.purchaseToken) {
        return { state: 'premium', productId: r.productId,
          tokenHash: hashPurchaseToken(r.purchaseToken),
          verifiedAt: new Date().toISOString(), message: 'Premium Active' };
      }
      return Object.assign(keep, { message: 'Purchase could not be verified. Premium not activated.' });
    case 'pending':
      if (cur.state === 'premium') return Object.assign(keep, { message: 'Premium Active' });
      return { state: 'pending', productId: PREMIUM_PRODUCT_ID, tokenHash: null,
        verifiedAt: null, message: 'Payment pending. Premium will activate when payment completes.' };
    case 'cancelled':
      return Object.assign(keep.state === 'premium' ? keep :
        { state: 'free', productId: null, tokenHash: null, verifiedAt: null },
        { message: 'Purchase cancelled. No money was taken.' });
    case 'failed':
      return Object.assign(keep.state === 'premium' ? keep :
        { state: 'free', productId: null, tokenHash: null, verifiedAt: null },
        { message: 'Payment failed. No money was taken. Please try again.' });
    case 'not_owned':
      return { state: 'free', productId: null, tokenHash: null, verifiedAt: new Date().toISOString(),
        message: 'No Premium purchase found for this Google account.' };
    case 'not_available':
    default:
      return Object.assign(keep, { message:
        'Premium payment is not available yet. It will work through Google Play after the app is published. ' +
        'In this test version, Premium features already in the app keep working for you to try.' });
  }
}
function setEntitlement(next) {
  entitlement = { state: next.state, productId: next.productId || null,
    tokenHash: next.tokenHash || null, verifiedAt: next.verifiedAt || null };
  if (BILLING_MODE === 'production') storageSet(ENTITLEMENT_KEY, JSON.stringify(entitlement));
  renderPremiumState(next.message);
}
// Native bridge contract (Android): window.AndroidBilling.purchase(productId),
// .restore(), .queryEntitlement() — each returns a JSON string immediately or
// calls window.__evBillingCallback(jsonString) asynchronously. The current
// Android stub always answers not_available; real Play Billing replaces it.
window.__evBillingCallback = function (json) {
  let result; try { result = JSON.parse(json); } catch (e) { result = { status: 'failed' }; }
  setEntitlement(applyPurchaseResult(result));
};
function billingBridgeCall(method) {
  const bridge = window.AndroidBilling;
  if (!bridge || typeof bridge[method] !== 'function') {
    setEntitlement(applyPurchaseResult({ status: 'not_available' }));
    return;
  }
  $('premiumMessage').textContent = method === 'restore'
    ? 'Checking your Google Play purchases…' : 'Connecting to Google Play…';
  try {
    const reply = bridge[method](PREMIUM_PRODUCT_ID);
    if (typeof reply === 'string' && reply) window.__evBillingCallback(reply);
    // Empty reply = async; native side will call __evBillingCallback.
  } catch (e) { setEntitlement(applyPurchaseResult({ status: 'failed' })); }
}
function renderPremiumState(message) {
  const btn = $('getPremiumBtn'), msg = $('premiumMessage'), status = $('premiumStatus');
  if (!btn) return;
  if (entitlement.state === 'premium') {
    btn.textContent = '✅ Premium Active — Lifetime';
    btn.disabled = true;
    if (status) status.textContent = 'Premium Active. Thank you!';
  } else if (entitlement.state === 'pending') {
    btn.textContent = '⏳ Payment pending…';
    if (status) status.textContent = 'Payment pending — Premium activates when payment completes.';
  } else {
    btn.textContent = '⭐ Get Premium — ₹150 Lifetime';
    btn.disabled = false;
    if (status) status.textContent = BILLING_MODE === 'production'
      ? '' : 'Test version: Premium features are free to try. Payment starts after Play Store publish.';
  }
  if (message && msg) msg.textContent = message;
}


function togglePanel(btn, panel, onOpen) {
  const opening = panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !opening);
  if (btn) btn.setAttribute('aria-expanded', opening ? 'true' : 'false');
  if (opening) {
    if (onOpen) onOpen();
    if (panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  return opening;
}

function renderPremiumReports() {
  const box = $('premiumReports');
  const done = filteredByVehicle(sessions.filter((s) => s.costInr != null && sessionEnergy(s).consumedKwh > 0));
  if (!done.length) {
    box.innerHTML = 'Add charging sessions and your <strong>charging-company report</strong> and ' +
      '<strong>Home vs Outside comparison</strong> will appear here from your own data.';
    return;
  }
  const byProvider = {};
  done.forEach((s) => {
    const name = providerLabel(s) || (s.location === 'home' ? 'Home' : 'Outside');
    if (!byProvider[name]) byProvider[name] = { cost: 0, units: 0, count: 0 };
    byProvider[name].cost += s.costInr;
    byProvider[name].units += sessionEnergy(s).consumedKwh;
    byProvider[name].count++;
  });
  const providers = Object.keys(byProvider).map((name) => {
    const v = byProvider[name];
    return { name, cost: round2(v.cost), units: round2(v.units), count: v.count, perKwh: round2(v.cost / v.units) };
  }).sort((a, b) => a.perKwh - b.perKwh);
  const split = (loc) => {
    const rows = done.filter((s) => s.location === loc);
    const cost = round2(rows.reduce((a, s) => a + s.costInr, 0));
    const units = round2(rows.reduce((a, s) => a + sessionEnergy(s).consumedKwh, 0));
    return { cost, units, count: rows.length, perKwh: units > 0 ? round2(cost / units) : null };
  };
  const home = split('home'), outside = split('outside');
  const line = (label, v) => v.count
    ? label + ': <strong>' + fmtMoney(v.cost) + '</strong> · ' + fmtNum(v.units) + ' units used · ' +
      v.count + ' sessions · ' + fmtMoney(v.perKwh) + '/unit'
    : label + ': no sessions yet';
  box.innerHTML =
    '<strong>🏷️ Charging-company cost</strong> (cheapest first)' + (done.some((x) => sessionEnergy(x).consumedEstimated) ? ' · units include estimated values where meter units were not entered' : '') + '<ul>' +
    providers.map((p) => '<li>' + esc(p.name) + ' — <strong>' + fmtMoney(p.perKwh) + '/unit</strong> · ' +
      fmtMoney(p.cost) + ' · ' + fmtNum(p.units) + ' units used · ' + p.count + ' sessions</li>').join('') +
    '</ul><strong>🏠 Home vs Outside</strong><br>' + line('Home', home) + '<br>' + line('Outside', outside);
}

$('premiumBanner').addEventListener('click', () =>
  togglePanel($('premiumBanner'), $('premiumSection'), renderPremiumReports));

$('getPremiumBtn').addEventListener('click', () => {
  if (entitlement.state === 'premium') { renderPremiumState('Premium Active'); return; }
  billingBridgeCall('purchase');
});
const restoreBtn = $('restorePremiumBtn');
if (restoreBtn) restoreBtn.addEventListener('click', () => billingBridgeCall('restore'));
renderPremiumState();

function openFeedback() {
  showScreen('settings');
  setTimeout(() => $('feedbackSection').scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
}
$('supportBtn').addEventListener('click', openFeedback);
$('premiumSupportBtn').addEventListener('click', openFeedback);

let fbRating = 0;
document.querySelectorAll('#fbStars button').forEach((btn) => {
  btn.addEventListener('click', () => {
    fbRating = Number(btn.getAttribute('data-star'));
    document.querySelectorAll('#fbStars button').forEach((b) => {
      const on = Number(b.getAttribute('data-star')) <= fbRating;
      b.classList.toggle('on', on);
      b.textContent = on ? '★' : '☆';
    });
  });
});

function feedbackText() {
  const name = $('fbName').value.trim();
  const lines = [
    'EV Charging Log feedback',
    'Type: ' + $('fbType').value,
    'Rating: ' + (fbRating ? fbRating + ' / 5 stars' : 'Not given'),
    'Name: ' + (name || 'Not given'),
    'Vehicle: ' + (settings.carName || settings.carModel || 'Not set') + ' (' + (VEHICLE_LABELS[settings.vehicleType] || 'Car') + ')',
    'App version: ' + APP_VERSION,
    '',
    $('fbMessage').value.trim()
  ];
  return lines.join('\n');
}
function feedbackMailto() {
  return 'mailto:' + SUPPORT_EMAIL +
    '?subject=' + encodeURIComponent('EV Charging Log feedback') +
    '&body=' + encodeURIComponent(feedbackText());
}
function validFeedback() {
  if (!$('fbMessage').value.trim()) {
    $('fbStatus').textContent = 'Please type your feedback first.';
    $('fbMessage').focus();
    return false;
  }
  return true;
}
$('feedbackForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validFeedback()) return;
  $('fbStatus').textContent = 'Opening your email app… just tap Send there. If it does not open, use "Copy feedback".';
  window.location.href = feedbackMailto();
});
$('fbCopyBtn').addEventListener('click', async () => {
  if (!validFeedback()) return;
  const text = feedbackText();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    $('fbStatus').textContent = 'Feedback copied. Paste it in WhatsApp or email to support: ' + SUPPORT_EMAIL;
  } catch (err) {
    $('fbStatus').textContent = 'Copy did not work. Please email your feedback to ' + SUPPORT_EMAIL;
  }
});

// Clear stale sync state from the old v1.6/v1.7 Drive sync.
storageRemove('evChargingLog.driveSync.v1');

// ---- v2.0: Export to Google Drive (CSV via share sheet / download) ----
// No Google sign-in or Client ID needed: the file is handed to the phone's
// share list, where the user picks Google Drive (or WhatsApp, email, Files…).
function csvCell(value) {
  if (value == null) return '';
  let text = String(value);
  // Guard against spreadsheet formula injection from free-text fields.
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  if (/[",\n\r]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function buildSessionsCsv(rows) {
  const header = [
    'Date', 'Vehicle', 'Start Time', 'End Time', 'Location', 'Provider', 'Charging Type', 'Charger Power (kW)',
    'Start Battery %', 'End Battery %', 'Battery Increase %', 'Units (kWh)',
    'Cost (INR)', 'Price per kWh (INR)', 'Cost per % (INR)', 'Tariff (INR/unit)',
    'Duration (min)', 'Odometer (km)', 'Km Since Last Charge', 'Cost per Km (INR)',
    'Location Name', 'Latitude', 'Longitude', 'Charged to Full',
    'Actual Units Override (kWh)', 'Actual Total Cost Override (INR)',
    'Note', 'Session ID', 'Updated At',
    'Battery Energy Added (kWh)', 'Electricity Consumed (kWh)',
    'Consumed Is Estimated', 'Battery Capacity Snapshot (kWh)',
    'Vehicle Snapshot', 'Charging Loss %', 'Units Source', 'Cost Source',
    'Estimated Hours', 'Estimated Minutes', 'Estimated Duration (min)'
  ];
  const odoMap = odometerStats();
  const chrono = rows.slice().sort((a, b) =>
    ((a.date || '') + (a.startTime || '')).localeCompare((b.date || '') + (b.startTime || '')));
  const lines = [header.map(csvCell).join(',')];
  chrono.forEach((s) => {
    const finished = s.endSoc != null && s.endTime;
    const increase = finished ? s.endSoc - s.startSoc : null;
    const os = odoMap[s.id] || {};
    lines.push([
      s.date || '',
      sessionVehicleName(s),
      s.startTime || '',
      s.endTime || '',
      s.location === 'home' ? 'Home' : (s.location === 'outside' ? 'Outside' : (s.location || '')),
      providerLabel(s),
      s.chargeType === 'unsure' ? 'Not sure' : (s.chargeType || ''),
      s.chargerPowerKw != null ? s.chargerPowerKw : '',
      s.startSoc,
      s.endSoc,
      increase,
      s.unitsKwh,
      s.costInr,
      finished && sessionEnergy(s).consumedKwh > 0 && s.costInr != null ? round2(s.costInr / sessionEnergy(s).consumedKwh) : null,
      finished && increase > 0 && s.costInr != null ? round2(s.costInr / increase) : null,
      s.tariffUsed,
      s.durationMin,
      s.odometerKm,
      os.kmDriven != null ? os.kmDriven : null,
      os.costPerKm != null ? os.costPerKm : null,
      s.locationName || '',
      s.latitude,
      s.longitude,
      s.chargedToFull ? 'Yes' : 'No',
      s.unitsOverride,
      s.totalCostOverride,
      s.note || '',
      s.id,
      s.updatedAt ? new Date(s.updatedAt).toISOString() : '',
      sessionEnergy(s).batteryAddedKwh,
      sessionEnergy(s).consumedKwh,
      finished ? (sessionEnergy(s).consumedEstimated ? 'Yes' : 'No') : '',
      s.batteryKwhSnapshot != null ? s.batteryKwhSnapshot : '',
      s.vehicleNameSnapshot || sessionVehicleName(s),
      s.chargingLossPct != null ? s.chargingLossPct : '',
      finished ? (sessionEnergy(s).consumedEstimated ? 'Estimated' : 'Actual meter/bill') : '',
      finished ? (s.totalCostOverride != null ? 'Actual paid' : 'Estimated') : '',
      s.estimatedHours != null ? s.estimatedHours : '',
      s.estimatedMinutes != null ? s.estimatedMinutes : '',
      s.estimatedDurationMin != null ? s.estimatedDurationMin : ''
    ].map(csvCell).join(','));
  });
  // BOM so Excel shows special characters correctly; CRLF line endings.
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

function exportFilename() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return 'EV-Charging-Log-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.csv';
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: (mimeType || 'text/plain') + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function downloadCsv(filename, csv) { downloadFile(filename, csv, 'text/csv'); }

// Share/download a text file. Returns 'shared', 'downloaded' or 'cancelled';
// throws only when every route failed.
async function shareTextFile(filename, content, mimeType, title) {
  if (window.AndroidExport && typeof window.AndroidExport.shareFile === 'function') {
    const result = window.AndroidExport.shareFile(filename, content, mimeType);
    if (result === 'ok') return 'shared';
    throw new Error('share failed');
  }
  if (mimeType === 'text/csv' && window.AndroidExport &&
      typeof window.AndroidExport.shareCsv === 'function') {
    const result = window.AndroidExport.shareCsv(filename, content);
    if (result === 'ok') return 'shared';
    throw new Error('share failed');
  }
  try {
    if (navigator.share && typeof File !== 'undefined') {
      const file = new File([content], filename, { type: mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: title });
        return 'shared';
      }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return 'cancelled';
  }
  downloadFile(filename, content, mimeType);
  return 'downloaded';
}

async function exportToDrive() {
  const msg = $('exportMessage');
  if (!sessions.length) {
    msg.textContent = 'No charging sessions yet — add a session first, then export.';
    return;
  }
  const filename = exportFilename();
  const csv = buildSessionsCsv(sessions);
  const count = sessions.length + (sessions.length === 1 ? ' session' : ' sessions');
  try {
    const how = await shareTextFile(filename, csv, 'text/csv', 'EV Charging Log export');
    if (how === 'shared') {
      msg.textContent = 'Choose Google Drive in the share list to save ' + filename + ' (' + count + ') in your Drive.';
    } else if (how === 'cancelled') {
      msg.textContent = 'Export cancelled — nothing was shared.';
    } else {
      msg.textContent = filename + ' downloaded (' + count + '). Open your Downloads / Files and upload it to Google Drive.';
    }
  } catch (err) {
    msg.textContent = 'Export did not work on this phone. Please try again, or use Support & Feedback below.';
  }
}

$('exportDriveBtn').addEventListener('click', exportToDrive);

// ---- v3.4 Priority 1: Backup & Restore (free, never paywalled) ----
// Lossless JSON backup: sessions + settings + saved locations.
// Restore is merge-only: it adds new records, skips duplicates, and never
// deletes or overwrites existing records. Settings restore is opt-in.
const BACKUP_SCHEMA_VERSION = 1;
const BACKUP_META_KEY = 'evChargingLog.backupMeta.v1';
let pendingRestore = null;

function buildBackupObject() {
  return {
    app: 'EV Charging Log',
    backupVersion: BACKUP_SCHEMA_VERSION,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    recordCount: sessions.length,
    settings: Object.assign({}, settings),
    vehicles: settings.vehicles.map((v) => Object.assign({}, v)),
    selectedVehicleId: settings.selectedVehicleId,
    garageRecords: (settings.garageRecords || []).map((r) => Object.assign({}, r)),
    garageDocuments: (settings.garageDocuments || []).map((d) => Object.assign({}, d)),
    trips: (settings.trips || []).map((t) => Object.assign({}, t)),
    carpools: (settings.carpools || []).map((c) => Object.assign({}, c)),
    sessions: sessions.map((s) => Object.assign({}, s)),
    savedLocations: savedLocations.slice()
  };
}
function backupFilename() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return 'EV-Charging-Log-Backup-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
}
function getBackupMeta() {
  const meta = load(BACKUP_META_KEY, null, (v) => !!v && typeof v === 'object' && !Array.isArray(v));
  return meta && isFinite(Number(meta.at)) && Number(meta.at) > 0
    ? { at: Number(meta.at), count: isFinite(Number(meta.count)) ? Number(meta.count) : 0 }
    : null;
}
function renderBackupStatus() {
  const el = $('backupStatus');
  if (!el) return;
  const meta = getBackupMeta();
  const countText = sessions.length + (sessions.length === 1 ? ' record' : ' records') + ' in app now.';
  if (meta) {
    const when = new Date(meta.at).toLocaleString('en-IN',
      { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    el.textContent = 'Last backup: ' + when + ' · ' + meta.count +
      (meta.count === 1 ? ' record' : ' records') + '. ' + countText;
  } else {
    el.textContent = 'No backup yet. ' + countText + ' Take a backup to keep your records safe.';
  }
}
async function backupMyData() {
  const msg = $('backupMessage');
  if (!sessions.length && !(settings.garageRecords || []).length &&
      !(settings.garageDocuments || []).length && !(settings.trips || []).length &&
      !(settings.carpools || []).length && settings.vehicles.length <= 1) {
    msg.textContent = 'No records yet — add a charging session, trip, carpool or a My Garage record first, then take a backup.';
    return;
  }
  const filename = backupFilename();
  const content = JSON.stringify(buildBackupObject(), null, 2);
  try {
    const how = await shareTextFile(filename, content, 'application/json', 'EV Charging Log backup');
    if (how === 'cancelled') {
      msg.textContent = 'Backup cancelled — no file was saved.';
      return;
    }
    storageSet(BACKUP_META_KEY, JSON.stringify(
      { at: Date.now(), count: sessions.length, filename: filename }));
    renderBackupStatus();
    msg.textContent = how === 'shared'
      ? 'Backup ready: ' + filename + ' (' + sessions.length + ' records). Choose Google Drive, WhatsApp or email in the share list to keep it safe.'
      : 'Backup downloaded: ' + filename + ' (' + sessions.length + ' records). Keep this file safe — you need it to restore on a new phone.';
  } catch (err) {
    msg.textContent = 'Backup did not work on this phone. Please try again. Your records are still safe in the app.';
  }
}

function sanitizeBackupSession(raw) {
  return sanitizeSessionRecord(raw);
}
function sanitizeBackupSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = sanitizeSettingsRecord(raw);
  if (!out.carModel) out.carModel = DEFAULT_SETTINGS.carModel;
  if (!out.carName) out.carName = out.carModel;
  if (!out.vehicleType) out.vehicleType = typeOfModel(out.carModel) || 'car';
  ensureVehicles(out);
  return out;
}
function sanitizeBackupVehicles(data) {
  const rawList = Array.isArray(data.vehicles) ? data.vehicles
    : (data.settings && Array.isArray(data.settings.vehicles) ? data.settings.vehicles : null);
  if (!rawList) return null; // old backup without vehicles
  const seen = new Set();
  return rawList.map((raw) => {
    const v = sanitizeVehicleRecord(raw);
    // Legacy backup vehicle without a real ID: name matching allowed.
    if (v && !v.id) v.legacyNoId = true;
    return v;
  }).filter(Boolean).filter((v) => {
    if (!v.id) v.id = 'vehicle-' + (seen.size + 1);
    if (seen.has(v.id)) return false;
    seen.add(v.id); return true;
  });
}
function sessionExactKey(s) {
  return [s.date, s.startTime, s.endTime || '', s.startSoc,
    s.endSoc == null ? '' : s.endSoc, s.location,
    s.costInr == null ? '' : s.costInr, s.vehicleId || ''].join('|');
}
// Parse + validate a backup file. Throws Error with a user-readable message.
// Never touches existing data.
function parseBackupText(text) {
  let data;
  try { data = JSON.parse(text); }
  catch (e) { throw new Error('This file is not a valid EV Charging Log backup. Please choose the backup .json file.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !Array.isArray(data.sessions)) {
    throw new Error('This file is not an EV Charging Log backup. Please choose the backup .json file.');
  }
  const version = Number(data.schemaVersion || data.backupVersion || 1);
  if (version > BACKUP_SCHEMA_VERSION) {
    throw new Error('This backup was made by a newer app version. Please update the app first, then restore.');
  }
  const clean = [];
  let invalid = 0;
  data.sessions.forEach((raw) => {
    const s = sanitizeBackupSession(raw);
    if (s) clean.push(s); else invalid++;
  });
  return {
    exportedAt: data.exportedAt || null,
    appVersion: data.appVersion || '',
    settings: sanitizeBackupSettings(data.settings),
    vehicles: sanitizeBackupVehicles(data),
    selectedVehicleId: typeof data.selectedVehicleId === 'string' ? data.selectedVehicleId
      : (data.settings && typeof data.settings.selectedVehicleId === 'string' ? data.settings.selectedVehicleId : null),
    sessions: clean,
    garageRecords: sanitizeGarageList(
      Array.isArray(data.garageRecords) ? data.garageRecords
        : (data.settings && data.settings.garageRecords), sanitizeGarageRecord, 'garage-record'),
    garageDocuments: sanitizeGarageList(
      Array.isArray(data.garageDocuments) ? data.garageDocuments
        : (data.settings && data.settings.garageDocuments), sanitizeGarageDocument, 'garage-doc'),
    trips: sanitizeGarageList(
      Array.isArray(data.trips) ? data.trips
        : (data.settings && data.settings.trips), sanitizeTripRecord, 'trip'),
    carpools: sanitizeGarageList(
      Array.isArray(data.carpools) ? data.carpools
        : (data.settings && data.settings.carpools), sanitizeCarpoolRecord, 'carpool'),
    totalInFile: data.sessions.length,
    invalidCount: invalid,
    savedLocations: Array.isArray(data.savedLocations)
      ? data.savedLocations.filter((x) => typeof x === 'string').map((x) => x.slice(0, 200))
      : []
  };
}

// ---- Restore fallback: parse the AutoSync CSV (v3.25) ----
// Older syncs (before v3.25) uploaded only EV-Charging-Log-AutoSync.csv.
// Parse it back into sessions so Restore from Google Drive still works.
// Pure text parsing: handles BOM, quoted cells, doubled quotes and CRLF.
function parseCsvRows(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.length > 1 || row[0] !== '') rows.push(row);
  return rows;
}
function parseAutoSyncCsvText(text) {
  const rows = parseCsvRows(text);
  if (rows.length < 1) throw new Error('Google Drive backup file is empty.');
  const header = rows[0].map((h) => String(h || '').trim());
  const col = (name) => header.indexOf(name);
  if (col('Date') === -1 || col('Start Battery %') === -1) {
    throw new Error('Google Drive file is not an EV Charging Log backup.');
  }
  const numOrNull = (v) => {
    const t = String(v == null ? '' : v).trim();
    return t === '' || !isFinite(Number(t)) ? null : Number(t);
  };
  const unguard = (v) => {
    const t = String(v == null ? '' : v);
    // Undo the spreadsheet formula-injection guard added on export.
    return /^'[=+\-@\t\r]/.test(t) ? t.slice(1) : t;
  };
  const vehiclesByName = {};
  const vehicles = [];
  const savedLocations = [];
  const rawSessions = rows.slice(1).map((r) => {
    const get = (name) => { const i = col(name); return i === -1 ? '' : (r[i] || ''); };
    const vehicleName = unguard(get('Vehicle Snapshot') || get('Vehicle')).trim() || 'My Vehicle';
    if (!vehiclesByName[vehicleName]) {
      const v = {
        id: 'vehicle-csv-' + (vehicles.length + 1),
        name: vehicleName,
        model: vehicleName,
        type: 'car',
        batteryKwh: numOrNull(get('Battery Capacity Snapshot (kWh)')) || undefined
      };
      vehiclesByName[vehicleName] = v;
      vehicles.push(v);
    }
    const locationName = unguard(get('Location Name')).trim();
    if (locationName && !savedLocations.some((x) => x.toLowerCase() === locationName.toLowerCase())) {
      savedLocations.push(locationName);
    }
    const updatedMs = Date.parse(get('Updated At'));
    const chargeRaw = String(get('Charging Type') || '').trim();
    return {
      id: String(get('Session ID') || '').trim() || undefined,
      date: String(get('Date') || '').trim(),
      startTime: String(get('Start Time') || '').trim(),
      endTime: String(get('End Time') || '').trim() || null,
      startSoc: numOrNull(get('Start Battery %')),
      endSoc: numOrNull(get('End Battery %')),
      location: String(get('Location') || '').trim().toLowerCase() === 'outside' ? 'outside' : 'home',
      provider: unguard(get('Provider')).trim() || null,
      chargeType: chargeRaw === 'Not sure' ? 'unsure' : (chargeRaw || null),
      chargerPowerKw: numOrNull(get('Charger Power (kW)')),
      tariffUsed: numOrNull(get('Tariff (INR/unit)')),
      unitsKwh: numOrNull(get('Units (kWh)')),
      costInr: numOrNull(get('Cost (INR)')),
      durationMin: numOrNull(get('Duration (min)')),
      odometerKm: numOrNull(get('Odometer (km)')),
      locationName: locationName,
      latitude: numOrNull(get('Latitude')),
      longitude: numOrNull(get('Longitude')),
      chargedToFull: String(get('Charged to Full') || '').trim().toLowerCase() === 'yes',
      unitsOverride: numOrNull(get('Actual Units Override (kWh)')),
      totalCostOverride: numOrNull(get('Actual Total Cost Override (INR)')),
      note: unguard(get('Note')),
      vehicleId: vehiclesByName[vehicleName].id,
      batteryKwhSnapshot: numOrNull(get('Battery Capacity Snapshot (kWh)')),
      vehicleNameSnapshot: vehicleName,
      chargingLossPct: numOrNull(get('Charging Loss %')),
      estimatedHours: numOrNull(get('Estimated Hours')),
      estimatedMinutes: numOrNull(get('Estimated Minutes')),
      estimatedDurationMin: numOrNull(get('Estimated Duration (min)')),
      batteryAddedKwh: numOrNull(get('Battery Energy Added (kWh)')),
      consumedKwh: numOrNull(get('Electricity Consumed (kWh)')),
      consumedEstimated: String(get('Consumed Is Estimated') || '').trim() === ''
        ? null : String(get('Consumed Is Estimated')).trim().toLowerCase() === 'yes',
      updatedAt: isFinite(updatedMs) ? updatedMs : undefined
    };
  });
  return parseBackupText(JSON.stringify({
    app: 'EV Charging Log',
    backupVersion: BACKUP_SCHEMA_VERSION,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: null,
    vehicles: vehicles,
    selectedVehicleId: vehicles.length ? vehicles[0].id : null,
    sessions: rawSessions,
    savedLocations: savedLocations
  }));
}
// Work out what a restore would do, without changing anything.
function planRestore(backup) {
  ensureVehicles(settings);
  // Map backup vehicles to existing vehicles (by id, else name+model+type);
  // unmatched backup vehicles will be added. Old backups without a
  // vehicles list map everything to the backup settings vehicle / current.
  const vehicleIdMap = {};
  const vehiclesToAdd = [];
  const backupVehicles = backup.vehicles && backup.vehicles.length ? backup.vehicles
    : (backup.settings ? backup.settings.vehicles : null);
  if (backupVehicles && backupVehicles.length) {
    backupVehicles.forEach((bv) => {
      // QA-317-02: ID match is primary. Name+model+type matching is only
      // for legacy backups whose vehicle had no real ID, so two distinct
      // same-name/same-model vehicles (twin cars) are never merged.
      let match = settings.vehicles.find((v) => v.id === bv.id) ||
        vehiclesToAdd.find((v) => v.id === bv.id);
      if (!match && bv.legacyNoId) {
        match = settings.vehicles.find((v) => v.name.toLowerCase() === bv.name.toLowerCase() &&
            v.model === bv.model && v.type === bv.type) ||
          vehiclesToAdd.find((v) => v.name.toLowerCase() === bv.name.toLowerCase() &&
            v.model === bv.model && v.type === bv.type);
      }
      if (!match) {
        match = Object.assign({}, bv);
        delete match.legacyNoId;
        if (settings.vehicles.some((v) => v.id === match.id) ||
            vehiclesToAdd.some((v) => v.id === match.id)) {
          match.id = 'vehicle-restored-' + Date.now() + '-' + vehiclesToAdd.length;
        }
        vehiclesToAdd.push(match);
      }
      vehicleIdMap[bv.id] = match.id;
    });
  }
  const fallbackVehicleId = (backup.selectedVehicleId && vehicleIdMap[backup.selectedVehicleId]) ||
    settings.selectedVehicleId;
  backup.sessions.forEach((s) => {
    s.vehicleId = (s.vehicleId && vehicleIdMap[s.vehicleId]) || fallbackVehicleId;
  });
  const existingIds = new Set(sessions.map((s) => String(s.id)));
  const existingKeys = new Set(sessions.map(sessionExactKey));
  const seenIds = new Set();
  const seenKeys = new Set();
  const toAdd = [];
  let duplicates = 0;
  backup.sessions.forEach((s) => {
    const id = String(s.id);
    const key = sessionExactKey(s);
    if (existingIds.has(id) || existingKeys.has(key) || seenIds.has(id) || seenKeys.has(key)) {
      duplicates++;
    } else {
      toAdd.push(s);
    }
    seenIds.add(id);
    seenKeys.add(key);
  });
  // v3.17: backed-up config for vehicles that already exist here, so a
  // settings restore can update them (keeping existing IDs/associations).
  const vehicleUpdates = [];
  if (backupVehicles && backupVehicles.length) {
    const seenTarget = new Set();
    backupVehicles.forEach((bv) => {
      const targetId = vehicleIdMap[bv.id];
      if (!targetId || seenTarget.has(targetId)) return;
      if (vehiclesToAdd.some((v) => v.id === targetId)) return;
      seenTarget.add(targetId);
      vehicleUpdates.push({ targetId: targetId, config: Object.assign({}, bv) });
    });
  }
  const mapGarage = (list, existing) => {
    const ids = new Set(existing.map((x) => String(x.id)));
    const out = [];
    (list || []).forEach((raw) => {
      const item = Object.assign({}, raw);
      item.vehicleId = vehicleIdMap[item.vehicleId] ||
        (settings.vehicles.some((v) => v.id === item.vehicleId) ? item.vehicleId : fallbackVehicleId);
      if (ids.has(String(item.id))) return;
      ids.add(String(item.id)); out.push(item);
    });
    return out;
  };
  const tripsToAdd = []; const tripsToUpdate = [];
  const existingTrips = {};
  (settings.trips || []).forEach((t) => { existingTrips[String(t.id)] = t; });
  (backup.trips || []).forEach((raw) => {
    const item = Object.assign({}, raw);
    item.vehicleId = vehicleIdMap[item.vehicleId] ||
      (settings.vehicles.some((v) => v.id === item.vehicleId) ? item.vehicleId : fallbackVehicleId);
    const existing = existingTrips[String(item.id)];
    if (!existing) { existingTrips[String(item.id)] = item; tripsToAdd.push(item); }
    else if ((item.updatedAt || 0) > (existing.updatedAt || 0)) tripsToUpdate.push(item);
  });
  const carpoolsToAdd = []; const carpoolsToUpdate = [];
  const existingCarpools = {};
  (settings.carpools || []).forEach((c) => { existingCarpools[String(c.id)] = c; });
  (backup.carpools || []).forEach((raw) => {
    const item = Object.assign({}, raw);
    item.vehicleId = vehicleIdMap[item.vehicleId] ||
      (settings.vehicles.some((v) => v.id === item.vehicleId) ? item.vehicleId : fallbackVehicleId);
    const existing = existingCarpools[String(item.id)];
    if (!existing) { existingCarpools[String(item.id)] = item; carpoolsToAdd.push(item); }
    else if ((item.updatedAt || 0) > (existing.updatedAt || 0)) carpoolsToUpdate.push(item);
  });
  return { toAdd: toAdd, duplicateCount: duplicates,
    vehiclesToAdd: vehiclesToAdd, vehicleIdMap: vehicleIdMap,
    vehicleUpdates: vehicleUpdates,
    garageRecordsToAdd: mapGarage(backup.garageRecords, settings.garageRecords || []),
    garageDocumentsToAdd: mapGarage(backup.garageDocuments, settings.garageDocuments || []),
    tripsToAdd: tripsToAdd, tripsToUpdate: tripsToUpdate,
    carpoolsToAdd: carpoolsToAdd, carpoolsToUpdate: carpoolsToUpdate,
    selectedVehicleId: fallbackVehicleId };
}
function clearRestorePreview() {
  pendingRestore = null;
  $('restorePreview').classList.add('hidden');
  $('restoreFile').value = '';
}

function showRestorePreview(backup, sourceLabel) {
  const msg = $('backupMessage');
  const plan = planRestore(backup);
  pendingRestore = { backup: backup, plan: plan };
  const when = backup.exportedAt
    ? new Date(backup.exportedAt).toLocaleString('en-IN',
        { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : 'date not in file';
  const vehicle = backup.vehicles && backup.vehicles.length
    ? backup.vehicles.map((v) => v.name).join(', ')
    : (backup.settings ? (backup.settings.carName || backup.settings.carModel) : 'not in file');
  $('restorePreviewText').textContent =
    'Backup from ' + (sourceLabel || 'backup file') + ' · ' + when + ' · Vehicle: ' + vehicle + ' · ' +
    backup.totalInFile + ' charging records in backup · ' + plan.toAdd.length + ' new · ' +
    ((plan.garageRecordsToAdd || []).length + (plan.garageDocumentsToAdd || []).length) + ' new My Garage items · ' +
    ((plan.tripsToAdd || []).length) + ' new trips · ' +
    ((plan.carpoolsToAdd || []).length) + ' new carpool rides · ' +
    plan.duplicateCount + ' duplicates (will be skipped)' +
    (backup.invalidCount ? ' · ' + backup.invalidCount + ' invalid (will be skipped)' : '') + '.';
  // Only pre-tick settings restore when this phone has no saved settings.
  $('restoreSettingsCheck').checked = !hadSavedSettings && !!backup.settings;
  $('restorePreview').classList.remove('hidden');
  msg.textContent = 'Check the details above, then tap "Add records from backup". Nothing is changed yet.';
  try { $('restorePreview').scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
}
async function onRestoreFileChosen() {
  const input = $('restoreFile');
  const msg = $('backupMessage');
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    const text = typeof file.text === 'function'
      ? await file.text()
      : await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = reject;
          reader.readAsText(file);
        });
    const backup = parseBackupText(text);
    showRestorePreview(backup, 'backup file');
  } catch (err) {
    clearRestorePreview();
    msg.textContent = (err && err.message) ||
      'Restore did not work. Your current records are safe and unchanged.';
  }
}
function confirmRestore() {
  const msg = $('backupMessage');
  if (!pendingRestore) { msg.textContent = 'Choose a backup file first.'; return; }
  const backup = pendingRestore.backup;
  const plan = pendingRestore.plan;
  const restoreSettings = $('restoreSettingsCheck').checked && !!backup.settings;
  // Merge only: append new records, union saved locations, never delete.
  ensureVehicles(settings);
  const addedVehicles = plan.vehiclesToAdd || [];
  const keptTripsBeforeRestore = (settings.trips || []).slice();
  const keptCarpoolsBeforeRestore = (settings.carpools || []).slice();
  const mergedGarageRecords = (settings.garageRecords || []).concat(plan.garageRecordsToAdd || []);
  const mergedGarageDocuments = (settings.garageDocuments || []).concat(plan.garageDocumentsToAdd || []);
  if (restoreSettings) {
    const keptVehicles = settings.vehicles.concat(addedVehicles);
    // Apply backed-up vehicle configuration to matching existing vehicles,
    // preserving their IDs so charging sessions stay linked (QA-316-02).
    (plan.vehicleUpdates || []).forEach((u) => {
      const target = keptVehicles.find((v) => v.id === u.targetId);
      if (!target) return;
      const c = u.config;
      target.name = c.name; target.type = c.type; target.brand = c.brand;
      target.model = c.model; target.batteryKwh = c.batteryKwh;
      target.petrolMileageKmL = c.petrolMileageKmL != null ? c.petrolMileageKmL : null;
      target.fuel = c.fuel || 'electric'; target.plate = c.plate || '';
      target.tankLitres = c.tankLitres != null ? c.tankLitres : null;
      target.purchaseDate = c.purchaseDate || '';
      target.odometerKm = c.odometerKm != null ? c.odometerKm : null;
      target.nextServiceKm = c.nextServiceKm != null ? c.nextServiceKm : null;
      target.nextServiceDate = c.nextServiceDate || '';
      target.insuranceExpiryDate = c.insuranceExpiryDate || '';
      target.tyreRotationLastKm = c.tyreRotationLastKm != null ? c.tyreRotationLastKm : null;
      target.tyreRotationLastDate = c.tyreRotationLastDate || '';
      target.tyreRotationIntervalKm = c.tyreRotationIntervalKm != null ? c.tyreRotationIntervalKm : null;
      target.serviceCentreName = c.serviceCentreName || '';
      target.serviceCentrePhone = c.serviceCentrePhone || '';
      target.serviceCentreWhatsapp = c.serviceCentreWhatsapp || '';
      target.serviceCentreMapLink = c.serviceCentreMapLink || '';
      target.serviceCentreAddress = c.serviceCentreAddress || '';
      target.servicePreferredDate = c.servicePreferredDate || '';
      target.isDefault = c.isDefault === true;
    });
    settings = backup.settings;
    settings.vehicles = keptVehicles;
    settings.selectedVehicleId = plan.selectedVehicleId &&
      keptVehicles.some((v) => v.id === plan.selectedVehicleId)
      ? plan.selectedVehicleId : keptVehicles[0].id;
    syncLegacyFromVehicle(selectedVehicle());
  } else {
    settings.vehicles = settings.vehicles.concat(addedVehicles);
  }
  settings.garageRecords = mergedGarageRecords;
  settings.garageDocuments = mergedGarageDocuments;
  const mergedTrips = keptTripsBeforeRestore.slice();
  (plan.tripsToUpdate || []).forEach((u) => {
    const i = mergedTrips.findIndex((t) => String(t.id) === String(u.id));
    if (i >= 0) mergedTrips[i] = u;
  });
  settings.trips = mergedTrips.concat(plan.tripsToAdd || []);
  const mergedCarpools = keptCarpoolsBeforeRestore.slice();
  (plan.carpoolsToUpdate || []).forEach((u) => {
    const i = mergedCarpools.findIndex((c) => String(c.id) === String(u.id));
    if (i >= 0) mergedCarpools[i] = u;
  });
  settings.carpools = mergedCarpools.concat(plan.carpoolsToAdd || []);
  ensureVehicles(settings);
  formVehicleId = settings.selectedVehicleId;
  sessions = sessions.concat(plan.toAdd);
  backup.savedLocations.forEach((name) => {
    if (!savedLocations.some((x) => x.toLowerCase() === name.toLowerCase())) {
      savedLocations.push(name);
    }
  });
  storageSet(LOCATIONS_KEY, JSON.stringify(savedLocations));
  const saved = saveAllOrWarn();
  clearRestorePreview();
  try { fillSettings(); } catch (e) {}
  renderAll();
  try { scheduleDriveAutoSync(); } catch (e) {}
  msg.textContent = 'Restore complete: ' + plan.toAdd.length + ' charging records and ' +
    ((plan.garageRecordsToAdd || []).length + (plan.garageDocumentsToAdd || []).length) +
    ' My Garage items, ' + ((plan.tripsToAdd || []).length) + ' trips and ' +
    ((plan.carpoolsToAdd || []).length) + ' carpool rides added, ' +
    plan.duplicateCount + ' duplicates skipped' +
    (backup.invalidCount ? ', ' + backup.invalidCount + ' invalid skipped' : '') + '.' +
    (restoreSettings ? ' Vehicle and electricity-rate settings restored from backup.' : ' Your vehicle and electricity-rate settings were kept.') +
    (saved ? '' : ' ' + SAVE_FAIL_MSG);
}
$('backupBtn').addEventListener('click', backupMyData);
$('restoreBtn').addEventListener('click', () => $('restoreFile').click());
$('restoreFile').addEventListener('change', onRestoreFileChosen);
$('restoreConfirmBtn').addEventListener('click', confirmRestore);
$('restoreCancelBtn').addEventListener('click', () => {
  clearRestorePreview();
  $('backupMessage').textContent = 'Restore cancelled — nothing was changed.';
});
renderBackupStatus();
showRecoveryBannerIfNeeded();


// ---- Auto Sync to Google Drive (GIS token client, drive.file scope) ----
// Two files in the USER'S OWN Drive, updated after every session change:
// the AutoSync CSV (for Sheets) and a full JSON backup (for Restore from
// Google Drive on a new phone). drive.file scope only: the app can access
// only files it created itself.
// v3.21: built-in Web Client ID (project ev-charging-log-support, External /
// In production, drive.file only) so normal users just tap Connect and
// choose their Google account. A saved custom clientId (Advanced override)
// still takes precedence; empty means use the built-in default.
// Manual Export above remains available with no sign-in at all.
const DRIVE_SYNC_KEY = 'evChargingLog.driveAutoSync.v2';
const DRIVE_SYNC_FILENAME = 'EV-Charging-Log-AutoSync.csv';
const DRIVE_BACKUP_FILENAME = 'EV-Charging-Log-Backup.json';
const HOSTED_APP_URL = 'https://evcharginglog.github.io/Ev-Charging/ev-charging-log/';
function isAndroidWebViewFileOrigin() {
  return location.protocol === 'file:' || !!window.AndroidExport || !!window.AndroidBilling || !!window.AndroidReminder;
}
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DEFAULT_DRIVE_CLIENT_ID = '328388463158-veackjlp5017sm5n6kvk54v6pb4lshpm.apps.googleusercontent.com';
function effectiveDriveClientId() {
  const custom = (driveSyncState && typeof driveSyncState.clientId === 'string') ? driveSyncState.clientId.trim() : '';
  return custom || DEFAULT_DRIVE_CLIENT_ID;
}
let driveSyncState = load(DRIVE_SYNC_KEY, {});
if (!driveSyncState || typeof driveSyncState !== 'object' || Array.isArray(driveSyncState)) driveSyncState = {};
driveSyncState = {
  clientId: typeof driveSyncState.clientId === 'string' ? driveSyncState.clientId.slice(0, 200) : '',
  connected: driveSyncState.connected === true,
  fileId: typeof driveSyncState.fileId === 'string' ? driveSyncState.fileId.slice(0, 200) : '',
  backupFileId: typeof driveSyncState.backupFileId === 'string' ? driveSyncState.backupFileId.slice(0, 200) : '',
  lastSyncedAt: isFinite(Number(driveSyncState.lastSyncedAt)) && Number(driveSyncState.lastSyncedAt) > 0
    ? Number(driveSyncState.lastSyncedAt) : 0,
  pendingSync: driveSyncState.pendingSync === true,
  // v3.29: Auto Backup ON/OFF. Default ON for existing connected users
  // (state saved before v3.29 has no such field).
  autoBackupEnabled: driveSyncState.autoBackupEnabled !== false
};
let driveAccessToken = '';
let driveTokenExpiresAt = 0;
let driveTokenClient = null;
let driveTokenClientFor = '';
let driveSyncTimer = null;
let driveSyncInFlight = false;
let driveSyncQueuedAgain = false;
let driveStatusOverride = '';

function saveDriveSyncState() {
  storageSet(DRIVE_SYNC_KEY, JSON.stringify(driveSyncState));
}
function fmtSyncTime(ts) {
  if (!ts) return '';
  try { return new Date(ts).toLocaleString('en-IN'); } catch (e) { return ''; }
}
function renderDriveSync() {
  const status = $('driveSyncStatus');
  if (!status) return;
  const connected = !!driveSyncState.connected;
  const autoOn = driveSyncState.autoBackupEnabled !== false;
  const toggle = $('autoBackupToggle');
  if (toggle) toggle.checked = autoOn;
  if ($('autoBackupStateText')) $('autoBackupStateText').textContent = autoOn ? 'ON' : 'OFF';
  const lastText = driveSyncState.lastSyncedAt
    ? 'Last backup: ' + fmtSyncTime(driveSyncState.lastSyncedAt)
    : 'Last backup: Not backed up yet';
  if ($('driveLastBackup')) $('driveLastBackup').textContent = lastText;
  if ($('autoBackupSettingsStatus')) {
    $('autoBackupSettingsStatus').textContent = connected
      ? '☁️ Auto Backup (Google Drive): ' + (autoOn ? 'ON' : 'OFF') + ' · ' + lastText +
        '. Manage it in Reports → Auto Backup.'
      : '☁️ Auto Backup (Google Drive): Not connected · ' + lastText +
        '. Connect it in Reports → Auto Backup.';
  }
  if (isAndroidWebViewFileOrigin() && !connected) {
    $('driveConnectBtn').textContent = 'Open web version for Auto Backup';
  } else {
    $('driveConnectBtn').textContent = 'Connect Google Drive';
  }
  $('driveConnectBtn').classList.toggle('hidden', connected);
  $('driveSyncNowBtn').classList.toggle('hidden', !connected);
  $('driveDisconnectBtn').classList.toggle('hidden', !connected);
  if (document.activeElement !== $('driveClientId')) {
    $('driveClientId').value = driveSyncState.clientId || '';
  }
  if (driveStatusOverride) { status.textContent = driveStatusOverride; return; }
  if (isAndroidWebViewFileOrigin() && !connected) {
    status.textContent = 'Auto Backup to Google Drive is not available inside this Android app yet because Google blocks sign-in in embedded WebViews. Use Manual Export below, or open the web version to connect Drive. Your phone data here does not automatically transfer to the web version; use Backup & Restore to move it.';
    return;
  }
  if (!connected) {
    status.textContent = 'Not connected. Tap Connect Google Drive and choose your Google account.';
    return;
  }
  if (driveSyncInFlight) { status.textContent = 'Backing up to your Google Drive…'; return; }
  if (!autoOn) {
    status.textContent = 'Connected. Auto Backup is OFF — new changes will not back up automatically.' +
      (driveSyncState.pendingSync ? ' Backup pending — tap Backup now, or turn Auto Backup ON.' : ' Tap Backup now anytime, or turn Auto Backup ON.');
    return;
  }
  if (driveSyncState.pendingSync) {
    status.textContent = 'Connected. Backup pending — will retry automatically when internet / sign-in is available.';
    return;
  }
  status.textContent = 'Connected ✅ Auto Backup is ON.' +
    (driveSyncState.lastSyncedAt ? '' : ' First backup will happen now.');
}
function setDriveStatus(text) { driveStatusOverride = text || ''; renderDriveSync(); }

function loadGisScript() {
  return new Promise((resolve, reject) => {
    if (window.google && google.accounts && google.accounts.oauth2) { resolve(); return; }
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    const script = existing || document.createElement('script');
    const timer = setTimeout(() => reject(new Error('gis_timeout')), 15000);
    script.addEventListener('load', () => { clearTimeout(timer); resolve(); });
    script.addEventListener('error', () => { clearTimeout(timer); reject(new Error('gis_load_failed')); });
    if (!existing) {
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

function requestDriveToken(interactive) {
  return loadGisScript().then(() => new Promise((resolve, reject) => {
    if (!window.google || !google.accounts || !google.accounts.oauth2) {
      reject(new Error('gis_unavailable')); return;
    }
    const clientId = effectiveDriveClientId();
    if (!driveTokenClient || driveTokenClientFor !== clientId) {
      driveTokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        callback: () => {},
        error_callback: () => {}
      });
      driveTokenClientFor = clientId;
    }
    driveTokenClient.callback = (resp) => {
      if (resp && resp.access_token) {
        driveAccessToken = resp.access_token;
        driveTokenExpiresAt = Date.now() + ((Number(resp.expires_in) || 3600) - 60) * 1000;
        resolve(driveAccessToken);
      } else {
        reject(new Error((resp && resp.error) || 'token_failed'));
      }
    };
    driveTokenClient.error_callback = (err) => {
      reject(new Error((err && (err.type || err.message)) || 'token_error'));
    };
    driveTokenClient.requestAccessToken({ prompt: interactive ? '' : 'none' });
  }));
}

async function ensureDriveToken(interactive) {
  if (driveAccessToken && Date.now() < driveTokenExpiresAt) return driveAccessToken;
  driveAccessToken = '';
  return requestDriveToken(interactive);
}

async function driveFetch(url, options) {
  const token = await ensureDriveToken(false);
  const opts = Object.assign({}, options || {});
  opts.headers = Object.assign({}, opts.headers || {}, { Authorization: 'Bearer ' + token });
  const resp = await fetch(url, opts);
  if (resp.status === 401) { driveAccessToken = ''; driveTokenExpiresAt = 0; }
  return resp;
}

async function findDriveFileByName(name) {
  const q = encodeURIComponent("name='" + name + "' and trashed=false");
  const resp = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?q=' + q +
      '&fields=files(id,name,modifiedTime)&spaces=drive&orderBy=modifiedTime desc',
    { method: 'GET' }
  );
  if (!resp.ok) throw new Error('drive_list_' + resp.status);
  const data = await resp.json();
  return (data.files && data.files[0]) || null;
}
async function findDriveSyncFile() {
  const f = await findDriveFileByName(DRIVE_SYNC_FILENAME);
  return (f && f.id) || '';
}
async function downloadDriveFileText(name, knownFileId) {
  let fileId = knownFileId || '';
  if (!fileId) {
    const f = await findDriveFileByName(name);
    fileId = (f && f.id) || '';
  }
  if (!fileId) return null;
  const resp = await driveFetch(
    'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media',
    { method: 'GET' }
  );
  if (resp.status === 404) return null;
  if (!resp.ok) throw new Error('drive_download_' + resp.status);
  return { fileId: fileId, text: await resp.text() };
}

async function uploadDriveFile(name, content, mimeType, stateKey) {
  let fileId = driveSyncState[stateKey] || '';
  if (!fileId) {
    const f = await findDriveFileByName(name);
    fileId = (f && f.id) || '';
  }
  if (fileId) {
    const resp = await driveFetch(
      'https://www.googleapis.com/upload/drive/v3/files/' + encodeURIComponent(fileId) + '?uploadType=media',
      { method: 'PATCH', headers: { 'Content-Type': mimeType + '; charset=utf-8' }, body: content }
    );
    if (resp.ok) { driveSyncState[stateKey] = fileId; return fileId; }
    if (resp.status !== 404) throw new Error('drive_update_' + resp.status);
    driveSyncState[stateKey] = ''; // file was deleted in Drive — recreate below
  }
  const boundary = 'evcharginglog' + Date.now();
  const body =
    '--' + boundary + '\r\n' +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify({ name: name, mimeType: mimeType }) + '\r\n' +
    '--' + boundary + '\r\n' +
    'Content-Type: ' + mimeType + '; charset=UTF-8\r\n\r\n' +
    content + '\r\n' +
    '--' + boundary + '--';
  const resp = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
    { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body: body }
  );
  if (!resp.ok) throw new Error('drive_create_' + resp.status);
  const data = await resp.json();
  driveSyncState[stateKey] = data.id || '';
  return driveSyncState[stateKey];
}
async function uploadDriveSyncCsv(csv) {
  return uploadDriveFile(DRIVE_SYNC_FILENAME, csv, 'text/csv', 'fileId');
}

async function runDriveAutoSync() {
  if (isAndroidWebViewFileOrigin()) { driveSyncState.pendingSync = true; saveDriveSyncState(); renderDriveSync(); return; }
  if (!driveSyncState.connected || !effectiveDriveClientId()) return;
  if (driveSyncInFlight) { driveSyncQueuedAgain = true; return; }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    driveSyncState.pendingSync = true; saveDriveSyncState(); renderDriveSync(); return;
  }
  driveSyncInFlight = true;
  driveStatusOverride = '';
  renderDriveSync();
  try {
    const localGarageCount = (settings.garageRecords || []).length +
      (settings.garageDocuments || []).length + (settings.trips || []).length;
    if (!sessions.length && !localGarageCount) {
      // Empty-phone guard (v3.25): never overwrite a Drive backup that has
      // records with an empty app. Prompt Restore instead.
      let driveCount = 0;
      try {
        const dl = await downloadDriveFileText(DRIVE_BACKUP_FILENAME, driveSyncState.backupFileId);
        if (dl) {
          driveSyncState.backupFileId = dl.fileId;
          const parsedDrive = parseBackupText(dl.text);
          driveCount = parsedDrive.sessions.length +
            (parsedDrive.garageRecords || []).length +
            (parsedDrive.garageDocuments || []).length +
            (parsedDrive.trips || []).length;
        } else {
          const dlCsv = await downloadDriveFileText(DRIVE_SYNC_FILENAME, driveSyncState.fileId);
          if (dlCsv) {
            driveSyncState.fileId = dlCsv.fileId;
            driveCount = parseAutoSyncCsvText(dlCsv.text).sessions.length;
          }
        }
      } catch (e) { /* unreadable Drive backup: still do not overwrite */ }
      driveSyncState.pendingSync = false;
      saveDriveSyncState();
      driveStatusOverride = driveCount > 0
        ? 'Connected ✅ Google Drive backup has ' + driveCount + ' record' +
          (driveCount === 1 ? '' : 's') + ', but this phone is empty. ' +
          'Tap "Restore from Google Drive" to bring them back. Nothing was overwritten.'
        : 'Connected ✅ No records on this phone yet, so nothing was uploaded. ' +
          'Add a charging session, or tap "Restore from Google Drive" if your backup is in Drive.';
      return;
    }
    await uploadDriveSyncCsv(buildSessionsCsv(sessions));
    await uploadDriveFile(DRIVE_BACKUP_FILENAME,
      JSON.stringify(buildBackupObject(), null, 2), 'application/json', 'backupFileId');
    driveSyncState.pendingSync = false;
    driveSyncState.lastSyncedAt = Date.now();
    saveDriveSyncState();
  } catch (err) {
    driveSyncState.pendingSync = true;
    saveDriveSyncState();
    const msg = String((err && err.message) || err || '');
    if (/popup|useragent|disallowed|gis_|token|interaction|access_denied/i.test(msg)) {
      driveStatusOverride = 'Connected, but Google sign-in needs attention. Tap Backup now to reconnect' +
        (window.AndroidExport ? ' — Google sign-in is blocked inside this Android app. Manual Export still works; Auto Backup is available in the web version.' : '.');
    }
  } finally {
    driveSyncInFlight = false;
    renderDriveSync();
    if (driveSyncQueuedAgain) {
      driveSyncQueuedAgain = false;
      scheduleDriveAutoSync();
    }
  }
}

function scheduleDriveAutoSync() {
  if (isAndroidWebViewFileOrigin()) return;
  // v3.29: Auto Backup OFF means no automatic upload. Manual
  // "Backup now" calls runDriveAutoSync directly and still works.
  if (driveSyncState.autoBackupEnabled === false) return;
  if (!driveSyncState.connected || !effectiveDriveClientId()) return;
  driveSyncState.pendingSync = true;
  saveDriveSyncState();
  renderDriveSync();
  if (driveSyncTimer) clearTimeout(driveSyncTimer);
  driveSyncTimer = setTimeout(() => { driveSyncTimer = null; runDriveAutoSync(); }, 2000);
}

async function connectDriveSync() {
  if (isAndroidWebViewFileOrigin()) { window.open(HOSTED_APP_URL, '_blank'); setDriveStatus('Opened web version for Auto Backup. Use Backup & Restore if you need to move phone data there. Manual Export below still works in this Android app.'); return; }
  setDriveStatus('Opening Google sign-in… choose your Google account and allow Drive access.');
  try {
    await requestDriveToken(true);
    driveSyncState.connected = true;
    driveSyncState.pendingSync = true;
    driveStatusOverride = '';
    saveDriveSyncState();
    renderDriveSync();
    if (driveSyncState.autoBackupEnabled !== false) runDriveAutoSync();
  } catch (err) {
    const msg = String((err && err.message) || err || '');
    setDriveStatus(window.AndroidExport || /useragent|disallowed/i.test(msg)
      ? 'Google sign-in could not open inside this Android app (Google blocks sign-in in embedded WebViews). Auto Backup is available in the web version; Manual Export below still works.'
      : 'Google sign-in did not complete (' + msg + '). Check internet, then try Connect again. Manual Export below still works.');
  }
}

function disconnectDriveSync() {
  const token = driveAccessToken;
  driveAccessToken = '';
  driveTokenExpiresAt = 0;
  driveSyncState.connected = false;
  driveSyncState.fileId = '';
  driveSyncState.backupFileId = '';
  driveSyncState.pendingSync = false;
  driveSyncState.lastSyncedAt = 0;
  driveStatusOverride = '';
  saveDriveSyncState();
  renderDriveSync();
  try {
    if (token && window.google && google.accounts && google.accounts.oauth2 && google.accounts.oauth2.revoke) {
      google.accounts.oauth2.revoke(token, () => {});
    }
  } catch (e) { /* already disconnected locally */ }
}


// ---- Restore from Google Drive (v3.25) ----
// Downloads EV-Charging-Log-Backup.json from the user's own Drive (created
// by Auto Sync). Older syncs have only the AutoSync CSV, so fall back to
// parsing that. Merge-only via the same preview/confirm as file restore:
// adds new records, skips duplicates, never deletes current records.
let driveRestoreInFlight = false;
async function restoreFromDrive() {
  const msg = $('backupMessage');
  if (driveRestoreInFlight) return;
  if (isAndroidWebViewFileOrigin()) {
    msg.textContent = 'Restore from Google Drive is available in the web version. ' +
      'Open ' + HOSTED_APP_URL + ' in your browser, connect Google Drive, then tap Restore from Google Drive. ' +
      'Restore from backup file still works here.';
    setDriveStatus('Opened web version for Drive restore. Restore from backup file still works in this Android app.');
    try { window.open(HOSTED_APP_URL, '_blank'); } catch (e) {}
    return;
  }
  driveRestoreInFlight = true;
  const btns = [$('restoreDriveBtn'), $('driveRestoreBtn')].filter(Boolean);
  btns.forEach((b) => { b.disabled = true; });
  try {
    if (!driveSyncState.connected) {
      setDriveStatus('Opening Google sign-in… choose the same Google account you used for backup.');
      msg.textContent = 'Opening Google sign-in… choose the same Google account you used for backup.';
      await requestDriveToken(true);
      driveSyncState.connected = true;
      saveDriveSyncState();
    } else {
      // User tap: silent token first, interactive sign-in if needed.
      await ensureDriveToken(false).catch(() => requestDriveToken(true));
    }
    driveStatusOverride = '';
    renderDriveSync();
    msg.textContent = 'Checking your Google Drive backup…';
    setDriveStatus('Checking your Google Drive backup…');
    let backup = null;
    let source = 'Google Drive';
    const dlJson = await downloadDriveFileText(DRIVE_BACKUP_FILENAME, driveSyncState.backupFileId);
    if (dlJson) {
      driveSyncState.backupFileId = dlJson.fileId;
      try { backup = parseBackupText(dlJson.text); } catch (e) { backup = null; }
      if (backup && (backup.sessions.length || (backup.garageRecords || []).length || (backup.garageDocuments || []).length || (backup.trips || []).length || (backup.carpools || []).length)) source = 'Google Drive (' + DRIVE_BACKUP_FILENAME + ')';
      else backup = null; // empty/unreadable JSON: try the CSV below
    }
    if (!backup) {
      const dlCsv = await downloadDriveFileText(DRIVE_SYNC_FILENAME, driveSyncState.fileId);
      if (dlCsv) {
        driveSyncState.fileId = dlCsv.fileId;
        backup = parseAutoSyncCsvText(dlCsv.text);
        source = 'Google Drive (' + DRIVE_SYNC_FILENAME + ')';
      }
    }
    saveDriveSyncState();
    if (!backup || (!backup.totalInFile && !(backup.garageRecords || []).length && !(backup.garageDocuments || []).length && !(backup.trips || []).length && !(backup.carpools || []).length)) {
      clearRestorePreview();
      const text = 'No EV Charging Log backup with records was found in this Google Drive account. ' +
        'On your old phone, open the app, connect Google Drive and tap Backup now once, ' +
        'then try Restore from Google Drive here. Your current records are unchanged.';
      msg.textContent = text;
      setDriveStatus(text);
      return;
    }
    driveStatusOverride = '';
    renderDriveSync();
    showRestorePreview(backup, source);
    // The preview lives in Settings > Backup & Restore; bring user to it.
    try { showScreen('settings'); } catch (e) {}
    try { $('restorePreview').scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  } catch (err) {
    const m = String((err && err.message) || err || '');
    const text = /popup|useragent|disallowed|gis_|token|interaction|access_denied/i.test(m)
      ? 'Google sign-in did not complete. Tap Restore from Google Drive again and choose your Google account. Your current records are unchanged.'
      : 'Restore from Google Drive did not work (' + m + '). Check internet and try again. Your current records are unchanged.';
    msg.textContent = text;
    setDriveStatus(text);
  } finally {
    driveRestoreInFlight = false;
    btns.forEach((b) => { b.disabled = false; });
  }
}
$('driveConnectBtn').addEventListener('click', connectDriveSync);
$('driveSyncNowBtn').addEventListener('click', () => {
  driveStatusOverride = '';
  driveSyncState.pendingSync = true;
  saveDriveSyncState();
  // Backup now is a user tap: allow interactive sign-in if silent fails.
  // Manual backup works even when Auto Backup is OFF.
  ensureDriveToken(false).catch(() => requestDriveToken(true))
    .then(() => runDriveAutoSync())
    .catch(() => setDriveStatus('Reconnect needed: Google sign-in did not complete. Tap Backup now again, or Disconnect and Connect.'));
});
$('driveDisconnectBtn').addEventListener('click', disconnectDriveSync);
if ($('autoBackupToggle')) $('autoBackupToggle').addEventListener('change', () => {
  driveSyncState.autoBackupEnabled = $('autoBackupToggle').checked;
  driveStatusOverride = '';
  saveDriveSyncState();
  if (!driveSyncState.autoBackupEnabled && driveSyncTimer) {
    clearTimeout(driveSyncTimer); driveSyncTimer = null;
  }
  renderDriveSync();
  // Turning ON with a connection backs up pending/latest changes.
  if (driveSyncState.autoBackupEnabled && driveSyncState.connected) scheduleDriveAutoSync();
});
if ($('driveRestoreBtn')) $('driveRestoreBtn').addEventListener('click', restoreFromDrive);
if ($('restoreDriveBtn')) $('restoreDriveBtn').addEventListener('click', restoreFromDrive);
$('driveClientIdSaveBtn').addEventListener('click', () => {
  const value = $('driveClientId').value.trim();
  driveSyncState.clientId = value;
  driveTokenClient = null;
  driveTokenClientFor = '';
  driveStatusOverride = '';
  saveDriveSyncState();
  $('driveSetupMessage').textContent = !value
    ? 'Override cleared. The built-in Client ID will be used. Tap Connect Google Drive above.'
    : (value.indexOf('.apps.googleusercontent.com') === -1
        ? 'Saved, but this does not look like a Google Client ID (it usually ends with .apps.googleusercontent.com). Please check it.'
        : 'Custom Client ID saved ✅ Now tap Connect Google Drive above.');
  renderDriveSync();
});
window.addEventListener('online', () => {
  if (driveSyncState.connected && driveSyncState.pendingSync &&
      driveSyncState.autoBackupEnabled !== false) runDriveAutoSync();
});
renderDriveSync();
if (driveSyncState.connected && driveSyncState.pendingSync &&
    driveSyncState.autoBackupEnabled !== false && effectiveDriveClientId()) {
  setTimeout(runDriveAutoSync, 1500);
}

// ---- v3.1 premium redesign: screens, bottom nav, chips ----
function showScreen(name) {
  const screenName = name === 'history' ? 'home' : name;
  document.querySelectorAll('.screen').forEach((el) =>
    el.classList.toggle('active', el.getAttribute('data-screen') === screenName));
  const navName = name === 'trips' ? 'garage' : name;
  document.querySelectorAll('[data-nav]').forEach((btn) =>
    btn.classList.toggle('active', btn.getAttribute('data-nav') === navName));
  window.scrollTo({ top: 0 });
  if (name === 'add') { try { ensureAddDefaults(); updatePreview(); } catch (e) {} }
  if (name === 'reports') { try { renderPremiumReports(); } catch (e) {} }
  if (name === 'settings') { try { fillSettings(); } catch (e) {} }
  if (name === 'garage') { try { renderGarage(); renderTrips(); } catch (e) {} }
  if (name === 'trips') { try { renderTrips(); renderCarpool(); } catch (e) {} }
  if (name === 'history') { const h = $('historySection'); if (h) setTimeout(() => h.scrollIntoView({ block: 'start' }), 60); }
  if (name === 'stations' && stationState && stationState.center) {
    setTimeout(() => { try { renderStations(); } catch (e) {} }, 80);
  }
}
document.querySelectorAll('[data-nav]').forEach((btn) =>
  btn.addEventListener('click', () => showScreen(btn.getAttribute('data-nav'))));
$('homeAddBtn').addEventListener('click', () => showScreen('add'));
if ($('openGarageBtn')) $('openGarageBtn').addEventListener('click', () => showScreen('garage'));
$('homeStationsBtn').addEventListener('click', () => showScreen('stations'));
if ($('headerStationsBtn')) $('headerStationsBtn').addEventListener('click', () => showScreen('stations'));
if ($('headerSettingsBtn')) $('headerSettingsBtn').addEventListener('click', () => showScreen('settings'));
$('bellBtn').addEventListener('click', () => {
  showScreen('reports');
  const panel = $('premiumSection');
  if (panel.classList.contains('hidden')) togglePanel($('premiumBanner'), panel, renderPremiumReports);
});
const aboutCompareBtn = $('aboutCompareBtn');
if (aboutCompareBtn) aboutCompareBtn.addEventListener('click', () => {
  showScreen('reports');
  const panel = $('premiumSection');
  if (panel.classList.contains('hidden')) togglePanel($('premiumBanner'), panel, renderPremiumReports);
  const cmp = $('freePremiumCompare');
  if (cmp && cmp.scrollIntoView) setTimeout(() => cmp.scrollIntoView({ block: 'start' }), 60);
});
function isChargeableVehicle(v) { return !!v && (v.fuel === 'electric' || v.fuel === 'hybrid' || !v.fuel); }
function syncVehicleChips() {
  ensureVehicles(settings);
  const chargeable = settings.vehicles.filter(isChargeableVehicle);
  if (!formVehicleId || !isChargeableVehicle(getVehicle(formVehicleId))) {
    formVehicleId = chargeable.length ? chargeable[0].id : settings.selectedVehicleId;
  }
  const box = $('addVehicleChips');
  if (box) {
    box.innerHTML = chargeable.length ? chargeable.map((v) =>
      '<button type="button" class="chip' + (v.id === formVehicleId ? ' active' : '') +
      '" data-form-vehicle="' + esc(v.id) + '">' + vehicleIcon(v.type) + ' ' + esc(v.name) + '</button>').join('')
      : '<span class="hint">No electric vehicle in My Garage. Add one in Garage to record charging.</span>';
    box.querySelectorAll('[data-form-vehicle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        formVehicleId = btn.getAttribute('data-form-vehicle');
        syncVehicleChips();
        if (editingId == null) applyChargingAutoFill();
        updatePreview();
      });
    });
  }
  const v = getVehicle(formVehicleId) || selectedVehicle();
  const hint = $('vehicleChipHint');
  if (hint && v) {
    const editing = editingId != null ? sessions.find((x) => String(x.id) === String(editingId)) : null;
    hint.textContent = v.name + ' · ' + fmtNum(Number(v.batteryKwh)) + ' kWh battery.' +
      (editing && editing.vehicleId && editing.vehicleId !== v.id
        ? ' Vehicle changed — saving will recalculate with this vehicle battery size.'
        : ' Add more vehicles in Garage.');
  }
}
// ---- My Vehicles (v3.11, Premium; free to test in test build) ----
let vehiclePicker = null;
function renderVehicleList() {
  const box = $('vehicleList');
  if (!box) return;
  ensureVehicles(settings);
  const gate = $('vehiclesGateNote');
  if (gate) {
    try { gate.textContent = premiumGateNote('multipleVehicles'); } catch (e) { gate.textContent = ''; }
  }
  box.innerHTML = settings.vehicles.map((v) => {
    const count = sessions.filter((s) => (s.vehicleId || settings.selectedVehicleId) === v.id).length;
    const isSel = v.id === settings.selectedVehicleId;
    const due = garageNextDue(v.id);
    const meta = [(VEHICLE_LABELS[v.type] || v.type), fuelLabel(v.fuel),
      v.plate ? v.plate : '', v.odometerKm != null ? fmtNum(v.odometerKm) + ' km' : '',
      isChargeableVehicle(v) && v.batteryKwh ? fmtNum(Number(v.batteryKwh)) + ' kWh' :
        (v.tankLitres ? fmtNum(v.tankLitres) + ' L tank' : ''),
      count ? count + ' charging session' + (count === 1 ? '' : 's') : ''].filter(Boolean).join(' · ');
    return '<div class="vehicle-card garage-vehicle-card" data-veh-card="' + esc(v.id) +
      '" role="button" tabindex="0" aria-label="Open ' + esc(v.name) + '">' +
      '<span class="vehicle-icon" aria-hidden="true">' + vehicleIcon(v.type) + '</span>' +
      '<div class="vehicle-info"><strong>' + esc(v.name) + '</strong>' +
      '<small>' + esc(meta) + '</small>' +
      (due ? '<small class="garage-due-line">' + esc(due) + '</small>' : '') + '</div>' +
      (v.isDefault ? '<span class="badge">⭐ Default</span>' : '') +
      (isSel && isChargeableVehicle(v) ? '<span class="badge">Charging</span>' : '') +
      '<div class="vehicle-actions">' +
      '<button type="button" class="secondary small" data-veh-open="' + esc(v.id) + '">Open</button>' +
      (isSel || !isChargeableVehicle(v) ? '' : '<button type="button" class="secondary small" data-veh-select="' + esc(v.id) + '">Select</button>') +
      '<button type="button" class="secondary small" data-veh-edit="' + esc(v.id) + '">Edit</button>' +
      '<button type="button" class="danger small" data-veh-delete="' + esc(v.id) + '"' +
      (settings.vehicles.length <= 1 ? ' disabled title="Cannot delete your only vehicle"' : '') + '>Delete</button>' +
      '</div></div>';
  }).join('');
  // v3.43: whole vehicle card tappable to open detail; buttons inside
  // (Open/Select/Edit/Delete) keep their own action only.
  box.querySelectorAll('[data-veh-card]').forEach((card) => {
    const openCard = (e) => {
      if (e.target.closest('button, a, input, select, textarea, label')) return;
      openGarageVehicle(card.getAttribute('data-veh-card'));
    };
    card.addEventListener('click', openCard);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(e); }
    });
  });
  box.querySelectorAll('[data-veh-open]').forEach((btn) =>
    btn.addEventListener('click', () => openGarageVehicle(btn.getAttribute('data-veh-open'))));
  box.querySelectorAll('[data-veh-select]').forEach((btn) =>
    btn.addEventListener('click', () => selectVehicle(btn.getAttribute('data-veh-select'))));
  box.querySelectorAll('[data-veh-edit]').forEach((btn) =>
    btn.addEventListener('click', () => openVehicleForm(btn.getAttribute('data-veh-edit'))));
  box.querySelectorAll('[data-veh-delete]').forEach((btn) =>
    btn.addEventListener('click', () => deleteVehicle(btn.getAttribute('data-veh-delete'))));
}
function selectVehicle(id) {
  const v = getVehicle(id);
  if (!v) return;
  settings.selectedVehicleId = v.id;
  formVehicleId = v.id;
  syncLegacyFromVehicle(v);
  const savedOk9 = saveAllOrWarn();
  try { fillSettings(); } catch (e) {}
  renderAll();
  $('vehicleListMessage').textContent = !savedOk9 ? SAVE_FAIL_MSG : 'Selected vehicle: ' + v.name + ' · ' + fmtNum(Number(v.batteryKwh)) + ' kWh.';
}
function setupVehiclePicker() {
  if (vehiclePicker) return vehiclePicker;
  vehiclePicker = setupCarPicker(
    { search: 'vehSearch', brand: 'vehBrand', model: 'vehModel', suggestions: 'vehSuggestions', type: 'vehType',
      onTypeChange: () => { $('vehBatteryKwh').value = ''; $('vehCustomWrap').classList.add('hidden'); $('vehMessage').textContent = ''; } },
    (value) => {
      $('vehCustomWrap').classList.toggle('hidden', value !== CUSTOM_MODEL);
      if (value && value !== CUSTOM_MODEL) $('vehBatteryKwh').value = modelKwh(value);
      $('vehMessage').textContent = '';
    });
  return vehiclePicker;
}
function openVehicleForm(editId) {
  try {
    if (!canUseFeature('multipleVehicles') && !editId) {
      $('vehicleListMessage').textContent = premiumGateNote('multipleVehicles');
      return;
    }
  } catch (e) {}
  editingVehicleId = editId || null;
  const picker = setupVehiclePicker();
  $('vehicleForm').classList.remove('hidden');
  $('vehMessage').textContent = '';
  if (editId) {
    const v = getVehicle(editId);
    if (!v) return;
    $('vehicleFormTitle').textContent = 'Edit Vehicle';
    $('vehSaveBtn').textContent = 'Save Vehicle';
    picker.setValue(v.model, v.type);
    $('vehCustomWrap').classList.toggle('hidden', v.model !== CUSTOM_MODEL);
    $('vehCustomName').value = v.model === CUSTOM_MODEL ? v.name : '';
    $('vehSearch').value = v.model === CUSTOM_MODEL ? '' : v.model;
    $('vehBatteryKwh').value = v.batteryKwh || '';
    $('vehFuel').value = v.fuel || 'electric';
    $('vehPlate').value = v.plate || '';
    $('vehTankLitres').value = v.tankLitres != null ? v.tankLitres : '';
    $('vehPurchaseDate').value = v.purchaseDate || '';
    $('vehOdometerKm').value = v.odometerKm != null ? v.odometerKm : '';
    $('vehIsDefault').checked = v.isDefault === true;
  } else {
    $('vehicleFormTitle').textContent = 'Add Vehicle';
    $('vehSaveBtn').textContent = 'Add Vehicle';
    picker.setValue('', 'car');
    $('vehCustomWrap').classList.add('hidden');
    $('vehCustomName').value = '';
    $('vehSearch').value = '';
    $('vehBatteryKwh').value = '';
    $('vehFuel').value = 'electric';
    $('vehPlate').value = ''; $('vehTankLitres').value = '';
    $('vehPurchaseDate').value = ''; $('vehOdometerKm').value = '';
    $('vehIsDefault').checked = false;
  }
  syncVehicleFuelFields();
  try { $('vehicleForm').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
}
function syncVehicleFuelFields() {
  const fuel = $('vehFuel') ? $('vehFuel').value : 'electric';
  const electric = fuel === 'electric' || fuel === 'hybrid';
  if ($('vehBatteryWrap')) $('vehBatteryWrap').classList.toggle('hidden', !electric);
  if ($('vehTankWrap')) $('vehTankWrap').classList.toggle('hidden', electric);
}
if ($('vehFuel')) $('vehFuel').addEventListener('change', syncVehicleFuelFields);
function closeVehicleForm() {
  editingVehicleId = null;
  $('vehicleForm').classList.add('hidden');
  $('vehMessage').textContent = '';
}
function deleteVehicle(id) {
  ensureVehicles(settings);
  const v = getVehicle(id);
  const msg = $('vehicleListMessage');
  if (!v) return;
  if (settings.vehicles.length <= 1) {
    msg.textContent = 'Cannot delete your only vehicle. Add another vehicle first.';
    return;
  }
  const mine = sessions.filter((s) => (s.vehicleId || settings.selectedVehicleId) === id);
  const garageCount = (settings.garageRecords || []).filter((r) => r.vehicleId === id).length +
    (settings.garageDocuments || []).filter((d) => d.vehicleId === id).length;
  const tripCount = (settings.trips || []).filter((t) => t.vehicleId === id).length;
  const target = settings.vehicles.find((x) => x.id !== id);
  if (!confirm('Delete ' + v.name + '?' +
      (mine.length ? ' Its ' + mine.length + ' charging session' + (mine.length === 1 ? '' : 's') +
        ' will move to ' + target.name + '.' : '') +
      (garageCount ? ' Its ' + garageCount + ' My Garage record/document item' +
        (garageCount === 1 ? '' : 's') + ' will be deleted.' : '') +
      (tripCount ? ' Its ' + tripCount + ' trip' + (tripCount === 1 ? '' : 's') + ' will be deleted.' : ''))) {
    msg.textContent = 'Delete cancelled. ' + v.name + ' is unchanged.';
    return;
  }
  sessions.forEach((s) => { if ((s.vehicleId || settings.selectedVehicleId) === id) s.vehicleId = target.id; });
  settings.garageRecords = (settings.garageRecords || []).filter((r) => r.vehicleId !== id);
  settings.garageDocuments = (settings.garageDocuments || []).filter((d) => d.vehicleId !== id);
  settings.trips = (settings.trips || []).filter((t) => t.vehicleId !== id);
  const wasDefault = v.isDefault === true;
  settings.vehicles = settings.vehicles.filter((x) => x.id !== id);
  if (wasDefault && settings.vehicles.length) settings.vehicles[0].isDefault = true;
  if (garageVehicleId === id) garageVehicleId = null;
  if (vehicleFilter === id) vehicleFilter = 'all';
  if (settings.selectedVehicleId === id) {
    settings.selectedVehicleId = target.id;
    formVehicleId = target.id;
    syncLegacyFromVehicle(target);
  }
  if (formVehicleId === id) formVehicleId = settings.selectedVehicleId;
  const savedOk10 = saveAllOrWarn();
  scheduleDriveAutoSync();
  try { fillSettings(); } catch (e) {}
  renderAll();
  msg.textContent = !savedOk10 ? SAVE_FAIL_MSG : 'Vehicle deleted: ' + v.name + '.' +
    (mine.length ? ' ' + mine.length + ' session' + (mine.length === 1 ? ' was' : 's were') + ' moved to ' + target.name + '.' : '');
}
if ($('addVehicleBtn')) $('addVehicleBtn').addEventListener('click', () => openVehicleForm(null));
if ($('vehCancelBtn')) $('vehCancelBtn').addEventListener('click', closeVehicleForm);
if ($('vehicleForm')) $('vehicleForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const value = $('vehModel').value;
  const fuel = $('vehFuel').value || 'electric';
  const electric = fuel === 'electric' || fuel === 'hybrid';
  const kwh = electric ? Number($('vehBatteryKwh').value) : null;
  const type = $('vehType').value || 'car';
  if (!value) { $('vehMessage').textContent = 'Please select a vehicle model.'; return; }
  if (value === CUSTOM_MODEL && !$('vehCustomName').value.trim()) {
    $('vehMessage').textContent = 'Please type your vehicle name.'; return;
  }
  if (electric && (!kwh || kwh <= 0)) { $('vehMessage').textContent = 'Please enter battery capacity in kWh.'; return; }
  const tank = $('vehTankLitres').value === '' ? null : Number($('vehTankLitres').value);
  const odo = $('vehOdometerKm').value === '' ? null : Number($('vehOdometerKm').value);
  if (tank != null && (!isFinite(tank) || tank <= 0)) { $('vehMessage').textContent = 'Tank capacity must be more than 0 litres, or leave it blank.'; return; }
  if (odo != null && (!isFinite(odo) || odo < 0)) { $('vehMessage').textContent = 'Odometer must be 0 or more, or leave it blank.'; return; }
  let model = value, name = value;
  if (value === CUSTOM_MODEL) { name = $('vehCustomName').value.trim(); }
  else if (kwh !== modelKwh(value)) { model = CUSTOM_MODEL; name = value; }
  const fields = { name: name, type: type, brand: brandOfModelSafe(value, type) || '', model: model,
    batteryKwh: kwh, fuel: fuel, plate: $('vehPlate').value.trim().slice(0, 20),
    tankLitres: electric ? null : tank, purchaseDate: $('vehPurchaseDate').value || '',
    odometerKm: odo, isDefault: $('vehIsDefault').checked };
  ensureVehicles(settings);
  let savedVehicle;
  if (editingVehicleId) {
    savedVehicle = getVehicle(editingVehicleId);
    if (!savedVehicle) { $('vehMessage').textContent = 'Vehicle not found.'; return; }
    Object.assign(savedVehicle, fields);
    if (savedVehicle.id === settings.selectedVehicleId && isChargeableVehicle(savedVehicle)) syncLegacyFromVehicle(savedVehicle);
    if (savedVehicle.id === settings.selectedVehicleId && !isChargeableVehicle(savedVehicle)) {
      const otherEv = settings.vehicles.find((x) => x.id !== savedVehicle.id && isChargeableVehicle(x));
      if (otherEv) { settings.selectedVehicleId = otherEv.id; formVehicleId = otherEv.id; syncLegacyFromVehicle(otherEv); }
    }
  } else {
    savedVehicle = sanitizeVehicleRecord(Object.assign({ id: 'vehicle-' + Date.now() }, fields));
    settings.vehicles.push(savedVehicle);
    if (isChargeableVehicle(savedVehicle)) {
      settings.selectedVehicleId = savedVehicle.id;
      formVehicleId = savedVehicle.id;
      syncLegacyFromVehicle(savedVehicle);
    }
  }
  if (fields.isDefault) {
    settings.vehicles.forEach((x) => { x.isDefault = x.id === savedVehicle.id; });
  }
  ensureVehicles(settings);
  const savedOk11 = saveAllOrWarn();
  scheduleDriveAutoSync();
  closeVehicleForm();
  try { fillSettings(); } catch (e2) {}
  renderAll();
  $('vehicleListMessage').textContent = !savedOk11 ? SAVE_FAIL_MSG : 'Vehicle saved: ' + savedVehicle.name + ' · ' +
    (isChargeableVehicle(savedVehicle) ? fmtNum(Number(savedVehicle.batteryKwh)) + ' kWh' : fuelLabel(savedVehicle.fuel)) +
    '. Already-saved sessions keep their original numbers.';
});

// ---- My Garage (v3.30): vehicle records & document details ----
function fuelLabel(fuel) {
  return { electric: 'Electric', petrol: 'Petrol', diesel: 'Diesel', cng: 'CNG', hybrid: 'Hybrid' }[fuel] || 'Electric';
}
function garageRecordsFor(vehicleId) {
  return (settings.garageRecords || []).filter((r) => r.vehicleId === vehicleId)
    .slice().sort((a, b) => b.date.localeCompare(a.date));
}
function garageDocumentsFor(vehicleId) {
  return (settings.garageDocuments || []).filter((d) => d.vehicleId === vehicleId)
    .slice().sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'));
}
function dueBadge(dateStr) {
  if (!dateStr || !isValidDateStr(dateStr)) return '';
  const today = localDateStr(new Date());
  const days = Math.round((Date.parse(dateStr + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  if (days < 0) return '<span class="badge garage-overdue">Overdue ' + Math.abs(days) + 'd</span>';
  if (days === 0) return '<span class="badge garage-soon">Due today</span>';
  if (days <= 30) return '<span class="badge garage-soon">Due in ' + days + 'd</span>';
  return '<span class="badge garage-ok">OK</span>';
}
function fmtGarageDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return isNaN(d) ? dateStr : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function garageNextDue(vehicleId) {
  // v3.43: consider Vehicle Health fields too, not only records/documents
  // with a next due date (health-only service km / insurance expiry used
  // to show a contradictory 'No upcoming due date yet' below the card).
  const v = getVehicle(vehicleId);
  const dateItems = [], kmItems = [], seen = {};
  const addDate = (type, date, label) => {
    if (!date || !isValidDateStr(date)) return;
    const key = type + '|' + date;
    if (seen[key]) return;
    seen[key] = true;
    dateItems.push({ date: date, label: label });
  };
  const kmLeftText = (dueKm, odo) => {
    if (odo == null) return '';
    const left = Math.round(dueKm - odo);
    return left < 0 ? ' (' + Math.abs(left).toLocaleString('en-IN') + ' km overdue)'
      : ' (' + left.toLocaleString('en-IN') + ' km left)';
  };
  garageRecordsFor(vehicleId).forEach((r) => {
    if (r.nextDueDate) addDate(r.type, r.nextDueDate, r.type + ' due ' + fmtGarageDate(r.nextDueDate));
  });
  garageDocumentsFor(vehicleId).forEach((d) => {
    if (d.expiryDate) addDate(d.type, d.expiryDate, d.type + ' expires ' + fmtGarageDate(d.expiryDate));
  });
  if (v) {
    const d = healthDerived(v);
    const odo = healthCurrentOdometer(v);
    addDate('Service', d.nextServiceDate, 'Service due ' + fmtGarageDate(d.nextServiceDate));
    addDate('Insurance', d.insuranceExpiryDate, 'Insurance expires ' + fmtGarageDate(d.insuranceExpiryDate));
    if ((v.fuel || 'electric') !== 'electric') {
      addDate('PUC', d.pucExpiryDate, 'PUC expires ' + fmtGarageDate(d.pucExpiryDate));
    }
    if (d.nextServiceKm != null) {
      kmItems.push('Service due at ' + Number(d.nextServiceKm).toLocaleString('en-IN') + ' km' + kmLeftText(d.nextServiceKm, odo));
    }
    const tyreRecKm = garageRecordsFor(vehicleId)
      .filter((r) => r.type === 'Tyre' && r.nextDueKm != null)
      .map((r) => r.nextDueKm).sort((a, b) => a - b)[0];
    if (tyreRecKm != null) {
      kmItems.push('Tyre rotation due at ' + Number(tyreRecKm).toLocaleString('en-IN') + ' km' + kmLeftText(tyreRecKm, odo));
    } else if (d.tyreRotationLastKm != null) {
      const dueKm = d.tyreRotationLastKm + (d.tyreRotationIntervalKm || 10000);
      kmItems.push('Tyre rotation due at ' + Number(dueKm).toLocaleString('en-IN') + ' km' + kmLeftText(dueKm, odo));
    }
  }
  dateItems.sort((a, b) => a.date.localeCompare(b.date));
  const parts = [];
  if (dateItems.length) parts.push(dateItems[0].label);
  kmItems.forEach((k) => parts.push(k));
  if (!parts.length) return '';
  return '⏰ ' + parts.join(' · ');
}

// ---- v3.42 Vehicle Health Card (Seenu-approved design, existing UI) ----
// Data: editable vehicle health fields, falling back to existing Garage
// records/documents so old data already entered is used, never overwritten.
function healthDaysUntil(dateStr) {
  if (!dateStr || !isValidDateStr(dateStr)) return null;
  const today = localDateStr(new Date());
  return Math.round((Date.parse(dateStr + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
}
function healthCurrentOdometer(v) {
  if (!v) return null;
  let latest = null;
  try { const st = latestVehicleState(v.id); if (st && st.odo != null && st.odo !== '' && isFinite(Number(st.odo))) latest = Number(st.odo); } catch (e) {}
  const own = v.odometerKm != null && isFinite(Number(v.odometerKm)) ? Number(v.odometerKm) : null;
  if (latest == null) return own;
  if (own == null) return latest;
  return Math.max(latest, own); // odometer only moves forward
}
function healthDerived(v) {
  const records = garageRecordsFor(v.id);
  const docs = garageDocumentsFor(v.id);
  const svc = records.find((r) => r.type === 'Service' && (r.nextDueKm != null || r.nextDueDate));
  const insDoc = docs.find((d) => d.type === 'Insurance' && d.expiryDate);
  const insRec = records.find((r) => r.type === 'Insurance' && r.nextDueDate);
  const pucDoc = docs.find((d) => d.type === 'PUC' && d.expiryDate);
  const pucRec = records.find((r) => r.type === 'PUC' && r.nextDueDate);
  const tyre = records.find((r) => r.type === 'Tyre');
  return {
    nextServiceKm: v.nextServiceKm != null ? v.nextServiceKm : (svc ? svc.nextDueKm : null),
    nextServiceDate: v.nextServiceDate || (svc ? svc.nextDueDate : '') || '',
    insuranceExpiryDate: v.insuranceExpiryDate || (insDoc ? insDoc.expiryDate : '') || (insRec ? insRec.nextDueDate : '') || '',
    pucExpiryDate: (pucDoc ? pucDoc.expiryDate : '') || (pucRec ? pucRec.nextDueDate : '') || '',
    tyreRotationLastKm: v.tyreRotationLastKm != null ? v.tyreRotationLastKm : (tyre ? tyre.odometerKm : null),
    tyreRotationLastDate: v.tyreRotationLastDate || (tyre ? tyre.date : '') || '',
    tyreRotationIntervalKm: v.tyreRotationIntervalKm != null ? v.tyreRotationIntervalKm : 10000
  };
}
function vehicleHealth(v) {
  const d = healthDerived(v);
  const odo = healthCurrentOdometer(v);
  const items = [];
  const dateStatus = (days) => days == null ? 'nodata' : (days < 0 ? 'overdue' : (days <= 30 ? 'soon' : 'ok'));
  const worse = (a, b) => {
    const rank = { overdue: 3, soon: 2, ok: 1, nodata: 0, na: 0 };
    return (rank[a] || 0) >= (rank[b] || 0) ? a : b;
  };
  // Service (km and/or date, worst wins)
  {
    let status = 'nodata', badge = 'Add details', sub = 'Add next service km or date';
    const bits = [];
    if (d.nextServiceKm != null) {
      bits.push('Due ' + Number(d.nextServiceKm).toLocaleString('en-IN') + ' km');
      if (odo != null) {
        const left = Math.round(d.nextServiceKm - odo);
        badge = left < 0 ? Math.abs(left).toLocaleString('en-IN') + ' km overdue' : left.toLocaleString('en-IN') + ' km left';
        status = worse(status, left < 0 ? 'overdue' : (left <= 1000 ? 'soon' : 'ok'));
      } else badge = 'Due ' + Number(d.nextServiceKm).toLocaleString('en-IN') + ' km';
    }
    if (d.nextServiceDate) {
      const days = healthDaysUntil(d.nextServiceDate);
      bits.push('Due ' + fmtGarageDate(d.nextServiceDate));
      status = worse(status, dateStatus(days));
      if (d.nextServiceKm == null || odo == null) {
        badge = days < 0 ? 'Overdue ' + Math.abs(days) + 'd' : (days === 0 ? 'Due today' : days + ' days left');
      }
    }
    if (bits.length) sub = bits.join(' · ');
    items.push({ key: 'service', icon: '🔧', title: 'Service', sub: sub, badge: badge, status: status });
  }
  // Insurance
  {
    const days = healthDaysUntil(d.insuranceExpiryDate);
    items.push({ key: 'insurance', icon: '🛡️', title: 'Insurance',
      sub: d.insuranceExpiryDate ? 'Expires ' + fmtGarageDate(d.insuranceExpiryDate) : 'Add insurance expiry date',
      badge: days == null ? 'Add details' : (days < 0 ? 'Expired ' + Math.abs(days) + 'd ago' : (days === 0 ? 'Expires today' : (days <= 30 ? days + ' days left' : 'OK'))),
      status: dateStatus(days) });
  }
  // PUC: NA for pure EV (Seenu-approved), real expiry for other fuels
  if ((v.fuel || 'electric') === 'electric') {
    items.push({ key: 'puc', icon: '🌿', title: 'PUC', sub: 'Not required for EV', badge: 'NA', status: 'na' });
  } else {
    const days = healthDaysUntil(d.pucExpiryDate);
    items.push({ key: 'puc', icon: '🌿', title: 'PUC',
      sub: d.pucExpiryDate ? 'Expires ' + fmtGarageDate(d.pucExpiryDate) : 'Add PUC expiry in Documents',
      badge: days == null ? 'Add details' : (days < 0 ? 'Expired ' + Math.abs(days) + 'd ago' : (days <= 30 ? days + ' days left' : 'OK')),
      status: dateStatus(days) });
  }
  // Battery trend from trips (km per 1%)
  if (isChargeableVehicle(v)) {
    let km = 0, pct = 0, count = 0;
    (settings.trips || []).filter((t) => t.vehicleId === v.id).forEach((t) => {
      try { const c = tripCalc(t); if (c.distanceKm > 0 && c.batteryUsedPct > 0) { km += c.distanceKm; pct += c.batteryUsedPct; count++; } } catch (e) {}
    });
    const kmPer = pct > 0 ? Math.round(km / pct * 10) / 10 : null;
    items.push({ key: 'battery', icon: '🔋', title: 'Battery trend',
      sub: kmPer != null ? kmPer + ' km per 1% · ' + count + ' trip' + (count === 1 ? '' : 's') : 'Add a trip to see km per 1%',
      badge: kmPer != null ? 'Stable' : 'No data', status: kmPer != null ? 'ok' : 'nodata' });
  }
  // Tyre rotation
  {
    let status = 'nodata', badge = 'Add details', sub = 'Add last rotation km or date';
    const interval = d.tyreRotationIntervalKm || 10000;
    if (d.tyreRotationLastKm != null && odo != null) {
      const dueKm = d.tyreRotationLastKm + interval;
      const left = Math.round(dueKm - odo);
      sub = 'Last at ' + Number(d.tyreRotationLastKm).toLocaleString('en-IN') + ' km · every ' + Number(interval).toLocaleString('en-IN') + ' km';
      badge = left < 0 ? 'Check now' : (left <= 1000 ? 'Check soon' : left.toLocaleString('en-IN') + ' km left');
      status = left < 0 ? 'overdue' : (left <= 1000 ? 'soon' : 'ok');
    } else if (d.tyreRotationLastDate) {
      const days = healthDaysUntil(d.tyreRotationLastDate);
      const age = days == null ? null : -days;
      sub = 'Last ' + fmtGarageDate(d.tyreRotationLastDate);
      badge = age != null && age >= 180 ? 'Check soon' : 'OK';
      status = age != null && age >= 180 ? 'soon' : 'ok';
    } else if (d.tyreRotationLastKm != null) {
      sub = 'Last at ' + Number(d.tyreRotationLastKm).toLocaleString('en-IN') + ' km';
      badge = 'Add odometer';
    }
    items.push({ key: 'tyre', icon: '🛞', title: 'Tyre rotation', sub: sub, badge: badge, status: status });
  }
  const scored = items.filter((i) => ['ok', 'soon', 'overdue'].includes(i.status));
  const score = scored.length
    ? Math.round(scored.reduce((a, i) => a + (i.status === 'ok' ? 100 : (i.status === 'soon' ? 60 : 0)), 0) / scored.length)
    : null;
  const alerts = items.filter((i) => i.status === 'soon' || i.status === 'overdue');
  return { items: items, score: score, alerts: alerts, odometerKm: odo, derived: d };
}
function healthBadgeClass(status) {
  return status === 'overdue' ? 'badge garage-overdue'
    : status === 'soon' ? 'badge garage-soon'
    : status === 'na' || status === 'nodata' ? 'badge health-na' : 'badge garage-ok';
}
function vehicleHealthCardHtml(v) {
  const h = vehicleHealth(v);
  const d = h.derived;
  const label = h.score == null ? 'Add details'
    : h.alerts.some((i) => i.status === 'overdue') ? 'Needs attention'
    : h.alerts.length ? 'Good, ' + h.alerts.length + ' item' + (h.alerts.length === 1 ? '' : 's') + ' due soon' : 'Good';
  const val = (x) => x != null && x !== '' ? esc(String(x)) : '';
  return '<div class="health-card" id="vehicleHealthCard">' +
    '<h3>🩺 Vehicle Health</h3>' +
    '<p class="hint">' + esc(vehicleIcon(v.type) + ' ' + v.name) +
      (h.odometerKm != null ? ' · ' + Number(h.odometerKm).toLocaleString('en-IN') + ' km' : '') + '</p>' +
    '<div class="health-hero"><div><span class="health-hero-label">OVERALL HEALTH</span>' +
      '<strong>' + esc(label) + '</strong></div>' +
      '<div class="health-score">' + (h.score == null ? '—' : h.score + '%') + '</div></div>' +
    h.items.map((i) =>
      '<div class="health-row health-' + i.status + '"><div class="vehicle-info">' +
      '<strong>' + i.icon + ' ' + esc(i.title) + '</strong>' +
      '<small>' + esc(i.sub) + '</small></div>' +
      '<span class="' + healthBadgeClass(i.status) + '">' + esc(i.badge) + '</span></div>').join('') +
    '<button type="button" id="healthUpdateBtn" class="gold-btn">Update Health Details</button>' +
    '<form id="healthForm" class="hidden">' +
      '<h3>Update Health Details</h3>' +
      '<p class="hint">Current odometer is auto-filled from your last trip or charging entry. You can correct it.</p>' +
      '<label>Current odometer (km, optional)<input type="number" id="healthOdometerKm" min="0" step="1" inputmode="numeric" value="' + val(h.odometerKm) + '"></label>' +
      '<div class="grid2">' +
        '<label>Next service (km)<input type="number" id="healthNextServiceKm" min="0" step="1" inputmode="numeric" placeholder="e.g. 22500" value="' + val(d.nextServiceKm) + '"></label>' +
        '<label>Next service date<input type="date" id="healthNextServiceDate" value="' + val(d.nextServiceDate) + '"></label>' +
      '</div>' +
      '<label>Insurance expiry date<input type="date" id="healthInsuranceExpiry" value="' + val(d.insuranceExpiryDate) + '"></label>' +
      '<div class="grid2">' +
        '<label>Tyre rotation last (km)<input type="number" id="healthTyreLastKm" min="0" step="1" inputmode="numeric" value="' + val(d.tyreRotationLastKm) + '"></label>' +
        '<label>Tyre rotation last date<input type="date" id="healthTyreLastDate" value="' + val(d.tyreRotationLastDate) + '"></label>' +
      '</div>' +
      '<label>Tyre rotation every (km)<input type="number" id="healthTyreIntervalKm" min="1" step="1" inputmode="numeric" value="' + val(d.tyreRotationIntervalKm || 10000) + '"></label>' +
      '<div class="actions"><button type="submit" class="primary" id="healthSaveBtn">Save Health Details</button>' +
      '<button type="button" id="healthCancelBtn" class="secondary">Cancel</button></div>' +
      '<p id="healthMessage" class="message" role="status"></p>' +
    '</form></div>';
}
function bindVehicleHealthCard(v) {
  const btn = $('healthUpdateBtn'), form = $('healthForm');
  if (!btn || !form) return;
  btn.addEventListener('click', () => {
    form.classList.toggle('hidden');
    if (!form.classList.contains('hidden')) {
      try { form.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
  });
  const cancel = $('healthCancelBtn');
  if (cancel) cancel.addEventListener('click', () => form.classList.add('hidden'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const numOrNull = (id) => { const el = $(id); return !el || el.value === '' ? null : Number(el.value); };
    const odo = numOrNull('healthOdometerKm');
    const svcKm = numOrNull('healthNextServiceKm');
    const tyreKm = numOrNull('healthTyreLastKm');
    const interval = numOrNull('healthTyreIntervalKm');
    const bad = [odo, svcKm, tyreKm].some((x) => x != null && (!isFinite(x) || x < 0)) ||
      (interval != null && (!isFinite(interval) || interval <= 0));
    if (bad) { $('healthMessage').textContent = 'Please enter valid km values (0 or more).'; return; }
    const target = getVehicle(v.id);
    if (!target) { $('healthMessage').textContent = 'Vehicle not found.'; return; }
    if (odo != null) target.odometerKm = odo;
    target.nextServiceKm = svcKm;
    target.nextServiceDate = $('healthNextServiceDate').value || '';
    target.insuranceExpiryDate = $('healthInsuranceExpiry').value || '';
    target.tyreRotationLastKm = tyreKm;
    target.tyreRotationLastDate = $('healthTyreLastDate').value || '';
    target.tyreRotationIntervalKm = interval;
    const ok = saveAllOrWarn(); scheduleDriveAutoSync();
    renderAll();
    const msg = $('garageMessage');
    if (msg) msg.textContent = ok ? 'Vehicle health details saved.' : SAVE_FAIL_MSG;
  });
}

// ---- v3.44 Service Booking Helper (point 6, no car hardware) ----
// User-saved service centre details only; no personal defaults hardcoded.
function svcPhoneDigits(x) { return String(x || '').replace(/[^\d]/g, ''); }
function svcTelHref(x) {
  const raw = String(x || '').trim();
  const d = svcPhoneDigits(raw);
  return d ? 'tel:' + (raw.startsWith('+') ? '+' : '') + d : '';
}
function svcWhatsappHref(v) {
  let d = svcPhoneDigits(v.serviceCentreWhatsapp || v.serviceCentrePhone || '');
  if (d.length === 10) d = '91' + d; // Indian mobile without country code
  if (!d) return '';
  const derv = healthDerived(v);
  const odo = healthCurrentOdometer(v);
  const lines = ['Hello, I would like to book a vehicle service.',
    'Vehicle: ' + v.name + (v.plate ? ' (' + v.plate + ')' : '')];
  if (odo != null) lines.push('Odometer: ' + Number(odo).toLocaleString('en-IN') + ' km');
  if (derv.nextServiceKm != null) lines.push('Service due at: ' + Number(derv.nextServiceKm).toLocaleString('en-IN') + ' km');
  if (derv.nextServiceDate) lines.push('Service due date: ' + fmtGarageDate(derv.nextServiceDate));
  if (v.servicePreferredDate) lines.push('Preferred date: ' + fmtGarageDate(v.servicePreferredDate));
  lines.push('Please confirm an appointment. Thank you.');
  return 'https://wa.me/' + d + '?text=' + encodeURIComponent(lines.join('\n'));
}
function svcMapHref(v) {
  if (v.serviceCentreMapLink) return v.serviceCentreMapLink;
  const q = (v.serviceCentreName || (v.brand ? v.brand + ' service centre' : 'vehicle service centre')).trim();
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
}
function svcIcsText(v) {
  const derv = healthDerived(v);
  const odo = healthCurrentOdometer(v);
  const ymd = String(v.servicePreferredDate || '').replace(/-/g, '');
  const escIcs = (x) => String(x || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const desc = ['Vehicle: ' + v.name + (v.plate ? ' (' + v.plate + ')' : ''),
    v.serviceCentreName ? 'Service centre: ' + v.serviceCentreName : '',
    (v.serviceCentrePhone || v.serviceCentreWhatsapp) ? 'Phone: ' + (v.serviceCentrePhone || v.serviceCentreWhatsapp) : '',
    odo != null ? 'Odometer: ' + Number(odo).toLocaleString('en-IN') + ' km' : '',
    derv.nextServiceKm != null ? 'Service due at: ' + Number(derv.nextServiceKm).toLocaleString('en-IN') + ' km' : ''
  ].filter(Boolean).join('\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EV Charging Log//Service Booking//EN',
    'BEGIN:VEVENT', 'UID:service-' + v.id + '-' + ymd + '@evcharginglog',
    'DTSTAMP:' + stamp, 'DTSTART:' + ymd + 'T090000', 'DTEND:' + ymd + 'T100000',
    'SUMMARY:' + escIcs('Vehicle service — ' + v.name),
    'DESCRIPTION:' + escIcs(desc),
    (v.serviceCentreAddress || v.serviceCentreName) ? 'LOCATION:' + escIcs([v.serviceCentreName, v.serviceCentreAddress].filter(Boolean).join(', ')) : '',
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY',
    'DESCRIPTION:' + escIcs('Reminder: vehicle service tomorrow — ' + v.name),
    'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
}
function serviceBookingCardHtml(v) {
  const derv = healthDerived(v);
  const odo = healthCurrentOdometer(v);
  const hasCentre = !!(v.serviceCentreName || v.serviceCentrePhone || v.serviceCentreWhatsapp || v.serviceCentreMapLink || v.serviceCentreAddress);
  const dueBits = [];
  if (derv.nextServiceKm != null) {
    let t = 'Service due ' + Number(derv.nextServiceKm).toLocaleString('en-IN') + ' km';
    if (odo != null) {
      const left = Math.round(derv.nextServiceKm - odo);
      t += left < 0 ? ' · ' + Math.abs(left).toLocaleString('en-IN') + ' km overdue'
        : ' · ' + left.toLocaleString('en-IN') + ' km left';
    }
    dueBits.push(t);
  }
  if (derv.nextServiceDate) dueBits.push('Due ' + fmtGarageDate(derv.nextServiceDate));
  const val = (x) => x ? esc(String(x)) : '';
  const tel = svcTelHref(v.serviceCentrePhone || v.serviceCentreWhatsapp);
  const wa = svcWhatsappHref(v);
  return '<div class="health-card service-card" id="serviceBookingCard">' +
    '<h3>🔧 Service Booking Helper</h3>' +
    (dueBits.length ? '<p class="service-due">' + esc(dueBits.join(' · ')) + '</p>'
      : '<p class="hint">Add next service km/date in Vehicle Health above.</p>') +
    (odo != null ? '<p class="hint">Current: ' + Number(odo).toLocaleString('en-IN') + ' km</p>' : '') +
    (hasCentre
      ? '<p class="service-centre"><strong>' + esc(v.serviceCentreName || 'Service centre') + '</strong>' +
        ((v.serviceCentrePhone || v.serviceCentreWhatsapp) ? '<br>📞 ' + esc(v.serviceCentrePhone || v.serviceCentreWhatsapp) : '') +
        (v.serviceCentreAddress ? '<br>📍 ' + esc(v.serviceCentreAddress) : '') +
        (v.servicePreferredDate ? '<br>Preferred date: ' + esc(fmtGarageDate(v.servicePreferredDate)) : '<br>Preferred date: choose below') + '</p>'
      : '<p class="hint">No service centre saved yet. Add it once — then call, WhatsApp, map and calendar are one tap.</p>') +
    '<div class="service-actions">' +
      (tel ? '<a class="primary service-action" id="svcCallBtn" href="' + esc(tel) + '">📞 Call Centre</a>'
           : '<button type="button" class="primary service-action" id="svcCallBtn">📞 Call Centre</button>') +
      (wa ? '<a class="secondary service-action" id="svcWhatsappBtn" href="' + esc(wa) + '" target="_blank" rel="noopener">💬 WhatsApp</a>'
          : '<button type="button" class="secondary service-action" id="svcWhatsappBtn">💬 WhatsApp</button>') +
      '<a class="secondary service-action" id="svcMapBtn" href="' + esc(svcMapHref(v)) + '" target="_blank" rel="noopener">📍 Open Map</a>' +
      '<button type="button" class="secondary service-action" id="svcCalendarBtn">📅 Add to Phone Calendar</button>' +
    '</div>' +
    '<p class="hint">WhatsApp message is auto-filled with vehicle, odometer and service due. You confirm the booking with the centre.</p>' +
    '<div class="actions"><button type="button" id="svcEditBtn" class="gold-btn">' +
      (hasCentre ? 'Edit Service Centre' : 'Add Service Centre') + '</button></div>' +
    '<form id="svcForm" class="hidden"><h3>' + (hasCentre ? 'Edit Service Centre' : 'Add Service Centre') + '</h3>' +
      '<p class="svc-section">1. Phone number</p>' +
      '<div class="service-actions">' +
        '<button type="button" class="primary service-action" id="svcFromContactsBtn">📇 From Contacts</button>' +
        '<button type="button" class="secondary service-action" id="svcManualPhoneBtn">⌨️ Enter Manually</button>' +
      '</div>' +
      '<p class="hint">Save the number in your phone Contacts first, then choose it here — or enter manually below.</p>' +
      '<label>Service centre name<input type="text" id="svcName" maxlength="120" placeholder="e.g. Tata Motors service centre" value="' + val(v.serviceCentreName) + '"></label>' +
      '<div class="grid2">' +
        '<label>Phone<input type="tel" id="svcPhone" inputmode="tel" autocomplete="tel" placeholder="+91 ..." value="' + val(v.serviceCentrePhone) + '"></label>' +
        '<label>WhatsApp (optional)<input type="tel" id="svcWhatsapp" inputmode="tel" placeholder="Same as phone if blank" value="' + val(v.serviceCentreWhatsapp) + '"></label>' +
      '</div>' +
      '<p class="svc-section">2. Service centre location</p>' +
      '<div class="service-actions">' +
        '<button type="button" class="gold-btn service-action" id="svcSearchMapBtn">📍 Search on Map</button>' +
        '<button type="button" class="secondary service-action" id="svcManualLocationBtn">⌨️ Enter Manually</button>' +
      '</div>' +
      '<p class="hint">Search the exact service centre name above, then tap a result — address and map link fill automatically. Or enter manually below.</p>' +
      '<div id="svcMapResults" class="svc-map-results"></div>' +
      '<label>Address (optional)<input type="text" id="svcAddress" maxlength="300" placeholder="Service centre address" value="' + val(v.serviceCentreAddress) + '"></label>' +
      '<label>Map link (optional, https://)<input type="url" id="svcMapLink" inputmode="url" placeholder="Paste Google Maps link" value="' + val(v.serviceCentreMapLink) + '"></label>' +
      '<label>Preferred service date<input type="date" id="svcPreferredDate" value="' + val(v.servicePreferredDate) + '"></label>' +
      '<div class="actions"><button type="submit" class="primary" id="svcSaveBtn">Save Service Centre</button>' +
      '<button type="button" id="svcCancelBtn" class="secondary">Cancel</button></div>' +
      '<p id="svcMessage" class="message" role="status"></p></form>' +
    '<button type="button" id="svcDoneBtn" class="ghost-btn">✅ Service Done — Add Record / Update Next Service</button>' +
    '<p id="svcCardMessage" class="message" role="status"></p></div>';
}
function bindServiceBookingCard(v) {
  const form = $('svcForm');
  if (!form) return;
  const openForm = (msg) => {
    form.classList.remove('hidden');
    if (msg) $('svcMessage').textContent = msg;
    try { form.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  };
  const edit = $('svcEditBtn');
  if (edit) edit.addEventListener('click', () => form.classList.contains('hidden') ? openForm('') : form.classList.add('hidden'));
  const cancel = $('svcCancelBtn');
  if (cancel) cancel.addEventListener('click', () => form.classList.add('hidden'));
  const call = $('svcCallBtn');
  if (call && call.tagName === 'BUTTON') call.addEventListener('click', () => openForm('Add the service centre phone number first, then tap Call Centre.'));
  const wa = $('svcWhatsappBtn');
  if (wa && wa.tagName === 'BUTTON') wa.addEventListener('click', () => openForm('Add the service centre WhatsApp or phone number first.'));
  const cal = $('svcCalendarBtn');
  if (cal) cal.addEventListener('click', () => {
    const target = getVehicle(v.id);
    if (!target || !target.servicePreferredDate || !isValidDateStr(target.servicePreferredDate)) {
      openForm('Choose your preferred service date first, save, then tap Add to Phone Calendar.');
      return;
    }
    try {
      const blob = new Blob([svcIcsText(target)], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'vehicle-service-' + target.servicePreferredDate + '.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 4000);
      $('svcCardMessage').textContent = 'Calendar file ready — open it and tap Add. Reminder is set for 1 day before.';
    } catch (e) {
      $('svcCardMessage').textContent = 'Could not create the calendar file on this browser.';
    }
  });
  const done = $('svcDoneBtn');
  if (done) done.addEventListener('click', () => {
    garageTab = 'records'; renderGarage();
    openGarageRecordForm(null);
    $('grType').value = 'Service';
    $('grDate').value = localDateStr(new Date());
    const odo = healthCurrentOdometer(v);
    if (odo != null) $('grOdometerKm').value = odo;
    if (v.serviceCentreName && !$('grNotes').value) $('grNotes').value = 'Service at ' + v.serviceCentreName;
    $('grMessage').textContent = 'Enter service cost and next due km/date below — next service in Vehicle Health updates when you save.';
  });
  const fromContacts = $('svcFromContactsBtn');
  if (fromContacts) fromContacts.addEventListener('click', async () => {
    const msgEl = $('svcMessage');
    if (!navigator.contacts || typeof navigator.contacts.select !== 'function') {
      msgEl.textContent = 'Contact picker is not available in this browser. Please enter manually, or use Android app.';
      try { $('svcName').focus(); } catch (e) {}
      return;
    }
    try {
      const picked = await navigator.contacts.select(['name', 'tel'], { multiple: false });
      if (!picked || !picked.length) { msgEl.textContent = 'No contact chosen. You can enter manually below.'; return; }
      const c = picked[0] || {};
      const nm = Array.isArray(c.name) ? c.name[0] : c.name;
      const tel = Array.isArray(c.tel) ? c.tel[0] : c.tel;
      if (nm) $('svcName').value = String(nm).slice(0, 120);
      if (tel) $('svcPhone').value = String(tel).slice(0, 24);
      msgEl.textContent = 'Contact added. Please check name and number, then Save.';
    } catch (e) {
      msgEl.textContent = 'Contact picker is not available in this browser. Please enter manually, or use Android app.';
      try { $('svcName').focus(); } catch (err) {}
    }
  });
  const manualPhone = $('svcManualPhoneBtn');
  if (manualPhone) manualPhone.addEventListener('click', () => {
    $('svcMessage').textContent = 'Enter service centre name and phone number manually below.';
    try { $('svcName').focus(); } catch (e) {}
  });
  const manualLoc = $('svcManualLocationBtn');
  if (manualLoc) manualLoc.addEventListener('click', () => {
    $('svcMessage').textContent = 'Enter address manually below, or paste a map link.';
    try { $('svcAddress').focus(); } catch (e) {}
  });
  const searchMap = $('svcSearchMapBtn');
  if (searchMap) searchMap.addEventListener('click', async () => {
    const q = $('svcName').value.trim();
    const box = $('svcMapResults');
    if (!q) { $('svcMessage').textContent = 'Type the exact service centre name first, then tap Search on Map.'; try { $('svcName').focus(); } catch (e) {} return; }
    box.innerHTML = '<p class="hint">Searching map…</p>';
    try {
      const res = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q=' + encodeURIComponent(q));
      if (!res.ok) throw new Error('search failed');
      const data = await res.json();
      if (!Array.isArray(data) || !data.length) { box.innerHTML = '<p class="hint">No map result found. Please enter address manually below.</p>'; return; }
      box.innerHTML = data.map((r, i) => '<button type="button" class="secondary svc-map-result" data-idx="' + i + '">📍 ' + esc(String(r.display_name || q).slice(0, 220)) + '</button>').join('');
      box.querySelectorAll('.svc-map-result').forEach((btn) => btn.addEventListener('click', () => {
        const r = data[Number(btn.getAttribute('data-idx'))] || {};
        $('svcAddress').value = String(r.display_name || '').slice(0, 300);
        if (r.lat && r.lon) $('svcMapLink').value = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(r.lat + ',' + r.lon);
        $('svcMessage').textContent = 'Location added from map. Please check, then Save.';
      }));
    } catch (e) {
      box.innerHTML = '<p class="hint">Map search could not be completed. Please enter address manually below.</p>';
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('svcName').value.trim();
    const phone = $('svcPhone').value.trim();
    const whatsapp = $('svcWhatsapp').value.trim();
    const mapLink = $('svcMapLink').value.trim();
    const address = $('svcAddress') ? $('svcAddress').value.trim() : '';
    const pref = $('svcPreferredDate').value || '';
    const badPhone = (x) => x && (svcPhoneDigits(x).length < 7 || svcPhoneDigits(x).length > 15 || !/^\+?[\d\s()-]+$/.test(x));
    if (!name && !phone && !whatsapp) { $('svcMessage').textContent = 'Enter at least the service centre name or phone number.'; return; }
    if (badPhone(phone) || badPhone(whatsapp)) { $('svcMessage').textContent = 'Please enter a valid phone / WhatsApp number (7 to 15 digits).'; return; }
    if (mapLink && !/^https:\/\/[^\s]+$/i.test(mapLink)) { $('svcMessage').textContent = 'Map link must start with https:// or leave it blank.'; return; }
    if (pref && !isValidDateStr(pref)) { $('svcMessage').textContent = 'Please choose a valid preferred date.'; return; }
    if (pref && healthDaysUntil(pref) < 0) { $('svcMessage').textContent = 'Preferred date is in the past. Please choose a future date.'; return; }
    const target = getVehicle(v.id);
    if (!target) { $('svcMessage').textContent = 'Vehicle not found.'; return; }
    target.serviceCentreName = name.slice(0, 120);
    target.serviceCentrePhone = phone.slice(0, 24);
    target.serviceCentreWhatsapp = whatsapp.slice(0, 24);
    target.serviceCentreMapLink = mapLink.slice(0, 500);
    target.serviceCentreAddress = address.slice(0, 300);
    target.servicePreferredDate = pref;
    const ok = saveAllOrWarn(); scheduleDriveAutoSync();
    renderAll();
    const msg = $('garageMessage');
    if (msg) msg.textContent = ok ? 'Service centre saved.' : SAVE_FAIL_MSG;
  });
}

function renderVehicleHealthAlert() {
  const el = $('homeHealthAlert');
  if (!el) return;
  ensureVehicles(settings);
  const v = selectedVehicle();
  if (!v) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  const h = vehicleHealth(v);
  if (!h.alerts.length) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  const worst = h.alerts.some((i) => i.status === 'overdue');
  el.classList.remove('hidden');
  el.innerHTML = '<div class="health-alert-row"><div class="vehicle-info">' +
    '<strong>' + (worst ? '🔴' : '🟡') + ' Vehicle Health — ' + esc(v.name) + '</strong>' +
    '<small>' + h.alerts.map((i) => esc(i.title + ': ' + i.badge)).join(' · ') + '</small></div>' +
    '<button type="button" id="homeHealthOpenBtn" class="secondary small">View</button></div>';
  const btn = $('homeHealthOpenBtn');
  if (btn) btn.addEventListener('click', () => { showScreen('garage'); openGarageVehicle(v.id); });
}

function openGarageVehicle(id) {
  garageVehicleId = id;
  garageTab = 'overview';
  renderGarage();
  const el = $('garageDetail');
  if (el) try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
}
function renderGarage() {
  const detail = $('garageDetail');
  if (!detail) return;
  ensureVehicles(settings);
  const v = garageVehicleId ? getVehicle(garageVehicleId) : null;
  if (!v) { detail.classList.add('hidden'); return; }
  detail.classList.remove('hidden');
  $('garageDetailTitle').textContent = vehicleIcon(v.type) + ' ' + v.name;
  $('garageDetailMeta').textContent = [(VEHICLE_LABELS[v.type] || v.type), fuelLabel(v.fuel),
    v.plate || '', v.odometerKm != null ? fmtNum(v.odometerKm) + ' km' : '',
    isChargeableVehicle(v) && v.batteryKwh ? fmtNum(Number(v.batteryKwh)) + ' kWh battery' :
      (v.tankLitres ? fmtNum(v.tankLitres) + ' L tank' : ''),
    v.purchaseDate ? 'Bought ' + fmtGarageDate(v.purchaseDate) : '',
    v.isDefault ? '⭐ Default vehicle' : ''].filter(Boolean).join(' · ');
  document.querySelectorAll('[data-garage-tab]').forEach((b) =>
    b.classList.toggle('active', b.getAttribute('data-garage-tab') === garageTab));
  $('garageOverview').classList.toggle('hidden', garageTab !== 'overview');
  $('garageRecords').classList.toggle('hidden', garageTab !== 'records');
  $('garageDocuments').classList.toggle('hidden', garageTab !== 'documents');
  const records = garageRecordsFor(v.id);
  const docs = garageDocumentsFor(v.id);
  const total = records.reduce((a, r) => a + (Number(r.cost) || 0), 0);
  const due = garageNextDue(v.id);
  $('garageOverview').innerHTML =
    '<div class="stats garage-stats">' +
    '<div><span>Records</span><strong>' + records.length + '</strong></div>' +
    '<div><span>Total record expense</span><strong>' + fmtMoney(total) + '</strong></div>' +
    '<div><span>Documents</span><strong>' + docs.length + '</strong></div>' +
    '<div><span>Charging sessions</span><strong>' +
      sessions.filter((s) => (s.vehicleId || settings.selectedVehicleId) === v.id).length + '</strong></div>' +
    '</div>' + vehicleHealthCardHtml(v) + serviceBookingCardHtml(v) + (due ? '<p class="message">' + esc(due) + '</p>' :
      '<p class="hint">No upcoming due yet. Add Service or Insurance details in Vehicle Health above, or in Records.</p>');
  bindVehicleHealthCard(v);
  bindServiceBookingCard(v);
  $('garageRecordsTotal').innerHTML = '<strong>Total expense: ' + fmtMoney(total) + '</strong>' +
    '<small> · ' + records.length + ' record' + (records.length === 1 ? '' : 's') + '</small>';
  $('garageRecordList').innerHTML = records.length ? records.map((r) =>
    '<div class="vehicle-card garage-item"><div class="vehicle-info">' +
    '<strong>' + esc(r.type) + '</strong> ' + dueBadge(r.nextDueDate) +
    '<small>' + esc(fmtGarageDate(r.date)) +
    (r.odometerKm != null ? ' · ' + fmtNum(r.odometerKm) + ' km' : '') +
    (r.cost != null ? ' · ' + fmtMoney(r.cost) : '') +
    (r.nextDueDate ? '<br>Next due: ' + esc(fmtGarageDate(r.nextDueDate)) : '') +
    (r.nextDueKm != null ? ' · at ' + fmtNum(r.nextDueKm) + ' km' : '') +
    (r.notes ? '<br>' + esc(r.notes) : '') + '</small></div>' +
    '<div class="vehicle-actions">' +
    '<button type="button" class="secondary small" data-gr-edit="' + esc(r.id) + '">Edit</button>' +
    '<button type="button" class="danger small" data-gr-delete="' + esc(r.id) + '">Delete</button></div></div>').join('')
    : '<p class="hint">No records yet. Add service, insurance, tyre or repair details.</p>';
  $('garageDocumentList').innerHTML = docs.length ? docs.map((d) =>
    '<div class="vehicle-card garage-item"><div class="vehicle-info">' +
    '<strong>📄 ' + esc(d.type) + '</strong> ' + dueBadge(d.expiryDate) +
    '<small>' + (d.expiryDate ? 'Expires ' + esc(fmtGarageDate(d.expiryDate)) : 'No expiry date') +
    (d.notes ? '<br>' + esc(d.notes) : '') +
    (d.link ? '<br><a href="' + esc(d.link) + '" target="_blank" rel="noopener">Open document link</a>' : '') +
    '</small></div><div class="vehicle-actions">' +
    '<button type="button" class="secondary small" data-gd-edit="' + esc(d.id) + '">Edit</button>' +
    '<button type="button" class="danger small" data-gd-delete="' + esc(d.id) + '">Delete</button></div></div>').join('')
    : '<p class="hint">No document details yet. Add RC, Insurance or PUC expiry.</p>';
  detail.querySelectorAll('[data-gr-edit]').forEach((b) =>
    b.addEventListener('click', () => openGarageRecordForm(b.getAttribute('data-gr-edit'))));
  detail.querySelectorAll('[data-gr-delete]').forEach((b) =>
    b.addEventListener('click', () => deleteGarageRecord(b.getAttribute('data-gr-delete'))));
  detail.querySelectorAll('[data-gd-edit]').forEach((b) =>
    b.addEventListener('click', () => openGarageDocumentForm(b.getAttribute('data-gd-edit'))));
  detail.querySelectorAll('[data-gd-delete]').forEach((b) =>
    b.addEventListener('click', () => deleteGarageDocument(b.getAttribute('data-gd-delete'))));
}
function openGarageRecordForm(editId) {
  editingGarageRecordId = editId || null;
  const form = $('garageRecordForm');
  form.classList.remove('hidden');
  $('grMessage').textContent = '';
  const r = editId ? (settings.garageRecords || []).find((x) => x.id === editId) : null;
  $('garageRecordFormTitle').textContent = r ? 'Edit Record' : 'Add Record';
  $('grSaveBtn').textContent = r ? 'Save Record' : 'Add Record';
  const lastRec = r ? null : (settings.garageRecords || [])
    .filter((x) => x.vehicleId === garageVehicleId)
    .slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  $('grType').value = r ? r.type : (lastRec ? lastRec.type : 'Service');
  $('grDate').value = r ? r.date : localDateStr(new Date());
  const knownOdo = r ? null : latestVehicleState(garageVehicleId).odo;
  $('grOdometerKm').value = r && r.odometerKm != null ? r.odometerKm
    : (knownOdo != null && knownOdo !== '' ? knownOdo : '');
  $('grCost').value = r && r.cost != null ? r.cost : '';
  $('grNextDueDate').value = r ? (r.nextDueDate || '') : '';
  $('grNextDueKm').value = r && r.nextDueKm != null ? r.nextDueKm : '';
  $('grNotes').value = r ? (r.notes || '') : '';
  try { form.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
}
function deleteGarageRecord(id) {
  const r = (settings.garageRecords || []).find((x) => x.id === id);
  if (!r || !confirm('Delete this ' + r.type + ' record?')) return;
  settings.garageRecords = settings.garageRecords.filter((x) => x.id !== id);
  const ok = saveAllOrWarn(); scheduleDriveAutoSync(); renderAll();
  $('garageMessage').textContent = ok ? 'Record deleted.' : SAVE_FAIL_MSG;
}
function openGarageDocumentForm(editId) {
  editingGarageDocumentId = editId || null;
  const form = $('garageDocumentForm');
  form.classList.remove('hidden');
  $('gdMessage').textContent = '';
  const d = editId ? (settings.garageDocuments || []).find((x) => x.id === editId) : null;
  $('garageDocumentFormTitle').textContent = d ? 'Edit Document Details' : 'Add Document Details';
  $('gdSaveBtn').textContent = d ? 'Save Document' : 'Add Document';
  if (d) $('gdType').value = d.type;
  else {
    const have = (settings.garageDocuments || [])
      .filter((x) => x.vehicleId === garageVehicleId).map((x) => x.type);
    $('gdType').value = ['RC', 'Insurance', 'PUC', 'Driving Licence']
      .find((x) => !have.includes(x)) || 'Other';
  }
  $('gdExpiryDate').value = d ? (d.expiryDate || '') : '';
  $('gdLink').value = d ? (d.link || '') : '';
  $('gdNotes').value = d ? (d.notes || '') : '';
  try { form.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
}
function deleteGarageDocument(id) {
  const d = (settings.garageDocuments || []).find((x) => x.id === id);
  if (!d || !confirm('Delete this ' + d.type + ' document detail?')) return;
  settings.garageDocuments = settings.garageDocuments.filter((x) => x.id !== id);
  const ok = saveAllOrWarn(); scheduleDriveAutoSync(); renderAll();
  $('garageMessage').textContent = ok ? 'Document detail deleted.' : SAVE_FAIL_MSG;
}
document.querySelectorAll('[data-garage-tab]').forEach((b) =>
  b.addEventListener('click', () => {
    const tab = b.getAttribute('data-garage-tab');
    if (tab === 'trips') { tripPreferredVehicleId = garageVehicleId; showScreen('trips'); return; }
    garageTab = tab; renderGarage();
  }));
if ($('garageBackBtn')) $('garageBackBtn').addEventListener('click', () => {
  garageVehicleId = null; renderGarage(); window.scrollTo({ top: 0 });
});
if ($('garageAddRecordBtn')) $('garageAddRecordBtn').addEventListener('click', () => openGarageRecordForm(null));
if ($('grCancelBtn')) $('grCancelBtn').addEventListener('click', () => $('garageRecordForm').classList.add('hidden'));
if ($('garageRecordForm')) $('garageRecordForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!garageVehicleId || !getVehicle(garageVehicleId)) { $('grMessage').textContent = 'Open a vehicle first.'; return; }
  const numOrNull = (id) => $(id).value === '' ? null : Number($(id).value);
  const rec = sanitizeGarageRecord({ id: editingGarageRecordId || ('garage-record-' + Date.now()),
    vehicleId: garageVehicleId, type: $('grType').value, date: $('grDate').value,
    odometerKm: numOrNull('grOdometerKm'), cost: numOrNull('grCost'),
    nextDueDate: $('grNextDueDate').value || '', nextDueKm: numOrNull('grNextDueKm'),
    notes: $('grNotes').value.trim() });
  if (!rec) { $('grMessage').textContent = 'Please enter a valid record date.'; return; }
  if ((rec.cost != null && rec.cost < 0) || (rec.odometerKm != null && rec.odometerKm < 0)) {
    $('grMessage').textContent = 'Cost and odometer cannot be negative.'; return;
  }
  ensureVehicles(settings);
  if (editingGarageRecordId) {
    settings.garageRecords = settings.garageRecords.map((x) => x.id === rec.id ? rec : x);
  } else settings.garageRecords.push(rec);
  // v3.44: a Service record with next due also updates Vehicle Health.
  if (rec.type === 'Service' && (rec.nextDueKm != null || rec.nextDueDate)) {
    const veh = getVehicle(rec.vehicleId);
    if (veh) {
      if (rec.nextDueKm != null) veh.nextServiceKm = rec.nextDueKm;
      if (rec.nextDueDate) veh.nextServiceDate = rec.nextDueDate;
    }
  }
  const ok = saveAllOrWarn(); scheduleDriveAutoSync();
  $('garageRecordForm').classList.add('hidden');
  editingGarageRecordId = null;
  renderAll();
  $('garageMessage').textContent = ok ? rec.type + ' record saved.' : SAVE_FAIL_MSG;
});
if ($('garageAddDocumentBtn')) $('garageAddDocumentBtn').addEventListener('click', () => openGarageDocumentForm(null));
if ($('gdCancelBtn')) $('gdCancelBtn').addEventListener('click', () => $('garageDocumentForm').classList.add('hidden'));
if ($('garageDocumentForm')) $('garageDocumentForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!garageVehicleId || !getVehicle(garageVehicleId)) { $('gdMessage').textContent = 'Open a vehicle first.'; return; }
  const link = $('gdLink').value.trim();
  if (link && !/^https:\/\/[^\s]+$/i.test(link)) {
    $('gdMessage').textContent = 'Document link must start with https:// or leave it blank.'; return;
  }
  const doc = sanitizeGarageDocument({ id: editingGarageDocumentId || ('garage-doc-' + Date.now()),
    vehicleId: garageVehicleId, type: $('gdType').value,
    expiryDate: $('gdExpiryDate').value || '', link: link, notes: $('gdNotes').value.trim() });
  if (!doc) { $('gdMessage').textContent = 'Could not save document details.'; return; }
  ensureVehicles(settings);
  if (editingGarageDocumentId) {
    settings.garageDocuments = settings.garageDocuments.map((x) => x.id === doc.id ? doc : x);
  } else settings.garageDocuments.push(doc);
  const ok = saveAllOrWarn(); scheduleDriveAutoSync();
  $('garageDocumentForm').classList.add('hidden');
  editingGarageDocumentId = null;
  renderAll();
  $('garageMessage').textContent = ok ? doc.type + ' document details saved.' : SAVE_FAIL_MSG;
});
function syncLocationChips() {
  document.querySelectorAll('[data-location-chip]').forEach((btn) =>
    btn.classList.toggle('active', btn.getAttribute('data-location-chip') === $('location').value));
}
document.querySelectorAll('[data-location-chip]').forEach((btn) =>
  btn.addEventListener('click', () => {
    $('location').value = btn.getAttribute('data-location-chip');
    $('location').dispatchEvent(new Event('change'));
    syncLocationChips();
  }));
$('location').addEventListener('change', syncLocationChips);
syncVehicleChips();
syncLocationChips();

// ---- Trips (v3.31): distance, battery used, estimated cost per km ----
// Premium feature (test build: free to try). Viewing own trips is never
// locked. Cost is ESTIMATED refill cost: battery energy used + charging
// loss, at the home electricity rate. Rate/loss/battery size are snapshotted
// on each trip so later Settings changes do not rewrite old trips.
let editingTripId = null;
let tripPreferredVehicleId = null;
let tripPurpose = '';
let tripType = 'oneway'; // v3.47
let tripLastRouteKm = null;
let tripEndOdoUserEdited = false;
function tripCalc(t) {
  const v = getVehicle(t.vehicleId);
  const batteryKwh = t.batteryKwhSnapshot || (v && v.batteryKwh) || settings.batteryKwh || 45;
  const lossPct = t.chargingLossPct != null ? t.chargingLossPct
    : Number(settings.chargingLossAcPct != null ? settings.chargingLossAcPct : 10);
  const rate = t.rateUsed != null ? t.rateUsed : Number(settings.homeTariff || 0);
  const distanceKm = round2(t.endOdometerKm - t.startOdometerKm);
  const batteryUsedPct = round2(t.startSoc - t.endSoc + (t.chargedDuringPct || 0));
  const batteryUsedKwhExact = batteryUsedPct / 100 * batteryKwh;
  const refillUnitsExact = batteryUsedKwhExact * (1 + lossPct / 100);
  const batteryUsedKwh = round2(batteryUsedKwhExact);
  const refillUnits = round2(refillUnitsExact);
  const estCost = round2(refillUnitsExact * rate);
  return { distanceKm: distanceKm, batteryUsedPct: batteryUsedPct,
    batteryUsedKwh: batteryUsedKwh, refillUnits: refillUnits, estCost: estCost,
    costPerKm: distanceKm > 0 ? round2(estCost / distanceKm) : null,
    kmPerPercent: batteryUsedPct > 0 ? Math.round(distanceKm / batteryUsedPct * 10) / 10 : null,
    shortTrip: distanceKm < 10 || batteryUsedPct < 3,
    rate: rate, lossPct: lossPct, batteryKwh: batteryKwh };
}
function sortedTrips() {
  return (settings.trips || []).slice().sort((a, b) =>
    (b.date + '|' + (b.createdAt || 0)).localeCompare(a.date + '|' + (a.createdAt || 0)));
}
function tripMonthSummary(year, month) {
  const key = monthKey(year, month);
  const list = (settings.trips || []).filter((t) => t.date.slice(0, 7) === key);
  let km = 0, pct = 0, cost = 0;
  list.forEach((t) => { const c = tripCalc(t); km += c.distanceKm; pct += c.batteryUsedPct; cost += c.estCost; });
  return { count: list.length, km: round2(km), pct: round2(pct), cost: round2(cost),
    kmPerPercent: pct > 0 ? Math.round(km / pct * 10) / 10 : null,
    costPerKm: km > 0 ? round2(cost / km) : null };
}
function tripSummaryHtml() {
  const now = new Date();
  const m = tripMonthSummary(now.getFullYear(), now.getMonth());
  return '<div class="trip-summary-card"><strong>' + esc(monthName(now.getFullYear(), now.getMonth())) +
    ' — ' + m.count + ' trip' + (m.count === 1 ? '' : 's') + '</strong>' +
    '<div class="stats">' +
    '<div><span>Distance</span><strong>' + fmtNum(m.km) + ' km</strong></div>' +
    '<div><span>Battery used</span><strong>' + fmtNum(m.pct) + '%</strong></div>' +
    '<div><span>Estimated cost</span><strong>' + fmtMoney(m.cost) + '</strong></div>' +
    '<div><span>Avg km per 1%</span><strong>' + (m.kmPerPercent != null ? m.kmPerPercent + ' km' : '—') + '</strong></div>' +
    '<div><span>Avg cost / km</span><strong>' + (m.costPerKm != null ? fmtMoney(m.costPerKm) + '/km' : '—') + '</strong></div>' +
    '</div><p class="hint">Estimated refill cost including charging loss, at your home rate.</p></div>';
}
// Trip card (v3.35): Seenu-approved wireframe — header + purpose badge,
// 3 stat boxes, grouped details, odometer pills, equal Edit/Delete.
function tripCardHtml(t) {
  const c = tripCalc(t);
  const v = getVehicle(t.vehicleId);
  const route = (t.fromPlace || t.toPlace)
    ? esc(t.fromPlace || '—') + ' → ' + esc(t.toPlace || '—') +
      (t.tripType === 'round' && t.fromPlace ? ' → ' + esc(t.fromPlace) : '') : 'Trip';
  const odo = (n) => Number(n).toLocaleString('en-IN');
  return '<div class="trip-card">' +
    '<div class="trip-card-head"><div class="trip-card-title">' +
      '<strong>🛣️ ' + route + '</strong>' +
      '<small>' + fmtDate(t.date) + (t.purpose ? ' · ' + esc(t.purpose) : '') + '</small>' +
      (v ? '<small>' + esc(v.name) + '</small>' : '') + '</div>' +
      '<div class="trip-badges">' +
      (t.tripType === 'round' ? '<span class="trip-round-badge">🔄 Round trip</span>' : '') +
      (t.purpose ? '<span class="trip-purpose-badge">' + esc(t.purpose) + '</span>' : '') +
      '</div>' +
    '</div>' +
    '<div class="trip-stat-grid">' +
      '<div><span>Distance</span><strong>' + fmtNum(c.distanceKm) + ' km</strong></div>' +
      '<div><span>Battery</span><strong>' + fmtNum(c.batteryUsedPct) + '%</strong></div>' +
      '<div><span>Cost est.</span><strong>' + fmtMoney(c.estCost) + '</strong></div>' +
    '</div>' +
    '<div class="trip-detail-box">' +
      '<div>⚡ <strong>' + (c.kmPerPercent != null ? c.kmPerPercent + ' km per 1%' : '— km per 1%') +
      '</strong>' + (c.costPerKm != null ? ' · <strong>' + fmtMoney(c.costPerKm) + '/km</strong>' : '') +
      (c.shortTrip ? ' · approx. — too short for accurate efficiency' : '') + '</div>' +
      '<div>🔋 ' + fmtNum(t.startSoc) + '% → ' + fmtNum(t.endSoc) + '%' +
      (t.chargedDuringPct ? ' (+' + fmtNum(t.chargedDuringPct) + '% charged during trip)' : '') +
      ' · ' + fmtNum(c.batteryUsedKwh) + ' kWh used</div>' +
      '<div>🔌 Refill est. ' + fmtNum(c.refillUnits) + ' units · ₹' + fmtNum(c.rate) + '/unit</div>' +
      (t.notes ? '<div class="trip-notes">📝 ' + esc(t.notes) + '</div>' : '') +
    '</div>' +
    '<div class="trip-odo-row"><span>' + odo(t.startOdometerKm) + ' km</span>' +
      '<span class="trip-odo-arrow">→</span><span>' + odo(t.endOdometerKm) + ' km</span></div>' +
    '<div class="trip-card-actions">' +
      '<button type="button" class="secondary" data-trip-edit="' + esc(t.id) + '">✏️ Edit</button>' +
      '<button type="button" class="danger" data-trip-delete="' + esc(t.id) + '">🗑 Delete</button></div>' +
    '</div>';
}
function renderTrips() {
  const listEl = $('tripList');
  if (!listEl) return;
  ensureVehicles(settings);
  try { $('tripsGateNote').textContent = premiumGateNote('trips'); } catch (e) {}
  $('tripsSummary').innerHTML = tripSummaryHtml();
  const garageSummaryEl = $('garageTripsSummary');
  if (garageSummaryEl) garageSummaryEl.innerHTML = tripSummaryHtml();
  const reportsEl = $('reportsTripSummary');
  if (reportsEl) reportsEl.innerHTML = tripSummaryHtml();
  const trips = sortedTrips();
  if (!trips.length) {
    listEl.innerHTML = '<p class="hint">No trips yet. Tap Add Trip after your drive.</p>';
    return;
  }
  listEl.innerHTML = trips.map((t) => tripCardHtml(t)).join('');
  listEl.querySelectorAll('[data-trip-edit]').forEach((btn) =>
    btn.addEventListener('click', () => openTripForm(btn.getAttribute('data-trip-edit'))));
  listEl.querySelectorAll('[data-trip-delete]').forEach((btn) =>
    btn.addEventListener('click', () => deleteTrip(btn.getAttribute('data-trip-delete'))));
}
function tripAutoFill(vehicleId) {
  const st = latestVehicleState(vehicleId);
  return { odo: st.odo != null ? st.odo : '', soc: st.soc != null ? st.soc : '' };
}
function syncTripVehicleOptions(selectedId) {
  ensureVehicles(settings);
  const sel = $('tripVehicle');
  sel.innerHTML = settings.vehicles.map((v) =>
    '<option value="' + esc(v.id) + '">' + esc(v.name) + ' (' + esc(fuelLabel(v.fuel)) + ')</option>').join('');
  const chargeable = settings.vehicles.filter(isChargeableVehicle);
  const def = chargeable.find((v) => v.id === settings.selectedVehicleId) ||
    chargeable.find((v) => v.isDefault) || chargeable[0];
  sel.value = selectedId && getVehicle(selectedId) ? selectedId
    : (def ? def.id : settings.vehicles[0].id);
  syncTripPetrolNote();
}
function syncTripPetrolNote() {
  const v = getVehicle($('tripVehicle').value);
  $('tripPetrolNote').classList.toggle('hidden', isChargeableVehicle(v));
}
function syncTripPurposeChips() {
  document.querySelectorAll('[data-trip-type]').forEach((btn) =>
  btn.addEventListener('click', () => {
    tripType = btn.getAttribute('data-trip-type') === 'round' ? 'round' : 'oneway';
    syncTripTypeChips();
    if (applyTripRouteKm()) {
      const totalKm = Math.round(tripLastRouteKm * (tripType === 'round' ? 2 : 1) * 10) / 10;
      $('tripRouteMsg').textContent = (tripType === 'round' ? 'Round trip' : 'One way') +
        ' distance: ' + fmtNum(totalKm) + ' km. End odometer updated — correct it to your actual reading if different.';
    }
    updateTripPreview();
  }));
['tripFrom','tripTo'].forEach((id) => {
  if ($(id)) $(id).addEventListener('input', syncTripRouteBtnLabel);
});
if ($('tripEndOdo')) $('tripEndOdo').addEventListener('input', () => { tripEndOdoUserEdited = true; });
document.querySelectorAll('[data-trip-purpose]').forEach((btn) =>
    btn.classList.toggle('active', btn.getAttribute('data-trip-purpose') === tripPurpose));
}
function syncTripTypeChips() {
  document.querySelectorAll('[data-trip-type]').forEach((btn) =>
    btn.classList.toggle('active', btn.getAttribute('data-trip-type') === tripType));
  syncTripRouteBtnLabel();
}
function syncTripRouteBtnLabel() {
  const btn = $('tripRouteBtn'); if (!btn) return;
  const from = $('tripFrom').value.trim(), to = $('tripTo').value.trim();
  if (from && to) {
    btn.textContent = '📍 Calculate distance: ' + from + ' → ' + to +
      (tripType === 'round' ? ' → ' + from : '');
  } else {
    btn.textContent = tripType === 'round'
      ? '📍 Calculate round trip distance (From → To → From)'
      : '📍 Calculate distance from From → To';
  }
}
function applyTripRouteKm() {
  // Fill end odometer from last calculated route. Never overwrite a
  // value the user typed themselves; actual odometer always wins.
  if (tripLastRouteKm == null || tripEndOdoUserEdited) return false;
  const startOdo = Number($('tripStartOdo').value);
  if (!isFinite(startOdo) || $('tripStartOdo').value === '') return false;
  const totalKm = Math.round(tripLastRouteKm * (tripType === 'round' ? 2 : 1) * 10) / 10;
  $('tripEndOdo').value = Math.round(startOdo + totalKm);
  return true;
}
function updateTripPreview() {
  const el = $('tripPreview');
  if (!el) return;
  const t = readTripForm(true);
  if (!t) { el.textContent = 'Enter start and end odometer and battery % to see distance, battery used and estimated cost.'; return; }
  const c = tripCalc(t);
  el.textContent = 'Trip: ' + fmtNum(c.distanceKm) + ' km · ' + fmtNum(c.batteryUsedPct) +
    '% battery used · ' + fmtNum(c.batteryUsedKwh) + ' kWh · refill est. ' +
    fmtNum(c.refillUnits) + ' units · Estimated cost ' + fmtMoney(c.estCost) +
    (c.kmPerPercent != null ? ' · ' + c.kmPerPercent + ' km per 1%' : '') +
    (c.costPerKm != null ? ' · ' + fmtMoney(c.costPerKm) + '/km' : '') +
    (c.shortTrip ? ' · approx. — too short for accurate efficiency' : '');
}
function readTripForm(previewOnly) {
  const v = getVehicle($('tripVehicle').value);
  const num = (id) => $(id).value === '' ? null : Number($(id).value);
  const t = { vehicleId: $('tripVehicle').value, date: $('tripDate').value,
    fromPlace: $('tripFrom').value.trim(), toPlace: $('tripTo').value.trim(),
    purpose: tripPurpose, tripType: tripType, startOdometerKm: num('tripStartOdo'),
    endOdometerKm: num('tripEndOdo'), startSoc: num('tripStartSoc'),
    endSoc: num('tripEndSoc'), chargedDuringPct: num('tripCharged') || 0,
    notes: $('tripNotes').value.trim(),
    batteryKwhSnapshot: v && v.batteryKwh ? v.batteryKwh : settings.batteryKwh,
    rateUsed: Number(settings.homeTariff || 0),
    chargingLossPct: Number(settings.chargingLossAcPct != null ? settings.chargingLossAcPct : 10) };
  if (previewOnly) {
    if ([t.startOdometerKm, t.endOdometerKm, t.startSoc, t.endSoc].some((x) => x == null || !isFinite(x))) return null;
    if (t.endOdometerKm <= t.startOdometerKm) return null;
    if (t.startSoc - t.endSoc + t.chargedDuringPct <= 0) return null;
  }
  return t;
}
function openTripForm(editId) {
  if (!editId && !canUseFeature('trips')) {
    $('tripsMessage').textContent = premiumGateNote('trips') +
      ' Your saved trips stay visible here.';
    return;
  }
  editingTripId = editId || null;
  const t = editId ? (settings.trips || []).find((x) => String(x.id) === String(editId)) : null;
  $('tripFormTitle').textContent = t ? 'Edit Trip' : 'Add Trip';
  $('tripSaveBtn').textContent = t ? 'Save Changes' : 'Save Trip';
  syncTripVehicleOptions(t ? t.vehicleId : tripPreferredVehicleId);
  $('tripDate').value = t ? t.date : localDateStr();
  const lastTrip = t ? null : sortedTrips().find((x) => x.vehicleId === $('tripVehicle').value);
  $('tripFrom').value = t ? t.fromPlace : (lastTrip ? (lastTrip.toPlace || '') : '');
  $('tripTo').value = t ? t.toPlace : '';
  tripPurpose = t ? (t.purpose || '') : (lastTrip ? (lastTrip.purpose || '') : '');
  tripType = t && t.tripType === 'round' ? 'round' : 'oneway';
  tripLastRouteKm = null;
  tripEndOdoUserEdited = !!t;
  if ($('tripRouteMsg')) $('tripRouteMsg').textContent = '';
  syncTripPurposeChips();
  syncTripTypeChips();
  if (t) {
    $('tripStartOdo').value = t.startOdometerKm;
    $('tripStartSoc').value = t.startSoc;
  } else {
    const fill = tripAutoFill($('tripVehicle').value);
    $('tripStartOdo').value = fill.odo;
    $('tripStartSoc').value = fill.soc;
  }
  $('tripEndOdo').value = t ? t.endOdometerKm : '';
  $('tripEndSoc').value = t ? t.endSoc : '';
  $('tripCharged').value = t && t.chargedDuringPct ? t.chargedDuringPct : '';
  $('tripNotes').value = t ? t.notes : '';
  $('tripMessage').textContent = '';
  $('tripForm').classList.remove('hidden');
  updateTripPreview();
  try { $('tripForm').scrollIntoView({ block: 'start' }); } catch (e) {}
}
function closeTripForm() {
  editingTripId = null;
  $('tripForm').classList.add('hidden');
  $('tripMessage').textContent = '';
}
function deleteTrip(id) {
  const t = (settings.trips || []).find((x) => String(x.id) === String(id));
  if (!t) return;
  if (!confirm('Delete this trip on ' + fmtDate(t.date) + '?')) return;
  settings.trips = settings.trips.filter((x) => String(x.id) !== String(id));
  const ok = saveAllOrWarn(); scheduleDriveAutoSync(); renderAll();
  $('tripsMessage').textContent = ok ? 'Trip deleted.' : SAVE_FAIL_MSG;
}
function buildTripsCsv() {
  const header = ['Date','Vehicle','From','To','Purpose','Trip Type','Start Odometer (km)','End Odometer (km)',
    'Distance (km)','Start Battery %','End Battery %','Charged During Trip %','Battery Used %',
    'Battery Used (kWh)','Refill Units Est.','Rate (INR/unit)','Estimated Cost (INR)',
    'Cost per Km (INR)','Km per 1%','Notes','Trip ID','Updated At'];
  const lines = [header.map(csvCell).join(',')];
  sortedTrips().slice().reverse().forEach((t) => {
    const c = tripCalc(t); const v = getVehicle(t.vehicleId);
    lines.push([t.date, v ? v.name : '', t.fromPlace, t.toPlace, t.purpose, t.tripType === 'round' ? 'Round trip' : 'One way',
      t.startOdometerKm, t.endOdometerKm, c.distanceKm, t.startSoc, t.endSoc,
      t.chargedDuringPct || 0, c.batteryUsedPct, c.batteryUsedKwh, c.refillUnits,
      c.rate, c.estCost, c.costPerKm, c.kmPerPercent, t.notes, t.id,
      t.updatedAt ? new Date(t.updatedAt).toISOString() : ''].map(csvCell).join(','));
  });
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// Route distance (v3.34): From/To place text -> OpenStreetMap Nominatim
// geocoding + OSRM driving route. One lookup only when the user taps the
// button (OSM usage policy). Fills end odometer = start + route km,
// editable; actual odometer always wins. Manual entry still works.
async function geocodePlace(q) {
  const res = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=' +
    encodeURIComponent(q));
  if (!res.ok) throw new Error('geocode');
  const data = await res.json();
  if (!Array.isArray(data) || !data.length) return null;
  // Prefer the town/city itself over a district boundary with the same
  // name (e.g. Kanchipuram district centroid is far from Kanchipuram town).
  const hit = data.find((x) => ['city', 'town', 'village', 'suburb', 'neighbourhood'].includes(x.type)) ||
    data.find((x) => x.type !== 'administrative') || data[0];
  return { lat: Number(hit.lat), lon: Number(hit.lon),
    name: String(hit.display_name || q).split(',').slice(0, 2).join(',') };
}
async function calculateTripRouteDistance() {
  const msg = $('tripRouteMsg');
  const from = $('tripFrom').value.trim();
  const to = $('tripTo').value.trim();
  if (!from || !to) { msg.textContent = 'Enter both From and To places first.'; return; }
  const btn = $('tripRouteBtn');
  btn.disabled = true;
  msg.textContent = 'Finding route ' + from + ' → ' + to +
    (tripType === 'round' ? ' → ' + from : '') + '…';
  try {
    const a = await geocodePlace(from);
    if (!a) { msg.textContent = 'Could not find "' + from + '". Check the place name or enter end odometer manually.'; return; }
    const b = await geocodePlace(to);
    if (!b) { msg.textContent = 'Could not find "' + to + '". Check the place name or enter end odometer manually.'; return; }
    const res = await fetch('https://router.project-osrm.org/route/v1/driving/' +
      a.lon + ',' + a.lat + ';' + b.lon + ',' + b.lat + '?overview=false');
    if (!res.ok) throw new Error('route');
    const data = await res.json();
    const route = data && data.routes && data.routes[0];
    if (!route || !isFinite(route.distance)) {
      msg.textContent = 'No driving route found. Please enter end odometer manually.';
      return;
    }
    const km = Math.round(route.distance / 100) / 10;
    tripLastRouteKm = km;
    const totalKm = Math.round(km * (tripType === 'round' ? 2 : 1) * 10) / 10;
    const routeText = a.name + ' → ' + b.name + (tripType === 'round' ? ' → ' + a.name : '');
    const distText = tripType === 'round'
      ? 'Estimated round trip distance: ' + fmtNum(totalKm) + ' km (' + fmtNum(km) +
        ' km x 2, ' + routeText + ').'
      : 'Estimated route distance: ' + fmtNum(km) + ' km (' + routeText + ').';
    if (tripEndOdoUserEdited) {
      msg.textContent = distText + ' Your typed end odometer is kept — actual odometer wins.';
    } else if (applyTripRouteKm()) {
      msg.textContent = distText + ' End odometer filled as start + ' + fmtNum(totalKm) +
        ' km — please correct it to your actual reading if different.';
    } else {
      msg.textContent = distText + ' Enter start odometer, then end odometer = start + ' +
        fmtNum(totalKm) + ' km.';
    }
    updateTripPreview();
  } catch (e) {
    msg.textContent = 'Could not calculate distance (offline or map service busy). Please enter end odometer manually.';
  } finally {
    btn.disabled = false;
  }
}
if ($('tripRouteBtn')) $('tripRouteBtn').addEventListener('click', calculateTripRouteDistance);
if ($('addTripBtn')) $('addTripBtn').addEventListener('click', () => openTripForm(null));
if ($('garageTripsBtn')) $('garageTripsBtn').addEventListener('click', () => { setTripsCarpoolTab('trips'); showScreen('trips'); });
if ($('tripsBackGarageBtn')) $('tripsBackGarageBtn').addEventListener('click', () => showScreen('garage'));
if ($('tripCancelBtn')) $('tripCancelBtn').addEventListener('click', closeTripForm);
if ($('tripVehicle')) $('tripVehicle').addEventListener('change', () => {
  syncTripPetrolNote();
  if (!editingTripId) {
    const fill = tripAutoFill($('tripVehicle').value);
    $('tripStartOdo').value = fill.odo;
    $('tripStartSoc').value = fill.soc;
  }
  updateTripPreview();
});
document.querySelectorAll('[data-trip-purpose]').forEach((btn) =>
  btn.addEventListener('click', () => {
    const p = btn.getAttribute('data-trip-purpose');
    tripPurpose = tripPurpose === p ? '' : p;
    syncTripPurposeChips();
  }));
['tripStartOdo','tripStartSoc','tripEndOdo','tripEndSoc','tripCharged'].forEach((id) => {
  if ($(id)) $(id).addEventListener('input', updateTripPreview);
});
if ($('tripForm')) $('tripForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = $('tripMessage');
  const v = getVehicle($('tripVehicle').value);
  if (!isChargeableVehicle(v)) {
    msg.textContent = 'Trips for petrol / diesel / CNG vehicles are coming later. Please choose an electric or hybrid vehicle.';
    return;
  }
  const t = readTripForm(false);
  if (!isValidDateStr(t.date)) { msg.textContent = 'Please choose the trip date.'; return; }
  if (t.date > localDateStr()) { msg.textContent = 'Trip date cannot be in the future.'; return; }
  if ([t.startOdometerKm, t.endOdometerKm, t.startSoc, t.endSoc].some((x) => x == null || !isFinite(x))) {
    msg.textContent = 'Please enter start and end odometer and battery %.'; return;
  }
  if (t.endOdometerKm <= t.startOdometerKm) {
    msg.textContent = 'End odometer must be more than start odometer.'; return;
  }
  if (t.startSoc < 0 || t.startSoc > 100 || t.endSoc < 0 || t.endSoc > 100) {
    msg.textContent = 'Battery % must be between 0 and 100.'; return;
  }
  if (t.chargedDuringPct < 0 || t.chargedDuringPct > 200) {
    msg.textContent = 'Charged during trip % must be 0 or more.'; return;
  }
  if (t.startSoc - t.endSoc + t.chargedDuringPct <= 0) {
    msg.textContent = 'Battery used is zero or negative. Check start %, end %, and charged during trip %.';
    return;
  }
  const existing = editingTripId
    ? (settings.trips || []).find((x) => String(x.id) === String(editingTripId)) : null;
  const rec = sanitizeTripRecord(Object.assign({}, t, {
    id: existing ? existing.id : 'trip-' + Date.now(),
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now() }));
  if (!rec) { msg.textContent = 'Please check the trip values and try again.'; return; }
  if (existing) settings.trips = settings.trips.map((x) => String(x.id) === String(rec.id) ? rec : x);
  else settings.trips.push(rec);
  const ok = saveAllOrWarn(); scheduleDriveAutoSync();
  closeTripForm(); renderAll();
  const c = tripCalc(rec);
  $('tripsMessage').textContent = ok
    ? 'Trip saved: ' + fmtNum(c.distanceKm) + ' km · ' + fmtNum(c.batteryUsedPct) +
      '% battery used · Estimated cost ' + fmtMoney(c.estCost) +
      (c.costPerKm != null ? ' · ' + fmtMoney(c.costPerKm) + '/km' : '') + '.'
    : SAVE_FAIL_MSG;
});
if ($('exportTripsBtn')) $('exportTripsBtn').addEventListener('click', async () => {
  const msg = $('tripsMessage');
  if (!(settings.trips || []).length) { msg.textContent = 'No trips yet — add a trip first, then export.'; return; }
  const d = new Date(); const pad = (n) => String(n).padStart(2, '0');
  const filename = 'EV-Charging-Log-Trips-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.csv';
  try {
    const how = await shareTextFile(filename, buildTripsCsv(), 'text/csv', 'EV Charging Log trips export');
    msg.textContent = how === 'cancelled' ? 'Export cancelled — nothing was shared.'
      : filename + (how === 'shared' ? ' ready to save from the share list.' : ' downloaded.');
  } catch (err) {
    msg.textContent = 'Export did not work on this phone. Please try again.';
  }
});
try { renderTrips(); } catch (e) {}


// ---- Carpool (v3.50): rides offered + amount received ----
// Compact design approved by Seenu: slim Home strip + Trips|Carpool tabs.
// Amount received is tracked separately and never changes charging cost,
// savings or cost/km calculations.
function sortedCarpools() {
  return (settings.carpools || []).slice().sort((a, b) =>
    (b.date + '|' + (b.createdAt || 0)).localeCompare(a.date + '|' + (a.createdAt || 0)));
}
function carpoolPendingOf(c) {
  if (!c || c.status === 'received') return 0;
  return Math.max(round2(Number(c.totalExpected || 0) - Number(c.amountReceived || 0)), 0);
}
function carpoolMonthSummary(year, month) {
  const key = monthKey(year, month);
  const list = (settings.carpools || []).filter((c) => c.date.slice(0, 7) === key);
  let received = 0, pending = 0, seats = 0;
  list.forEach((c) => {
    received += Number(c.amountReceived || 0);
    pending += carpoolPendingOf(c);
    seats += Number(c.seats || 0);
  });
  return { count: list.length, seats: seats, received: round2(received),
    pending: round2(pending), list: list };
}
function renderHomeCarpool() {
  const sub = $('homeCarpoolSub');
  if (!sub) return;
  // v3.51: follow the Home month selector (viewYear/viewMonth), not
  // always the current month, so Dec view shows Dec carpool totals.
  const m = carpoolMonthSummary(viewYear, viewMonth);
  const mon = new Date(viewYear, viewMonth, 1)
    .toLocaleString('en-IN', { month: 'short' }) + ' ' + viewYear;
  sub.textContent = m.count + (m.count === 1 ? ' ride' : ' rides') + ' offered · ' + mon;
  $('homeCarpoolReceived').textContent = fmtMoney(m.received);
  const pend = $('homeCarpoolPending');
  if (pend) {
    pend.textContent = m.pending > 0 ? fmtMoney(m.pending) + ' pending' : '';
    pend.classList.toggle('hidden', !(m.pending > 0));
  }
}
function carpoolPaymentLabel(mode) {
  return mode === 'cash' ? 'Cash' : (mode === 'upi' ? 'UPI' : 'Other');
}
function carpoolStatusLabel(c) {
  if (c.status === 'received') return '✓ Received';
  if (c.status === 'partial') return '◐ Partial';
  return '◷ Pending';
}
function renderCarpool() {
  renderHomeCarpool();
  const listEl = $('carpoolList');
  if (!listEl) return;
  document.querySelectorAll('[data-trips-tab]').forEach((btn) =>
    btn.classList.toggle('active', btn.getAttribute('data-trips-tab') === tripsCarpoolTab));
  if ($('tripsPanel')) $('tripsPanel').classList.toggle('hidden', tripsCarpoolTab !== 'trips');
  if ($('carpoolPanel')) $('carpoolPanel').classList.toggle('hidden', tripsCarpoolTab !== 'carpool');
  if ($('cpMonthLabel')) $('cpMonthLabel').textContent = monthName(cpViewYear, cpViewMonth);
  const m = carpoolMonthSummary(cpViewYear, cpViewMonth);
  if ($('carpoolSummary')) {
    $('carpoolSummary').innerHTML =
      '<div class="carpool-summary-main"><strong>' + fmtMoney(m.received) + '</strong>' +
      '<small>received · ' + m.count + (m.count === 1 ? ' ride' : ' rides') +
      ' offered · ' + m.seats + (m.seats === 1 ? ' seat' : ' seats') + '</small></div>' +
      '<div class="carpool-summary-pending"><strong>' + fmtMoney(m.pending) + '</strong>' +
      '<small>pending</small></div>';
  }
  const rows = sortedCarpools().filter((c) => c.date.slice(0, 7) === monthKey(cpViewYear, cpViewMonth));
  if (!rows.length) {
    listEl.innerHTML = '<p class="carpool-empty">No carpool rides yet. Tap + to add.</p>';
    return;
  }
  listEl.innerHTML = rows.map((c) => {
    const route = (c.fromPlace || c.toPlace)
      ? esc(c.fromPlace || '—') + ' → ' + esc(c.toPlace || '—') +
        (c.tripType === 'round' && c.fromPlace ? ' → ' + esc(c.fromPlace) : '')
      : 'Carpool ride';
    const pend = carpoolPendingOf(c);
    return '<button type="button" class="carpool-row" data-carpool-edit="' + esc(c.id) +
      '" aria-label="Edit carpool on ' + esc(fmtDate(c.date)) + '">' +
      '<span class="carpool-row-main"><strong>' + esc(fmtDate(c.date)) + ' · ' + route + '</strong>' +
      '<small>' + (c.tripType === 'round' ? 'Round trip · ' : 'One way · ') +
      c.seats + (c.seats === 1 ? ' seat' : ' seats') + ' · ' + carpoolPaymentLabel(c.paymentMode) +
      (c.note ? ' · ' + esc(c.note) : '') + '</small></span>' +
      '<span class="carpool-row-amt' + (pend > 0 ? ' is-pending' : '') + '">' +
      fmtMoney(c.amountReceived) + '<small>' + carpoolStatusLabel(c) +
      (pend > 0 ? ' · ' + fmtMoney(pend) + ' pending' : '') + '</small></span></button>';
  }).join('');
  listEl.querySelectorAll('[data-carpool-edit]').forEach((btn) =>
    btn.addEventListener('click', () => openCarpoolForm(btn.getAttribute('data-carpool-edit'))));
}
function setTripsCarpoolTab(tab) {
  tripsCarpoolTab = tab === 'carpool' ? 'carpool' : 'trips';
  renderCarpool();
}
function openCarpoolHistory() {
  // Open history on the month selected on Home (v3.51).
  cpViewYear = viewYear; cpViewMonth = viewMonth;
  setTripsCarpoolTab('carpool');
  showScreen('trips');
}
function syncCarpoolStatusChips() {
  document.querySelectorAll('[data-cp-status]').forEach((btn) =>
    btn.classList.toggle('active', btn.getAttribute('data-cp-status') === carpoolStatus));
}
function carpoolFormTotal() {
  const seats = Number($('cpSeats').value);
  const per = Number($('cpAmountPerPerson').value);
  if (!isFinite(seats) || !isFinite(per) || seats < 0 || per < 0) return 0;
  return round2(seats * per);
}
function updateCarpoolFormCalc() {
  const total = carpoolFormTotal();
  $('cpTotalExpected').value = fmtMoney(total);
  // If amount received was auto-filled as the old total and the user has
  // not typed it themselves, keep it following the new total.
  if (!carpoolReceivedTouched && Number($('cpAmountReceived').value || 0) === carpoolLastTotal) {
    $('cpAmountReceived').value = total || '';
  }
  carpoolLastTotal = total;
  if (!carpoolStatusTouched) {
    const received = Number($('cpAmountReceived').value || 0);
    carpoolStatus = received <= 0 ? 'pending'
      : (total > 0 && received < total ? 'partial' : 'received');
    syncCarpoolStatusChips();
  }
}
function openCarpoolForm(editId) {
  const c = editId ? (settings.carpools || []).find((x) => String(x.id) === String(editId)) : null;
  editingCarpoolId = c ? c.id : null;
  setTripsCarpoolTab('carpool');
  $('carpoolFormTitle').textContent = c ? 'Edit Carpool' : 'Add Carpool';
  $('cpSaveBtn').textContent = c ? 'Save Changes' : 'Save Carpool';
  $('cpDeleteBtn').classList.toggle('hidden', !c);
  const last = c ? null : sortedCarpools()[0];
  $('cpDate').value = c ? c.date : localDateStr();
  $('cpTripType').value = c ? c.tripType : (last ? last.tripType : 'round');
  $('cpFrom').value = c ? c.fromPlace : (last ? last.fromPlace : '');
  $('cpTo').value = c ? c.toPlace : (last ? last.toPlace : '');
  $('cpSeats').value = c ? c.seats : (last ? last.seats : '');
  $('cpAmountPerPerson').value = c ? c.amountPerPerson : (last ? last.amountPerPerson : '');
  $('cpPaymentMode').value = c ? c.paymentMode : (last ? last.paymentMode : 'upi');
  $('cpNote').value = c ? c.note : '';
  carpoolStatusTouched = !!c;
  carpoolReceivedTouched = !!c;
  carpoolStatus = c ? c.status : 'received';
  carpoolLastTotal = 0;
  $('cpAmountReceived').value = c ? c.amountReceived : '';
  updateCarpoolFormCalc();
  if (c) { carpoolStatus = c.status; syncCarpoolStatusChips(); }
  $('cpFormMessage').textContent = '';
  $('carpoolMessage').textContent = '';
  $('carpoolForm').classList.remove('hidden');
  try { $('carpoolForm').scrollIntoView({ block: 'start' }); } catch (e) {}
}
function closeCarpoolForm() {
  editingCarpoolId = null;
  $('carpoolForm').classList.add('hidden');
  $('cpFormMessage').textContent = '';
}
function deleteCarpool(id) {
  const c = (settings.carpools || []).find((x) => String(x.id) === String(id));
  if (!c) return;
  if (!confirm('Delete this carpool ride on ' + fmtDate(c.date) + '?')) return;
  settings.carpools = settings.carpools.filter((x) => String(x.id) !== String(id));
  const ok = saveAllOrWarn(); scheduleDriveAutoSync();
  closeCarpoolForm(); renderAll();
  $('carpoolMessage').textContent = ok ? 'Carpool ride deleted.' : SAVE_FAIL_MSG;
}
function buildCarpoolCsv() {
  const header = ['Date','Vehicle','From','To','Trip Type','Seats Offered',
    'Amount Per Person (INR)','Total Expected (INR)','Amount Received (INR)',
    'Pending (INR)','Payment Mode','Status','Passenger Names / Note','Carpool ID','Updated At'];
  const lines = [header.map(csvCell).join(',')];
  sortedCarpools().slice().reverse().forEach((c) => {
    const v = c.vehicleId ? getVehicle(c.vehicleId) : null;
    lines.push([c.date, v ? v.name : '', c.fromPlace, c.toPlace,
      c.tripType === 'round' ? 'Round trip' : 'One way', c.seats,
      c.amountPerPerson, c.totalExpected, c.amountReceived, carpoolPendingOf(c),
      carpoolPaymentLabel(c.paymentMode), c.status, c.note, c.id,
      c.updatedAt ? new Date(c.updatedAt).toISOString() : ''].map(csvCell).join(','));
  });
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
document.querySelectorAll('[data-trips-tab]').forEach((btn) =>
  btn.addEventListener('click', () => setTripsCarpoolTab(btn.getAttribute('data-trips-tab'))));
if ($('homeCarpoolOpen')) $('homeCarpoolOpen').addEventListener('click', openCarpoolHistory);
if ($('homeCarpoolAdd')) $('homeCarpoolAdd').addEventListener('click', () => {
  openCarpoolHistory();
  openCarpoolForm(null);
});
if ($('addCarpoolBtn')) $('addCarpoolBtn').addEventListener('click', () => openCarpoolForm(null));
if ($('cpCancelBtn')) $('cpCancelBtn').addEventListener('click', closeCarpoolForm);
if ($('cpDeleteBtn')) $('cpDeleteBtn').addEventListener('click', () => {
  if (editingCarpoolId) deleteCarpool(editingCarpoolId);
});
if ($('cpPrevMonth')) $('cpPrevMonth').addEventListener('click', () => {
  cpViewMonth--; if (cpViewMonth < 0) { cpViewMonth = 11; cpViewYear--; } renderCarpool();
});
if ($('cpNextMonth')) $('cpNextMonth').addEventListener('click', () => {
  cpViewMonth++; if (cpViewMonth > 11) { cpViewMonth = 0; cpViewYear++; } renderCarpool();
});
document.querySelectorAll('[data-cp-status]').forEach((btn) =>
  btn.addEventListener('click', () => {
    carpoolStatus = btn.getAttribute('data-cp-status');
    carpoolStatusTouched = true;
    syncCarpoolStatusChips();
  }));
['cpSeats','cpAmountPerPerson'].forEach((id) => {
  if ($(id)) $(id).addEventListener('input', updateCarpoolFormCalc);
});
if ($('cpAmountReceived')) $('cpAmountReceived').addEventListener('input', () => {
  carpoolReceivedTouched = true;
  updateCarpoolFormCalc();
});
if ($('carpoolForm')) $('carpoolForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = $('cpFormMessage');
  const date = $('cpDate').value;
  const seats = $('cpSeats').value === '' ? null : Number($('cpSeats').value);
  const per = $('cpAmountPerPerson').value === '' ? null : Number($('cpAmountPerPerson').value);
  const received = $('cpAmountReceived').value === '' ? null : Number($('cpAmountReceived').value);
  if (!isValidDateStr(date)) { msg.textContent = 'Please choose the carpool date.'; return; }
  if (seats == null || !isFinite(seats) || Math.floor(seats) !== seats || seats < 1 || seats > 20) {
    msg.textContent = 'Seats offered must be a whole number from 1 to 20.'; return;
  }
  if (per == null || !isFinite(per) || per < 0) {
    msg.textContent = 'Amount per person must be ₹0 or more.'; return;
  }
  if (received == null || !isFinite(received) || received < 0) {
    msg.textContent = 'Amount received must be ₹0 or more.'; return;
  }
  const existing = editingCarpoolId
    ? (settings.carpools || []).find((x) => String(x.id) === String(editingCarpoolId)) : null;
  const rec = sanitizeCarpoolRecord({
    id: existing ? existing.id : 'carpool-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    vehicleId: existing && existing.vehicleId ? existing.vehicleId : settings.selectedVehicleId,
    date: date,
    tripType: $('cpTripType').value,
    fromPlace: $('cpFrom').value.trim(),
    toPlace: $('cpTo').value.trim(),
    seats: seats,
    amountPerPerson: per,
    totalExpected: round2(seats * per),
    amountReceived: received,
    paymentMode: $('cpPaymentMode').value,
    status: carpoolStatus,
    note: $('cpNote').value.trim(),
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now()
  });
  if (!rec) { msg.textContent = 'Please check the carpool values and try again.'; return; }
  if (!Array.isArray(settings.carpools)) settings.carpools = [];
  if (existing) settings.carpools = settings.carpools.map((x) => String(x.id) === String(rec.id) ? rec : x);
  else settings.carpools.push(rec);
  // Show the saved ride's month so the user sees it in the list.
  cpViewYear = Number(rec.date.slice(0, 4));
  cpViewMonth = Number(rec.date.slice(5, 7)) - 1;
  const ok = saveAllOrWarn(); scheduleDriveAutoSync();
  closeCarpoolForm(); renderAll();
  const pend = carpoolPendingOf(rec);
  $('carpoolMessage').textContent = ok
    ? 'Carpool saved: ' + fmtMoney(rec.amountReceived) + ' received' +
      (pend > 0 ? ' · ' + fmtMoney(pend) + ' pending' : '') +
      (rec.amountReceived > rec.totalExpected ? ' (more than total expected — kept as received)' : '') + '.'
    : SAVE_FAIL_MSG;
});
if ($('exportCarpoolBtn')) $('exportCarpoolBtn').addEventListener('click', async () => {
  const msg = $('carpoolMessage');
  if (!(settings.carpools || []).length) {
    msg.textContent = 'No carpool rides yet — add a ride first, then export.'; return;
  }
  const d = new Date(); const pad = (n) => String(n).padStart(2, '0');
  const filename = 'EV-Charging-Log-Carpool-' + d.getFullYear() + '-' +
    pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.csv';
  try {
    const how = await shareTextFile(filename, buildCarpoolCsv(), 'text/csv', 'EV Charging Log carpool export');
    msg.textContent = how === 'cancelled' ? 'Export cancelled — nothing was shared.'
      : filename + (how === 'shared' ? ' ready to save from the share list.' : ' downloaded.');
  } catch (err) {
    msg.textContent = 'Export did not work on this phone. Please try again.';
  }
});
try { renderCarpool(); } catch (e) {}

// ---- Low battery warning (v3.36, Seenu-approved animated design) ----
// Last known battery only: newest trip end % or charging end % for the
// default vehicle, whichever is newer. The app cannot read live car battery.
function lowBatteryVehicle() {
  ensureVehicles(settings);
  const chargeable = settings.vehicles.filter(isChargeableVehicle);
  return chargeable.find((v) => v.isDefault) || chargeable[0] || selectedVehicle();
}
function lowBatteryReading() {
  const vehicle = lowBatteryVehicle();
  if (!vehicle) return null;
  const cands = [];
  (settings.trips || []).filter((t) => t.vehicleId === vehicle.id).forEach((t) => {
    cands.push({ soc: Number(t.endSoc), source: 'Trip', date: t.date, time: '',
      ts: t.createdAt || Date.parse(t.date + 'T23:59:00') || 0,
      sig: 'trip|' + t.id + '|' + t.endSoc + '|' + (t.updatedAt || t.createdAt || t.date) });
  });
  sessions.filter((s) => (s.vehicleId || settings.selectedVehicleId) === vehicle.id &&
    s.endSoc != null && s.endTime).forEach((s) => {
    cands.push({ soc: Number(s.endSoc), source: 'Charging', date: s.date,
      time: s.endTime || '',
      ts: Date.parse(s.date + 'T' + (s.endTime || s.startTime || '00:00') + ':00') || 0,
      sig: 'charging|' + s.id + '|' + s.endSoc + '|' + s.date + '|' + (s.endTime || '') });
  });
  cands.sort((a, b) => (b.ts - a.ts) || (a.soc - b.soc));
  if (!cands.length || !isFinite(cands[0].soc)) return null;
  return Object.assign({ vehicle: vehicle }, cands[0]);
}
function lowBatteryRangeKm(reading) {
  const trips = (settings.trips || []).filter((t) => t.vehicleId === reading.vehicle.id);
  let km = 0, pct = 0;
  trips.forEach((t) => { const c = tripCalc(t); if (c.distanceKm > 0 && c.batteryUsedPct > 0) { km += c.distanceKm; pct += c.batteryUsedPct; } });
  if (km > 0 && pct > 0) return Math.round((km / pct) * reading.soc);
  const kwh = Number(reading.vehicle.batteryKwh) || Number(settings.batteryKwh) || 45;
  // Rough fallback only: about 8 km per kWh for a car-sized pack.
  return Math.round((reading.soc / 100) * kwh * 8);
}
function maybeNotifyLowBattery(reading, limit) {
  try {
    if (!settings.lowBatteryNotify) return false;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    const nowMs = Date.now();
    const same = settings.lowBatteryNotifiedSig === reading.sig;
    if (same && !settings.lowBatteryRemind2h) return false;
    if (same && settings.lowBatteryNotifiedAt && nowMs - settings.lowBatteryNotifiedAt < 2 * 60 * 60 * 1000) return false;
    const title = 'Battery low — ' + fmtNum(reading.soc) + '%';
    const opts = { body: 'Please charge your vehicle. Below your ' + limit + '% warning limit.',
      tag: 'ev-low-battery', icon: 'icon.svg', badge: 'icon.svg' };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((reg) => {
        if (reg && reg.showNotification) {
          return Promise.resolve(reg.showNotification(title, opts))
            .catch(() => { try { new Notification(title, opts); } catch (e) {} });
        }
        new Notification(title, opts);
      }).catch(() => { try { new Notification(title, opts); } catch (e) {} });
    } else {
      new Notification(title, opts);
    }
    settings.lowBatteryNotifiedSig = reading.sig;
    settings.lowBatteryNotifiedAt = nowMs;
    saveAll();
    return true;
  } catch (e) { return false; }
}
// v3.40: lightning battery oval on Home. Active charging estimate fills
// the oval to the estimated % with yellow left-to-right shine + time left;
// otherwise v3.37 last-known pill. Tap opens detail.
var batteryPillDetailOpen = false;
function renderBatteryPill() {
  const pill = $('batteryPill');
  if (!pill) return;
  const limit = Number(settings.lowBatteryLimitPct) || 20;
  const text = $('batteryPillText');
  const fill = $('batteryPillFill');
  const timeLeft = $('batteryPillTimeLeft');
  pill.classList.remove('is-good', 'is-mid', 'is-low', 'is-none', 'is-charging', 'is-full');
  let detailHtml;
  let estimate = null;
  try { estimate = activeChargingEstimate(Date.now()); } catch (e) { estimate = null; }
  if (estimate) {
    const soc = Math.max(0, Math.min(100, estimate.soc));
    const socRounded = Math.round(soc);
    const state = soc <= limit ? 'is-low' : (soc > 50 ? 'is-good' : 'is-mid');
    pill.classList.add(state, 'is-charging');
    if (soc >= estimate.targetSoc) pill.classList.add('is-full');
    if (fill) fill.style.width = soc + '%';
    if (text) text.textContent = socRounded + '%';
    const leftText = fmtEstimateDuration(Math.ceil(estimate.remainingMin)) + ' left';
    if (timeLeft) { timeLeft.textContent = leftText; timeLeft.classList.remove('hidden'); }
    pill.setAttribute('aria-label', 'Charging estimate ' + socRounded + ' percent, ' + leftText + '. Tap for details');
    const finish = new Date(estimate.finishMs);
    const reading = { soc: socRounded, vehicle: estimate.vehicle };
    const rangeKm = lowBatteryRangeKm(reading);
    detailHtml = '<strong>Charging estimate ' + esc(socRounded) + '%</strong> · ' +
      esc(estimate.vehicle.name || 'Vehicle') + '<br>' +
      esc(fmtNum(estimate.startSoc)) + '% → ' + esc(fmtNum(estimate.targetSoc)) + '% · ' +
      '<strong>' + esc(leftText) + '</strong><br>' +
      'Estimated complete by <strong>' + esc(fmtDate(localDateStr(finish)) + ', ' + fmtTime(localTimeStr(finish))) + '</strong><br>' +
      'Estimated remaining range about <strong>' + esc(rangeKm) + ' km</strong> (est.)<br>' +
      (estimate.auto
        ? 'Auto estimate' + (estimate.estimateBasis === 'ac-dashboard' ? ' (car-dashboard style)' : ' (DC)') +
          ' based on ' + esc(fmtNum(estimate.batteryKwh)) + ' kWh battery + ' +
          esc(fmtNum(estimate.chargerKw)) + ' kW charger' +
          (estimate.estimateBasis === 'ac-dashboard' ? '' : ' (' + esc(fmtNum(estimate.lossPct)) + '% charging loss)') + '.<br>'
        : 'Based on your entered estimated time ' + esc(fmtEstimateDuration(estimate.durationMin)) + '.<br>') +
      '<small>Estimate only. The app cannot read live car battery directly.</small>';
  } else {
    if (fill) fill.style.width = '0%';
    if (timeLeft) { timeLeft.textContent = ''; timeLeft.classList.add('hidden'); }
    const reading = lowBatteryReading();
    if (!reading) {
      pill.classList.add('is-none');
      if (text) text.textContent = '--%';
      pill.setAttribute('aria-label', 'Battery percentage unknown. Tap for details');
      detailHtml = '<strong>Battery --%</strong><br>No battery entry yet. Add a charging or trip entry and your last known battery will show here.<br>' +
        'Warning limit <strong>' + esc(limit) + '%</strong>';
    } else {
      const rangeKm = lowBatteryRangeKm(reading);
      const state = reading.soc <= limit ? 'is-low' : (reading.soc > 50 ? 'is-good' : 'is-mid');
      pill.classList.add(state);
      if (text) text.textContent = fmtNum(reading.soc) + '% · ' + rangeKm + ' km';
      pill.setAttribute('aria-label', 'Battery ' + fmtNum(reading.soc) + ' percent, estimated range ' +
        rangeKm + ' kilometres. Tap for details');
      const when = fmtDate(reading.date) + (reading.time ? ', ' + fmtTime(reading.time) : '');
      detailHtml = '<strong>Battery ' + esc(fmtNum(reading.soc)) + '%</strong> · ' +
        esc(reading.vehicle.name || 'Vehicle') + '<br>' +
        'Estimated remaining range about <strong>' + esc(rangeKm) + ' km</strong> (est.)<br>' +
        'Last known from ' + esc(reading.source) + ' · ' + esc(when) + '<br>' +
        'Warning limit <strong>' + esc(limit) + '%</strong>' +
        (reading.soc <= limit ? ' · <strong>Battery low</strong>' : '') + '<br>' +
        '<small>Based on your last entry. The app cannot read live car battery directly.</small>';
    }
  }
  pill.setAttribute('aria-expanded', batteryPillDetailOpen ? 'true' : 'false');
  const detail = $('batteryPillDetail');
  if (detail) {
    detail.innerHTML = detailHtml +
      '<button type="button" id="batteryPillSettingsBtn" class="secondary">Low battery settings</button>';
    detail.classList.toggle('hidden', !batteryPillDetailOpen);
    const btn = $('batteryPillSettingsBtn');
    if (btn) btn.addEventListener('click', () => {
      showScreen('settings');
      const sec = $('lowBatterySection');
      if (sec && sec.scrollIntoView) setTimeout(() => sec.scrollIntoView({ block: 'start' }), 60);
    });
  }
}
if ($('batteryPill')) $('batteryPill').addEventListener('click', () => {
  batteryPillDetailOpen = !batteryPillDetailOpen;
  renderBatteryPill();
});
// Keep oval %/time-left current while Home stays open (checks every 30s;
// displayed % itself changes only when the estimate crosses each 1%).
setInterval(() => { try { renderBatteryPill(); } catch (e) {} }, 30000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { try { renderBatteryPill(); } catch (e) {} }
});
window.addEventListener('focus', () => { try { renderBatteryPill(); } catch (e) {} });
function renderLowBattery() {
  try { renderBatteryPill(); } catch (e) {}
  const card = $('lowBatteryCard');
  if (!card) return;
  const limit = Number(settings.lowBatteryLimitPct) || 20;
  const reading = settings.lowBatteryEnabled !== false ? lowBatteryReading() : null;
  if (!reading || reading.soc > limit || settings.lowBatteryDismissedSig === reading.sig) {
    card.classList.add('hidden'); card.innerHTML = ''; card.removeAttribute('data-low-sig'); return;
  }
  if (!card.classList.contains('hidden') && card.getAttribute('data-low-sig') === reading.sig + '|' + limit) {
    maybeNotifyLowBattery(reading, limit); return;
  }
  card.setAttribute('data-low-sig', reading.sig + '|' + limit);
  const rangeKm = lowBatteryRangeKm(reading);
  const when = fmtDate(reading.date) + (reading.time ? ', ' + fmtTime(reading.time) : '');
  card.innerHTML =
    '<div class="low-battery-head"><span class="low-battery-warn" aria-hidden="true">⚠️</span>' +
    '<strong>Battery low — ' + esc(fmtNum(reading.soc)) + '%</strong></div>' +
    '<div class="low-battery-bar" role="img" aria-label="Battery ' + esc(fmtNum(reading.soc)) + ' percent">' +
    '<div class="low-battery-fill" style="width:' + Math.max(0, Math.min(100, reading.soc)) + '%"></div></div>' +
    '<p class="low-battery-meta">Below your ' + esc(limit) + '% warning limit · ' +
    esc(reading.vehicle.name || 'Vehicle') + '<br>Estimated range about ' + esc(rangeKm) + ' km<br>' +
    'Last known from ' + esc(reading.source) + ' · ' + esc(when) + '<br>' +
    '<small>Based on your last entry. The app cannot read live car battery directly.</small></p>' +
    '<div class="low-battery-actions">' +
    '<button type="button" id="lowBatteryFindBtn" class="gold-btn">Find charger</button>' +
    '<button type="button" id="lowBatteryDismissBtn" class="low-battery-dismiss">Dismiss</button></div>';
  card.classList.remove('hidden');
  const findBtn = $('lowBatteryFindBtn');
  if (findBtn) findBtn.addEventListener('click', () => showScreen('stations'));
  const dismissBtn = $('lowBatteryDismissBtn');
  if (dismissBtn) dismissBtn.addEventListener('click', () => {
    settings.lowBatteryDismissedSig = reading.sig;
    saveAllOrWarn(); scheduleDriveAutoSync(); renderLowBattery();
  });
  maybeNotifyLowBattery(reading, limit);
}
function syncLowBatterySettings() {
  const limit = Number(settings.lowBatteryLimitPct) || 20;
  const isPreset = [15, 20, 30].includes(limit);
  if ($('lowBatteryEnabled')) $('lowBatteryEnabled').checked = settings.lowBatteryEnabled !== false;
  if ($('lowBatteryNotify')) $('lowBatteryNotify').checked = settings.lowBatteryNotify !== false;
  if ($('lowBatteryRemind2h')) $('lowBatteryRemind2h').checked = settings.lowBatteryRemind2h !== false;
  document.querySelectorAll('[data-low-limit]').forEach((btn) => {
    const v = btn.getAttribute('data-low-limit');
    btn.classList.toggle('active', v === 'custom' ? !isPreset : Number(v) === limit);
  });
  if ($('lowBatteryCustomWrap')) $('lowBatteryCustomWrap').classList.toggle('hidden', isPreset);
  if ($('lowBatteryCustom') && document.activeElement !== $('lowBatteryCustom')) {
    $('lowBatteryCustom').value = isPreset ? '' : limit;
  }
  const msg = $('lowBatteryMessage');
  if (msg && !msg.textContent) {
    msg.textContent = typeof Notification === 'undefined'
      ? 'Notifications are not supported in this browser. Home warning will still show.'
      : (Notification.permission === 'granted'
        ? 'Notifications allowed.'
        : 'Tap Allow notifications if you want a phone notification. Home warning works without it.');
  }
}
function saveLowBatterySettings(message) {
  const ok = saveAllOrWarn();
  scheduleDriveAutoSync();
  syncLowBatterySettings();
  renderLowBattery();
  const msg = $('lowBatteryMessage');
  if (msg) msg.textContent = ok ? (message || 'Low battery warning settings saved.') : SAVE_FAIL_MSG;
}
if ($('lowBatteryEnabled')) $('lowBatteryEnabled').addEventListener('change', (e) => {
  settings.lowBatteryEnabled = e.target.checked;
  saveLowBatterySettings(e.target.checked ? 'Low battery warning ON.' : 'Low battery warning OFF.');
});
if ($('lowBatteryNotify')) $('lowBatteryNotify').addEventListener('change', (e) => {
  settings.lowBatteryNotify = e.target.checked;
  saveLowBatterySettings(e.target.checked ? 'Low battery notification ON.' : 'Low battery notification OFF.');
});
if ($('lowBatteryRemind2h')) $('lowBatteryRemind2h').addEventListener('change', (e) => {
  settings.lowBatteryRemind2h = e.target.checked;
  saveLowBatterySettings(e.target.checked ? 'Remind again after 2 hours ON.' : 'Remind again after 2 hours OFF.');
});
document.querySelectorAll('[data-low-limit]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const v = btn.getAttribute('data-low-limit');
    if (v === 'custom') {
      document.querySelectorAll('[data-low-limit]').forEach((b) =>
        b.classList.toggle('active', b === btn));
      if ($('lowBatteryCustomWrap')) $('lowBatteryCustomWrap').classList.remove('hidden');
      if ($('lowBatteryCustom')) {
        if (!$('lowBatteryCustom').value) $('lowBatteryCustom').value = settings.lowBatteryLimitPct || 20;
        $('lowBatteryCustom').focus();
      }
      return;
    }
    settings.lowBatteryLimitPct = Number(v);
    saveLowBatterySettings('Warning limit set to ' + v + '%.');
  });
});
if ($('lowBatteryCustom')) $('lowBatteryCustom').addEventListener('change', (e) => {
  const v = Math.round(Number(e.target.value));
  if (!isFinite(v) || v < 1 || v > 99) {
    const msg = $('lowBatteryMessage');
    if (msg) msg.textContent = 'Custom limit must be between 1% and 99%.';
    syncLowBatterySettings(); return;
  }
  settings.lowBatteryLimitPct = v;
  saveLowBatterySettings('Warning limit set to ' + v + '%.');
});
if ($('lowBatteryPermissionBtn')) $('lowBatteryPermissionBtn').addEventListener('click', async () => {
  const msg = $('lowBatteryMessage');
  if (typeof Notification === 'undefined') {
    if (msg) msg.textContent = 'Notifications are not supported in this browser. Home warning will still show.';
    return;
  }
  try {
    const result = await Notification.requestPermission();
    if (msg) msg.textContent = result === 'granted'
      ? 'Notifications allowed. Low battery notification will show when battery is low.'
      : 'Notifications not allowed. Home warning will still show.';
    if (result === 'granted') renderLowBattery();
  } catch (e) {
    if (msg) msg.textContent = 'Notification permission could not be asked here. Home warning will still show.';
  }
});
try { syncLowBatterySettings(); renderLowBattery(); } catch (e) {}
// Remind-again check while app stays open (no background promise).
setInterval(() => { try { renderLowBattery(); } catch (e) {} }, 15 * 60 * 1000);
