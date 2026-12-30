import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PrayerLog, PrayerName, PrayerStatus } from '../types/dunia';
import {
  addDaysStr,
  countCompletedPrayers,
  getEmptyPrayerLog,
  PRAYER_LIST,
  todayStr,
} from '../lib/calculations';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PRAYER_SHORT: Record<PrayerName, string> = {
  fajr: 'F',
  dhuhr: 'D',
  asr: 'A',
  maghrib: 'M',
  isha: 'I',
};

const pad2 = (n: number) => String(n).padStart(2, '0');
const toDateStr = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

const formatReadableDate = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const statusGlyph = (s: PrayerStatus): string =>
  s === 'masjid' ? 'M' : s === 'home' ? 'H' : s === 'late' ? 'L' : s === 'qaza' ? 'Q' : '·';

const statusChipClass = (s: PrayerStatus): string =>
  s === 'masjid'
    ? 'bg-ledger-green text-white'
    : s === 'home'
    ? 'bg-ledger-green-soft text-ledger-green'
    : s === 'late'
    ? 'bg-ledger-amber-soft text-ledger-amber'
    : s === 'qaza'
    ? 'bg-ledger-crimson-soft text-ledger-crimson'
    : 'bg-paper text-ink-muted';

interface PrayerMonthCalendarProps {
  prayerLogs: Record<string, PrayerLog>;
  year: number;
  month: number; // 0..11
  onChangeMonthYear: (year: number, month: number) => void;
  onUpdatePrayer: (date: string, prayer: PrayerName, status: PrayerStatus) => void;
  onUpdatePrayerLog: (date: string, patch: Partial<PrayerLog>) => void;
}

