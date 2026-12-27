import type {
  Account,
  AccountClass,
  BangladeshCity,
  DuniaState,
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
} from '../types/dunia';

export const ACCOUNT_CLASS_META: Record<
  AccountClass,
  { label: string; shortLabel: string; group: 'asset' | 'liability' | 'income'; description: string }
> = {
  current_asset: {
    label: 'Current Assets',
    shortLabel: 'Current Asset',
    group: 'asset',
    description: 'Cash in hand, bank checking, bKash/Nagad/Rocket wallets',
  },
  saving: {
    label: 'Saving Accounts',
    shortLabel: 'Saving',
    group: 'asset',
    description: 'DPS, FDR, emergency fund, high-yield savings',
  },
  fixed_asset: {
    label: 'Fixed Assets',
    shortLabel: 'Fixed Asset',
    group: 'asset',
    description: 'Land, apartment, vehicle, gold/valuables, equipment',
  },
  loan_given: {
    label: 'Loan Given to Others',
    shortLabel: 'Loan Given',
    group: 'asset',
    description: 'Qard hasan or receivables owed to you',
  },
  loan_from: {
    label: 'Loan From Others',
    shortLabel: 'Loan From Others',
    group: 'liability',
    description: 'Personal loans, credit dues, or payables you owe',
  },
  income: {
    label: 'Income Accounts',
    shortLabel: 'Income',
    group: 'income',
    description: 'Salary, freelance, business, rental, or dividend sources',
  },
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
  now: Date = new Date()
): PrayerWindowInfo[] => {
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const secs = PRAYER_LIST.map((p) => {
    const [h, m] = times[p.key].split(':').map(Number);
    return (h || 0) * 3600 + (m || 0) * 60;
  });

  return PRAYER_LIST.map((p, idx) => {
    const startSec = secs[idx];
    const endSec = idx < PRAYER_LIST.length - 1 ? secs[idx + 1] : secs[0] + 86400;

    if (nowSec < startSec) {
      const secondsLeft = startSec - nowSec;
      return {
        key: p.key,
        label: p.label,
        timeHHMM: times[p.key],
        state: 'upcoming',
        remainingPct: 100,
        secondsLeft,
        timeLeftLabel: `In ${formatCompactDuration(secondsLeft)}`,
        isUrgent: false,
      };
    }

    if (nowSec >= startSec && nowSec < endSec) {
      const total = Math.max(1, endSec - startSec);
      const secondsLeft = endSec - nowSec;
      const remainingPct = clamp((secondsLeft / total) * 100, 0, 100);
      return {
        key: p.key,
        label: p.label,
        timeHHMM: times[p.key],
        state: 'active',
        remainingPct,
        secondsLeft,
        timeLeftLabel: `${formatFullCountdown(secondsLeft)} left`,
        isUrgent: secondsLeft <= 20 * 60,
      };
    }

    return {
      key: p.key,
      label: p.label,
      timeHHMM: times[p.key],
      state: 'passed',
      remainingPct: 0,
      secondsLeft: 0,
      timeLeftLabel: 'Passed',
      isUrgent: false,
    };
  });
};

// Net worth & 6-class balance sheet summary
export interface BalanceSheetSummary {
  byClass: Record<AccountClass, number>;
  currentAssets: number;
  savings: number;
  fixedAssets: number;
  loansGiven: number;
  loansFromOthers: number;
  incomeAccountsTotal: number;
  totalAssets: number;
  totalDebt: number;
  netWorth: number;
  zakatEligibleBase: number;
  zakatEstimate: number;
}

export const computeBalanceSheet = (accounts: Account[]): BalanceSheetSummary => {
  const byClass: Record<AccountClass, number> = {
    income: 0,
    saving: 0,
    current_asset: 0,
    fixed_asset: 0,
    loan_given: 0,
    loan_from: 0,
  };

  for (const acc of accounts) {
    byClass[acc.accountClass] = (byClass[acc.accountClass] || 0) + (acc.balance || 0);
  }

  const currentAssets = byClass.current_asset;
  const savings = byClass.saving;
  const fixedAssets = byClass.fixed_asset;
  const loansGiven = byClass.loan_given;
  const loansFromOthers = byClass.loan_from;
  const totalAssets = currentAssets + savings + fixedAssets + loansGiven;
  const totalDebt = loansFromOthers;
  const netWorth = totalAssets - totalDebt;
  const zakatEligibleBase = Math.max(0, currentAssets + savings + loansGiven - loansFromOthers);
  const zakatEstimate = zakatEligibleBase * 0.025;

  return {
    byClass,
    currentAssets,
    savings,
    fixedAssets,
    loansGiven,
    loansFromOthers,
    incomeAccountsTotal: byClass.income,
    totalAssets,
    totalDebt,
    netWorth,
    zakatEligibleBase,
    zakatEstimate,
  };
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

  return {
    taskStreak,
    prayerStreak,
    masjidStreak,
    zeroBadDeedStreak,
    quranStreak,
    noSpendStreak,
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
