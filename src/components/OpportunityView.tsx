import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import type { DuniaState, OpportunityDecision, OpportunityScenarioItem } from '../types/dunia';
import {
  calculateDailyHabitCompounding,
  calculateOneOffFutureValue,
  createId,
  formatBDT,
  formatBDTCompact,
  getEffectiveHourlyRate,
  itemToMonthlyCost,
  todayStr,
} from '../lib/calculations';

interface OpportunityViewProps {
  state: DuniaState;
  onSaveOpportunityItem: (item: OpportunityScenarioItem) => void;
  onToggleOpportunityItem: (id: string) => void;
  onDeleteOpportunityItem: (id: string) => void;
  onCommitDecision: (decision: OpportunityDecision, depositToGoal?: boolean) => void;
}

export const OpportunityView: React.FC<OpportunityViewProps> = ({
  state,
  onSaveOpportunityItem,
  onToggleOpportunityItem,
  onDeleteOpportunityItem,
  onCommitDecision,
}) => {
  const [mode, setMode] = useState<'daily' | 'one_off'>('daily');

  // Habit simulator controls
  const [skipPct, setSkipPct] = useState(100);
  const [annualReturn, setAnnualReturn] = useState(state.profile.defaultReturnRate || 8);
  const [horizonYears, setHorizonYears] = useState(10);
  const [selectedGoalId, setSelectedGoalId] = useState(state.goals[0]?.id || '');

  // New daily item form
  const [newLabel, setNewLabel] = useState('');
  const [newCost, setNewCost] = useState('');
  const [newFreq, setNewFreq] = useState<OpportunityScenarioItem['frequency']>('daily');

  // One-off purchase check
  const [oneOffLabel, setOneOffLabel] = useState('');
  const [oneOffCost, setOneOffCost] = useState('2500');

  const hourlyRate = useMemo(
    () => getEffectiveHourlyRate(state.profile.monthlyIncome, state.profile.weeklyWorkHours),
    [state.profile.monthlyIncome, state.profile.weeklyWorkHours]
  );

  const sim = useMemo(
    () =>
      calculateDailyHabitCompounding(
        state.opportunityItems,
        skipPct,
        annualReturn,
        horizonYears
      ),
    [state.opportunityItems, skipPct, annualReturn, horizonYears]
  );

  const hoursReclaimedPerYear =
    hourlyRate > 0 ? Math.round((sim.monthlySaved * 12) / hourlyRate) : 0;

  const oneOffNum = Math.max(0, Number(oneOffCost) || 0);
  const oneOffHours = hourlyRate > 0 ? oneOffNum / hourlyRate : 0;
  const oneOff5Y = calculateOneOffFutureValue(oneOffNum, annualReturn, 5);
  const oneOff10Y = calculateOneOffFutureValue(oneOffNum, annualReturn, 10);

  const totalSkippedSaved = useMemo(
    () =>
      state.opportunityDecisions
        .filter((d) => d.decision === 'skipped')
        .reduce((s, d) => s + d.cost, 0),
    [state.opportunityDecisions]
  );

  const handleAddDailyItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Number(newCost);
    if (!newLabel.trim() || !cost || cost <= 0) return;
    onSaveOpportunityItem({
      id: createId('opp'),
      label: newLabel.trim(),
      unitCost: cost,
      frequency: newFreq,
      active: true,
    });
    setNewLabel('');
    setNewCost('');
  };

  return (
    <div className="space-y-6">
      {/* Mode Switch + Hourly Rate Readout */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-md bg-sheet border border-ledger p-1">
          <button
            type="button"
            onClick={() => setMode('daily')}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              mode === 'daily' ? 'bg-ledger-green text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Skip Small Daily Expenses
          </button>
          <button
            type="button"
            onClick={() => setMode('one_off')}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              mode === 'one_off' ? 'bg-ledger-green text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            One-Off Purchase Check
          </button>
        </div>

        <div className="text-xs text-ink-muted">
          Effective rate:{' '}
          <span className="font-mono font-semibold text-ink">
            {formatBDT(hourlyRate)}/hr
          </span>
          <span className="mx-2">·</span>
          Total skipped so far:{' '}
          <span className="font-mono font-semibold text-ledger-green">
            {formatBDT(totalSkippedSaved)}
          </span>
        </div>
      </div>

      {mode === 'daily' ? (
        <>
          {/* Projection Milestones */}
          <section className="grid grid-cols-2 divide-y divide-ledger rounded-lg border border-ledger bg-sheet sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="text-xs text-ink-muted">30 Days Saved</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                {formatBDT(sim.saved30D)}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-ink-muted">1 Year Projected</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                {formatBDT(sim.saved1Y)}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-ink-muted">5 Years Compounded</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ledger-green">
                {formatBDT(sim.saved5Y)}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-ink-muted">10 Years Compounded</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ledger-green">
                {formatBDT(sim.saved10Y)}
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Habit Stack + Sliders */}
            <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Small Daily Expenses to Skip
              </h2>
              <p className="text-xs text-ink-muted">
                Toggle items on/off or add your own everyday leaks
              </p>

              <div className="mt-4 divide-y divide-ledger">
                {state.opportunityItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                    <label className="flex items-center gap-2.5 text-sm cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={item.active}
                        onChange={() => onToggleOpportunityItem(item.id)}
                        className="h-4 w-4 accent-[#1F4E3D]"
                      />
                      <span className={`truncate ${item.active ? 'text-ink font-medium' : 'text-ink-muted'}`}>
                        {item.label}
                      </span>
                    </label>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs tabular-nums text-ink-muted">
                        {formatBDT(item.unitCost)}/{item.frequency === 'daily' ? 'd' : item.frequency === 'weekdays' ? 'wd' : 'wk'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteOpportunityItem(item.id)}
                        className="text-ink-muted hover:text-ledger-crimson"
                        aria-label={`Remove ${item.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddDailyItem} className="mt-3 grid grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Add expense..."
                  className="col-span-5 rounded border border-ledger bg-paper px-2.5 py-1.5 text-xs text-ink"
                />
                <input
                  type="number"
                  required
                  min="1"
                  value={newCost}
                  onChange={(e) => setNewCost(e.target.value)}
                  placeholder="৳"
                  className="col-span-3 rounded border border-ledger bg-paper px-2 py-1.5 font-mono text-xs text-ink"
                />
                <select
                  value={newFreq}
                  onChange={(e) => setNewFreq(e.target.value as OpportunityScenarioItem['frequency'])}
                  className="col-span-2 rounded border border-ledger bg-paper px-1 py-1.5 text-xs text-ink"
                >
                  <option value="daily">Day</option>
                  <option value="weekdays">WD</option>
                  <option value="weekly">Wk</option>
                </select>
                <button
                  type="submit"
                  className="col-span-2 flex items-center justify-center rounded bg-ledger-green text-white hover:opacity-90"
                  aria-label="Add expense"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </form>

              {/* Sliders */}
              <div className="mt-5 space-y-4 border-t border-ledger pt-4">
                <div>
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-muted">Skip percentage</span>
                    <span className="font-mono font-semibold text-ink">{skipPct}%</span>
                  </div>
                  <input
                    type="range"
                    min="25"
                    max="100"
                    step="5"
                    value={skipPct}
                    onChange={(e) => setSkipPct(Number(e.target.value))}
                    className="mt-1 w-full accent-[#1F4E3D]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-muted">Expected annual return</span>
                    <span className="font-mono font-semibold text-ink">{annualReturn}% / yr</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="18"
                    step="0.5"
                    value={annualReturn}
                    onChange={(e) => setAnnualReturn(Number(e.target.value))}
                    className="mt-1 w-full accent-[#1F4E3D]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-muted">Time horizon</span>
                    <span className="font-mono font-semibold text-ink">{horizonYears} years</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="20"
                    value={horizonYears}
                    onChange={(e) => setHorizonYears(Number(e.target.value))}
                    className="mt-1 w-full accent-[#1F4E3D]"
                  />
                </div>
              </div>
            </div>

            {/* Live Compounded Growth Visual Chart */}
            <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-ink">
                    Projected Growth Chart ({horizonYears} Years)
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Compounded growth vs. raw cash saved · Reclaims ~{hoursReclaimedPerYear} work
                    hours/year
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-ink-muted">Final Value ({horizonYears}Y)</p>
                  <p className="font-mono text-xl font-semibold tabular-nums text-ledger-green">
                    {formatBDT(sim.compoundedTotal)}
                  </p>
                </div>
              </div>

              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sim.series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#6B665D', fontSize: 11 }}
                      axisLine={{ stroke: '#E4DFD4' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatBDTCompact(v)}
                      tick={{ fill: '#6B665D', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={60}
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
                    <Area
                      type="monotone"
                      dataKey="compounded"
                      name="Invested Compounded Growth"
                      stroke="#1F4E3D"
                      fill="#EBF2EE"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="rawSaved"
                      name="Raw Cash Saved"
                      stroke="#B45309"
                      fill="#FEF5E7"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ledger pt-4">
                <div className="text-xs text-ink-muted">
                  Monthly raw saved:{' '}
                  <span className="font-mono text-ink">{formatBDT(sim.monthlySaved)}</span>
                  <span className="mx-2">·</span>
                  Compounding bonus:{' '}
                  <span className="font-mono text-ledger-green">+{formatBDT(sim.gainEarned)}</span>
                </div>
                <div className="flex items-center gap-2">
                  {state.goals.length > 0 && (
                    <select
                      value={selectedGoalId}
                      onChange={(e) => setSelectedGoalId(e.target.value)}
                      className="rounded border border-ledger bg-paper px-2 py-1.5 text-xs text-ink"
                    >
                      {state.goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          To: {g.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={sim.saved30D <= 0}
                    onClick={() =>
                      onCommitDecision(
                        {
                          id: createId('od'),
                          itemLabel: `Monthly skipped habits (${skipPct}%)`,
                          cost: sim.saved30D,
                          mode: 'daily_habit',
                          workHours: Number((sim.saved30D / (hourlyRate || 1)).toFixed(1)),
                          projected5Y: sim.saved5Y,
                          projected10Y: sim.saved10Y,
                          decision: 'skipped',
                          date: todayStr(),
                          linkedGoalId: selectedGoalId || undefined,
                        },
                        Boolean(selectedGoalId)
                      )
                    }
                    className="rounded-md bg-ledger-green px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
                  >
                    Commit Monthly Skip ({formatBDT(sim.saved30D)})
                  </button>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-ink-muted">
                Active items sum:{' '}
                {formatBDT(
                  state.opportunityItems.reduce((s, item) => s + itemToMonthlyCost(item), 0)
                )}
                /mo before skip percentage adjustment. Projections are editable assumptions.
              </p>
            </div>
          </section>
        </>
      ) : (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-ledger bg-sheet p-6 lg:col-span-6">
            <h2 className="font-serif text-xl font-semibold text-ink">Evaluate a Single Purchase</h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted">Item or Experience</label>
                <input
                  type="text"
                  value={oneOffLabel}
                  onChange={(e) => setOneOffLabel(e.target.value)}
                  placeholder="e.g., New headphones, restaurant dinner..."
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Cost (৳)</label>
                <input
                  type="number"
                  min="1"
                  value={oneOffCost}
                  onChange={(e) => setOneOffCost(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-lg text-ink"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-ink-muted">Annual return assumption</span>
                  <span className="font-mono text-ink">{annualReturn}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="18"
                  step="0.5"
                  value={annualReturn}
                  onChange={(e) => setAnnualReturn(Number(e.target.value))}
                  className="mt-1 w-full accent-[#1F4E3D]"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={oneOffNum <= 0}
                  onClick={() =>
                    onCommitDecision(
                      {
                        id: createId('od'),
                        itemLabel: oneOffLabel.trim() || 'Skipped purchase',
                        cost: oneOffNum,
                        mode: 'one_off',
                        workHours: Number(oneOffHours.toFixed(1)),
                        projected5Y: oneOff5Y,
                        projected10Y: oneOff10Y,
                        decision: 'skipped',
                        date: todayStr(),
                        linkedGoalId: selectedGoalId || undefined,
                      },
                      Boolean(selectedGoalId)
                    )
                  }
                  className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
                >
                  Skip &amp; Save to Goal
                </button>
                <button
                  type="button"
                  disabled={oneOffNum <= 0}
                  onClick={() =>
                    onCommitDecision(
                      {
                        id: createId('od'),
                        itemLabel: oneOffLabel.trim() || 'Planned purchase',
                        cost: oneOffNum,
                        mode: 'one_off',
                        workHours: Number(oneOffHours.toFixed(1)),
                        projected5Y: oneOff5Y,
                        projected10Y: oneOff10Y,
                        decision: 'purchased',
                        date: todayStr(),
                      },
                      false
                    )
                  }
                  className="rounded-md border border-ledger bg-paper px-4 py-2 text-xs font-medium text-ink hover:bg-ledger/50 disabled:opacity-40"
                >
                  Log as Purchased
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-ledger bg-sheet p-6 lg:col-span-6">
            <h2 className="font-serif text-xl font-semibold text-ink">True Time &amp; Future Cost</h2>
            <div className="mt-5 space-y-4">
              <div className="border-b border-ledger pb-4">
                <p className="text-xs text-ink-muted">Hours of work required</p>
                <p className="mt-1 font-mono text-3xl font-semibold tabular-nums text-ink">
                  {oneOffHours.toFixed(1)} hrs
                </p>
                <p className="text-xs text-ink-muted">
                  ≈ {(oneOffHours / 8).toFixed(2)} standard work days
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-ink-muted">5-Year Opportunity Value</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ledger-green">
                    {formatBDT(oneOff5Y)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">10-Year Opportunity Value</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ledger-green">
                    {formatBDT(oneOff10Y)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Decision Log */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <h2 className="font-serif text-lg font-semibold text-ink">Decision Log</h2>
        {state.opportunityDecisions.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">
            Commit a skipped daily habit or one-off purchase above to build your savings log.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-ledger">
            {state.opportunityDecisions.slice(0, 12).map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-medium text-ink">{d.itemLabel}</p>
                  <p className="text-xs text-ink-muted">
                    {d.date} · {d.workHours} hrs · 5Y value {formatBDT(d.projected5Y)}
                  </p>
                </div>
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    d.decision === 'skipped' ? 'text-ledger-green' : 'text-ink-muted'
                  }`}
                >
                  {d.decision === 'skipped' ? `Skipped +${formatBDT(d.cost)}` : `Purchased ${formatBDT(d.cost)}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