export const PrayerMonthCalendar: React.FC<PrayerMonthCalendarProps> = ({
  prayerLogs,
  year,
  month,
  onChangeMonthYear,
  onUpdatePrayer,
  onUpdatePrayerLog,
}) => {
  const today = todayStr();
  const [editorDate, setEditorDate] = useState<string | null>(null);

  useEffect(() => {
    if (!editorDate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditorDate(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editorDate]);

  const firstWeekday = new Date(year, month, 1).getDay();
  const totalDays = daysInMonth(year, month);

  const cells: (number | null)[] = useMemo(() => {
    const arr: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) arr.push(null);
    for (let d = 1; d <= totalDays; d++) arr.push(d);
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [firstWeekday, totalDays]);

  const summary = useMemo(() => {
    let completed = 0;
    let masjid = 0;
    let home = 0;
    let late = 0;
    let qaza = 0;
    let perfectDays = 0;
    let elapsedDays = 0;

    for (let d = 1; d <= totalDays; d++) {
      const ds = toDateStr(year, month, d);
      if (ds <= today) elapsedDays++;
      const c = countCompletedPrayers(prayerLogs[ds]);
      completed += c.total;
      masjid += c.masjid;
      home += c.home;
      late += c.late;
      qaza += c.qaza;
      if (c.total === 5) perfectDays++;
    }
    return { completed, masjid, home, late, qaza, perfectDays, elapsedDays };
  }, [prayerLogs, year, month, totalDays, today]);

  const stepMonth = (delta: number) => {
    const dt = new Date(year, month + delta, 1);
    onChangeMonthYear(dt.getFullYear(), dt.getMonth());
  };

  const jumpToToday = () => {
    const [ty, tm] = today.split('-').map(Number);
    onChangeMonthYear(ty, tm - 1);
  };

  const editorLog = editorDate ? prayerLogs[editorDate] || getEmptyPrayerLog(editorDate) : null;
  const editorCounts = editorLog ? countCompletedPrayers(editorLog) : null;

  const yearOptions = useMemo(() => {
    const curY = Number(today.slice(0, 4));
    const list: number[] = [];
    for (let y = curY - 4; y <= curY + 1; y++) list.push(y);
    if (!list.includes(year)) list.push(year);
    return list.sort((a, b) => a - b);
  }, [today, year]);

  return (
    <div className="space-y-3">
      {/* Month / Year Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            aria-label="Previous month"
            className="rounded-md border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <select
            value={month}
            onChange={(e) => onChangeMonthYear(year, Number(e.target.value))}
            aria-label="Select month"
            className="rounded-md border border-ledger bg-paper px-2.5 py-1.5 text-xs font-medium text-ink focus:border-ledger-green focus:outline-none"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx}>
                {name}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => onChangeMonthYear(Number(e.target.value), month)}
            aria-label="Select year"
            className="rounded-md border border-ledger bg-paper px-2.5 py-1.5 font-mono text-xs text-ink focus:border-ledger-green focus:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => stepMonth(1)}
            aria-label="Next month"
            className="rounded-md border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={jumpToToday}
            className="ml-1 rounded-md border border-ledger bg-sheet px-2.5 py-1.5 text-xs text-ink-muted hover:bg-paper hover:text-ink whitespace-nowrap"
          >
            Today
          </button>
        </div>

        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
          <span>
            Completed{' '}
            <strong className="font-mono tabular-nums text-ink">
              {summary.completed}/{summary.elapsedDays * 5}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Masjid <strong className="font-mono tabular-nums text-ledger-green">{summary.masjid}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Home <strong className="font-mono tabular-nums text-ink">{summary.home}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Late <strong className="font-mono tabular-nums text-ledger-amber">{summary.late}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Qaza <strong className="font-mono tabular-nums text-ledger-crimson">{summary.qaza}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            5/5 days <strong className="font-mono tabular-nums text-ledger-green">{summary.perfectDays}</strong>
          </span>
        </p>
      </div>

      {/* Calendar Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[560px]">
          <div className="grid grid-cols-7 gap-1.5 pb-1.5 text-center text-[11px] font-medium text-ink-muted">
            {WEEKDAYS.map((wd) => (
              <div key={wd}>{wd}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((dayNum, idx) => {
              if (dayNum === null) {
                return <div key={`empty_${idx}`} className="min-h-[68px] rounded-md bg-paper/30" />;
              }
              const ds = toDateStr(year, month, dayNum);
              const log = prayerLogs[ds] || getEmptyPrayerLog(ds);
              const c = countCompletedPrayers(log);
              const isToday = ds === today;
              const isFuture = ds > today;

              return (
                <button
                  key={ds}
                  type="button"
                  onClick={() => setEditorDate(ds)}
                  title={`${formatReadableDate(ds)} — Click to view or edit prayers`}
                  className={`flex min-h-[68px] flex-col justify-between rounded-md border p-2 text-left transition-colors ${
                    isToday
                      ? 'border-ledger-green bg-ledger-green-soft/45'
                      : isFuture
                      ? 'border-ledger/60 bg-paper/45 opacity-60 hover:opacity-90'
                      : c.total === 5
                      ? 'border-ledger-green/35 bg-sheet hover:border-ledger-green'
                      : 'border-ledger bg-sheet hover:border-ink-muted'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday ? 'font-semibold text-ledger-green' : 'font-medium text-ink'
                      }`}
                    >
                      {dayNum}
                    </span>
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        c.total === 5
                          ? 'font-semibold text-ledger-green'
                          : c.total > 0
                          ? 'text-ink-muted'
                          : 'text-ink-muted/60'
                      }`}
                    >
                      {c.total}/5
                    </span>
                  </div>

                  {/* 5-prayer letter-coded status strip (F D A M I) */}
                  <div className="mt-2 grid grid-cols-5 gap-0.5">
                    {PRAYER_LIST.map((p) => {
                      const st = log[p.key];
                      return (
                        <span
                          key={p.key}
                          title={`${p.label}: ${st}`}
                          className={`flex h-4 items-center justify-center rounded-[3px] font-mono text-[9px] font-medium leading-none ${statusChipClass(
                            st
                          )}`}
                        >
                          {st === 'pending' ? PRAYER_SHORT[p.key] : statusGlyph(st)}
                        </span>
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-ink-muted">
        M Masjid · H Home · L Late · Q Qaza · Click any day to edit all 5 prayers
      </p>

      {/* Day Prayer Editor Modal */}
      {editorDate && editorLog && editorCounts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
          onClick={() => setEditorDate(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg border border-ledger bg-sheet p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-ledger pb-3">
              <div>
                <h3 className="font-serif text-lg font-semibold text-ink">
                  {formatReadableDate(editorDate)}
                </h3>
                <p className="text-xs text-ink-muted">
                  <span className="font-mono tabular-nums text-ink">{editorCounts.total}/5</span>{' '}
                  completed · Masjid {editorCounts.masjid} · Home {editorCounts.home} · Late{' '}
                  {editorCounts.late} · Qaza {editorCounts.qaza}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditorDate(addDaysStr(editorDate, -1))}
                  aria-label="Previous day"
                  title="Previous day"
                  className="rounded border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditorDate(addDaysStr(editorDate, 1))}
                  aria-label="Next day"
                  title="Next day"
                  className="rounded border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/50"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditorDate(null)}
                  aria-label="Close modal"
                  className="ml-1 rounded p-1.5 text-ink-muted hover:bg-paper hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Quick actions */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdatePrayerLog(editorDate, {
                    fajr: 'masjid',
                    dhuhr: 'masjid',
                    asr: 'masjid',
                    maghrib: 'masjid',
                    isha: 'masjid',
                  })
                }
                className="rounded-md border border-ledger-green/40 bg-ledger-green-soft px-2.5 py-1 text-xs font-medium text-ledger-green hover:opacity-90 whitespace-nowrap"
              >
                Mark all Masjid
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdatePrayerLog(editorDate, {
                    fajr: 'home',
                    dhuhr: 'home',
                    asr: 'home',
                    maghrib: 'home',
                    isha: 'home',
                  })
                }
                className="rounded-md border border-ledger bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-ledger/50 whitespace-nowrap"
              >
                Mark all Home
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdatePrayerLog(editorDate, {
                    fajr: 'pending',
                    dhuhr: 'pending',
                    asr: 'pending',
                    maghrib: 'pending',
                    isha: 'pending',
                  })
                }
                className="rounded-md px-2 py-1 text-xs text-ink-muted hover:text-ledger-crimson whitespace-nowrap"
              >
                Clear day
              </button>
            </div>

            {/* 5 Prayer Rows */}
            <div className="mt-3 divide-y divide-ledger">
              {PRAYER_LIST.map((p) => {
                const st = editorLog[p.key];
                return (
                  <div
                    key={p.key}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="w-20 text-sm font-medium text-ink">{p.label}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['masjid', 'home', 'late', 'qaza', 'pending'] as PrayerStatus[]).map(
                        (opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => onUpdatePrayer(editorDate, p.key, opt)}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize whitespace-nowrap ${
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
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Optional Note */}
            <div className="mt-3 border-t border-ledger pt-3">
              <label className="block text-xs text-ink-muted">Daily prayer note (optional)</label>
              <input
                type="text"
                value={editorLog.note || ''}
                onChange={(e) => onUpdatePrayerLog(editorDate, { note: e.target.value })}
                placeholder="e.g., Traveled, prayed Maghrib on the road..."
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setEditorDate(null)}
                className="rounded-md bg-ledger-green px-4 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface PrayerYearGridProps {
  prayerLogs: Record<string, PrayerLog>;
  year: number;
  onChangeYear: (year: number) => void;
  onSelectMonth: (year: number, month: number) => void;
}

export const PrayerYearGrid: React.FC<PrayerYearGridProps> = ({
  prayerLogs,
  year,
  onChangeYear,
  onSelectMonth,
}) => {
  const today = todayStr();

  const monthsData = useMemo(() => {
    return MONTH_SHORT.map((label, mIdx) => {
      const totalDays = daysInMonth(year, mIdx);
      let completed = 0;
      let masjid = 0;
      let perfectDays = 0;
      let elapsedDays = 0;
      const dayScores: { ds: string; score: number; future: boolean }[] = [];

      for (let d = 1; d <= totalDays; d++) {
        const ds = toDateStr(year, mIdx, d);
        const future = ds > today;
        if (!future) elapsedDays++;
        const c = countCompletedPrayers(prayerLogs[ds]);
        completed += c.total;
        masjid += c.masjid;
        if (c.total === 5) perfectDays++;
        dayScores.push({ ds, score: c.total, future });
      }

      const maxPossible = elapsedDays * 5;
      const pct = maxPossible > 0 ? Math.round((completed / maxPossible) * 100) : 0;

      return { label, mIdx, completed, masjid, perfectDays, elapsedDays, maxPossible, pct, dayScores };
    });
  }, [prayerLogs, year, today]);

  const annualTotals = useMemo(() => {
    const completed = monthsData.reduce((s, m) => s + m.completed, 0);
    const maxPossible = monthsData.reduce((s, m) => s + m.maxPossible, 0);
    const masjid = monthsData.reduce((s, m) => s + m.masjid, 0);
    const perfectDays = monthsData.reduce((s, m) => s + m.perfectDays, 0);
    return { completed, maxPossible, masjid, perfectDays };
  }, [monthsData]);

  const heatColor = (score: number, future: boolean) => {
    if (future) return 'bg-paper/40';
    if (score === 0) return 'bg-ledger/45';
    if (score <= 2) return 'bg-ledger-amber/35';
    if (score <= 4) return 'bg-ledger-green/45';
    return 'bg-ledger-green';
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeYear(year - 1)}
            aria-label="Previous year"
            className="rounded-md border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[4rem] text-center font-mono text-sm font-semibold tabular-nums text-ink">
            {year}
          </span>
          <button
            type="button"
            onClick={() => onChangeYear(year + 1)}
            aria-label="Next year"
            className="rounded-md border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
          <span>
            Year total{' '}
            <strong className="font-mono tabular-nums text-ink">
              {annualTotals.completed}/{annualTotals.maxPossible}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Masjid{' '}
            <strong className="font-mono tabular-nums text-ledger-green">
              {annualTotals.masjid}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            5/5 days{' '}
            <strong className="font-mono tabular-nums text-ledger-green">
              {annualTotals.perfectDays}
            </strong>
          </span>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {monthsData.map((m) => (
          <button
            key={m.mIdx}
            type="button"
            onClick={() => onSelectMonth(year, m.mIdx)}
            className="rounded-md border border-ledger bg-paper/45 p-3 text-left transition-colors hover:border-ledger-green hover:bg-sheet"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-serif text-sm font-semibold text-ink">{m.label}</span>
              <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                {m.maxPossible > 0 ? `${m.pct}%` : '—'}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
              {m.completed}/{m.maxPossible} · {m.masjid} Masjid · {m.perfectDays} full
            </p>
            <div className="mt-2.5 grid grid-cols-11 gap-0.5">
              {m.dayScores.map((ds) => (
                <span
                  key={ds.ds}
                  title={`${ds.ds}: ${ds.score}/5`}
                  className={`h-2.5 w-full rounded-[2px] ${heatColor(ds.score, ds.future)}`}
                />
              ))}
            </div>
          </button>
        ))}
      </div>

      <p className="text-[11px] text-ink-muted">
        Click any month to open its daily prayer ledger and fill in missing days
      </p>
    </div>
  );
};
