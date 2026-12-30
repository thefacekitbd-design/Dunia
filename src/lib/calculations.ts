import type {
  Account,
  AccountClass,
  AccountSubType,
  BangladeshCity,
  Budget,
  CurrentAssetSubType,
  DuniaState,
  FixedAssetSubType,
  LiabilitySubType,
  LoanTerm,
  MuhasabahLog,
  OpportunityScenarioItem,
  OutflowStyle,
  PrayerLog,
  PrayerName,
  PrayerOverrides,
  PrayerStatus,
  RecurringBill,
  RewardMilestone,
  TaskItem,
  Transaction,
  ZakatBreakdownSnapshot,
  ZakatCycle,
  ZakatPaymentCategory,
} from '../types/dunia';

export const ACCOUNT_CLASS_META: Record<
  AccountClass,
  { label: string; shortLabel: string; group: 'asset' | 'liability'; description: string }
> = {
  fixed_asset: {
    label: 'Fixed Assets',
    shortLabel: 'Fixed Asset',
    group: 'asset',
    description: 'Land, jewelry, vehicles, equipment, and long-term property',
  },
  current_asset: {
    label: 'Current Assets',
    shortLabel: 'Current Asset',
    group: 'asset',
    description: 'Cash, bank accounts, mobile wallets, stocks, and insurance premiums',
  },
  liability: {
    label: 'Liabilities',
    shortLabel: 'Liability',
    group: 'liability',
    description: 'Short-term/long-term loans, support obligations, and payables',
  },
};

export const FIXED_ASSET_SUBTYPES: { value: FixedAssetSubType; label: string }[] = [
  { value: 'land', label: 'Land' },
  { value: 'jewelry', label: 'Jewelry' },
  { value: 'vehicle', label: 'Vehicles' },
  { value: 'equipment', label: 'Equipment' },
  { value: 'other', label: 'Other Fixed Asset' },
];

export const CURRENT_ASSET_SUBTYPES: { value: CurrentAssetSubType; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank' },
  { value: 'mobile_wallet', label: 'Mobile Wallet' },
  { value: 'stock', label: 'Stock' },
  { value: 'insurance_premium', label: 'Insurance Premium' },
  { value: 'other', label: 'Other Current Asset' },
];

export const LIABILITY_SUBTYPES: { value: LiabilitySubType; label: string }[] = [
  { value: 'loan', label: 'Loan' },
  { value: 'support', label: 'Support' },
  { value: 'other', label: 'Other Liability' },
];

export const ACCOUNT_SUBTYPE_LABEL: Record<AccountSubType, string> = {
  land: 'Land',
  jewelry: 'Jewelry',
  vehicle: 'Vehicles',
  equipment: 'Equipment',
  cash: 'Cash',
  bank: 'Bank',
  mobile_wallet: 'Mobile Wallet',
  stock: 'Stock',
  insurance_premium: 'Insurance Premium',
  loan: 'Loan',
  support: 'Support',
  other: 'Other',
};

export const CASH_TYPE_PRESETS = ['Personal', 'House Savings', 'Ready to collect'];
export const BANK_NAME_PRESETS = ['Bank Asia', 'Dutch Bangla Bank', 'Sonali Bank'];
export const MOBILE_WALLET_SUGGESTIONS = ['bKash', 'Nagad', 'Rocket', 'Upay'];
export const LOAN_TERM_OPTIONS: { value: LoanTerm; label: string }[] = [
  { value: 'short_term', label: 'Short term' },
  { value: 'long_term', label: 'Long term' },
];

export const getSubtypesForClass = (
  cls: AccountClass
): { value: AccountSubType; label: string }[] => {
  if (cls === 'fixed_asset') return FIXED_ASSET_SUBTYPES;
  if (cls === 'current_asset') return CURRENT_ASSET_SUBTYPES;
  return LIABILITY_SUBTYPES;
};

export const OUTFLOW_STYLE_META: Record<OutflowStyle, { label: string; color: string }> = {
  essential: { label: 'Essentials', color: '#1F4E3D' },
  bills: { label: 'Bills & Utilities', color: '#3E6B59' },
  food_transport: { label: 'Food & Transport', color: '#7D6A4F' },
  discretionary: { label: 'Discretionary', color: '#B45309' },
  sadaka: { label: 'Sadaka & Charity', color: '#2F7A5E' },
  loan_given: { label: 'Loans Given', color: '#5A6772' },
  savings_transfer: { label: 'Savings Transfers', color: '#163A2D' },
};

export const PRAYER_LIST: { key: PrayerName; label: string }[] = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

export const PRAYER_STATUS_LABEL: Record<PrayerStatus, string> = {
  pending: 'Pending',
  masjid: 'Masjid',
  home: 'Home',
  late: 'Late',
  qaza: 'Qaza',
};

export const BANGLADESH_CITIES: Record<BangladeshCity, { lat: number; lng: number }> = {
  Dhaka: { lat: 23.8103, lng: 90.4125 },
  Chattogram: { lat: 22.3569, lng: 91.7832 },
  Sylhet: { lat: 24.8949, lng: 91.8687 },
  Rajshahi: { lat: 24.3745, lng: 88.6042 },
  Khulna: { lat: 22.8456, lng: 89.5403 },
  Barishal: { lat: 22.701, lng: 90.3535 },
  Rangpur: { lat: 25.7439, lng: 89.2752 },
  Mymensingh: { lat: 24.7471, lng: 90.4203 },
};

export const createId = (prefix = 'id'): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

