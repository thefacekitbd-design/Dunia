import React, { useMemo, useState } from 'react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { AlertTriangle, Download, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Budget, DuniaState } from '../types/dunia';
import {
  computeBudgetSpent,
  createId,
  downloadCsv,
  formatBDT,
  formatBDTCompact,
  getBudgetStatus,
  isMinimumGoalBudget,
  monthStr,
  todayStr,
} from '../lib/calculations';

interface BudgetsViewProps {
  state: DuniaState;
  onSaveBudget: (budget: Budget) => void;
  onDeleteBudget: (id: string) => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  state,
  onSaveBudget,
  onDeleteBudget,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(monthStr());
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState('');
  const [cautionThreshold, setCautionThreshold] = useState(String(state.profile.cautionThreshold || 80));
  const [isMinimumGoal, setIsMinimumGoal] = useState(false);

  const budgetRows = useMemo(() => {
    return state.budgets
      .filter((b) => b.month === selectedMonth)
      .map((b) => {
        const spent = computeBudgetSpent(state.transactions, selectedMonth, b);
        const { pct, isMinGoal, status, isAlert } = getBudgetStatus(b, spent);
        return { ...b, spent, remaining: b.limit - spent, pct, isMinGoal, status, isAlert };
      })
      .sort((a, b) => {
        // Put active alerts at the top (below-goal minimum goals & over-limit budgets)
        if (a.isAlert !== b.isAlert) return a.isAlert ? -1 : 1;
        return b.pct - a.pct;
      });
  }, [state.budgets, state.transactions, selectedMonth]);

  const totals = useMemo(() => {
    const totalLimit = budgetRows.reduce((s, b) => s + b.limit, 0);
    const totalSpent = budgetRows.reduce((s, b) => s + b.spent, 0);
    return {
      totalLimit,
      totalSpent,
      remaining: totalLimit - totalSpent + (state.profile.bonusBudgetUnlocked || 0),
    };
  }, [budgetRows, state.profile.bonusBudgetUnlocked]);

  const alerts = budgetRows.filter((b) => b.isAlert);

  const openCreateForm = () => {
    setEditingId(null);
    setCategory('');
    setLimit('');
    setCautionThreshold(String(state.profile.cautionThreshold || 80));
    setIsMinimumGoal(false);
    setShowForm(true);
  };

