import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { DuniaState, MuhasabahLog, RecurringBill, SavingsGoal } from '../types/dunia';
import {
  computeStreaks,
  createId,
  daysBetweenStr,
  formatBDT,
  formatBDTCompact,
  formatShortDate,
  monthStr,
  todayStr,
} from '../lib/calculations';

/* ================= RECURRING BILLS VIEW ================= */

interface BillsViewProps {
  state: DuniaState;
  onSaveBill: (bill: RecurringBill) => void;
  onMarkBillPaid: (bill: RecurringBill) => void;
  onDeleteBill: (id: string) => void;
}

export const BillsView: React.FC<BillsViewProps> = ({
  state,
  onSaveBill,
  onMarkBillPaid,
  onDeleteBill,
}) => {
  const today = todayStr();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Utilities');
  const [cadence, setCadence] = useState<RecurringBill['cadence']>('monthly');
  const [nextDueDate, setNextDueDate] = useState(today);
  const [accountId, setAccountId] = useState(state.accounts[0]?.id || '');

  const monthlyCommitment = useMemo(
    () =>
      state.bills
        .filter((b) => b.active)
        .reduce((sum, b) => {
          if (b.cadence === 'monthly') return sum + b.amount;
          if (b.cadence === 'quarterly') return sum + b.amount / 3;
          return sum + b.amount / 12;
        }, 0),
    [state.bills]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !Number(amount)) return;
    onSaveBill({
      id: createId('bill'),
      name: name.trim(),
      amount: Math.max(1, Number(amount)),
      category: category.trim() || 'Bills',
      accountId: accountId || state.accounts[0]?.id || '',
      cadence,
      nextDueDate: nextDueDate || today,
      reminderLeadDays: 3,
      active: true,
    });
    setName('');
    setAmount('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-ink-muted">Estimated monthly recurring total</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
            {formatBDT(monthlyCommitment)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" /> Add Recurring Bill
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-lg border border-ledger-green/40 bg-sheet p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bill or subscription name"
              className="rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
            />
            <input
              type="number"
              required
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount (৳)"
              className="rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
            />
            <select
              value={cadence}
              onChange={(e) => setCadence(e.target.value as RecurringBill['cadence'])}
              className="rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
            >
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
            <input
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
            <select
              value={accountId || state.accounts[0]?.id || ''}
              onChange={(e) => setAccountId(e.target.value)}
              className="rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
            >
              {state.accounts.length === 0 ? (
                <option value="">No accounts yet</option>
              ) : (
                state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    Pay from {a.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md border border-ledger px-4 py-2 text-xs text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white"
            >
              Save Bill
            </button>
          </div>
        </form>
      )}

      <section className="overflow-x-auto rounded-lg border border-ledger bg-sheet">
        {state.bills.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink-muted">
            No recurring bills or subscriptions tracked yet.
          </p>
        ) : (
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-ledger bg-paper/50 text-xs text-ink-muted">
              <tr>
                <th className="px-5 py-2.5 font-medium">Bill</th>
                <th className="px-4 py-2.5 font-medium">Cadence</th>
                <th className="px-4 py-2.5 font-medium">Next Due</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                <th className="px-5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ledger">
              {[...state.bills]
                .sort((a, b) => (a.nextDueDate > b.nextDueDate ? 1 : -1))
                .map((b) => {
                  const diff = daysBetweenStr(today, b.nextDueDate);
                  return (
                    <tr key={b.id} className="hover:bg-paper/40">
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink">{b.name}</p>
                        <p className="text-xs text-ink-muted">{b.category}</p>
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-ink-muted">{b.cadence}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-mono text-ink">{formatShortDate(b.nextDueDate)}</span>
                        <span
                          className={`ml-2 ${
                            diff < 0
                              ? 'text-ledger-crimson'
                              : diff <= 3
                              ? 'text-ledger-amber'
                              : 'text-ink-muted'
                          }`}
                        >
                          {diff < 0 ? `Overdue ${Math.abs(diff)}d` : diff === 0 ? 'Today' : `In ${diff}d`}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-ink">
                        {formatBDT(b.amount)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onMarkBillPaid(b)}
                            className="rounded-md bg-ledger-green px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap"
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteBill(b.id)}
                            className="rounded p-1 text-ink-muted hover:text-ledger-crimson"
                            aria-label={`Delete ${b.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
};

/* ================= SAVINGS GOALS VIEW ================= */

interface GoalsViewProps {
  state: DuniaState;
  onSaveGoal: (goal: SavingsGoal) => void;
  onContributeGoal: (goalId: string, amount: number) => void;
  onDeleteGoal: (id: string) => void;
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  state,
  onSaveGoal,
  onContributeGoal,
  onDeleteGoal,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentSaved, setCurrentSaved] = useState('');
  const [monthlyContribution, setMonthlyContribution] = useState('');
  const [depositMap, setDepositMap] = useState<Record<string, string>>({});

  const totalSaved = state.goals.reduce((s, g) => s + g.currentSaved, 0);
  const totalTarget = state.goals.reduce((s, g) => s + g.targetAmount, 0);

  const projectionData = useMemo(() => {
    const monthlySum = state.goals.reduce((s, g) => s + (g.monthlyContribution || 0), 0);
    const rows = [];
    for (let m = 0; m <= 12; m++) {
      rows.push({
        label: m === 0 ? 'Now' : `+${m}m`,
        saved: Math.round(totalSaved + monthlySum * m),
        target: totalTarget,
      });
    }
    return rows;
  }, [state.goals, totalSaved, totalTarget]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !Number(targetAmount)) return;
    onSaveGoal({
      id: createId('goal'),
      name: name.trim(),
      targetAmount: Math.max(1, Number(targetAmount)),
      currentSaved: Math.max(0, Number(currentSaved) || 0),
      monthlyContribution: Math.max(0, Number(monthlyContribution) || 0),
      targetDate: todayStr(),
    });
    setName('');
    setTargetAmount('');
    setCurrentSaved('');
    setMonthlyContribution('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-ink-muted">Total saved across all goals</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
            {formatBDT(totalSaved)}{' '}
            <span className="text-sm font-normal text-ink-muted">/ {formatBDT(totalTarget)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" /> Add Savings Goal
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-lg border border-ledger-green/40 bg-sheet p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Goal name (e.g., Umrah Fund)"
              className="rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
            />
            <input
              type="number"
              required
              min="1"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="Target (৳)"
              className="rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
            <input
              type="number"
              min="0"
              value={currentSaved}
              onChange={(e) => setCurrentSaved(e.target.value)}
              placeholder="Already saved (৳)"
              className="rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
            <input
              type="number"
              min="0"
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(e.target.value)}
              placeholder="Monthly plan (৳)"
              className="rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded border border-ledger px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="rounded bg-ledger-green px-4 py-2 text-xs font-medium text-white">
              Save Goal
            </button>
          </div>
        </form>
      )}

      {/* Projection Chart */}
      {state.goals.length > 0 && (
        <section className="rounded-lg border border-ledger bg-sheet p-5">
          <h2 className="font-serif text-lg font-semibold text-ink">12-Month Savings Projection</h2>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projectionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#6B665D', fontSize: 11 }} axisLine={{ stroke: '#E4DFD4' }} tickLine={false} />
                <YAxis tickFormatter={(v) => formatBDTCompact(v)} tick={{ fill: '#6B665D', fontSize: 11 }} axisLine={false} tickLine={false} width={56} />
                <Tooltip
                  formatter={(value: unknown) => formatBDT(Number(value))}
                  contentStyle={{ backgroundColor: '#FCFBF8', borderColor: '#E4DFD4', borderRadius: '6px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="saved" name="Projected Saved" stroke="#1F4E3D" fill="#EBF2EE" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Goal Cards with Milestones */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {state.goals.length === 0 ? (
          <div className="rounded-lg border border-ledger bg-sheet p-8 text-center text-sm text-ink-muted md:col-span-2">
            No savings goals yet. Create your first milestone above.
          </div>
        ) : (
          state.goals.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentSaved / g.targetAmount) * 100)) : 0;
            const remaining = Math.max(0, g.targetAmount - g.currentSaved);
            const monthsLeft =
              g.monthlyContribution > 0 ? Math.ceil(remaining / g.monthlyContribution) : null;
            return (
              <div key={g.id} className="rounded-lg border border-ledger bg-sheet p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-ink">{g.name}</h3>
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {formatBDT(g.currentSaved)} / {formatBDT(g.targetAmount)} · {pct}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(g.id)}
                    className="rounded p-1 text-ink-muted hover:text-ledger-crimson"
                    aria-label={`Delete ${g.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-paper">
                  <div className="h-full rounded-full bg-ledger-green" style={{ width: `${pct}%` }} />
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-ink-muted">
                  {[25, 50, 75, 100].map((m) => (
                    <span key={m} className={pct >= m ? 'font-semibold text-ledger-green' : ''}>
                      {m}%{pct >= m ? ' ✓' : ''}
                    </span>
                  ))}
                </div>

                <p className="mt-3 text-xs text-ink-muted">
                  {monthsLeft !== null
                    ? remaining === 0
                      ? 'Goal completed!'
                      : `Est. ${monthsLeft} month${monthsLeft === 1 ? '' : 's'} left at ${formatBDT(g.monthlyContribution)}/mo`
                    : 'Set a monthly contribution plan to project completion.'}
                </p>

                <div className="mt-4 flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    value={depositMap[g.id] || ''}
                    onChange={(e) => setDepositMap((p) => ({ ...p, [g.id]: e.target.value }))}
                    placeholder="Add ৳"
                    className="w-28 rounded border border-ledger bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Number(depositMap[g.id] || 0);
                      if (!amt || amt <= 0) return;
                      onContributeGoal(g.id, amt);
                      setDepositMap((p) => ({ ...p, [g.id]: '' }));
                    }}
                    className="rounded bg-ledger-green px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                  >
                    Add Deposit
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};

/* ================= NO-SPEND DAY CHALLENGES VIEW ================= */

interface ChallengesViewProps {
  state: DuniaState;
  onToggleNoSpend: (date: string) => void;
  onUpdateMuhasabah: (date: string, patch: Partial<MuhasabahLog>) => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  state,
  onToggleNoSpend,
  onUpdateMuhasabah,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(monthStr());
  const streaks = useMemo(() => computeStreaks(state), [state]);

  const sadakaByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of state.transactions) {
      if (
        tx.type === 'expense' &&
        tx.date.startsWith(selectedMonth) &&
        tx.outflowStyle === 'sadaka' &&
        tx.category.trim().toLowerCase() !== 'zakat'
      ) {
        map[tx.date] = (map[tx.date] || 0) + tx.amount;
      }
    }
    return map;
  }, [state.transactions, selectedMonth]);

  const calendarDays = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const startPad = firstDay.getDay();
    const cells: {
      date: string | null;
      day: number | null;
      isNoSpend: boolean;
      isSadakaDone: boolean;
      sadakaAmount: number;
    }[] = [];
    for (let i = 0; i < startPad; i++) {
      cells.push({ date: null, day: null, isNoSpend: false, isSadakaDone: false, sadakaAmount: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${selectedMonth}-${String(d).padStart(2, '0')}`;
      const muh = state.muhasabahLogs[dateStr];
      const txAmount = sadakaByDate[dateStr] || 0;
      const muhAmount = muh?.sadakaAmount || 0;
      const sadakaAmount = txAmount > 0 ? txAmount : muhAmount;
      cells.push({
        date: dateStr,
        day: d,
        isNoSpend: Boolean(state.noSpendLogs[dateStr]?.isNoSpend),
        isSadakaDone: Boolean(muh?.sadakaDone) || txAmount > 0,
        sadakaAmount,
      });
    }
    return cells;
  }, [selectedMonth, state.noSpendLogs, state.muhasabahLogs, sadakaByDate]);

  const monthDaysCount = calendarDays.filter((c) => c.date !== null).length;
  const monthCount = calendarDays.filter((c) => c.isNoSpend).length;
  const estSaved = monthCount * (state.profile.dailyDiscretionaryBaseline || 350);

  const sadakaDaysCount = calendarDays.filter((c) => c.isSadakaDone).length;
  const sadakaMonthTotal = calendarDays.reduce((sum, c) => sum + c.sadakaAmount, 0);

  const today = todayStr();

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 divide-y divide-ledger rounded-lg border border-ledger bg-sheet sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs text-ink-muted">No-Spend Days ({selectedMonth})</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {monthCount} / {state.profile.monthlyNoSpendTarget}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-ink-muted">Current Streak</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ledger-green">
            {streaks.noSpendStreak} days
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-ink-muted">Estimated Saved</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ledger-green">
            {formatBDT(estSaved)}
          </p>
        </div>
      </section>

      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ledger pb-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">No-Spend Day Calendar</h2>
            <p className="text-xs text-ink-muted">
              Click any day you spent ৳0 on discretionary items (baseline{' '}
              {formatBDT(state.profile.dailyDiscretionaryBaseline)}/day)
            </p>
          </div>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-md border border-ledger bg-paper px-3 py-1.5 font-mono text-sm text-ink"
          />
        </div>

        <div className="mt-4 grid grid-cols-7 gap-2 text-center text-xs text-ink-muted">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span key={d} className="font-medium">
              {d}
            </span>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-2">
          {calendarDays.map((cell, idx) =>
            !cell.date ? (
              <div key={idx} />
            ) : (
              <button
                key={cell.date}
                type="button"
                onClick={() => onToggleNoSpend(cell.date!)}
                className={`flex h-12 flex-col items-center justify-center rounded-md border text-xs font-mono ${
                  cell.isNoSpend
                    ? 'border-ledger-green bg-ledger-green text-white'
                    : cell.date === today
                    ? 'border-ink bg-paper text-ink font-semibold'
                    : 'border-ledger bg-paper/50 text-ink hover:border-ink-muted'
                }`}
              >
                <span>{cell.day}</span>
                {cell.isNoSpend && <Check className="mt-0.5 h-3 w-3" />}
              </button>
            )
          )}
        </div>
      </section>

      {/* Sadaka KPI Strip + Sadaka Day Calendar */}
      <section className="grid grid-cols-1 divide-y divide-ledger rounded-lg border border-ledger bg-sheet sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs text-ink-muted">Sadaka Days ({selectedMonth})</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {sadakaDaysCount} / {monthDaysCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-ink-muted">Current Sadaka Streak</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ledger-green">
            {streaks.sadakaStreak} days
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-ink-muted">Sadaka Given ({selectedMonth})</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ledger-green">
            {formatBDT(sadakaMonthTotal)}
          </p>
        </div>
      </section>

      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ledger pb-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">Sadaka Day Calendar</h2>
            <p className="text-xs text-ink-muted">
              Click any day to mark Sadaka given · synced with Muhasabah and Sadaka transactions
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-ink-muted">{selectedMonth}</span>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-2 text-center text-xs text-ink-muted">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span key={`sad_${d}`} className="font-medium">
              {d}
            </span>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-2">
          {calendarDays.map((cell, idx) =>
            !cell.date ? (
              <div key={`sad_empty_${idx}`} />
            ) : (
              <button
                key={`sad_${cell.date}`}
                type="button"
                onClick={() => {
                  const curDone = Boolean(state.muhasabahLogs[cell.date!]?.sadakaDone);
                  onUpdateMuhasabah(cell.date!, { sadakaDone: !curDone });
                }}
                title={
                  cell.sadakaAmount > 0
                    ? `${cell.date} · Sadaka ${formatBDT(cell.sadakaAmount)}`
                    : `${cell.date} · Click to toggle Sadaka given`
                }
                className={`flex h-12 flex-col items-center justify-center rounded-md border text-xs font-mono ${
                  cell.isSadakaDone
                    ? 'border-ledger-green bg-ledger-green text-white'
                    : cell.date === today
                    ? 'border-ink bg-paper text-ink font-semibold'
                    : 'border-ledger bg-paper/50 text-ink hover:border-ink-muted'
                }`}
              >
                <span>{cell.day}</span>
                {cell.isSadakaDone &&
                  (cell.sadakaAmount > 0 ? (
                    <span className="mt-0.5 text-[9px] leading-none opacity-90 tabular-nums">
                      {formatBDTCompact(cell.sadakaAmount)}
                    </span>
                  ) : (
                    <Check className="mt-0.5 h-3 w-3" />
                  ))}
              </button>
            )
          )}
        </div>
      </section>
    </div>
  );
};
