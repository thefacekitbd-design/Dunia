import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Minus, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type {
  BangladeshCity,
  CustomHabit,
  DuniaState,
  HifzEntry,
  HifzStatus,
  MuhasabahLog,
  PrayerLog,
  PrayerName,
  PrayerStatus,
  QuranLog,
  ZakatCycle,
  ZakatPayment,
} from '../types/dunia';
import { ZakatSection } from './ZakatSection';
import { PrayerMonthCalendar, PrayerYearGrid } from './PrayerCalendarLedger';
import { PrayerCumulativeChart } from './PrayerCumulativeChart';
import {
  addDaysStr,
  BANGLADESH_CITIES,
  calculateCitySunriseTime,
  computeStreaks,
  countCompletedPrayers,
  createId,
  formatBDT,
  formatTime12h,
  getEmptyMuhasabahLog,
  getEmptyPrayerLog,
  NextPrayerInfo,
  PRAYER_LIST,
  todayStr,
} from '../lib/calculations';

interface IslamicViewProps {
  state: DuniaState;
  prayerTimes: Record<PrayerName, string>;
  nextPrayer: NextPrayerInfo;
  onUpdatePrayer: (date: string, prayer: PrayerName, status: PrayerStatus) => void;
  onUpdatePrayerLog: (date: string, patch: Partial<PrayerLog>) => void;
  onUpdateMuhasabah: (date: string, patch: Partial<MuhasabahLog>) => void;
  onLogSadakaExpense: (amount: number, accountId: string) => void;
  onUpdateProfile: (patch: Partial<DuniaState['profile']>) => void;
  onAddQuranLog: (log: QuranLog) => void;
  onDeleteQuranLog: (id: string) => void;
  onSaveHifz: (entry: HifzEntry) => void;
  onDeleteHifz: (id: string) => void;
  onAddHabit: (habit: CustomHabit) => void;
  onDeleteHabit: (id: string) => void;
  onToggleHabitLog: (habitId: string, date: string) => void;
  onSaveZakatCycle: (cycle: ZakatCycle) => void;
  onRecordZakatPayment: (cycle: ZakatCycle, payment: ZakatPayment, deductAccountId?: string) => void;
  onRequestDeleteZakatPayment: (cycleId: string, payment: ZakatPayment) => void;
  onNavigateAccounts: () => void;
}