// South Asian digit grouping: ৳1,25,000
export const formatBDT = (amount: number, showDecimals = false): string => {
  const num = Number.isFinite(amount) ? amount : 0;
  const neg = num < 0;
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(showDecimals ? abs : Math.round(abs));
  return `${neg ? '-' : ''}৳${formatted}`;
};

export const formatBDTCompact = (amount: number): string => {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}৳${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}৳${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}৳${(abs / 1000).toFixed(1)}k`;
  return formatBDT(amount);
};

export const todayStr = (d: Date = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const monthStr = (d: Date = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

export const addDaysStr = (dateStr: string, deltaDays: number): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return todayStr(dt);
};

export const daysBetweenStr = (fromDateStr: string, toDateStr: string): number => {
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toDateStr.split('-').map(Number);
  const a = new Date(y1, (m1 || 1) - 1, d1 || 1).getTime();
  const b = new Date(y2, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.round((b - a) / 86400000);
};

export const formatShortDate = (dateStr: string): string => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export const formatFullDate = (d: Date = new Date()): string => {
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatTime12h = (hhmm: string): string => {
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr || '0', 10);
  const m = parseInt(mStr || '0', 10);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
};

export const nextCadenceDate = (dateStr: string, cadence: RecurringBill['cadence']): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (cadence === 'monthly') dt.setMonth(dt.getMonth() + 1);
  else if (cadence === 'quarterly') dt.setMonth(dt.getMonth() + 3);
  else dt.setFullYear(dt.getFullYear() + 1);
  return todayStr(dt);
};

// Lightweight astronomical prayer-time approximation (Karachi/Hanafi method, GMT+6 Bangladesh)
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;
const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

const hoursToHHMM = (hours: number): string => {
  let h = ((hours % 24) + 24) % 24;
  let totalMins = Math.round(h * 60);
  if (totalMins >= 1440) totalMins -= 1440;
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

export const calculateCityPrayerTimes = (
  city: BangladeshCity,
  date: Date = new Date()
): Record<PrayerName, string> => {
  const coords = BANGLADESH_CITIES[city] || BANGLADESH_CITIES.Dhaka;
  const tz = 6; // BST UTC+6
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);

  const b = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); // minutes
  const decl = 23.45 * Math.sin(toRad((360 * (284 + dayOfYear)) / 365)); // degrees

  const solarNoon = 12 + tz - coords.lng / 15 - eot / 60;

  const hourAngleForAlt = (altDeg: number): number => {
    const cosH =
      (Math.sin(toRad(altDeg)) - Math.sin(toRad(coords.lat)) * Math.sin(toRad(decl))) /
      (Math.cos(toRad(coords.lat)) * Math.cos(toRad(decl)));
    return toDeg(Math.acos(clamp(cosH, -1, 1))) / 15;
  };

  // Hanafi Asr shadow factor = 2
  const tanDiff = Math.tan(toRad(Math.abs(coords.lat - decl)));
  const asrAlt = toDeg(Math.atan(1 / (2 + tanDiff)));

  const fajr = solarNoon - hourAngleForAlt(-18);
  const dhuhr = solarNoon + 0.05; // 3 mins past zenith
  const asr = solarNoon + hourAngleForAlt(asrAlt);
  const maghrib = solarNoon + hourAngleForAlt(-0.833);
  const isha = solarNoon + hourAngleForAlt(-18);

  return {
    fajr: hoursToHHMM(fajr),
    dhuhr: hoursToHHMM(dhuhr),
    asr: hoursToHHMM(asr),
    maghrib: hoursToHHMM(maghrib),
    isha: hoursToHHMM(isha),
  };
};

export const calculateCitySunriseTime = (
  city: BangladeshCity,
  date: Date = new Date()
): string => {
  const coords = BANGLADESH_CITIES[city] || BANGLADESH_CITIES.Dhaka;
  const tz = 6; // BST UTC+6
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);

  const b = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); // minutes
  const decl = 23.45 * Math.sin(toRad((360 * (284 + dayOfYear)) / 365)); // degrees

  const solarNoon = 12 + tz - coords.lng / 15 - eot / 60;
  const cosH =
    (Math.sin(toRad(-0.833)) - Math.sin(toRad(coords.lat)) * Math.sin(toRad(decl))) /
    (Math.cos(toRad(coords.lat)) * Math.cos(toRad(decl)));
  const ha = toDeg(Math.acos(clamp(cosH, -1, 1))) / 15;

  return hoursToHHMM(solarNoon - ha);
};

export interface CityDaylightInfo {
  city: BangladeshCity;
  sunriseHHMM: string;
  sunsetHHMM: string;
  solarNoonHHMM: string;
  moonriseHHMM: string;
  sunrisePct: number;
  sunsetPct: number;
  moonrisePct: number;
  moonriseIsNight: boolean;
}

export const calculateCityDaylightInfo = (
  city: BangladeshCity,
  date: Date = new Date()
): CityDaylightInfo => {
  const coords = BANGLADESH_CITIES[city] || BANGLADESH_CITIES.Dhaka;
  const tz = 6; // BST UTC+6
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);

  const b = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const decl = 23.45 * Math.sin(toRad((360 * (284 + dayOfYear)) / 365));

  const solarNoon = 12 + tz - coords.lng / 15 - eot / 60;
  const cosH =
    (Math.sin(toRad(-0.833)) - Math.sin(toRad(coords.lat)) * Math.sin(toRad(decl))) /
    (Math.cos(toRad(coords.lat)) * Math.cos(toRad(decl)));
  const ha = toDeg(Math.acos(clamp(cosH, -1, 1))) / 15;

  const sunriseHours = ((solarNoon - ha) % 24 + 24) % 24;
  const sunsetHours = ((solarNoon + ha) % 24 + 24) % 24;

  // Synodic lunar phase approximation relative to known New Moon (2000-01-06 18:14 UTC)
  const jd = date.getTime() / 86400000 + 2440587.5;
  const synodic = 29.53058867;
  const lunarAge = (((jd - 2451550.1) % synodic) + synodic) % synodic;
  const phase = lunarAge / synodic; // 0 = New (rises ~sunrise), 0.5 = Full (rises ~sunset)
  const moonriseHours = (sunriseHours + phase * 24) % 24;

  const pct = (h: number) => clamp((h / 24) * 100, 0, 100);
  const sunrisePct = pct(sunriseHours);
  const sunsetPct = pct(sunsetHours);
  const moonrisePct = pct(moonriseHours);

  return {
    city,
    sunriseHHMM: hoursToHHMM(sunriseHours),
    sunsetHHMM: hoursToHHMM(sunsetHours),
    solarNoonHHMM: hoursToHHMM(solarNoon),
    moonriseHHMM: hoursToHHMM(moonriseHours),
    sunrisePct,
    sunsetPct,
    moonrisePct,
    moonriseIsNight: moonrisePct < sunrisePct || moonrisePct > sunsetPct,
  };
};

export const getEffectivePrayerTimes = (
  city: BangladeshCity,
  overrides: PrayerOverrides,
  date: Date = new Date()
): Record<PrayerName, string> => {
  const base = calculateCityPrayerTimes(city, date);
  return {
    fajr: overrides.fajr || base.fajr,
    dhuhr: overrides.dhuhr || base.dhuhr,
    asr: overrides.asr || base.asr,
    maghrib: overrides.maghrib || base.maghrib,
    isha: overrides.isha || base.isha,
  };
};

export interface NextPrayerInfo {
  name: PrayerName;
  label: string;
  timeHHMM: string;
  secondsRemaining: number;
  countdownStr: string;
  isTomorrow: boolean;
  isAlertWindow: boolean;
  activeAlertPrayer: { name: PrayerName; label: string; timeHHMM: string; isNow: boolean } | null;
}

export const getNextPrayerInfo = (
  times: Record<PrayerName, string>,
  leadMinutes: number,
  todayLog: PrayerLog | undefined,
  now: Date = new Date()
): NextPrayerInfo => {
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  let chosen: { key: PrayerName; label: string; sec: number; time: string } | null = null;
  let activeAlertPrayer: NextPrayerInfo['activeAlertPrayer'] = null;

  for (const p of PRAYER_LIST) {
    const [h, m] = times[p.key].split(':').map(Number);
    const pSec = h * 3600 + m * 60;
    const status = todayLog?.[p.key] ?? 'pending';

    // Check if within lead alert window OR within 20 min after prayer time while pending
    if (status === 'pending') {
      const diffSec = pSec - nowSec;
      if (diffSec <= leadMinutes * 60 && diffSec >= -20 * 60) {
        activeAlertPrayer = {
          name: p.key,
          label: p.label,
          timeHHMM: times[p.key],
          isNow: diffSec <= 0,
        };
      }
    }

    if (!chosen && pSec > nowSec) {
      chosen = { key: p.key, label: p.label, sec: pSec, time: times[p.key] };
    }
  }

  let isTomorrow = false;
  if (!chosen) {
    const [h, m] = times.fajr.split(':').map(Number);
    chosen = { key: 'fajr', label: 'Fajr', sec: h * 3600 + m * 60 + 86400, time: times.fajr };
    isTomorrow = true;
  }

  const secondsRemaining = Math.max(0, chosen.sec - nowSec);
  const hh = Math.floor(secondsRemaining / 3600);
  const mm = Math.floor((secondsRemaining % 3600) / 60);
  const ss = secondsRemaining % 60;
  const countdownStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;

  return {
    name: chosen.key,
    label: chosen.label,
    timeHHMM: chosen.time,
    secondsRemaining,
    countdownStr,
    isTomorrow,
    isAlertWindow: Boolean(activeAlertPrayer),
    activeAlertPrayer,
  };
};

export type PrayerWindowState = 'passed' | 'active' | 'upcoming';

export interface PrayerWindowInfo {
  key: PrayerName;
  label: string;
  timeHHMM: string;
  state: PrayerWindowState;
  remainingPct: number; // 0 for passed, 0..100 draining left->right for active, 100 for upcoming
  secondsLeft: number; // time until next prayer (if active) or until start (if upcoming)
  timeLeftLabel: string;
  isUrgent: boolean;
  isTomorrow?: boolean;
}

const formatCompactDuration = (totalSeconds: number): string => {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return '<1m';
};

const formatFullCountdown = (totalSeconds: number): string => {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const getPrayerWindowsInfo = (
  times: Record<PrayerName, string>,
  now: Date = new Date(),
  sunriseHHMM?: string
): PrayerWindowInfo[] => {
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const secs = PRAYER_LIST.map((p) => {
    const [h, m] = times[p.key].split(':').map(Number);
    return (h || 0) * 3600 + (m || 0) * 60;
  });

  // Fajr strictly ends at sunrise; time between sunrise and Dhuhr is out of prayer calculation
  let fajrEndSec = secs[1];
  if (sunriseHHMM && sunriseHHMM.includes(':')) {
    const [sh, sm] = sunriseHHMM.split(':').map(Number);
    const parsed = (sh || 0) * 3600 + (sm || 0) * 60;
    if (parsed > secs[0] && parsed < secs[1]) {
      fajrEndSec = parsed;
    }
  }

  const isBetweenSunriseAndDhuhr = nowSec >= fajrEndSec && nowSec < secs[1];

  // Determine currently running prayer index (null between sunrise and Dhuhr; Isha before Fajr)
  let activeIdx: number | null = null;
  if (!isBetweenSunriseAndDhuhr) {
    if (nowSec < secs[0]) {
      activeIdx = PRAYER_LIST.length - 1;
    } else {
      for (let i = 0; i < PRAYER_LIST.length; i++) {
        if (nowSec >= secs[i]) {
          activeIdx = i;
        }
      }
    }
  }

  // Rotate starting at the running prayer (or Dhuhr when between sunrise and Dhuhr)
  const startIdx = activeIdx !== null ? activeIdx : 1;
  const ordered: PrayerWindowInfo[] = [];
  for (let offset = 0; offset < PRAYER_LIST.length; offset++) {
    const idx = (startIdx + offset) % PRAYER_LIST.length;
    const p = PRAYER_LIST[idx];

    if (offset === 0 && activeIdx !== null) {
      // Currently running prayer window
      const beforeFajr = nowSec < secs[0];
      const startSec = beforeFajr ? secs[PRAYER_LIST.length - 1] - 86400 : secs[idx];
      const endSec = beforeFajr
        ? secs[0]
        : idx === 0
        ? fajrEndSec
        : idx < PRAYER_LIST.length - 1
        ? secs[idx + 1]
        : secs[0] + 86400;
      const total = Math.max(1, endSec - startSec);
      const secondsLeft = Math.max(0, endSec - nowSec);
      const remainingPct = clamp((secondsLeft / total) * 100, 0, 100);

      ordered.push({
        key: p.key,
        label: p.label,
        timeHHMM: times[p.key],
        state: 'active',
        remainingPct,
        secondsLeft,
        timeLeftLabel: `${formatFullCountdown(secondsLeft)} left`,
        isUrgent: secondsLeft <= 20 * 60,
        isTomorrow: false,
      });
    } else {
      // Upcoming prayers in serial (wrap into tomorrow when start <= nowSec)
      const isTomorrow = secs[idx] <= nowSec;
      const targetSec = isTomorrow ? secs[idx] + 86400 : secs[idx];
      const secondsLeft = Math.max(0, targetSec - nowSec);

      ordered.push({
        key: p.key,
        label: p.label,
        timeHHMM: times[p.key],
        state: 'upcoming',
        remainingPct: 100,
        secondsLeft,
        timeLeftLabel: `In ${formatCompactDuration(secondsLeft)}`,
        isUrgent: false,
        isTomorrow,
      });
    }
  }

  return ordered;
};

export interface JamatAlertInfo {
  key: PrayerName;
  label: string;
  jamatHHMM: string;
  secondsLeft: number;
  countdownStr: string;
  isNow: boolean;
}

export const getUpcomingJamatAlerts = (
  jamatTimes: PrayerOverrides | undefined,
  now: Date = new Date(),
  leadMinutes = 10
): JamatAlertInfo[] => {
  if (!jamatTimes) return [];
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const leadSec = Math.max(1, leadMinutes) * 60;
  const alerts: JamatAlertInfo[] = [];

  for (const p of PRAYER_LIST) {
    const val = jamatTimes[p.key];
    if (!val || !val.includes(':')) continue;
    const [h, m] = val.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) continue;
    const targetSec = h * 3600 + m * 60;
    let diff = targetSec - nowSec;
    // Handle midnight rollover (e.g., 23:55 checking 00:02 Jamat)
    if (diff < -12 * 3600) diff += 86400;

    if (diff >= -120 && diff <= leadSec) {
      const clamped = Math.max(0, diff);
      const mins = Math.floor(clamped / 60);
      const secs = clamped % 60;
      alerts.push({
        key: p.key,
        label: p.label,
        jamatHHMM: val,
        secondsLeft: clamped,
        countdownStr: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
        isNow: diff <= 30,
      });
    }
  }

  return alerts.sort((a, b) => a.secondsLeft - b.secondsLeft);
};

// Sadaka & Charity budgets are minimum goals (red & alerted until reached, green once met/exceeded)
const MIN_GOAL_PATTERN = /\b(sadaka|sadakah|sadaqa|sadaqah|charity|zakat|donation|donations)\b/i;

export const isMinimumGoalBudget = (budget: Pick<Budget, 'category' | 'isMinimumGoal'>): boolean => {
  if (typeof budget.isMinimumGoal === 'boolean') return budget.isMinimumGoal;
  return MIN_GOAL_PATTERN.test(budget.category || '');
};

export const computeBudgetSpent = (
  transactions: Transaction[],
  month: string,
  budget: Pick<Budget, 'category' | 'isMinimumGoal'>
): number => {
  const target = budget.category.trim().toLowerCase();
  const isCharityGoal =
    isMinimumGoalBudget(budget) &&
    /\b(sadaka|sadakah|sadaqa|sadaqah|charity)\b/i.test(budget.category || '');
  const includesZakatWord = /\bzakat\b/i.test(budget.category || '');

  return transactions
    .filter((tx) => {
      if (tx.type !== 'expense' || !tx.date.startsWith(month)) return false;
      const txCat = tx.category.trim().toLowerCase();
      if (txCat === target) return true;
      if (isCharityGoal && tx.outflowStyle === 'sadaka') {
        if (!includesZakatWord && txCat === 'zakat') return false;
        return true;
      }
      return false;
    })
    .reduce((sum, tx) => sum + tx.amount, 0);
};

export type BudgetStatusKind = 'over' | 'caution' | 'below_goal' | 'goal_met' | 'nominal';

export const getBudgetStatus = (
  budget: Pick<Budget, 'category' | 'limit' | 'cautionThreshold' | 'isMinimumGoal'>,
  spent: number
): { pct: number; isMinGoal: boolean; status: BudgetStatusKind; isAlert: boolean } => {
  const pct = budget.limit > 0 ? Math.round((spent / budget.limit) * 100) : 0;
  const isMinGoal = isMinimumGoalBudget(budget);

  if (isMinGoal) {
    const met = budget.limit > 0 ? spent >= budget.limit : true;
    return {
      pct,
      isMinGoal: true,
      status: met ? 'goal_met' : 'below_goal',
      isAlert: !met,
    };
  }

  const status: BudgetStatusKind =
    pct >= 100 ? 'over' : pct >= (budget.cautionThreshold || 80) ? 'caution' : 'nominal';
  return {
    pct,
    isMinGoal: false,
    status,
    isAlert: status !== 'nominal',
  };
};

// Smooth Red (#B91C1C) -> Yellow (#EAB308) -> Lime (#65A30D) -> Ledger Green (#1F4E3D)
export const getMinimumGoalColor = (
  pct: number
): { barColor: string; textColor: string; softBg: string; borderColor: string } => {
  const t = clamp(pct / 100, 0, 1);

  if (t >= 1) {
    return {
      barColor: '#1F4E3D',
      textColor: '#1F4E3D',
      softBg: '#EBF2EE',
      borderColor: 'rgba(31, 78, 61, 0.35)',
    };
  }

  const lerp = (a: number, b: number, u: number) => Math.round(a + (b - a) * u);
  const sampleStops = (stops: [number, number, number, number][], val: number): [number, number, number] => {
    for (let i = 0; i < stops.length - 1; i++) {
      const [p0, r0, g0, b0] = stops[i];
      const [p1, r1, g1, b1] = stops[i + 1];
      if (val <= p1) {
        const u = (val - p0) / Math.max(0.0001, p1 - p0);
        return [lerp(r0, r1, u), lerp(g0, g1, u), lerp(b0, b1, u)];
      }
    }
    const last = stops[stops.length - 1];
    return [last[1], last[2], last[3]];
  };

  const [r, g, b] = sampleStops(
    [
      [0, 185, 28, 28],    // #B91C1C Crimson Red
      [0.5, 234, 179, 8],  // #EAB308 Warm Yellow
      [0.75, 101, 163, 13],// #65A30D Fresh Yellow-Green
      [1, 31, 78, 61],     // #1F4E3D Deep Ledger Green
    ],
    t
  );

  // Higher-contrast text ramp on light paper backgrounds
  const [tr, tg, tb] = sampleStops(
    [
      [0, 185, 28, 28],    // #B91C1C
      [0.5, 161, 98, 7],   // #A16207
      [0.75, 77, 124, 15], // #4D7C0F
      [1, 31, 78, 61],     // #1F4E3D
    ],
    t
  );

  return {
    barColor: `rgb(${r}, ${g}, ${b})`,
    textColor: `rgb(${tr}, ${tg}, ${tb})`,
    softBg: `rgba(${r}, ${g}, ${b}, 0.10)`,
    borderColor: `rgba(${r}, ${g}, ${b}, 0.35)`,
  };
};

// Account opening/activity/closing derivation & 3-pillar Balance Sheet (+ auto-calculated Equity)
export interface AccountBalanceBreakdown {
  opening: number;
  inflow: number; // Income or Transfers In (for Assets); New Borrowing (for Liabilities)
  outflow: number; // Expense or Transfers Out (for Assets); Repayments / Transfers In (for Liabilities)
  netActivity: number; // Closing - Opening
  closing: number;
}

export interface BalanceSheetSummary {
  byAccountId: Record<string, AccountBalanceBreakdown>;
  byClass: Record<AccountClass, number>;
  fixedAssets: number;
  currentAssets: number;
  taggedGoldAssets: number;
  totalAssets: number;
  totalLiabilities: number;
  equity: number; // Total Assets - Total Liabilities
  // Aliases kept clear for connected widgets
  totalDebt: number;
  netWorth: number;
  loansFromOthers: number;
  zakatEligibleBase: number;
  zakatEstimate: number;
}

export const computeAccountBalanceMap = (
  accounts: Account[],
  transactions: Transaction[]
): Record<string, AccountBalanceBreakdown> => {
  const map: Record<string, AccountBalanceBreakdown> = {};
  const accById: Record<string, Account> = {};

  for (const acc of accounts) {
    const opening = Number(acc.openingBalance ?? acc.balance) || 0;
    accById[acc.id] = acc;
    map[acc.id] = { opening, inflow: 0, outflow: 0, netActivity: 0, closing: opening };
  }

  for (const tx of transactions) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    if (amt === 0) continue;

    const src = accById[tx.accountId];
    if (src) {
      const entry = map[src.id];
      if (src.accountClass === 'liability') {
        if (tx.type === 'transfer' || tx.type === 'income') {
          // Drawing out of a liability increases debt owed
          entry.inflow += amt;
        } else if (tx.type === 'expense') {
          // Direct payment reduces debt owed
          entry.outflow += amt;
        }
      } else {
        if (tx.type === 'income') {
          entry.inflow += amt;
        } else if (tx.type === 'expense' || tx.type === 'transfer') {
          entry.outflow += amt;
        }
      }
    }

    if (tx.type === 'transfer' && tx.destinationAccountId && tx.destinationAccountId !== tx.accountId) {
      const dest = accById[tx.destinationAccountId];
      if (dest) {
        const entry = map[dest.id];
        if (dest.accountClass === 'liability') {
          // Transferring money into a Loan/Support account pays it down
          entry.outflow += amt;
        } else {
          // Transferring into a Fixed/Current Asset increases it
          entry.inflow += amt;
        }
      }
    }
  }

  for (const acc of accounts) {
    const entry = map[acc.id];
    entry.netActivity = entry.inflow - entry.outflow;
    entry.closing = entry.opening + entry.netActivity;
  }

  return map;
};

export const isAccountZakatChecked = (acc: Pick<Account, 'isZakatEligible' | 'isZakatGold'>): boolean => {
  if (typeof acc.isZakatEligible === 'boolean') return acc.isZakatEligible;
  return Boolean(acc.isZakatGold);
};

export const computeBalanceSheet = (
  accounts: Account[],
  transactions: Transaction[] = []
): BalanceSheetSummary => {
  const byAccountId = computeAccountBalanceMap(accounts, transactions);
  const byClass: Record<AccountClass, number> = {
    fixed_asset: 0,
    current_asset: 0,
    liability: 0,
  };

  let taggedGoldAssets = 0;
  let checkedCurrentAssets = 0;
  let checkedLiabilities = 0;

  for (const acc of accounts) {
    const closing = byAccountId[acc.id]?.closing ?? (Number(acc.openingBalance ?? acc.balance) || 0);
    if (acc.accountClass === 'fixed_asset' || acc.accountClass === 'current_asset' || acc.accountClass === 'liability') {
      byClass[acc.accountClass] += closing;
    }
    if (isAccountZakatChecked(acc)) {
      if (acc.accountClass === 'fixed_asset') {
        taggedGoldAssets += Math.max(0, closing);
      } else if (acc.accountClass === 'current_asset') {
        checkedCurrentAssets += Math.max(0, closing);
      } else if (acc.accountClass === 'liability') {
        checkedLiabilities += Math.max(0, closing);
      }
    }
  }

  const fixedAssets = byClass.fixed_asset;
  const currentAssets = byClass.current_asset;
  const totalAssets = fixedAssets + currentAssets;
  const totalLiabilities = byClass.liability;
  const equity = totalAssets - totalLiabilities;
  const zakatEligibleBase = Math.max(
    0,
    taggedGoldAssets + checkedCurrentAssets - checkedLiabilities
  );
  const zakatEstimate = zakatEligibleBase * 0.025;

  return {
    byAccountId,
    byClass,
    fixedAssets,
    currentAssets,
    taggedGoldAssets,
    totalAssets,
    totalLiabilities,
    equity,
    totalDebt: totalLiabilities,
    netWorth: equity,
    loansFromOthers: totalLiabilities,
    zakatEligibleBase,
    zakatEstimate,
  };
};

export const computeAccountClosingBalance = (
  account: Account,
  transactions: Transaction[]
): number => {
  return computeAccountBalanceMap([account], transactions)[account.id]?.closing ?? account.openingBalance;
};

export const getEmptyPrayerLog = (date: string): PrayerLog => ({
  date,
  fajr: 'pending',
  dhuhr: 'pending',
  asr: 'pending',
  maghrib: 'pending',
  isha: 'pending',
});

export const getEmptyMuhasabahLog = (date: string): MuhasabahLog => ({
  date,
  goodDeedDone: false,
  goodDeedsCount: 0,
  goodDeedNote: '',
  sadakaDone: false,
  sadakaAmount: 0,
  waterGlasses: 0,
  waterDone: false,
  noLieDone: false,
  noShoutDone: false,
  badDeedsCount: 0,
});

export const countCompletedPrayers = (log?: PrayerLog): { total: number; masjid: number; home: number; late: number; qaza: number } => {
  if (!log) return { total: 0, masjid: 0, home: 0, late: 0, qaza: 0 };
  let masjid = 0;
  let home = 0;
  let late = 0;
  let qaza = 0;
  for (const p of PRAYER_LIST) {
    const s = log[p.key];
    if (s === 'masjid') masjid++;
    else if (s === 'home') home++;
    else if (s === 'late') late++;
    else if (s === 'qaza') qaza++;
  }
  return { total: masjid + home + late, masjid, home, late, qaza };
};

export const computeStreaks = (state: DuniaState) => {
  const today = todayStr();

  // Helper to check consecutive days backwards (if today isn't done yet, check starting from yesterday)
  const calcConsecutive = (predicate: (dateStr: string) => boolean): number => {
    let streak = 0;
    const startOffset = predicate(today) ? 0 : -1;
    for (let i = 0; i < 365; i++) {
      const d = addDaysStr(today, startOffset - i);
      if (predicate(d)) streak++;
      else break;
    }
    return streak;
  };

  const taskStreak = calcConsecutive((d) =>
    state.tasks.some((t) => t.completed && t.completedAt?.startsWith(d))
  );

  const prayerStreak = calcConsecutive((d) => {
    const log = state.prayerLogs[d];
    return countCompletedPrayers(log).total === 5;
  });

  const masjidStreak = calcConsecutive((d) => {
    const log = state.prayerLogs[d];
    return countCompletedPrayers(log).masjid >= 1;
  });

  const zeroBadDeedStreak = calcConsecutive((d) => {
    const m = state.muhasabahLogs[d];
    return Boolean(m && m.badDeedsCount === 0 && (m.goodDeedDone || m.noLieDone || m.noShoutDone || m.sadakaDone || m.waterDone));
  });

  const quranStreak = calcConsecutive((d) =>
    state.quranLogs.some((q) => q.date === d && q.minutes > 0)
  );

  const noSpendStreak = calcConsecutive((d) => Boolean(state.noSpendLogs[d]?.isNoSpend));

  const sadakaStreak = calcConsecutive((d) => {
    if (state.muhasabahLogs[d]?.sadakaDone) return true;
    return state.transactions.some(
      (tx) =>
        tx.type === 'expense' &&
        tx.date === d &&
        tx.outflowStyle === 'sadaka' &&
        tx.category.trim().toLowerCase() !== 'zakat'
    );
  });

  return {
    taskStreak,
    prayerStreak,
    masjidStreak,
    zeroBadDeedStreak,
    quranStreak,
    noSpendStreak,
    sadakaStreak,
  };
};

export const getMilestoneProgress = (
  milestone: RewardMilestone,
  state: DuniaState
): { current: number; target: number; pct: number; isReady: boolean } => {
  const today = todayStr();
  const streaks = computeStreaks(state);
  let current = 0;

  switch (milestone.triggerType) {
    case 'task_count':
      current = state.tasks.filter((t) => t.completed && t.completedAt?.startsWith(today)).length;
      break;
    case 'daily_streak':
      current = streaks.taskStreak;
      break;
    case 'focus_minutes': {
      const weekAgo = addDaysStr(today, -6);
      current = state.focusSessions
        .filter((s) => s.date >= weekAgo && s.date <= today)
        .reduce((acc, s) => acc + s.durationMinutes, 0);
      break;
    }
    case 'masjid_streak':
      current = streaks.masjidStreak;
      break;
    case 'zero_bad_deed_streak':
      current = streaks.zeroBadDeedStreak;
      break;
    case 'no_spend_streak':
      current = streaks.noSpendStreak;
      break;
  }

  const target = Math.max(1, milestone.threshold);
  const pct = Math.min(100, Math.round((current / target) * 100));
  const alreadyClaimedToday = milestone.lastClaimedDate === today;
  return {
    current,
    target,
    pct,
    isReady: current >= target && !alreadyClaimedToday,
  };
};

export const getEffectiveHourlyRate = (monthlyIncome: number, weeklyWorkHours: number): number => {
  const monthlyHours = Math.max(1, weeklyWorkHours * 4.33);
  return monthlyIncome > 0 ? monthlyIncome / monthlyHours : 0;
};

export const itemToMonthlyCost = (item: OpportunityScenarioItem): number => {
  if (!item.active) return 0;
  if (item.frequency === 'daily') return item.unitCost * 30.42;
  if (item.frequency === 'weekdays') return item.unitCost * 21.7;
  return item.unitCost * 4.33;
};

export interface CompoundPoint {
  year: number;
  label: string;
  rawSaved: number;
  compounded: number;
}

export const calculateDailyHabitCompounding = (
  items: OpportunityScenarioItem[],
  skipPct: number,
  annualReturnPct: number,
  horizonYears: number
): {
  monthlySaved: number;
  saved30D: number;
  saved1Y: number;
  saved5Y: number;
  saved10Y: number;
  rawTotal: number;
  compoundedTotal: number;
  gainEarned: number;
  series: CompoundPoint[];
} => {
  const baseMonthly = items.reduce((sum, item) => sum + itemToMonthlyCost(item), 0);
  const monthlySaved = baseMonthly * (clamp(skipPct, 0, 100) / 100);
  const r = clamp(annualReturnPct, 0, 40) / 100 / 12;

  const fvAtMonth = (months: number) => {
    if (r === 0) return monthlySaved * months;
    return monthlySaved * ((Math.pow(1 + r, months) - 1) / r);
  };

  const series: CompoundPoint[] = [];
  for (let y = 0; y <= horizonYears; y++) {
    const m = y * 12;
    series.push({
      year: y,
      label: y === 0 ? 'Now' : `Yr ${y}`,
      rawSaved: Math.round(monthlySaved * m),
      compounded: Math.round(fvAtMonth(m)),
    });
  }

  const rawTotal = Math.round(monthlySaved * horizonYears * 12);
  const compoundedTotal = Math.round(fvAtMonth(horizonYears * 12));

  return {
    monthlySaved,
    saved30D: Math.round(monthlySaved),
    saved1Y: Math.round(fvAtMonth(12)),
    saved5Y: Math.round(fvAtMonth(60)),
    saved10Y: Math.round(fvAtMonth(120)),
    rawTotal,
    compoundedTotal,
    gainEarned: Math.max(0, compoundedTotal - rawTotal),
    series,
  };
};

export const calculateOneOffFutureValue = (
  amount: number,
  annualReturnPct: number,
  years: number
): number => {
  const r = clamp(annualReturnPct, 0, 40) / 100;
  return Math.round(amount * Math.pow(1 + r, years));
};

// Formula-injection-safe CSV cell escaping + UTF-8 BOM for Bengali & ৳
const escapeCsvCell = (val: unknown): string => {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const downloadCsv = (filename: string, headers: string[], rows: unknown[][]) => {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const getDueReminders = (tasks: TaskItem[], now: Date = new Date()): TaskItem[] => {
  const today = todayStr(now);
  const nowMs = now.getTime();
  return tasks.filter((t) => {
    if (t.completed || !t.reminderAt) return false;
    if (t.reminderDismissedDate === today) return false;
    if (t.snoozedUntil && new Date(t.snoozedUntil).getTime() > nowMs) return false;

    const remTime = new Date(t.reminderAt).getTime();
    if (Number.isNaN(remTime)) return false;
    const triggerMs = remTime - (t.reminderLeadMinutes || 0) * 60000;
    return nowMs >= triggerMs && nowMs - remTime < 86400000;
  });
};

// =========================================================================
// Ramadan-to-Ramadan Zakat Helpers (2.5% auto-calculation, no Nisab gate)
// =========================================================================

export const GRAMS_PER_VORI = 11.664;

export const ZAKAT_CATEGORY_LABEL: Record<ZakatPaymentCategory, string> = {
  poor_miskeen: 'Poor & Miskeen',
  relatives: 'Family / Relatives',
  orphanage_madrasah: 'Orphanage / Madrasah',
  mosque_charity: 'Mosque / Charity',
  medical: 'Medical Aid',
  other: 'Other Eligible',
};

const getIslamicFormatter = (): Intl.DateTimeFormat | null => {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
  } catch {
    try {
      return new Intl.DateTimeFormat('en-u-ca-islamic', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      });
    } catch {
      return null;
    }
  }
};

export const getHijriParts = (date: Date): { year: number; month: number; day: number } => {
  const fmt = getIslamicFormatter();
  if (!fmt) {
    // Simple approximate Hijri conversion fallback if Intl islamic calendar is unavailable
    const jd = Math.floor(date.getTime() / 86400000) + 2440588;
    const l = jd - 1948440 + 10632;
    const n = Math.floor((l - 1) / 10631);
    const l2 = l - 10631 * n + 354;
    const j =
      Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
      Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
    const l3 =
      l2 -
      Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
      29;
    const month = Math.floor((24 * l3) / 709);
    const day = l3 - Math.floor((709 * month) / 24);
    const year = 30 * n + j - 30;
    return { year, month, day };
  }
  const parts = fmt.formatToParts(date);
  const year = parseInt(parts.find((p) => p.type === 'year')?.value || '1447', 10);
  const month = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10);
  const day = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);
  return { year, month, day };
};

export const estimateRamadanStartYMD = (targetHijriYear: number): string => {
  // Anchor roughly using mean Hijri year length (354.367 days) from current Hijri date
  const now = new Date();
  const cur = getHijriParts(now);
  const daysFromNow = Math.round(
    (targetHijriYear - cur.year) * 354.367 + (9 - cur.month) * 29.53 + (1 - cur.day)
  );
  const probe = new Date(now.getTime() + daysFromNow * 86400000);
  // Refine within a ±20 day window to hit exact 1 Ramadan
  for (let offset = -20; offset <= 20; offset++) {
    const candidate = new Date(probe.getTime() + offset * 86400000);
    const h = getHijriParts(candidate);
    if (h.year === targetHijriYear && h.month === 9 && h.day === 1) {
      return todayStr(candidate);
    }
  }
  return todayStr(probe);
};

export const createDefaultZakatCycle = (
  hijriYearOverride?: number,
  defaultGoldRate = 0,
  defaultGoldUnit: 'vori' | 'gram' = 'vori'
): ZakatCycle => {
  const now = new Date();
  const cur = getHijriParts(now);
  // Active Ramadan-to-Ramadan year: if before Ramadan (months 1-8), use previous year's Ramadan -> current year's Ramadan
  const startHijriYear =
    hijriYearOverride ?? (cur.month < 9 ? cur.year - 1 : cur.year);
  const startDate = estimateRamadanStartYMD(startHijriYear);
  const endDate = estimateRamadanStartYMD(startHijriYear + 1);
  return {
    id: createId('zak'),
    label: `Ramadan ${startHijriYear} → Ramadan ${startHijriYear + 1}`,
    hijriYear: startHijriYear,
    startDate,
    endDate,
    goldWeight: 0,
    goldUnit: defaultGoldUnit,
    goldRatePerUnit: defaultGoldRate,
    extraLiabilities: [],
    isLocked: false,
    payments: [],
  };
};

export const computeZakatBreakdown = (
  accounts: Account[],
  _cycle?: Pick<ZakatCycle, 'goldWeight' | 'goldUnit' | 'goldRatePerUnit' | 'extraLiabilities'>,
  transactions: Transaction[] = []
): ZakatBreakdownSnapshot => {
  const bs = computeBalanceSheet(accounts, transactions);
  let checkedFixedAssets = 0;
  let checkedCurrentAssets = 0;
  let checkedLiabilities = 0;

  for (const acc of accounts) {
    if (!isAccountZakatChecked(acc)) continue;
    const closing = Math.max(0, bs.byAccountId[acc.id]?.closing ?? (Number(acc.openingBalance ?? acc.balance) || 0));
    if (acc.accountClass === 'fixed_asset') checkedFixedAssets += closing;
    else if (acc.accountClass === 'current_asset') checkedCurrentAssets += closing;
    else if (acc.accountClass === 'liability') checkedLiabilities += closing;
  }

  const grossAssets = checkedFixedAssets + checkedCurrentAssets;
  const totalDeductions = checkedLiabilities;
  const zakatEligibleBase = Math.max(0, grossAssets - totalDeductions);
  const zakatDue = Math.round(zakatEligibleBase * 0.025);

  return {
    currentAssets: checkedCurrentAssets,
    savings: 0,
    loansGiven: 0,
    taggedGoldAssets: checkedFixedAssets,
    manualGoldValue: 0,
    grossAssets,
    loansFromOthers: checkedLiabilities,
    extraLiabilitiesTotal: 0,
    totalDeductions,
    zakatEligibleBase,
    zakatDue,
    checkedFixedAssets,
    checkedCurrentAssets,
    checkedLiabilities,
  };
};

