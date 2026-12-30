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
import { AlertTriangle, Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Budget, DuniaState, SourceOfFund } from '../types/dunia';
import {
  computeBudgetSpent,
  createId,
  downloadCsv,
  formatBDT,
  formatBDTCompact,
  getBudgetStatus,
  getMinimumGoalColor,
  isMinimumGoalBudget,
  monthStr,
  todayStr,
} from '../lib/calculations';

interface BudgetsViewProps {
  state: DuniaState;
  onSaveBudget: (budget: Budget) => void;
  onDeleteBudget: (id: string) => void;
  onSaveSourceOfFund: (source: SourceOfFund) => void;
  onDeleteSourceOfFund: (id: string) => void;
}

const SOURCE_PRESETS = ['Salary', 'Interest', 'Gift', 'Collection'];

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  state,
  onSaveBudget,
  onDeleteBudget,
  onSaveSourceOfFund,
  onDeleteSourceOfFund,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(monthStr());
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState('');
  const [cautionThreshold, setCautionThreshold] = useState(String(state.profile.cautionThreshold || 80));
  const [isMinimumGoal, setIsMinimumGoal] = useState(false);
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [subInput, setSubInput] = useState('');

  // Source of Fund (shared reusable income sources)
  const [showSourceForm, setShowSourceForm] = useState(false);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [sourceTarget, setSourceTarget] = useState('');
  const [sourceNote, setSourceNote] = useState('');

  const budgetRows = useMemo(() => {
    return state.budgets
      .filter((b) => b.month === selectedMonth)
      .map((b) => {
        const spent = computeBudgetSpent(state.transactions, selectedMonth, b);
        const { pct, isMinGoal, status, isAlert } = getBudgetStatus(b, spent);
        const parentKey = b.category.trim().toLowerCase();
        const subSpendMap = new Map<string, number>();
        for (const sub of b.subcategories || []) {
          const clean = sub.trim();
          if (clean) subSpendMap.set(clean, 0);
        }
        for (const tx of state.transactions) {
          if (tx.type !== 'expense' || !tx.date.startsWith(selectedMonth)) continue;
          if (tx.category.trim().toLowerCase() !== parentKey) continue;
          const label = tx.subCategory?.trim();
          if (label) {
            subSpendMap.set(label, (subSpendMap.get(label) || 0) + tx.amount);
          }
        }
        const subBreakdown = Array.from(subSpendMap.entries()).map(([name, amount]) => ({
          name,
          amount,
        }));
        return {
          ...b,
          spent,
          remaining: b.limit - spent,
          pct,
          isMinGoal,
          status,
          isAlert,
          subBreakdown,
        };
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

  const sourceRows = useMemo(() => {
    const sources = state.sourcesOfFund || [];
    return sources.map((s) => {
      const targetName = s.name.trim().toLowerCase();
      const received = state.transactions
        .filter((tx) => {
          if (tx.type !== 'income' || !tx.date.startsWith(selectedMonth)) return false;
          if (tx.sourceOfFundId && tx.sourceOfFundId === s.id) return true;
          return tx.category.trim().toLowerCase() === targetName;
        })
        .reduce((sum, tx) => sum + tx.amount, 0);
      return { ...s, received };
    });
  }, [state.sourcesOfFund, state.transactions, selectedMonth]);

  const totalIncomeReceived = useMemo(
    () =>
      state.transactions
        .filter((tx) => tx.type === 'income' && tx.date.startsWith(selectedMonth))
        .reduce((s, tx) => s + tx.amount, 0),
    [state.transactions, selectedMonth]
  );

  const openCreateSourceForm = () => {
    setShowForm(false);
    setEditingSourceId(null);
    setSourceName('');
    setSourceTarget('');
    setSourceNote('');
    setShowSourceForm(true);
  };

  const openEditSourceForm = (s: SourceOfFund) => {
    setShowForm(false);
    setEditingSourceId(s.id);
    setSourceName(s.name);
    setSourceTarget(s.monthlyTarget ? String(s.monthlyTarget) : '');
    setSourceNote(s.note || '');
    setShowSourceForm(true);
  };

  const handleCloseSourceForm = () => {
    setShowSourceForm(false);
    setEditingSourceId(null);
    setSourceName('');
    setSourceTarget('');
    setSourceNote('');
  };

  const handleSubmitSource = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sourceName.trim();
    if (!cleaned) return;
    const parsedTarget = Number(sourceTarget);
    onSaveSourceOfFund({
      id: editingSourceId || createId('sof'),
      name: cleaned,
      monthlyTarget: parsedTarget > 0 ? parsedTarget : undefined,
      note: sourceNote.trim() || undefined,
    });
    handleCloseSourceForm();
  };

  const alerts = budgetRows.filter((b) => b.isAlert);

  const openCreateForm = () => {
    setShowSourceForm(false);
    setEditingId(null);
    setCategory('');
    setLimit('');
    setCautionThreshold(String(state.profile.cautionThreshold || 80));
    setIsMinimumGoal(false);
    setSubcategories([]);
    setSubInput('');
    setShowForm(true);
  };

  const openEditForm = (b: Budget) => {
    setShowSourceForm(false);
    setEditingId(b.id);
    setSelectedMonth(b.month);
    setCategory(b.category);
    setLimit(String(b.limit));
    setCautionThreshold(String(b.cautionThreshold || 80));
    setIsMinimumGoal(isMinimumGoalBudget(b));
    setSubcategories(Array.isArray(b.subcategories) ? [...b.subcategories] : []);
    setSubInput('');
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingId(null);
    setCategory('');
    setLimit('');
    setCautionThreshold(String(state.profile.cautionThreshold || 80));
    setIsMinimumGoal(false);
    setSubcategories([]);
    setSubInput('');
  };

  const handleAddSubcategory = () => {
    const cleaned = subInput.trim();
    if (!cleaned) return;
    if (subcategories.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setSubInput('');
      return;
    }
    setSubcategories((prev) => [...prev, cleaned]);
    setSubInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numLimit = Number(limit);
    if (!category.trim() || !numLimit || numLimit <= 0) return;
    const minGoalFlag = isMinimumGoal || isMinimumGoalBudget({ category: category.trim() });
    const pendingSub = subInput.trim();
    const finalSubs =
      pendingSub && !subcategories.some((s) => s.toLowerCase() === pendingSub.toLowerCase())
        ? [...subcategories, pendingSub]
        : subcategories;
    onSaveBudget({
      id: editingId || createId('bud'),
      month: selectedMonth,
      category: category.trim(),
      subcategories: finalSubs.length > 0 ? finalSubs : undefined,
      limit: numLimit,
      cautionThreshold: Math.min(99, Math.max(50, Number(cautionThreshold) || 80)),
      isMinimumGoal: minGoalFlag ? true : undefined,
    });
    handleCloseForm();
  };

  const handleExportCsv = () => {
    downloadCsv(
      `dunia-budgets-${selectedMonth}-${todayStr()}.csv`,
      ['Month', 'Category', 'Subcategories', 'Type', 'Target / Limit (BDT)', 'Actual (BDT)', 'Difference (BDT)', 'Usage %', 'Status'],
      budgetRows.map((b) => [
        b.month,
        b.category,
        (b.subcategories || []).join('; '),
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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-md border border-ledger bg-sheet px-3 py-2 text-xs font-medium text-ink hover:bg-paper"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => (showSourceForm && !editingSourceId ? handleCloseSourceForm() : openCreateSourceForm())}
            className="flex items-center gap-1.5 rounded-md border border-ledger-green/45 bg-ledger-green-soft px-3.5 py-2 text-xs font-medium text-ledger-green hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" /> Add Source of Fund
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

      {showSourceForm && (
        <form
          onSubmit={handleSubmitSource}
          className="rounded-lg border border-ledger-green/40 bg-sheet p-5"
        >
          <p className="mb-1 font-serif text-base font-semibold text-ink">
            {editingSourceId ? 'Edit Source of Fund' : 'New Source of Fund (Income Dropdown)'}
          </p>
          <p className="mb-3 text-xs text-ink-muted">
            Shared across all months — appears in the Income dropdown on Accounts &amp; Quick Add.
          </p>
          {!editingSourceId && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-ink-muted">Quick fill:</span>
              {SOURCE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSourceName(preset)}
                  className="rounded border border-ledger bg-paper px-2.5 py-0.5 text-[11px] text-ink hover:border-ledger-green hover:text-ledger-green"
                >
                  {preset}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted">Source Name</label>
              <input
                type="text"
                required
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="Salary, Interest, Gift, Collection..."
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                Monthly Target (৳, optional)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={sourceTarget}
                onChange={(e) => setSourceTarget(e.target.value)}
                placeholder="Leave blank if irregular"
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">Note (optional)</label>
              <input
                type="text"
                value={sourceNote}
                onChange={(e) => setSourceNote(e.target.value)}
                placeholder="Employer, bank profit, etc."
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={handleCloseSourceForm}
              className="rounded-md border border-ledger px-4 py-2 text-xs text-ink hover:bg-paper"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              {editingSourceId ? 'Update Source' : 'Save Source of Fund'}
            </button>
          </div>
        </form>
      )}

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
          {/* Subcategories Builder */}
          <div className="mt-4 rounded-md border border-ledger bg-paper/55 p-3.5">
            <label className="block text-xs font-medium text-ink-muted">
              Subcategories (optional)
            </label>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              e.g. Local Transport &amp; Interdistrict transport under Transport, or Snacks &amp; Food under Groceries.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                type="text"
                value={subInput}
                onChange={(e) => setSubInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubcategory();
                  }
                }}
                placeholder="Type subcategory name and press Enter..."
                className="min-w-[200px] flex-1 rounded-md border border-ledger bg-sheet px-3 py-1.5 text-xs text-ink focus:border-ledger-green focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSubcategory}
                className="flex items-center gap-1 rounded-md border border-ledger-green/45 bg-ledger-green-soft px-3 py-1.5 text-xs font-medium text-ledger-green hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
            {subcategories.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {subcategories.map((sub) => (
                  <span
                    key={sub}
                    className="inline-flex items-center gap-1.5 rounded border border-ledger bg-sheet px-2.5 py-1 text-xs text-ink"
                  >
                    {sub}
                    <button
                      type="button"
                      onClick={() =>
                        setSubcategories((prev) => prev.filter((item) => item !== sub))
                      }
                      className="text-ink-muted hover:text-ledger-crimson"
                      aria-label={`Remove ${sub}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-ink">
            <input
              type="checkbox"
              checked={isMinimumGoal}
              onChange={(e) => setIsMinimumGoal(e.target.checked)}
              className="h-4 w-4 rounded border-ledger accent-ledger-green"
            />
            <span>
              Minimum giving goal (red → yellow → green and alerted until reached)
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
        const hasOver = alerts.some((a) => a.status === 'over');
        const lowestGoalAlert = alerts
          .filter((a) => a.status === 'below_goal')
          .sort((a, b) => a.pct - b.pct)[0];
        const bannerGoalColor = !hasOver && lowestGoalAlert ? getMinimumGoalColor(lowestGoalAlert.pct) : null;
        return (
          <section
            style={
              bannerGoalColor
                ? { backgroundColor: bannerGoalColor.softBg, borderColor: bannerGoalColor.borderColor }
                : undefined
            }
            className={`rounded-lg border p-4 ${
              bannerGoalColor
                ? ''
                : hasOver
                ? 'border-ledger-crimson/35 bg-ledger-crimson-soft'
                : 'border-ledger-amber/35 bg-ledger-amber-soft'
            }`}
          >
            <p
              style={bannerGoalColor ? { color: bannerGoalColor.textColor } : undefined}
              className={`flex items-center gap-2 text-xs font-semibold ${
                bannerGoalColor
                  ? ''
                  : hasOver
                  ? 'text-ledger-crimson'
                  : 'text-ledger-amber'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
              <span>{alerts.length} budget alert{alerts.length > 1 ? 's' : ''} active</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink">
              {alerts.map((a) => {
                const itemColor = a.status === 'below_goal' ? getMinimumGoalColor(a.pct).textColor : undefined;
                return (
                  <span key={a.id} className="font-mono tabular-nums" style={itemColor ? { color: itemColor } : undefined}>
                    {a.category}:{' '}
                    {a.status === 'below_goal'
                      ? `Below goal · ${a.pct}% (${formatBDT(a.spent)} / ${formatBDT(a.limit)} min)`
                      : `${a.pct}% (${formatBDT(a.spent)} / ${formatBDT(a.limit)})`}
                  </span>
                );
              })}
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
              {budgetRows.map((b) => {
                const goalColor = b.status === 'below_goal' ? getMinimumGoalColor(b.pct) : null;
                return (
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
                        style={goalColor ? { color: goalColor.textColor } : undefined}
                        className={`text-xs ${
                          goalColor
                            ? 'font-medium'
                            : b.status === 'over'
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
                      className="h-full rounded-full transition-[width,background-color] duration-300"
                      style={{
                        width: `${Math.min(100, b.pct)}%`,
                        backgroundColor: goalColor
                          ? goalColor.barColor
                          : b.status === 'over'
                          ? '#B91C1C'
                          : b.status === 'caution'
                          ? '#B45309'
                          : '#1F4E3D',
                      }}
                    />
                  </div>
                  {b.subBreakdown.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-muted">
                      {b.subBreakdown.map((sub) => (
                        <span key={sub.name} className="font-mono tabular-nums">
                          <span className="font-sans text-ink-muted">{sub.name}:</span>{' '}
                          <span className="text-ink">{formatBDT(sub.amount)}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Reusable Sources of Fund (Income Dropdown List) */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ledger pb-3.5">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">
              Sources of Fund (Income)
            </h2>
            <p className="text-xs text-ink-muted">
              Shared across all months — select these from the Income dropdown when logging money in.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {selectedMonth} total:{' '}
              <span className="font-semibold text-ledger-green">
                {formatBDT(totalIncomeReceived)}
              </span>
            </span>
            <button
              type="button"
              onClick={openCreateSourceForm}
              className="flex items-center gap-1 rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger-green-soft hover:text-ledger-green"
            >
              <Plus className="h-3.5 w-3.5" /> Add Source
            </button>
          </div>
        </div>

        {sourceRows.length === 0 ? (
          <div className="py-8 text-center text-sm text-ink-muted">
            No Sources of Fund yet. Add items like Salary, Interest, Gift, or Collection.
          </div>
        ) : (
          <div className="mt-2 divide-y divide-ledger">
            {sourceRows.map((s) => {
              const target = s.monthlyTarget || 0;
              const pct = target > 0 ? Math.min(100, Math.round((s.received / target) * 100)) : null;
              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{s.name}</p>
                    <p className="text-xs text-ink-muted">
                      {s.note || 'Reusable income source'}
                      {target > 0 && (
                        <>
                          <span className="mx-1.5">·</span>
                          <span className="font-mono tabular-nums">
                            Target {formatBDT(target)}/mo ({pct}%)
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="mr-1 font-mono text-sm font-semibold tabular-nums text-ledger-green">
                      +{formatBDT(s.received)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditSourceForm(s)}
                      className="rounded p-1 text-ink-muted hover:bg-ledger-green-soft hover:text-ledger-green"
                      aria-label={`Edit ${s.name}`}
                      title="Edit source"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingSourceId === s.id) handleCloseSourceForm();
                        onDeleteSourceOfFund(s.id);
                      }}
                      className="rounded p-1 text-ink-muted hover:bg-ledger-crimson-soft hover:text-ledger-crimson"
                      aria-label={`Remove ${s.name}`}
                      title="Delete source"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
