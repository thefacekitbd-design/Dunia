import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, Check, Minus, Plus, Sparkles, X } from 'lucide-react';
import type {
  ActiveView,
  BangladeshCity,
  DuniaState,
  MuhasabahLog,
  OutflowStyle,
  PrayerName,
  PrayerOverrides,
  PrayerStatus,
} from '../types/dunia';
import { DaylightTimelineBar } from './DaylightTimelineBar';
import {
  addDaysStr,
  calculateCitySunriseTime,
  computeBalanceSheet,
  computeBudgetSpent,
  computeStreaks,
  countCompletedPrayers,
  daysBetweenStr,
  formatBDT,
  formatBDTCompact,
  formatTime12h,
  getBudgetStatus,
  getEmptyMuhasabahLog,
  getEmptyPrayerLog,
  getMilestoneProgress,
  getMinimumGoalColor,
  getPrayerWindowsInfo,
  getUpcomingJamatAlerts,
  monthStr,
  NextPrayerInfo,
  OUTFLOW_STYLE_META,
  PRAYER_LIST,
  PRAYER_STATUS_LABEL,
  todayStr,
} from '../lib/calculations';

interface OverviewViewProps {
  state: DuniaState;
  nextPrayer: NextPrayerInfo;
  prayerTimes: Record<PrayerName, string>;
  now: Date;
  onNavigate: (view: ActiveView) => void;
  onUpdatePrayer: (date: string, prayer: PrayerName, status: PrayerStatus) => void;
  onUpdateJamatTimes: (jamatTimes: PrayerOverrides) => void;
  onChangeCity: (city: BangladeshCity) => void;
  onUpdateMuhasabah: (date: string, patch: Partial<MuhasabahLog>) => void;
  onLoadSampleData: () => void;
  onClaimMilestone: (id: string) => void;
  onOpenQuickAdd: (tab: 'transaction' | 'task' | 'account' | 'quran') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  nextPrayer,
  prayerTimes,
  now,
  onNavigate,
  onUpdatePrayer,
  onUpdateJamatTimes,
  onChangeCity,
  onUpdateMuhasabah,
  onLoadSampleData,
  onClaimMilestone,
  onOpenQuickAdd,
}) => {
  const [progressDays, setProgressDays] = useState<7 | 14 | 30>(7);
  const [jamatModalOpen, setJamatModalOpen] = useState(false);
  const [focusedJamatPrayer, setFocusedJamatPrayer] = useState<PrayerName | null>(null);
  const [jamatDraft, setJamatDraft] = useState<PrayerOverrides>({});
  const today = todayStr();
  const curMonth = monthStr();

  const savedJamatTimes = state.profile.jamatTimes || {};
  const sunriseHHMM = useMemo(
    () => calculateCitySunriseTime(state.profile.city, now),
    [state.profile.city, today]
  );
  const prayerWindows = useMemo(
    () => getPrayerWindowsInfo(prayerTimes, now, sunriseHHMM),
    [prayerTimes, now, sunriseHHMM]
  );
  const isFajrEndedGap = prayerWindows.every((w) => w.state !== 'active');
  const activeJamatAlertKeys = useMemo(
    () => new Set(getUpcomingJamatAlerts(savedJamatTimes, now, 10).map((a) => a.key)),
    [savedJamatTimes, now]
  );

  const openJamatEditor = (prayerKey: PrayerName) => {
    setJamatDraft({ ...savedJamatTimes });
    setFocusedJamatPrayer(prayerKey);
    setJamatModalOpen(true);
  };

  const handleSaveJamat = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: PrayerOverrides = {};
    for (const p of PRAYER_LIST) {
      const val = jamatDraft[p.key];
      if (val && val.trim()) {
        cleaned[p.key] = val.trim();
      }
    }
    onUpdateJamatTimes(cleaned);
    setJamatModalOpen(false);
  };

  const bs = useMemo(
    () => computeBalanceSheet(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );
  const streaks = useMemo(() => computeStreaks(state), [state]);

  const todayPrayer = state.prayerLogs[today] || getEmptyPrayerLog(today);
  const prayerCounts = countCompletedPrayers(todayPrayer);
  const todayMuh = state.muhasabahLogs[today] || getEmptyMuhasabahLog(today);
  const goodDeedsCount = todayMuh.goodDeedsCount ?? (todayMuh.goodDeedDone ? 1 : 0);

  const todayQuranMin = useMemo(
    () =>
      state.quranLogs
        .filter((q) => q.date === today)
        .reduce((sum, q) => sum + q.minutes, 0),
    [state.quranLogs, today]
  );

  const memorizedVerses = useMemo(
    () =>
      state.hifzEntries
        .filter((e) => e.status === 'memorized')
        .reduce((sum, e) => sum + e.verseCount, 0),
    [state.hifzEntries]
  );

  const todayTasks = useMemo(
    () => state.tasks.filter((t) => t.dueDate <= today),
    [state.tasks, today]
  );
  const todayTasksDone = todayTasks.filter((t) => t.completed).length;

  // Monthly Cost vs Income
  const curMonthIncome = useMemo(
    () =>
      state.transactions
        .filter((tx) => tx.type === 'income' && tx.date.startsWith(curMonth))
        .reduce((s, tx) => s + tx.amount, 0),
    [state.transactions, curMonth]
  );

  const curMonthCost = useMemo(
    () =>
      state.transactions
        .filter((tx) => tx.type === 'expense' && tx.date.startsWith(curMonth))
        .reduce((s, tx) => s + tx.amount, 0),
    [state.transactions, curMonth]
  );

  const curSurplus = curMonthIncome - curMonthCost;

  // Cost vs Income multi-month chart (last 4 months)
  const costVsIncomeSeries = useMemo(() => {
    const months: { month: string; label: string; income: number; cost: number }[] = [];
    const now = new Date();
    for (let i = 3; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mKey = monthStr(dt);
      const label = dt.toLocaleDateString('en-GB', { month: 'short' });
      const income = state.transactions
        .filter((tx) => tx.type === 'income' && tx.date.startsWith(mKey))
        .reduce((s, tx) => s + tx.amount, 0);
      const cost = state.transactions
        .filter((tx) => tx.type === 'expense' && tx.date.startsWith(mKey))
        .reduce((s, tx) => s + tx.amount, 0);
      months.push({ month: mKey, label, income, cost });
    }
    return months;
  }, [state.transactions]);

  // Cash Outflow Style breakdown (current month)
  const outflowBreakdown = useMemo(() => {
    const map: Record<OutflowStyle, number> = {
      essential: 0,
      bills: 0,
      food_transport: 0,
      discretionary: 0,
      sadaka: 0,
      loan_given: 0,
      savings_transfer: 0,
    };
    for (const tx of state.transactions) {
      if (tx.type === 'expense' && tx.date.startsWith(curMonth)) {
        const key: OutflowStyle = tx.outflowStyle || 'discretionary';
        map[key] = (map[key] || 0) + tx.amount;
      }
    }
    const total = Object.values(map).reduce((a, b) => a + b, 0);
    return Object.entries(map)
      .map(([style, amount]) => ({
        style: style as OutflowStyle,
        label: OUTFLOW_STYLE_META[style as OutflowStyle].label,
        color: OUTFLOW_STYLE_META[style as OutflowStyle].color,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [state.transactions, curMonth]);

  // Daily progress trend (Prayers, Tasks, Quran min)
  const dailyTrend = useMemo(() => {
    const rows = [];
    for (let i = progressDays - 1; i >= 0; i--) {
      const d = addDaysStr(today, -i);
      const pCount = countCompletedPrayers(state.prayerLogs[d]).total;
      const tDone = state.tasks.filter((t) => t.completed && t.completedAt?.startsWith(d)).length;
      const qMin = state.quranLogs
        .filter((q) => q.date === d)
        .reduce((s, q) => s + q.minutes, 0);
      rows.push({
        label: d.slice(5),
        prayers: pCount,
        tasks: tDone,
        quranMin: qMin,
      });
    }
    return rows;
  }, [state.prayerLogs, state.tasks, state.quranLogs, progressDays, today]);

  // Budget threshold alerts (Sadaka & Charity alerts in red until minimum goal is met)
  const budgetAlerts = useMemo(() => {
    return state.budgets
      .filter((b) => b.month === curMonth)
      .map((b) => {
        const spent = computeBudgetSpent(state.transactions, curMonth, b);
        const { pct, isMinGoal, status, isAlert } = getBudgetStatus(b, spent);
        return { ...b, spent, pct, isMinGoal, status, isAlert };
      })
      .filter((b) => b.isAlert);
  }, [state.budgets, state.transactions, curMonth]);

  // Upcoming bills within 3 days
  const upcomingBills = useMemo(
    () =>
      state.bills.filter((b) => {
        if (!b.active) return false;
        const diff = daysBetweenStr(today, b.nextDueDate);
        return diff >= -3 && diff <= b.reminderLeadDays;
      }),
    [state.bills, today]
  );

  // Ready reward milestones
  const readyMilestones = useMemo(
    () =>
      state.rewardMilestones
        .map((m) => ({ milestone: m, prog: getMilestoneProgress(m, state) }))
        .filter((x) => x.prog.isReady),
    [state]
  );

  const deedsDoneCount = [
    prayerCounts.total === 5,
    goodDeedsCount >= 1,
    todayMuh.sadakaDone,
    todayMuh.waterDone,
    todayMuh.noLieDone,
    todayMuh.noShoutDone,
  ].filter(Boolean).length;

  const isBrandNew =
    state.accounts.length === 0 &&
    state.transactions.length === 0 &&
    state.tasks.length === 0 &&
    Object.keys(state.prayerLogs).length === 0;

  return (
    <div className="space-y-6">
      {/* Animated 24-Hour Location-Based Daylight / Night Timeline Bar */}
      <DaylightTimelineBar
        city={state.profile.city}
        now={now}
        onChangeCity={onChangeCity}
      />

      {/* Silent Visual Prayer Countdown Strip with 5 Live Emptying Progress Bars */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
              <span>{state.profile.city}</span>
              <span aria-hidden="true">·</span>
              <span>Silent visual prayer alert</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {nextPrayer.label} at {formatTime12h(nextPrayer.timeHHMM)}
                {nextPrayer.isTomorrow ? ' (tomorrow)' : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {isFajrEndedGap
                  ? `Fajr ended ${formatTime12h(sunriseHHMM)}`
                  : `Sunrise ${formatTime12h(sunriseHHMM)}`}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
              <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {nextPrayer.countdownStr}
              </span>
              <span className="text-sm text-ink-muted">
                until {nextPrayer.label}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-ink-muted">
            Click card to update status · Click middle time to set Jamat (10m alert)
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {prayerWindows.map((win) => {
            const status = todayPrayer[win.key];
            const statusColorClass =
              status === 'masjid'
                ? 'text-ledger-green font-semibold'
                : status === 'home'
                ? 'text-ledger-green font-medium'
                : status === 'late'
                ? 'text-ledger-amber font-medium'
                : status === 'qaza'
                ? 'text-ledger-crimson font-medium'
                : 'text-ink-muted';

            const waterSurfaceClass =
              win.state === 'active'
                ? win.isUrgent
                  ? 'water-surface-amber'
                  : 'water-surface-green'
                : win.state === 'upcoming'
                ? 'water-surface-calm'
                : '';

            const waveColor = win.isUrgent ? 'rgba(217, 119, 6, 0.24)' : 'rgba(47, 122, 94, 0.22)';
            const waveColorBack = win.isUrgent ? 'rgba(180, 83, 9, 0.12)' : 'rgba(31, 78, 61, 0.11)';
            const bubbleColor = win.isUrgent ? 'rgba(217, 119, 6, 0.32)' : 'rgba(31, 78, 61, 0.25)';

            const barColorClass =
              win.state === 'active'
                ? win.isUrgent
                  ? 'water-bottom-flow-amber'
                  : 'water-bottom-flow-green'
                : win.state === 'upcoming'
                ? 'bg-ledger-green/50'
                : 'bg-transparent';

            const borderClass =
              win.state === 'active'
                ? win.isUrgent
                  ? 'border-ledger-amber/55'
                  : 'border-ledger-green/55'
                : 'border-ledger hover:border-ink-muted';

            return (
              <button
                key={win.key}
                type="button"
                onClick={() => {
                  const order: PrayerStatus[] = ['pending', 'masjid', 'home', 'late', 'qaza'];
                  const nextIdx = (order.indexOf(status) + 1) % order.length;
                  onUpdatePrayer(today, win.key, order[nextIdx]);
                }}
                title={
                  win.key === 'fajr'
                    ? `Fajr ends at Sunrise (${formatTime12h(sunriseHHMM)}) · Click to cycle status`
                    : 'Click to cycle: Pending → Masjid → Home → Late → Qaza'
                }
                className={`relative overflow-hidden rounded-md border bg-paper px-2.5 py-3 text-left transition-colors ${borderClass}`}
              >
                {/* Right-anchored animated watery volume draining left to right */}
                {win.remainingPct > 0 && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 right-0 transition-[width] duration-700 ease-linear ${waterSurfaceClass}`}
                    style={{ width: `${win.remainingPct}%` }}
                  >
                    {/* Animated double vertical wave crest along the receding left edge */}
                    {win.state === 'active' && win.remainingPct < 99.5 && (
                      <>
                        <div className="absolute inset-y-0 -left-[12px] w-[14px] overflow-hidden">
                          <svg
                            viewBox="0 0 14 200"
                            preserveAspectRatio="none"
                            className="water-wave-track-slow h-[200%] w-full"
                          >
                            <path
                              d="M14 0 L14 200 L8 200 Q1 187.5 8 175 Q14 162.5 8 150 Q1 137.5 8 125 Q14 112.5 8 100 Q1 87.5 8 75 Q14 62.5 8 50 Q1 37.5 8 25 Q14 12.5 8 0 Z"
                              fill={waveColorBack}
                            />
                          </svg>
                        </div>
                        <div className="absolute inset-y-0 -left-[9px] w-[11px] overflow-hidden">
                          <svg
                            viewBox="0 0 12 200"
                            preserveAspectRatio="none"
                            className="water-wave-track h-[200%] w-full"
                          >
                            <path
                              d="M12 0 L12 200 L7 200 Q0 187.5 7 175 Q12 162.5 7 150 Q0 137.5 7 125 Q12 112.5 7 100 Q0 87.5 7 75 Q12 62.5 7 50 Q0 37.5 7 25 Q12 12.5 7 0 Z"
                              fill={waveColor}
                            />
                          </svg>
                        </div>
                      </>
                    )}

                    {/* Delicate drifting water bubbles for active prayer */}
                    {win.state === 'active' && win.remainingPct > 12 && (
                      <>
                        <span
                          className="water-bubble absolute bottom-1.5 right-[22%] h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: bubbleColor, animationDelay: '0s' }}
                        />
                        <span
                          className="water-bubble absolute bottom-1 right-[54%] h-1 w-1 rounded-full"
                          style={{ backgroundColor: bubbleColor, animationDelay: '1.8s' }}
                        />
                        <span
                          className="water-bubble absolute bottom-2 right-[38%] h-1 w-1 rounded-full"
                          style={{ backgroundColor: bubbleColor, animationDelay: '3.2s' }}
                        />
                      </>
                    )}
                  </div>
                )}

                {/* Crisp right-anchored flowing bottom waterline */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 right-0 h-1.5 transition-[width] duration-700 ease-linear ${barColorClass}`}
                  style={{ width: `${win.remainingPct}%` }}
                />

                <div className="relative z-10 flex items-center justify-between gap-1">
                  <span className="text-[12px] font-semibold text-ink shrink-0">
                    {win.label}
                  </span>

                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      openJamatEditor(win.key);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        openJamatEditor(win.key);
                      }
                    }}
                    title="Click to set mosque Jamat time (alerts 10 min before)"
                    className={`rounded px-1 py-0.5 font-mono text-[10px] tabular-nums whitespace-nowrap hover:bg-sheet/80 hover:underline ${
                      activeJamatAlertKeys.has(win.key)
                        ? 'font-semibold text-ledger-amber'
                        : savedJamatTimes[win.key]
                        ? 'font-medium text-ledger-green border-b border-dashed border-ledger-green/45'
                        : 'text-ink-muted/80 hover:text-ledger-green'
                    }`}
                  >
                    {savedJamatTimes[win.key]
                      ? formatTime12h(savedJamatTimes[win.key]!)
                      : '+ Jamat'}
                  </span>

                  <span className="font-mono text-[10px] tabular-nums text-ink-muted whitespace-nowrap shrink-0">
                    {formatTime12h(win.timeHHMM)}
                  </span>
                </div>

                <div className="relative z-10 mt-2 flex items-center justify-between gap-1.5 text-[11px]">
                  <span
                    className={`font-mono text-[10px] tabular-nums whitespace-nowrap ${
                      win.state === 'active'
                        ? win.isUrgent
                          ? 'font-semibold text-ledger-amber'
                          : 'font-semibold text-ledger-green'
                        : win.state === 'upcoming'
                        ? 'text-ledger-green'
                        : 'text-ink-muted'
                    }`}
                  >
                    {win.timeLeftLabel}
                    {win.isTomorrow ? ' · tmr' : ''}
                  </span>
                  <span className={`shrink-0 text-[11px] ${statusColorClass}`}>
                    {PRAYER_STATUS_LABEL[status]}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mosque Jamat Times Editor Modal */}
      {jamatModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
          onClick={() => setJamatModalOpen(false)}
        >
          <form
            onSubmit={handleSaveJamat}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg border border-ledger bg-sheet p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-ledger pb-3">
              <div>
                <h3 className="font-serif text-lg font-semibold text-ink">
                  Mosque Jamat Times
                </h3>
                <p className="text-xs text-ink-muted">
                  Dunia alerts you silently 10 minutes before each saved Jamat time
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJamatModalOpen(false)}
                className="rounded p-1 text-ink-muted hover:bg-paper hover:text-ink"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {PRAYER_LIST.map((p) => (
                <div key={p.key} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-ink">{p.label}</p>
                    <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                      Waqt: {formatTime12h(prayerTimes[p.key])}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      autoFocus={focusedJamatPrayer === p.key}
                      value={jamatDraft[p.key] || ''}
                      onChange={(e) =>
                        setJamatDraft((prev) => ({ ...prev, [p.key]: e.target.value }))
                      }
                      className="rounded-md border border-ledger bg-paper px-2.5 py-1.5 font-mono text-xs text-ink focus:border-ledger-green focus:outline-none"
                    />
                    {jamatDraft[p.key] && (
                      <button
                        type="button"
                        onClick={() =>
                          setJamatDraft((prev) => {
                            const next = { ...prev };
                            delete next[p.key];
                            return next;
                          })
                        }
                        className="text-[11px] text-ink-muted hover:text-ledger-crimson"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-ledger pt-3.5">
              <button
                type="button"
                onClick={() => setJamatModalOpen(false)}
                className="rounded-md border border-ledger px-4 py-1.5 text-xs text-ink hover:bg-paper"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-ledger-green px-4 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                Save Jamat Times
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Honest empty state for brand new Drive ledger */}
      {isBrandNew && (
        <section className="rounded-lg border border-ledger bg-sheet p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Your Dunia ledger is ready
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Connected to Google Drive. Start logging your real accounts, transactions, tasks, and
                prayers—or load a sample dataset to explore the charts first.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenQuickAdd('account')}
                className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap"
              >
                Add First Account
              </button>
              <button
                type="button"
                onClick={onLoadSampleData}
                className="rounded-md border border-ledger bg-paper px-4 py-2 text-xs font-medium text-ink hover:bg-ledger/50 whitespace-nowrap"
              >
                Load Sample Data
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Actionable Alerts (only shown when real conditions trigger) */}
      {(budgetAlerts.length > 0 || upcomingBills.length > 0 || readyMilestones.length > 0) && (
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {readyMilestones.map(({ milestone }) => (
            <div
              key={milestone.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-ledger-green/35 bg-ledger-green-soft px-4 py-3"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-medium text-ledger-green">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Reward unlocked</span>
                </p>
                <p className="truncate text-sm font-medium text-ink">{milestone.title}</p>
                <p className="font-mono text-xs tabular-nums text-ledger-green">
                  {formatBDT(milestone.rewardAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onClaimMilestone(milestone.id)}
                className="rounded-md bg-ledger-green px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap shrink-0"
              >
                Claim
              </button>
            </div>
          ))}
          {budgetAlerts.slice(0, 2).map((alert) => {
            const isGoalAlert = alert.status === 'below_goal';
            const goalColor = isGoalAlert ? getMinimumGoalColor(alert.pct) : null;
            const isOver = alert.status === 'over';
            return (
              <div
                key={alert.id}
                style={
                  goalColor
                    ? { backgroundColor: goalColor.softBg, borderColor: goalColor.borderColor }
                    : undefined
                }
                className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 ${
                  goalColor
                    ? ''
                    : isOver
                    ? 'border-ledger-crimson/35 bg-ledger-crimson-soft'
                    : 'border-ledger-amber/35 bg-ledger-amber-soft'
                }`}
              >
                <div className="min-w-0">
                  <p
                    style={goalColor ? { color: goalColor.textColor } : undefined}
                    className={`flex items-center gap-1.5 text-xs font-medium ${
                      goalColor
                        ? ''
                        : isOver
                        ? 'text-ledger-crimson'
                        : 'text-ledger-amber'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {isGoalAlert
                        ? `Below goal · ${alert.pct}%`
                        : isOver
                        ? `Over budget · ${alert.pct}%`
                        : `Near limit · ${alert.pct}%`}
                    </span>
                  </p>
                  <p className="truncate text-sm font-medium text-ink">{alert.category}</p>
                  <p className="font-mono text-xs tabular-nums text-ink-muted">
                    {formatBDT(alert.spent)} / {formatBDT(alert.limit)}
                    {isGoalAlert ? ' min' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('budgets')}
                  className="text-xs font-medium text-ink hover:underline whitespace-nowrap shrink-0"
                >
                  Review
                </button>
              </div>
            );
          })}
          {upcomingBills.slice(0, 2).map((bill) => {
            const diff = daysBetweenStr(today, bill.nextDueDate);
            return (
              <div
                key={bill.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-ledger bg-sheet px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ledger-amber">
                    Bill {diff < 0 ? `overdue ${Math.abs(diff)}d` : diff === 0 ? 'due today' : `due in ${diff}d`}
                  </p>
                  <p className="truncate text-sm font-medium text-ink">{bill.name}</p>
                  <p className="font-mono text-xs tabular-nums text-ink-muted">
                    {formatBDT(bill.amount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('bills')}
                  className="text-xs font-medium text-ledger-green hover:underline whitespace-nowrap shrink-0"
                >
                  Open
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* 4 Core KPI Strip */}
      <section className="grid grid-cols-1 divide-y divide-ledger rounded-lg border border-ledger bg-sheet sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <p className="text-xs text-ink-muted">Net Worth (6-Class)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {formatBDT(bs.netWorth)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Assets {formatBDTCompact(bs.totalAssets)} · Debt {formatBDTCompact(bs.totalDebt)}
          </p>
        </div>

        <div className="p-5 border-t border-ledger sm:border-t-0 sm:border-l lg:border-l-0">
          <p className="text-xs text-ink-muted">Cost vs. Income (This Month)</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              curSurplus >= 0 ? 'text-ledger-green' : 'text-ledger-crimson'
            }`}
          >
            {curSurplus >= 0 ? '+' : ''}
            {formatBDT(curSurplus)}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
            In {formatBDTCompact(curMonthIncome)} · Out {formatBDTCompact(curMonthCost)}
          </p>
        </div>

        <div className="p-5 border-t border-ledger lg:border-t-0">
          <p className="text-xs text-ink-muted">Islamic Life Today</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {prayerCounts.total}/5 · {deedsDoneCount}/6
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Masjid {prayerCounts.masjid} · Home {prayerCounts.home} · Quran {todayQuranMin}m
          </p>
        </div>

        <div className="p-5 border-t border-ledger sm:border-l lg:border-t-0 lg:border-l-0">
          <p className="text-xs text-ink-muted">Today&apos;s Tasks &amp; Streaks</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {todayTasksDone}/{todayTasks.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Task streak {streaks.taskStreak}d · Zero bad deeds {streaks.zeroBadDeedStreak}d
          </p>
        </div>
      </section>

      {/* Main Split: Cost vs Income + Cash Outflow Style */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">Cost vs. Income</h2>
              <p className="text-xs text-ink-muted">Monthly comparison across the last 4 months</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="flex items-center gap-1 text-xs font-medium text-ledger-green hover:underline whitespace-nowrap shrink-0"
            >
              Ledger <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costVsIncomeSeries} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#6B665D', fontSize: 12 }}
                  axisLine={{ stroke: '#E4DFD4' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatBDTCompact(v)}
                  tick={{ fill: '#6B665D', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value: unknown) => formatBDT(Number(value))}
                  contentStyle={{
                    backgroundColor: '#FCFBF8',
                    borderColor: '#E4DFD4',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="income" name="Income" fill="#1F4E3D" radius={[3, 3, 0, 0]} />
                <Bar dataKey="cost" name="Cost / Outflow" fill="#B45309" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">Cash Outflow Style</h2>
              <p className="text-xs text-ink-muted">Where money flowed out this month</p>
            </div>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {formatBDT(curMonthCost)}
            </span>
          </div>

          {outflowBreakdown.length === 0 ? (
            <div className="flex h-60 flex-col items-center justify-center text-center">
              <p className="text-sm text-ink-muted">No cash outflows logged this month yet.</p>
              <button
                type="button"
                onClick={() => onOpenQuickAdd('transaction')}
                className="mt-3 rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger/50"
              >
                Log First Expense
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-3.5">
              {outflowBreakdown.map((item) => (
                <div key={item.style}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{item.label}</span>
                    <span className="font-mono tabular-nums text-ink-muted">
                      {formatBDT(item.amount)} · {item.pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-paper">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(2, item.pct)}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Islamic Life Progress Panel (Daily Muhasabah Quick Check) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">
                Islamic Life Progress &amp; Daily Deeds
              </h2>
              <p className="text-xs text-ink-muted">
                Mark done each day · Quran {todayQuranMin}/{state.profile.dailyQuranMinutesTarget}m ·
                Hifz {memorizedVerses} memorized
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('islamic')}
              className="flex items-center gap-1 text-xs font-medium text-ledger-green hover:underline whitespace-nowrap shrink-0"
            >
              Open Hub <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-ledger">
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border text-xs ${
                    prayerCounts.total === 5
                      ? 'border-ledger-green bg-ledger-green text-white'
                      : 'border-ledger bg-paper text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-sm font-medium text-ink">5 daily prayers (Masjid or Home)</p>
                  <p className="text-xs text-ink-muted">
                    Masjid {prayerCounts.masjid} · Home {prayerCounts.home} · Late {prayerCounts.late}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs tabular-nums text-ink-muted">
                {prayerCounts.total}/5
              </span>
            </div>

            <button
              type="button"
              onClick={() => onUpdateMuhasabah(today, { sadakaDone: !todayMuh.sadakaDone })}
              className="flex w-full items-center justify-between py-2.5 text-left hover:bg-paper/60"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    todayMuh.sadakaDone
                      ? 'border-ledger-green bg-ledger-green text-white'
                      : 'border-ledger bg-paper text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <p className="text-sm font-medium text-ink">
                  Sadaka {todayMuh.sadakaAmount > 0 ? `(${formatBDT(todayMuh.sadakaAmount)})` : ''}
                </p>
              </div>
              <span className="text-xs text-ink-muted">
                {todayMuh.sadakaDone ? 'Done' : 'Mark'}
              </span>
            </button>

            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    todayMuh.waterDone
                      ? 'border-ledger-green bg-ledger-green text-white'
                      : 'border-ledger bg-paper text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <p className="text-sm font-medium text-ink">Drinking enough water</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(0, todayMuh.waterGlasses - 1);
                    onUpdateMuhasabah(today, {
                      waterGlasses: next,
                      waterDone: next >= state.profile.dailyWaterTarget,
                    });
                  }}
                  className="rounded border border-ledger bg-paper p-1 text-ink hover:bg-ledger/40"
                  aria-label="Decrease water glasses"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-12 text-center font-mono text-xs tabular-nums text-ink">
                  {todayMuh.waterGlasses}/{state.profile.dailyWaterTarget}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = todayMuh.waterGlasses + 1;
                    onUpdateMuhasabah(today, {
                      waterGlasses: next,
                      waterDone: next >= state.profile.dailyWaterTarget,
                    });
                  }}
                  className="rounded border border-ledger bg-paper p-1 text-ink hover:bg-ledger/40"
                  aria-label="Increase water glasses"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onUpdateMuhasabah(today, { noLieDone: !todayMuh.noLieDone })}
              className="flex w-full items-center justify-between py-2.5 text-left hover:bg-paper/60"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    todayMuh.noLieDone
                      ? 'border-ledger-green bg-ledger-green text-white'
                      : 'border-ledger bg-paper text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <p className="text-sm font-medium text-ink">Didn&apos;t make any lie</p>
              </div>
              <span className="text-xs text-ink-muted">
                {todayMuh.noLieDone ? 'Done' : 'Mark'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateMuhasabah(today, { noShoutDone: !todayMuh.noShoutDone })}
              className="flex w-full items-center justify-between py-2.5 text-left hover:bg-paper/60"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    todayMuh.noShoutDone
                      ? 'border-ledger-green bg-ledger-green text-white'
                      : 'border-ledger bg-paper text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <p className="text-sm font-medium text-ink">Shouted at no one</p>
              </div>
              <span className="text-xs text-ink-muted">
                {todayMuh.noShoutDone ? 'Done' : 'Mark'}
              </span>
            </button>

            <div className="flex items-center justify-between py-2.5">
              <div>
                <p className="text-sm font-medium text-ink">Number of good deeds</p>
                <p className="text-xs text-ink-muted">
                  {todayMuh.goodDeedNote
                    ? todayMuh.goodDeedNote
                    : 'Daily counter · goal is at least 1'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(0, goodDeedsCount - 1);
                    onUpdateMuhasabah(today, {
                      goodDeedsCount: next,
                      goodDeedDone: next > 0,
                    });
                  }}
                  className="rounded border border-ledger bg-paper p-1 text-ink hover:bg-ledger/40"
                  aria-label="Decrease good deeds count"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span
                  className={`w-8 text-center font-mono text-sm font-semibold tabular-nums ${
                    goodDeedsCount >= 1 ? 'text-ledger-green' : 'text-ink-muted'
                  }`}
                >
                  {goodDeedsCount}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = goodDeedsCount + 1;
                    onUpdateMuhasabah(today, {
                      goodDeedsCount: next,
                      goodDeedDone: next > 0,
                    });
                  }}
                  className="rounded border border-ledger bg-paper p-1 text-ink hover:bg-ledger/40"
                  aria-label="Increase good deeds count"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div>
                <p className="text-sm font-medium text-ink">Number of bad deeds</p>
                <p className="text-xs text-ink-muted">Private counter · goal is 0</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMuhasabah(today, {
                      badDeedsCount: Math.max(0, todayMuh.badDeedsCount - 1),
                    })
                  }
                  className="rounded border border-ledger bg-paper p-1 text-ink hover:bg-ledger/40"
                  aria-label="Decrease bad deeds count"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span
                  className={`w-8 text-center font-mono text-sm font-semibold tabular-nums ${
                    todayMuh.badDeedsCount === 0 ? 'text-ledger-green' : 'text-ledger-crimson'
                  }`}
                >
                  {todayMuh.badDeedsCount}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMuhasabah(today, { badDeedsCount: todayMuh.badDeedsCount + 1 })
                  }
                  className="rounded border border-ledger bg-paper p-1 text-ink hover:bg-ledger/40"
                  aria-label="Increase bad deeds count"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Progress Trend Chart */}
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">Daily Progress Trend</h2>
              <p className="text-xs text-ink-muted">Prayers completed, tasks done &amp; Quran min</p>
            </div>
            <div className="flex items-center gap-1 rounded-md bg-paper p-0.5">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setProgressDays(d)}
                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    progressDays === d ? 'bg-sheet text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#6B665D', fontSize: 11 }}
                  axisLine={{ stroke: '#E4DFD4' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#6B665D', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FCFBF8',
                    borderColor: '#E4DFD4',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="prayers" name="Prayers (/5)" fill="#1F4E3D" radius={[2, 2, 0, 0]} />
                <Bar dataKey="tasks" name="Tasks Done" fill="#7D6A4F" radius={[2, 2, 0, 0]} />
                <Bar dataKey="quranMin" name="Quran (min)" radius={[2, 2, 0, 0]}>
                  {dailyTrend.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.quranMin >= state.profile.dailyQuranMinutesTarget ? '#2F7A5E' : '#B9C9C0'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
};