  const openEditForm = (b: Budget) => {
    setEditingId(b.id);
    setSelectedMonth(b.month);
    setCategory(b.category);
    setLimit(String(b.limit));
    setCautionThreshold(String(b.cautionThreshold || 80));
    setIsMinimumGoal(isMinimumGoalBudget(b));
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingId(null);
    setCategory('');
    setLimit('');
    setCautionThreshold(String(state.profile.cautionThreshold || 80));
    setIsMinimumGoal(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numLimit = Number(limit);
    if (!category.trim() || !numLimit || numLimit <= 0) return;
    const minGoalFlag = isMinimumGoal || isMinimumGoalBudget({ category: category.trim() });
    onSaveBudget({
      id: editingId || createId('bud'),
      month: selectedMonth,
      category: category.trim(),
      limit: numLimit,
      cautionThreshold: Math.min(99, Math.max(50, Number(cautionThreshold) || 80)),
      isMinimumGoal: minGoalFlag ? true : undefined,
    });
    handleCloseForm();
  };

  const handleExportCsv = () => {
    downloadCsv(
      `dunia-budgets-${selectedMonth}-${todayStr()}.csv`,
      ['Month', 'Category', 'Type', 'Target / Limit (BDT)', 'Actual (BDT)', 'Difference (BDT)', 'Usage %', 'Status'],
      budgetRows.map((b) => [
        b.month,
        b.category,
        b.isMinGoal ? 'Minimum Goal' : 'Max Limit',
        b.limit,
        b.spent,
        b.isMinGoal ? b.spent - b.limit : b.remaining,
        `${b.pct}%`,
        b.status === 'below_goal'
          ? 'Below goal'
          : b.status === 'goal_met'
          ? b.spent > b.limit
            ? 'Goal exceeded'
            : 'Goal reached'
          : b.status === 'over'
          ? 'Over budget'
          : b.status === 'caution'
          ? 'Near limit'
          : 'On track',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-md border border-ledger bg-sheet px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
          />
          <span className="text-xs text-ink-muted">
            Reward-unlocked bonus:{' '}
            <span className="font-mono text-ledger-green">
              {formatBDT(state.profile.bonusBudgetUnlocked || 0)}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-md border border-ledger bg-sheet px-3 py-2 text-xs font-medium text-ink hover:bg-paper"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => (showForm && !editingId ? handleCloseForm() : openCreateForm())}
            className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" /> Add Budget
          </button>
        </div>
      </section>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-ledger-green/40 bg-sheet p-5"
        >
          <p className="mb-3 font-serif text-base font-semibold text-ink">
            {editingId ? 'Edit Budget Envelope' : 'New Budget Envelope'}
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted">Category</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => {
                  const val = e.target.value;
                  setCategory(val);
                  if (!editingId && isMinimumGoalBudget({ category: val })) {
                    setIsMinimumGoal(true);
                  }
                }}
                placeholder="Groceries, Rent, Sadaka..."
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                {isMinimumGoal ? 'Monthly Minimum Goal (৳)' : 'Monthly Limit (৳)'}
              </label>
              <input
                type="number"
                required
                min="1"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">Alert Threshold (%)</label>
              <input
                type="number"
                min="50"
                max="99"
                disabled={isMinimumGoal}
                value={cautionThreshold}
                onChange={(e) => setCautionThreshold(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-ink">
            <input
              type="checkbox"
              checked={isMinimumGoal}
              onChange={(e) => setIsMinimumGoal(e.target.checked)}
              className="h-4 w-4 rounded border-ledger accent-ledger-green"
            />
            <span>
              Minimum giving goal (red &amp; alerted until reached; green once met or exceeded)
            </span>
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={handleCloseForm}
              className="rounded-md border border-ledger px-4 py-2 text-xs text-ink hover:bg-paper"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              {editingId ? 'Update Budget' : 'Save Budget'}
            </button>
          </div>
        </form>
      )}

      {/* Summary Row */}
      <section className="grid grid-cols-1 divide-y divide-ledger rounded-lg border border-ledger bg-sheet sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs text-ink-muted">Total Budgeted</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {formatBDT(totals.totalLimit)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-ink-muted">Total Spent</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {formatBDT(totals.totalSpent)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-ink-muted">Remaining (incl. rewards)</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              totals.remaining >= 0 ? 'text-ledger-green' : 'text-ledger-crimson'
            }`}
          >
            {formatBDT(totals.remaining)}
          </p>
        </div>
      </section>

      {/* Budget Alerts */}
      {alerts.length > 0 && (() => {
        const hasSevere = alerts.some((a) => a.status === 'over' || a.status === 'below_goal');
        return (
          <section
            className={`rounded-lg border p-4 ${
              hasSevere
                ? 'border-ledger-crimson/35 bg-ledger-crimson-soft'
                : 'border-ledger-amber/35 bg-ledger-amber-soft'
            }`}
          >
            <p
              className={`flex items-center gap-2 text-xs font-semibold ${
                hasSevere ? 'text-ledger-crimson' : 'text-ledger-amber'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
              <span>{alerts.length} budget alert{alerts.length > 1 ? 's' : ''} active</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink">
              {alerts.map((a) => (
                <span key={a.id} className="font-mono tabular-nums">
                  {a.category}:{' '}
                  {a.status === 'below_goal'
                    ? `Below goal · ${a.pct}% (${formatBDT(a.spent)} / ${formatBDT(a.limit)} min)`
                    : `${a.pct}% (${formatBDT(a.spent)} / ${formatBDT(a.limit)})`}
                </span>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Visual Chart + Envelopes */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-6">
          <h2 className="font-serif text-lg font-semibold text-ink">Budget vs. Actual</h2>
          {budgetRows.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-ink-muted">
              Add a budget category to see your comparison chart.
            </div>
          ) : (
            <>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="70%" data={budgetRows}>
                    <PolarGrid stroke="#E4DFD4" />
                    <PolarAngleAxis
                      dataKey="category"
                      tick={{ fill: '#6B665D', fontSize: 11 }}
                    />
                    <PolarRadiusAxis
                      tickFormatter={(v) => formatBDTCompact(v)}
                      tick={{ fill: '#6B665D', fontSize: 10 }}
                      axisLine={false}
                    />
                    <Radar
                      name="Budget Limit"
                      dataKey="limit"
                      stroke="#1F4E3D"
                      fill="#1F4E3D"
                      fillOpacity={0.14}
                      strokeWidth={2}
                      dot={{ r: 3, fill: '#1F4E3D' }}
                    />
                    <Radar
                      name="Actual Spent"
                      dataKey="spent"
                      stroke="#B45309"
                      fill="#B45309"
                      fillOpacity={0.14}
                      strokeWidth={2}
                      dot={{ r: 3, fill: '#B45309' }}
                    />
                    <Tooltip
                      formatter={(value: unknown) => formatBDT(Number(value))}
                      contentStyle={{ backgroundColor: '#FCFBF8', borderColor: '#E4DFD4', borderRadius: '6px', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              {budgetRows.length < 3 && (
                <p className="mt-2 text-center text-xs text-ink-muted">
                  Add {3 - budgetRows.length} more budget {3 - budgetRows.length === 1 ? 'category' : 'categories'} for a full spider polygon.
                </p>
              )}
            </>
          )}
        </div>

        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-6">
          <h2 className="font-serif text-lg font-semibold text-ink">Category Envelopes</h2>
          {budgetRows.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">No budgets configured for {selectedMonth}.</p>
          ) : (
            <div className="mt-4 divide-y divide-ledger">
              {budgetRows.map((b) => (
                <div key={b.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {b.category}
                        {b.isMinGoal && (
                          <span className="ml-1.5 text-[11px] font-normal text-ink-muted">
                            · Min goal
                          </span>
                        )}
                      </p>
                      <p
                        className={`text-xs ${
                          b.status === 'over' || b.status === 'below_goal'
                            ? 'text-ledger-crimson font-medium'
                            : b.status === 'caution'
                            ? 'text-ledger-amber'
                            : 'text-ledger-green font-medium'
                        }`}
                      >
                        {b.status === 'below_goal'
                          ? `Below goal · ${b.pct}% (${formatBDT(b.limit - b.spent)} left)`
                          : b.status === 'goal_met'
                          ? b.spent > b.limit
                            ? `Goal exceeded · ${b.pct}% (+${formatBDT(b.spent - b.limit)})`
                            : `Goal reached · 100%`
                          : b.status === 'over'
                          ? `Over budget · ${b.pct}%`
                          : b.status === 'caution'
                          ? `Near limit · ${b.pct}%`
                          : `On track · ${b.pct}%`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="mr-1 font-mono text-xs tabular-nums text-ink-muted">
                        {formatBDT(b.spent)} / {formatBDT(b.limit)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditForm(b)}
                        className="rounded p-1 text-ink-muted hover:bg-ledger-green-soft hover:text-ledger-green"
                        aria-label={`Edit ${b.category} budget`}
                        title="Edit budget"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingId === b.id) handleCloseForm();
                          onDeleteBudget(b.id);
                        }}
                        className="rounded p-1 text-ink-muted hover:bg-ledger-crimson-soft hover:text-ledger-crimson"
                        aria-label={`Remove ${b.category} budget`}
                        title="Delete budget"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-paper">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, b.pct)}%`,
                        backgroundColor:
                          b.status === 'over' || b.status === 'below_goal'
                            ? '#B91C1C'
                            : b.status === 'caution'
                            ? '#B45309'
                            : '#1F4E3D',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