export const IslamicView: React.FC<IslamicViewProps> = ({
  state,
  prayerTimes,
  nextPrayer,
  onUpdatePrayer,
  onUpdatePrayerLog,
  onUpdateMuhasabah,
  onLogSadakaExpense,
  onUpdateProfile,
  onAddQuranLog,
  onDeleteQuranLog,
  onSaveHifz,
  onDeleteHifz,
  onAddHabit,
  onDeleteHabit,
  onToggleHabitLog,
  onSaveZakatCycle,
  onRecordZakatPayment,
  onRequestDeleteZakatPayment,
  onNavigateAccounts,
}) => {
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [showPrayerSettings, setShowPrayerSettings] = useState(false);
  const [consistencyView, setConsistencyView] = useState<'7day' | 'month' | 'year'>('7day');
  const [calendarYear, setCalendarYear] = useState(() => Number(todayStr().slice(0, 4)));
  const [calendarMonth, setCalendarMonth] = useState(() => Number(todayStr().slice(5, 7)) - 1);

  // Quran Timer (local state only — zero Drive writes per tick)
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [quranNote, setQuranNote] = useState('');
  const [manualMin, setManualMin] = useState('');

  // Sadaka expense link
  const [sadakaInput, setSadakaInput] = useState('');
  const [sadakaAccountId, setSadakaAccountId] = useState(
    state.accounts.find((a) => a.accountClass === 'current_asset')?.id || state.accounts[0]?.id || ''
  );

  // Custom daily habit
  const [newHabitName, setNewHabitName] = useState('');

  // Hifz entry form
  const [surahName, setSurahName] = useState('');
  const [surahNum, setSurahNum] = useState('');
  const [startAyah, setStartAyah] = useState('1');
  const [endAyah, setEndAyah] = useState('5');
  const [hifzStatus, setHifzStatus] = useState<HifzStatus>('learning');

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const today = todayStr();
  const sunriseHHMM = useMemo(
    () => calculateCitySunriseTime(state.profile.city),
    [state.profile.city, today]
  );
  const streaks = useMemo(() => computeStreaks(state), [state]);
  const dayPrayer = state.prayerLogs[selectedDate] || getEmptyPrayerLog(selectedDate);
  const dayCounts = countCompletedPrayers(dayPrayer);
  const dayMuh = state.muhasabahLogs[selectedDate] || getEmptyMuhasabahLog(selectedDate);
  const goodDeedsCount = dayMuh.goodDeedsCount ?? (dayMuh.goodDeedDone ? 1 : 0);

  const dayQuranMinutes = useMemo(
    () =>
      state.quranLogs
        .filter((q) => q.date === selectedDate)
        .reduce((s, q) => s + q.minutes, 0),
    [state.quranLogs, selectedDate]
  );

  const quran7Day = useMemo(() => {
    const rows = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDaysStr(today, -i);
      const mins = state.quranLogs
        .filter((q) => q.date === d)
        .reduce((s, q) => s + q.minutes, 0);
      rows.push({ label: d.slice(5), minutes: mins });
    }
    return rows;
  }, [state.quranLogs, today]);

  const last7PrayerMatrix = useMemo(() => {
    const rows = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDaysStr(today, -i);
      rows.push({ date: d, label: d.slice(5), log: state.prayerLogs[d] || getEmptyPrayerLog(d) });
    }
    return rows;
  }, [state.prayerLogs, today]);

  const hifzStats = useMemo(() => {
    let memorized = 0;
    let learning = 0;
    let review = 0;
    for (const e of state.hifzEntries) {
      if (e.status === 'memorized') memorized += e.verseCount;
      else if (e.status === 'learning') learning += e.verseCount;
      else review += e.verseCount;
    }
    return { memorized, learning, review, total: memorized + learning + review };
  }, [state.hifzEntries]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSaveTimerSession = () => {
    const mins = Math.max(1, Math.round(timerSeconds / 60));
    onAddQuranLog({
      id: createId('ql'),
      date: selectedDate,
      minutes: mins,
      note: quranNote.trim() || 'Quran recitation session',
      source: 'timer',
      createdAt: new Date().toISOString(),
    });
    setTimerRunning(false);
    setTimerSeconds(0);
    setQuranNote('');
  };

  const handleAddManualQuran = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Number(manualMin) || 0);
    if (!mins) return;
    onAddQuranLog({
      id: createId('ql'),
      date: selectedDate,
      minutes: mins,
      note: quranNote.trim() || 'Quran reading',
      source: 'manual',
      createdAt: new Date().toISOString(),
    });
    setManualMin('');
    setQuranNote('');
  };

  const handleAddHifz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!surahName.trim()) return;
    const s = Math.max(1, Number(startAyah) || 1);
    const end = Math.max(s, Number(endAyah) || s);
    onSaveHifz({
      id: createId('hf'),
      surahName: surahName.trim(),
      surahNumber: Math.min(114, Math.max(1, Number(surahNum) || 1)),
      startAyah: s,
      endAyah: end,
      verseCount: end - s + 1,
      status: hifzStatus,
      lastReviewedDate: today,
    });
    setSurahName('');
  };

  const handleSaveSadaka = () => {
    const amt = Math.max(0, Number(sadakaInput) || 0);
    onUpdateMuhasabah(selectedDate, { sadakaDone: true, sadakaAmount: amt });
    if (amt > 0 && sadakaAccountId) {
      onLogSadakaExpense(amt, sadakaAccountId);
    }
    setSadakaInput('');
  };

  return (
    <div className="space-y-6">
      {/* Top date picker + streak summary */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-md border border-ledger bg-sheet px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
          />
          {selectedDate !== today && (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="text-xs font-medium text-ledger-green hover:underline"
            >
              Jump to today
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
          <span>Prayer streak: <strong className="font-mono text-ink">{streaks.prayerStreak}d</strong></span>
          <span>Masjid streak: <strong className="font-mono text-ledger-green">{streaks.masjidStreak}d</strong></span>
          <span>Zero bad deeds: <strong className="font-mono text-ledger-green">{streaks.zeroBadDeedStreak}d</strong></span>
          <span>Quran streak: <strong className="font-mono text-ink">{streaks.quranStreak}d</strong></span>
          <a
            href="#zakat-ledger"
            className="font-medium text-ledger-green hover:underline whitespace-nowrap shrink-0"
          >
            Zakat (2.5%) ↓
          </a>
        </div>
      </section>

      {/* Ramadan-to-Ramadan Zakat Auto-Calculator & Spending Ledger */}
      <ZakatSection
        state={state}
        onSaveCycle={onSaveZakatCycle}
        onRecordPayment={onRecordZakatPayment}
        onRequestDeletePayment={onRequestDeleteZakatPayment}
        onNavigateAccounts={onNavigateAccounts}
      />

      {/* 5 Daily Prayers + City Presets & Manual Override + Silent Countdown */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ledger pb-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              5 Daily Prayers · Masjid or Home
            </h2>
            <p className="text-xs text-ink-muted">
              {state.profile.city} schedule · Next: {nextPrayer.label} in{' '}
              <span className="font-mono tabular-nums text-ink">{nextPrayer.countdownStr}</span>{' '}
              (visual alert, no sound)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPrayerSettings((v) => !v)}
            className="rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger/50 whitespace-nowrap"
          >
            {showPrayerSettings ? 'Hide Times & City' : 'City & Manual Times'}
          </button>
        </div>

        {showPrayerSettings && (
          <div className="mt-4 rounded-md border border-ledger bg-paper/60 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-7">
              <div className="lg:col-span-1">
                <label className="block text-xs text-ink-muted">City Preset</label>
                <select
                  value={state.profile.city}
                  onChange={(e) => onUpdateProfile({ city: e.target.value as BangladeshCity })}
                  className="mt-1 w-full rounded border border-ledger bg-sheet px-2 py-1.5 text-xs text-ink"
                >
                  {Object.keys(BANGLADESH_CITIES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-1">
                <label className="block text-xs text-ink-muted">Alert Lead (min)</label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={state.profile.prayerLeadMinutes}
                  onChange={(e) =>
                    onUpdateProfile({ prayerLeadMinutes: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="mt-1 w-full rounded border border-ledger bg-sheet px-2 py-1.5 font-mono text-xs text-ink"
                />
              </div>
              {PRAYER_LIST.map((p) => (
                <div key={p.key}>
                  <label className="block text-xs text-ink-muted">{p.label} Override</label>
                  <input
                    type="time"
                    value={state.profile.prayerOverrides[p.key] || prayerTimes[p.key]}
                    onChange={(e) =>
                      onUpdateProfile({
                        prayerOverrides: {
                          ...state.profile.prayerOverrides,
                          [p.key]: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full rounded border border-ledger bg-sheet px-2 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-ledger/70 pt-3">
              <p className="mb-2 text-xs font-medium text-ink">
                Mosque Jamat Times <span className="font-normal text-ink-muted">· Alerts 10 min before</span>
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {PRAYER_LIST.map((p) => (
                  <div key={`jamat_${p.key}`}>
                    <label className="block text-xs text-ink-muted">{p.label} Jamat</label>
                    <input
                      type="time"
                      value={state.profile.jamatTimes?.[p.key] || ''}
                      onChange={(e) => {
                        const next = { ...(state.profile.jamatTimes || {}) };
                        if (e.target.value) next[p.key] = e.target.value;
                        else delete next[p.key];
                        onUpdateProfile({ jamatTimes: next });
                      }}
                      className="mt-1 w-full rounded border border-ledger bg-sheet px-2 py-1.5 font-mono text-xs text-ink"
                    />
                  </div>
                ))}
              </div>
            </div>
            {Object.keys(state.profile.prayerOverrides).length > 0 && (
              <button
                type="button"
                onClick={() => onUpdateProfile({ prayerOverrides: {} })}
                className="mt-3 text-xs text-ledger-green hover:underline"
              >
                Reset all overrides to {state.profile.city} preset
              </button>
            )}
          </div>
        )}

        <div className="mt-4 divide-y divide-ledger">
          {PRAYER_LIST.map((p) => {
            const st = dayPrayer[p.key];
            return (
              <div
                key={p.key}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-baseline gap-3">
                  <span className="w-20 text-sm font-medium text-ink">{p.label}</span>
                  <span className="font-mono text-xs tabular-nums text-ink-muted">
                    {formatTime12h(prayerTimes[p.key])}
                    {p.key === 'fajr' && (
                      <span className="ml-1.5 text-[11px] text-ink-muted/80">
                        · ends {formatTime12h(sunriseHHMM)} (Sunrise)
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['masjid', 'home', 'late', 'qaza', 'pending'] as PrayerStatus[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onUpdatePrayer(selectedDate, p.key, opt)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize whitespace-nowrap ${
                        st === opt
                          ? opt === 'masjid'
                            ? 'border-ledger-green bg-ledger-green text-white'
                            : opt === 'home'
                            ? 'border-ledger-green/40 bg-ledger-green-soft text-ledger-green'
                            : opt === 'late'
                            ? 'border-ledger-amber/40 bg-ledger-amber-soft text-ledger-amber'
                            : opt === 'qaza'
                            ? 'border-ledger-crimson/40 bg-ledger-crimson-soft text-ledger-crimson'
                            : 'border-ink-muted bg-paper text-ink'
                          : 'border-ledger bg-sheet text-ink-muted hover:text-ink'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Prayer Consistency Panel: 7-Day (read-only) | Month Calendar | Year Grid */}
        <div className="mt-5 overflow-x-auto border-t border-ledger pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">
              {consistencyView === '7day'
                ? `7-day consistency · ${selectedDate === today ? 'Today' : selectedDate}: ${dayCounts.total}/5 completed (${dayCounts.masjid} Masjid, ${dayCounts.home} Home)`
                : consistencyView === 'month'
                ? 'Monthly prayer ledger · Click any day to edit all 5 prayers'
                : 'Yearly prayer summary · Click any month to inspect and edit'}
            </p>
            <div className="flex items-center gap-0.5 rounded-md bg-paper p-0.5">
              {(
                [
                  { id: '7day', label: '7-Day' },
                  { id: 'month', label: 'Month' },
                  { id: 'year', label: 'Year' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setConsistencyView(tab.id)}
                  className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                    consistencyView === tab.id
                      ? 'bg-sheet text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {consistencyView === '7day' && (
            <>
              <table className="w-full min-w-[440px] text-center text-xs">
                <thead>
                  <tr className="text-ink-muted">
                    <th className="py-1 text-left font-medium">Prayer</th>
                    {last7PrayerMatrix.map((col) => (
                      <th key={col.date} className="py-1 font-mono font-normal">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ledger/60">
                  {PRAYER_LIST.map((p) => (
                    <tr key={p.key}>
                      <td className="py-1.5 text-left font-medium text-ink">{p.label}</td>
                      {last7PrayerMatrix.map((col) => {
                        const s = col.log[p.key];
                        return (
                          <td key={col.date} className="py-1.5">
                            <span
                              title={`${p.label} on ${col.date}: ${s}`}
                              className={`inline-flex h-6 w-12 items-center justify-center rounded font-mono text-[11px] ${
                                s === 'masjid'
                                  ? 'bg-ledger-green text-white'
                                  : s === 'home'
                                  ? 'bg-ledger-green-soft text-ledger-green'
                                  : s === 'late'
                                  ? 'bg-ledger-amber-soft text-ledger-amber'
                                  : s === 'qaza'
                                  ? 'bg-ledger-crimson-soft text-ledger-crimson'
                                  : 'bg-paper text-ink-muted'
                              }`}
                            >
                              {s === 'masjid'
                                ? 'M'
                                : s === 'home'
                                ? 'H'
                                : s === 'late'
                                ? 'L'
                                : s === 'qaza'
                                ? 'Q'
                                : '·'}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="border-t border-ledger text-[11px] text-ink-muted">
                    <td className="py-1.5 text-left font-medium">Total</td>
                    {last7PrayerMatrix.map((col) => {
                      const total = countCompletedPrayers(col.log).total;
                      return (
                        <td
                          key={`tot_${col.date}`}
                          className={`py-1.5 font-mono tabular-nums ${
                            total === 5 ? 'font-semibold text-ledger-green' : ''
                          }`}
                        >
                          {total}/5
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-ink-muted">
                M Masjid · H Home · L Late · Q Qaza · Switch to Month to edit past days
              </p>
            </>
          )}

          {consistencyView === 'month' && (
            <PrayerMonthCalendar
              prayerLogs={state.prayerLogs}
              year={calendarYear}
              month={calendarMonth}
              onChangeMonthYear={(y, m) => {
                setCalendarYear(y);
                setCalendarMonth(m);
              }}
              onUpdatePrayer={onUpdatePrayer}
              onUpdatePrayerLog={onUpdatePrayerLog}
            />
          )}

          {consistencyView === 'year' && (
            <PrayerYearGrid
              prayerLogs={state.prayerLogs}
              year={calendarYear}
              onChangeYear={setCalendarYear}
              onSelectMonth={(y, m) => {
                setCalendarYear(y);
                setCalendarMonth(m);
                setConsistencyView('month');
              }}
            />
          )}
        </div>
      </section>

      {/* 5-Prayer Cumulative Ledger Line Chart */}
      <PrayerCumulativeChart prayerLogs={state.prayerLogs} />

      {/* Daily Muhasabah Checklist */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Daily Muhasabah Checklist
          </h2>
          <p className="text-xs text-ink-muted">
            Self-accountability items for {selectedDate} · Honest private tracking
          </p>

          <div className="mt-4 divide-y divide-ledger">
            {/* Sadaka + Optional Cash Outflow ledger sync */}
            <div className="py-3.5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onUpdateMuhasabah(selectedDate, { sadakaDone: !dayMuh.sadakaDone })}
                  className="flex items-center gap-3 text-left"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded border ${
                      dayMuh.sadakaDone
                        ? 'border-ledger-green bg-ledger-green text-white'
                        : 'border-ledger bg-paper text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-sm font-medium text-ink">
                    Sadaka given {dayMuh.sadakaAmount > 0 ? `(${formatBDT(dayMuh.sadakaAmount)})` : ''}
                  </span>
                </button>
                <span className="text-xs text-ink-muted">{dayMuh.sadakaDone ? 'Done' : 'Pending'}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min="0"
                  value={sadakaInput}
                  onChange={(e) => setSadakaInput(e.target.value)}
                  placeholder="Amount (৳)"
                  className="w-28 rounded-md border border-ledger bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                />
                {state.accounts.length > 0 && (
                  <select
                    value={sadakaAccountId}
                    onChange={(e) => setSadakaAccountId(e.target.value)}
                    className="rounded-md border border-ledger bg-paper px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="">Don&apos;t log to ledger</option>
                    {state.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        Log from {a.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleSaveSadaka}
                  className="rounded-md bg-ledger-green px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  Record Sadaka
                </button>
              </div>
            </div>

            {/* Water */}
            <div className="flex items-center justify-between py-3.5">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    dayMuh.waterDone
                      ? 'border-ledger-green bg-ledger-green text-white'
                      : 'border-ledger bg-paper text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-sm font-medium text-ink">Drinking enough water</p>
                  <p className="text-xs text-ink-muted">Target: {state.profile.dailyWaterTarget} glasses</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(0, dayMuh.waterGlasses - 1);
                    onUpdateMuhasabah(selectedDate, {
                      waterGlasses: next,
                      waterDone: next >= state.profile.dailyWaterTarget,
                    });
                  }}
                  className="rounded border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/40"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-12 text-center font-mono text-xs tabular-nums text-ink">
                  {dayMuh.waterGlasses}/{state.profile.dailyWaterTarget}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = dayMuh.waterGlasses + 1;
                    onUpdateMuhasabah(selectedDate, {
                      waterGlasses: next,
                      waterDone: next >= state.profile.dailyWaterTarget,
                    });
                  }}
                  className="rounded border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/40"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Didn't lie */}
            <button
              type="button"
              onClick={() => onUpdateMuhasabah(selectedDate, { noLieDone: !dayMuh.noLieDone })}
              className="flex w-full items-center justify-between py-3.5 text-left"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    dayMuh.noLieDone
                      ? 'border-ledger-green bg-ledger-green text-white'
                      : 'border-ledger bg-paper text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="text-sm font-medium text-ink">Didn&apos;t make any lie</span>
              </div>
              <span className="text-xs text-ink-muted">{dayMuh.noLieDone ? 'Done' : 'Pending'}</span>
            </button>

            {/* Shouted at no one */}
            <button
              type="button"
              onClick={() => onUpdateMuhasabah(selectedDate, { noShoutDone: !dayMuh.noShoutDone })}
              className="flex w-full items-center justify-between py-3.5 text-left"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    dayMuh.noShoutDone
                      ? 'border-ledger-green bg-ledger-green text-white'
                      : 'border-ledger bg-paper text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="text-sm font-medium text-ink">Shouted at no one</span>
              </div>
              <span className="text-xs text-ink-muted">{dayMuh.noShoutDone ? 'Done' : 'Pending'}</span>
            </button>

            {/* Number of Good Deeds */}
            <div className="py-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-ink">Number of good deeds</p>
                  <p className="text-xs text-ink-muted">Higher is better · aim for at least 1 every day</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(0, goodDeedsCount - 1);
                      onUpdateMuhasabah(selectedDate, {
                        goodDeedsCount: next,
                        goodDeedDone: next > 0,
                      });
                    }}
                    className="rounded border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/40"
                    aria-label="Decrease good deeds count"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span
                    className={`w-10 text-center font-mono text-base font-semibold tabular-nums ${
                      goodDeedsCount >= 1 ? 'text-ledger-green' : 'text-ink-muted'
                    }`}
                  >
                    {goodDeedsCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = goodDeedsCount + 1;
                      onUpdateMuhasabah(selectedDate, {
                        goodDeedsCount: next,
                        goodDeedDone: next > 0,
                      });
                    }}
                    className="rounded border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/40"
                    aria-label="Increase good deeds count"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={dayMuh.goodDeedNote}
                onChange={(e) => onUpdateMuhasabah(selectedDate, { goodDeedNote: e.target.value })}
                placeholder="Write a brief note of today's good deed..."
                className="mt-2 w-full rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>

            {/* Number of Bad Deeds */}
            <div className="flex items-center justify-between py-3.5">
              <div>
                <p className="text-sm font-medium text-ink">Number of bad deeds</p>
                <p className="text-xs text-ink-muted">Lower is better · aim for 0 every day</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMuhasabah(selectedDate, {
                      badDeedsCount: Math.max(0, dayMuh.badDeedsCount - 1),
                    })
                  }
                  className="rounded border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/40"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span
                  className={`w-10 text-center font-mono text-base font-semibold tabular-nums ${
                    dayMuh.badDeedsCount === 0 ? 'text-ledger-green' : 'text-ledger-crimson'
                  }`}
                >
                  {dayMuh.badDeedsCount}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMuhasabah(selectedDate, {
                      badDeedsCount: dayMuh.badDeedsCount + 1,
                    })
                  }
                  className="rounded border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/40"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Custom Daily Habits */}
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-ink">Custom Daily Deeds</h2>
          <p className="text-xs text-ink-muted">Add your own daily spiritual or personal habits</p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newHabitName.trim()) return;
              onAddHabit({
                id: createId('hab'),
                name: newHabitName.trim(),
                createdAt: new Date().toISOString(),
              });
              setNewHabitName('');
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={newHabitName}
              onChange={(e) => setNewHabitName(e.target.value)}
              placeholder="e.g., Tahajjud, Morning Adhkar..."
              className="flex-1 rounded-md border border-ledger bg-paper px-3 py-1.5 text-sm text-ink focus:border-ledger-green focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-ledger-green px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Add
            </button>
          </form>

          <div className="mt-4 divide-y divide-ledger">
            {state.customHabits.length === 0 ? (
              <p className="py-4 text-xs text-ink-muted">No custom deeds added yet.</p>
            ) : (
              state.customHabits.map((h) => {
                const done = Boolean(state.habitLogs[`${h.id}_${selectedDate}`]?.done);
                return (
                  <div key={h.id} className="flex items-center justify-between py-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleHabitLog(h.id, selectedDate)}
                      className="flex items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded border ${
                          done
                            ? 'border-ledger-green bg-ledger-green text-white'
                            : 'border-ledger bg-paper text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-sm text-ink">{h.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHabit(h.id)}
                      className="rounded p-1 text-ink-muted hover:text-ledger-crimson"
                      aria-label={`Remove ${h.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Quran Reading Time & Hifz Memorization */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Reading Quran Time */}
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">Reading Quran Time</h2>
              <p className="text-xs text-ink-muted">
                {dayQuranMinutes} / {state.profile.dailyQuranMinutesTarget} min target on{' '}
                {selectedDate}
              </p>
            </div>
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              {formatTimer(timerSeconds)}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {timerRunning ? 'Pause' : 'Start Timer'}
            </button>
            <button
              type="button"
              onClick={handleSaveTimerSession}
              disabled={timerSeconds < 10}
              className="rounded-md border border-ledger bg-paper px-3 py-2 text-xs font-medium text-ink hover:bg-ledger/40 disabled:opacity-40"
            >
              Save Session
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(0);
              }}
              className="rounded-md border border-ledger px-2.5 py-2 text-xs text-ink-muted hover:text-ink"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <form onSubmit={handleAddManualQuran} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              type="number"
              min="1"
              value={manualMin}
              onChange={(e) => setManualMin(e.target.value)}
              placeholder="Min"
              className="rounded-md border border-ledger bg-paper px-2.5 py-1.5 font-mono text-xs text-ink sm:col-span-2"
            />
            <input
              type="text"
              value={quranNote}
              onChange={(e) => setQuranNote(e.target.value)}
              placeholder="Surah / Juz / pages note"
              className="rounded-md border border-ledger bg-paper px-2.5 py-1.5 text-xs text-ink sm:col-span-7"
            />
            <button
              type="submit"
              className="rounded-md border border-ledger bg-sheet px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper sm:col-span-3"
            >
              Log Manual
            </button>
          </form>

          <div className="mt-4 h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quran7Day}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#6B665D', fontSize: 11 }} axisLine={{ stroke: '#E4DFD4' }} tickLine={false} />
                <YAxis tick={{ fill: '#6B665D', fontSize: 11 }} axisLine={false} tickLine={false} width={30} />
                <Tooltip contentStyle={{ backgroundColor: '#FCFBF8', borderColor: '#E4DFD4', borderRadius: '6px', fontSize: '12px' }} />
                <Bar dataKey="minutes" name="Minutes" fill="#1F4E3D" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 max-h-36 divide-y divide-ledger overflow-y-auto">
            {state.quranLogs.slice(0, 8).map((q) => (
              <div key={q.id} className="flex items-center justify-between py-2 text-xs">
                <div>
                  <span className="font-mono text-ink-muted">{q.date}</span>
                  <span className="mx-1.5 text-ink-muted">·</span>
                  <span className="font-medium text-ink">{q.minutes} min</span>
                  {q.note && <span className="ml-1.5 text-ink-muted">{q.note}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteQuranLog(q.id)}
                  className="text-ink-muted hover:text-ledger-crimson"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Memorizing Quran Verses (Hifz) */}
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Memorizing Quran Verses (Hifz)
              </h2>
              <p className="text-xs text-ink-muted">
                Memorized {hifzStats.memorized} · Learning {hifzStats.learning} · Review{' '}
                {hifzStats.review} verses
              </p>
            </div>
            <span className="font-mono text-sm font-semibold tabular-nums text-ledger-green">
              {hifzStats.memorized} Ayah
            </span>
          </div>

          <form onSubmit={handleAddHifz} className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-6">
            <input
              type="text"
              required
              value={surahName}
              onChange={(e) => setSurahName(e.target.value)}
              placeholder="Surah name"
              className="col-span-2 rounded-md border border-ledger bg-paper px-2.5 py-1.5 text-xs text-ink"
            />
            <input
              type="number"
              min="1"
              max="114"
              value={surahNum}
              onChange={(e) => setSurahNum(e.target.value)}
              placeholder="#"
              className="rounded-md border border-ledger bg-paper px-2 py-1.5 font-mono text-xs text-ink"
            />
            <input
              type="number"
              min="1"
              value={startAyah}
              onChange={(e) => setStartAyah(e.target.value)}
              placeholder="From"
              className="rounded-md border border-ledger bg-paper px-2 py-1.5 font-mono text-xs text-ink"
            />
            <input
              type="number"
              min="1"
              value={endAyah}
              onChange={(e) => setEndAyah(e.target.value)}
              placeholder="To"
              className="rounded-md border border-ledger bg-paper px-2 py-1.5 font-mono text-xs text-ink"
            />
            <button
              type="submit"
              className="rounded-md bg-ledger-green px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Add
            </button>
          </form>

          <div className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
            <span>Initial status:</span>
            {(['learning', 'memorized', 'needs_review'] as HifzStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setHifzStatus(s)}
                className={`rounded px-2 py-0.5 ${
                  hifzStatus === s ? 'bg-ledger-green text-white' : 'bg-paper text-ink'
                }`}
              >
                {s === 'needs_review' ? 'Review' : s}
              </button>
            ))}
          </div>

          <div className="mt-4 divide-y divide-ledger">
            {state.hifzEntries.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                No Hifz entries yet. Add your first Surah and Ayah range above.
              </p>
            ) : (
              state.hifzEntries.map((entry) => (
                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {entry.surahNumber}. {entry.surahName}
                    </p>
                    <p className="font-mono text-xs text-ink-muted">
                      Ayah {entry.startAyah}–{entry.endAyah} ({entry.verseCount} verses) · Reviewed{' '}
                      {entry.lastReviewedDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={entry.status}
                      onChange={(e) =>
                        onSaveHifz({
                          ...entry,
                          status: e.target.value as HifzStatus,
                          lastReviewedDate: today,
                        })
                      }
                      className="rounded border border-ledger bg-paper px-2 py-1 text-xs text-ink"
                    >
                      <option value="learning">Learning</option>
                      <option value="memorized">Memorized</option>
                      <option value="needs_review">Needs Review</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteHifz(entry.id)}
                      className="rounded p-1 text-ink-muted hover:text-ledger-crimson"
                      aria-label="Delete Hifz entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
