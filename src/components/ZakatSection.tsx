import React, { useEffect, useMemo, useState } from 'react';
import { Download, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import type {
  DuniaState,
  ZakatCycle,
  ZakatGoldUnit,
  ZakatPayment,
  ZakatPaymentCategory,
} from '../types/dunia';
import {
  computeZakatBreakdown,
  createDefaultZakatCycle,
  createId,
  downloadCsv,
  formatBDT,
  formatShortDate,
  GRAMS_PER_VORI,
  todayStr,
  ZAKAT_CATEGORY_LABEL,
} from '../lib/calculations';

interface ZakatSectionProps {
  state: DuniaState;
  onSaveCycle: (cycle: ZakatCycle) => void;
  onRecordPayment: (cycle: ZakatCycle, payment: ZakatPayment, deductAccountId?: string) => void;
  onRequestDeletePayment: (cycleId: string, payment: ZakatPayment) => void;
  onNavigateAccounts?: () => void;
}

const CATEGORIES: ZakatPaymentCategory[] = [
  'poor_miskeen',
  'relatives',
  'orphanage_madrasah',
  'mosque_charity',
  'medical',
  'other',
];

export const ZakatSection: React.FC<ZakatSectionProps> = ({
  state,
  onSaveCycle,
  onRecordPayment,
  onRequestDeletePayment,
  onNavigateAccounts,
}) => {
  const cycles = state.zakatCycles || [];
  const defaultCycle = useMemo(() => createDefaultZakatCycle(), []);
  const [selectedCycleId, setSelectedCycleId] = useState<string>(cycles[0]?.id || defaultCycle.id);

  // Keep selectedCycleId valid when cycles change
  useEffect(() => {
    if (cycles.length > 0 && !cycles.some((c) => c.id === selectedCycleId)) {
      setSelectedCycleId(cycles[0].id);
    }
  }, [cycles, selectedCycleId]);

  const activeCycle: ZakatCycle = useMemo(() => {
    return cycles.find((c) => c.id === selectedCycleId) || cycles[0] || defaultCycle;
  }, [cycles, selectedCycleId, defaultCycle]);

  const commitCycle = (patch: Partial<ZakatCycle>) => {
    onSaveCycle({ ...activeCycle, ...patch });
  };

  // Extra liability input
  const [liabLabel, setLiabLabel] = useState('');
  const [liabAmount, setLiabAmount] = useState('');

  // Payment input
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [payCategory, setPayCategory] = useState<ZakatPaymentCategory>('poor_miskeen');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayStr());
  const [payNote, setPayNote] = useState('');
  const [payAccountId, setPayAccountId] = useState(
    state.accounts.find((a) => a.accountClass === 'current_asset')?.id || ''
  );

  // New cycle inline modal/form
  const [showNewCycleForm, setShowNewCycleForm] = useState(false);
  const [newHijriYear, setNewHijriYear] = useState(String(activeCycle.hijriYear + 1));

  const liveBreakdown = useMemo(
    () => computeZakatBreakdown(state.accounts, activeCycle),
    [state.accounts, activeCycle]
  );

  const displayedBreakdown =
    activeCycle.isLocked && activeCycle.lockedBreakdown
      ? activeCycle.lockedBreakdown
      : liveBreakdown;

  const taggedGoldAccounts = useMemo(
    () => state.accounts.filter((a) => a.accountClass === 'fixed_asset' && a.isZakatGold),
    [state.accounts]
  );

  const totalPaid = useMemo(
    () => activeCycle.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [activeCycle.payments]
  );

  const remainingDue = Math.max(0, displayedBreakdown.zakatDue - totalPaid);
  const surplusSadaka = Math.max(0, totalPaid - displayedBreakdown.zakatDue);
  const fulfilledPct =
    displayedBreakdown.zakatDue > 0
      ? Math.min(100, Math.round((totalPaid / displayedBreakdown.zakatDue) * 100))
      : 0;
  const isFulfilled = displayedBreakdown.zakatDue > 0 && remainingDue === 0;

  const equivalentGoldText = useMemo(() => {
    const w = Number(activeCycle.goldWeight) || 0;
    if (w <= 0) return '';
    if (activeCycle.goldUnit === 'vori') {
      return `≈ ${(w * GRAMS_PER_VORI).toFixed(2)} g`;
    }
    return `≈ ${(w / GRAMS_PER_VORI).toFixed(2)} vori`;
  }, [activeCycle.goldWeight, activeCycle.goldUnit]);

  const handleAddLiability = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(liabAmount) || 0);
    if (!liabLabel.trim() || amt <= 0) return;
    commitCycle({
      extraLiabilities: [
        ...activeCycle.extraLiabilities,
        { id: createId('zl'), label: liabLabel.trim(), amount: amt },
      ],
    });
    setLiabLabel('');
    setLiabAmount('');
  };

  const handleRemoveLiability = (id: string) => {
    commitCycle({
      extraLiabilities: activeCycle.extraLiabilities.filter((l) => l.id !== id),
    });
  };

  const handleToggleLock = () => {
    if (activeCycle.isLocked) {
      commitCycle({
        isLocked: false,
        lockedAt: undefined,
        lockedBreakdown: undefined,
      });
    } else {
      commitCycle({
        isLocked: true,
        lockedAt: todayStr(),
        lockedBreakdown: liveBreakdown,
      });
    }
  };

  const handleCreateCycle = (e: React.FormEvent) => {
    e.preventDefault();
    const yr = parseInt(newHijriYear, 10);
    if (!Number.isFinite(yr) || yr < 1400 || yr > 1600) return;
    const created = createDefaultZakatCycle(
      yr,
      activeCycle.goldRatePerUnit,
      activeCycle.goldUnit
    );
    onSaveCycle(created);
    setSelectedCycleId(created.id);
    setShowNewCycleForm(false);
    setNewHijriYear(String(yr + 1));
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(payAmount) || 0);
    if (!recipient.trim() || amt <= 0) return;

    onRecordPayment(
      activeCycle,
      {
        id: createId('zp'),
        date: payDate || todayStr(),
        recipient: recipient.trim(),
        category: payCategory,
        amount: amt,
        note: payNote.trim() || undefined,
        linkedAccountId: payAccountId || undefined,
      },
      payAccountId || undefined
    );
    setRecipient('');
    setPayAmount('');
    setPayNote('');
    setShowPaymentForm(false);
  };

  const handleExportCsv = () => {
    downloadCsv(
      `dunia-zakat-${activeCycle.hijriYear}-${activeCycle.hijriYear + 1}.csv`,
      ['Type', 'Date / Label', 'Category / Detail', 'Recipient / Notes', 'Amount (BDT)'],
      [
        ['Cycle', activeCycle.label, `${activeCycle.startDate} to ${activeCycle.endDate}`, activeCycle.isLocked ? 'Locked Snapshot' : 'Live Calculation', ''],
        ['Asset', 'Current Assets (Cash & Wallets)', 'Auto-pulled', '', displayedBreakdown.currentAssets],
        ['Asset', 'Savings Accounts', 'Auto-pulled', '', displayedBreakdown.savings],
        ['Asset', 'Loans Given to Others', 'Auto-pulled', '', displayedBreakdown.loansGiven],
        ['Asset', 'Tagged Gold Fixed Assets', `${taggedGoldAccounts.length} accounts`, '', displayedBreakdown.taggedGoldAssets],
        ['Asset', 'Manual Gold Entry', `${activeCycle.goldWeight} ${activeCycle.goldUnit}`, `Rate ${formatBDT(activeCycle.goldRatePerUnit)}`, displayedBreakdown.manualGoldValue],
        ['Deduction', 'Loans From Others', 'Auto-pulled', '', -displayedBreakdown.loansFromOthers],
        ...activeCycle.extraLiabilities.map((l) => ['Deduction', l.label, 'Extra Liability', '', -l.amount]),
        ['Summary', 'Net Zakat-Eligible Wealth', '', '', displayedBreakdown.zakatEligibleBase],
        ['Summary', 'Zakat Due (2.5%)', '', '', displayedBreakdown.zakatDue],
        ['Summary', 'Total Paid This Cycle', '', '', totalPaid],
        ['Summary', 'Remaining Due', '', '', remainingDue],
        ...activeCycle.payments.map((p) => [
          'Payment',
          p.date,
          ZAKAT_CATEGORY_LABEL[p.category],
          `${p.recipient}${p.note ? ` — ${p.note}` : ''}`,
          p.amount,
        ]),
      ]
    );
  };

  const accountName = (id?: string) =>
    id ? state.accounts.find((a) => a.id === id)?.name || 'Deleted account' : '';

  const fundingAccounts = state.accounts.filter(
    (a) => a.accountClass === 'current_asset' || a.accountClass === 'saving'
  );

  return (
    <section id="zakat-ledger" className="rounded-lg border border-ledger bg-sheet p-5">
      {/* Header & Cycle Toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ledger pb-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Zakat Ledger · Ramadan to Ramadan
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Auto-calculated at 2.5% (no Nisab threshold) · Cash, savings, gold &amp; loans given minus debts &amp; liabilities
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cycles.length > 0 && (
            <select
              value={activeCycle.id}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              className="rounded-md border border-ledger bg-paper px-2.5 py-1.5 text-xs font-medium text-ink focus:border-ledger-green focus:outline-none"
              aria-label="Select Ramadan Zakat cycle"
            >
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowNewCycleForm((v) => !v)}
            className="flex items-center gap-1 rounded-md border border-ledger bg-paper px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-ledger/40 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> New Cycle
          </button>
          <button
            type="button"
            onClick={handleToggleLock}
            className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              activeCycle.isLocked
                ? 'border-ledger-amber/50 bg-ledger-amber-soft text-ledger-amber hover:opacity-90'
                : 'border-ledger bg-paper text-ink hover:bg-ledger/40'
            }`}
          >
            {activeCycle.isLocked ? (
              <>
                <Unlock className="h-3.5 w-3.5" /> Unlock Snapshot
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" /> Lock Snapshot
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1 rounded-md border border-ledger bg-paper px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-ledger/40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
      </div>

      {/* Create New Ramadan Cycle Inline Form */}
      {showNewCycleForm && (
        <form
          onSubmit={handleCreateCycle}
          className="mt-4 flex flex-wrap items-end gap-3 rounded-md border border-ledger-green/35 bg-paper/70 p-3.5"
        >
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              Starting Hijri Year (Ramadan)
            </label>
            <input
              type="number"
              min="1400"
              max="1600"
              value={newHijriYear}
              onChange={(e) => setNewHijriYear(e.target.value)}
              className="mt-1 w-28 rounded-md border border-ledger bg-sheet px-2.5 py-1.5 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
            />
          </div>
          <p className="pb-1.5 text-xs text-ink-muted">
            Creates Ramadan {newHijriYear} → Ramadan {Number(newHijriYear) + 1} with estimated dates
          </p>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewCycleForm(false)}
              className="rounded-md border border-ledger px-3 py-1.5 text-xs text-ink hover:bg-sheet"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-ledger-green px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Create Cycle
            </button>
          </div>
        </form>
      )}

      {/* Cycle Window Dates (Moon-sighting adjustable) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-ink-muted">
          <span className="font-medium text-ink">{activeCycle.label}</span>
          <span aria-hidden="true">·</span>
          <label className="inline-flex items-center gap-1.5">
            <span>From</span>
            <input
              type="date"
              value={activeCycle.startDate}
              onChange={(e) => commitCycle({ startDate: e.target.value })}
              className="rounded border border-ledger bg-paper px-2 py-1 font-mono text-[11px] text-ink"
            />
          </label>
          <label className="inline-flex items-center gap-1.5">
            <span>to</span>
            <input
              type="date"
              value={activeCycle.endDate}
              onChange={(e) => commitCycle({ endDate: e.target.value })}
              className="rounded border border-ledger bg-paper px-2 py-1 font-mono text-[11px] text-ink"
            />
          </label>
          <span className="text-[11px] text-ink-muted">(adjust ±1d for moon sighting)</span>
        </div>
        <span className="text-[11px] text-ink-muted">
          {activeCycle.isLocked
            ? `Locked snapshot (${activeCycle.lockedAt || 'saved'}) · Payments won't shrink your target`
            : 'Live calculation · Updates automatically with account balances'}
        </span>
      </div>

      {/* 3-Column KPI Strip */}
      <div className="mt-4 grid grid-cols-1 divide-y divide-ledger rounded-md border border-ledger bg-paper/55 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs text-ink-muted">Zakat Due (2.5%)</p>
          <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-ink">
            {formatBDT(displayedBreakdown.zakatDue)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
            Base: {formatBDT(displayedBreakdown.zakatEligibleBase)}
          </p>
        </div>

        <div className="p-4">
          <p className="text-xs text-ink-muted">Paid This Cycle</p>
          <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-ledger-green">
            {formatBDT(totalPaid)}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            {activeCycle.payments.length}{' '}
            {activeCycle.payments.length === 1 ? 'payment' : 'payments'} recorded
          </p>
        </div>

        <div className="p-4">
          <p className="text-xs text-ink-muted">
            {isFulfilled ? 'Fulfilled Status' : 'Remaining to Spend'}
          </p>
          <p
            className={`mt-1 font-serif text-2xl font-semibold tabular-nums ${
              isFulfilled
                ? 'text-ledger-green'
                : remainingDue > 0
                ? 'text-ledger-amber'
                : 'text-ink-muted'
            }`}
          >
            {isFulfilled ? 'Fulfilled' : formatBDT(remainingDue)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
            {isFulfilled && surplusSadaka > 0
              ? `Surplus Sadaka: ${formatBDT(surplusSadaka)}`
              : displayedBreakdown.zakatDue > 0
              ? `${fulfilledPct}% completed`
              : 'No Zakat due on current balance'}
          </p>
        </div>
      </div>

      {/* Fulfillment Progress Bar */}
      {displayedBreakdown.zakatDue > 0 && (
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-paper">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              isFulfilled ? 'bg-ledger-green' : 'bg-ledger-amber'
            }`}
            style={{ width: `${fulfilledPct}%` }}
          />
        </div>
      )}

      {/* Main Split: Auto-Calculation Breakdown + Payments */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Transparent Breakdown & Gold Entry */}
        <div className="lg:col-span-6">
          <h3 className="font-serif text-base font-semibold text-ink">
            Calculation Breakdown
          </h3>
          <div className="mt-2 divide-y divide-ledger border-t border-ledger text-sm">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-ink">
                <span className="mr-2 font-mono text-ledger-green">+</span>
                Cash, bank &amp; wallets (Current Assets)
              </span>
              <span className="font-mono tabular-nums text-ink">
                {formatBDT(displayedBreakdown.currentAssets)}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-ink">
                <span className="mr-2 font-mono text-ledger-green">+</span>
                Savings accounts (DPS, FDR, emergency)
              </span>
              <span className="font-mono tabular-nums text-ink">
                {formatBDT(displayedBreakdown.savings)}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-ink">
                <span className="mr-2 font-mono text-ledger-green">+</span>
                Loans given to others
              </span>
              <span className="font-mono tabular-nums text-ink">
                {formatBDT(displayedBreakdown.loansGiven)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <span className="text-ink">
                  <span className="mr-2 font-mono text-ledger-green">+</span>
                  Tagged Gold Fixed Assets
                </span>
                <p className="ml-5 text-[11px] text-ink-muted">
                  {taggedGoldAccounts.length > 0 ? (
                    taggedGoldAccounts.map((a) => a.name).join(', ')
                  ) : (
                    <>
                      Tag any Fixed Asset as Zakat gold in{' '}
                      {onNavigateAccounts ? (
                        <button
                          type="button"
                          onClick={onNavigateAccounts}
                          className="text-ledger-green underline"
                        >
                          Accounts &amp; Assets
                        </button>
                      ) : (
                        'Accounts & Assets'
                      )}
                    </>
                  )}
                </p>
              </div>
              <span className="shrink-0 font-mono tabular-nums text-ink">
                {formatBDT(displayedBreakdown.taggedGoldAssets)}
              </span>
            </div>

            {/* Manual Gold Entry (vori / grams) */}
            <div className="py-3">
              <div className="flex items-center justify-between">
                <span className="text-ink">
                  <span className="mr-2 font-mono text-ledger-green">+</span>
                  Manual gold weight entry
                </span>
                <span className="font-mono tabular-nums text-ink">
                  {formatBDT(displayedBreakdown.manualGoldValue)}
                </span>
              </div>
              <div className="ml-5 mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min="0"
                  step="any"
                  disabled={activeCycle.isLocked}
                  value={activeCycle.goldWeight || ''}
                  onChange={(e) =>
                    commitCycle({ goldWeight: Math.max(0, Number(e.target.value) || 0) })
                  }
                  placeholder="Weight"
                  className="w-24 rounded border border-ledger bg-paper px-2 py-1 font-mono text-xs text-ink disabled:opacity-60"
                />
                <select
                  disabled={activeCycle.isLocked}
                  value={activeCycle.goldUnit}
                  onChange={(e) =>
                    commitCycle({ goldUnit: e.target.value as ZakatGoldUnit })
                  }
                  className="rounded border border-ledger bg-paper px-2 py-1 text-xs text-ink disabled:opacity-60"
                >
                  <option value="vori">Vori</option>
                  <option value="gram">Grams</option>
                </select>
                <span className="text-xs text-ink-muted">×</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  disabled={activeCycle.isLocked}
                  value={activeCycle.goldRatePerUnit || ''}
                  onChange={(e) =>
                    commitCycle({
                      goldRatePerUnit: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  placeholder={`Rate / ${activeCycle.goldUnit} (৳)`}
                  className="w-36 rounded border border-ledger bg-paper px-2 py-1 font-mono text-xs text-ink disabled:opacity-60"
                />
              </div>
              <p className="ml-5 mt-1 text-[11px] text-ink-muted">
                1 vori = {GRAMS_PER_VORI} g
                {equivalentGoldText ? ` · ${equivalentGoldText}` : ''}
              </p>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="text-ink">
                <span className="mr-2 font-mono text-ledger-crimson">−</span>
                Loans from others (auto-pulled)
              </span>
              <span className="font-mono tabular-nums text-ledger-crimson">
                −{formatBDT(displayedBreakdown.loansFromOthers)}
              </span>
            </div>

            {/* Extra Immediate Liabilities */}
            <div className="py-3">
              <div className="flex items-center justify-between">
                <span className="text-ink">
                  <span className="mr-2 font-mono text-ledger-crimson">−</span>
                  Additional liabilities
                </span>
                <span className="font-mono tabular-nums text-ledger-crimson">
                  −{formatBDT(displayedBreakdown.extraLiabilitiesTotal)}
                </span>
              </div>

              {activeCycle.extraLiabilities.length > 0 && (
                <div className="ml-5 mt-2 space-y-1.5">
                  {activeCycle.extraLiabilities.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-2 text-xs text-ink-muted"
                    >
                      <span className="truncate">{l.label}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums text-ink">
                          −{formatBDT(l.amount)}
                        </span>
                        {!activeCycle.isLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLiability(l.id)}
                            className="rounded p-0.5 text-ink-muted hover:text-ledger-crimson"
                            aria-label={`Remove ${l.label}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!activeCycle.isLocked && (
                <form onSubmit={handleAddLiability} className="ml-5 mt-2 flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={liabLabel}
                    onChange={(e) => setLiabLabel(e.target.value)}
                    placeholder="e.g., Unpaid rent, utility bill, tax"
                    className="min-w-[160px] flex-1 rounded border border-ledger bg-paper px-2 py-1 text-xs text-ink"
                  />
                  <input
                    type="number"
                    min="1"
                    value={liabAmount}
                    onChange={(e) => setLiabAmount(e.target.value)}
                    placeholder="Amount (৳)"
                    className="w-24 rounded border border-ledger bg-paper px-2 py-1 font-mono text-xs text-ink"
                  />
                  <button
                    type="submit"
                    className="rounded border border-ledger bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-ledger/40"
                  >
                    + Add
                  </button>
                </form>
              )}
            </div>

            <div className="flex items-center justify-between py-3 font-medium">
              <span className="text-ink">Net Zakat-Eligible Wealth</span>
              <span className="font-mono tabular-nums text-ink">
                {formatBDT(displayedBreakdown.zakatEligibleBase)}
              </span>
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="font-semibold text-ledger-green">Zakat Due (2.5%)</span>
              <span className="font-mono text-base font-semibold tabular-nums text-ledger-green">
                {formatBDT(displayedBreakdown.zakatDue)}
              </span>
            </div>
          </div>

          {displayedBreakdown.grossAssets < displayedBreakdown.totalDeductions && (
            <p className="mt-2 text-xs text-ink-muted">
              Debts and liabilities exceed Zakat-eligible assets — ৳0 due for this cycle.
            </p>
          )}
        </div>

        {/* Right: Spend / Record Zakat Payments */}
        <div className="lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-base font-semibold text-ink">
              Zakat Payments &amp; Spending
            </h3>
            <button
              type="button"
              onClick={() => setShowPaymentForm((v) => !v)}
              className="flex items-center gap-1 rounded-md bg-ledger-green px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Record Payment
            </button>
          </div>

          {showPaymentForm && (
            <form
              onSubmit={handleRecordPayment}
              className="mt-3 space-y-3 rounded-md border border-ledger-green/40 bg-paper/70 p-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Recipient</label>
                  <input
                    type="text"
                    required
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="Person, family, or organization"
                    className="mt-1 w-full rounded border border-ledger bg-sheet px-2.5 py-1.5 text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Category</label>
                  <select
                    value={payCategory}
                    onChange={(e) => setPayCategory(e.target.value as ZakatPaymentCategory)}
                    className="mt-1 w-full rounded border border-ledger bg-sheet px-2.5 py-1.5 text-xs text-ink"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {ZAKAT_CATEGORY_LABEL[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Amount (৳)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder={remainingDue > 0 ? String(remainingDue) : 'Amount'}
                    className="mt-1 w-full rounded border border-ledger bg-sheet px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Date</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="mt-1 w-full rounded border border-ledger bg-sheet px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    Deduct From Account (optional)
                  </label>
                  <select
                    value={payAccountId}
                    onChange={(e) => setPayAccountId(e.target.value)}
                    className="mt-1 w-full rounded border border-ledger bg-sheet px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="">Don&apos;t deduct from ledger</option>
                    {fundingAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatBDT(a.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Note (optional)</label>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="Reference or transfer method"
                    className="mt-1 w-full rounded border border-ledger bg-sheet px-2.5 py-1.5 text-xs text-ink"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentForm(false)}
                  className="rounded border border-ledger px-3 py-1.5 text-xs text-ink hover:bg-sheet"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded bg-ledger-green px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  Save Payment
                </button>
              </div>
            </form>
          )}

          <div className="mt-3 divide-y divide-ledger border-t border-ledger">
            {activeCycle.payments.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-ink-muted">
                  No Zakat payments recorded for {activeCycle.label} yet.
                </p>
                <button
                  type="button"
                  onClick={() => setShowPaymentForm(true)}
                  className="mt-3 rounded-md border border-ledger bg-paper px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-ledger/40"
                >
                  Record First Payment
                </button>
              </div>
            ) : (
              [...activeCycle.payments]
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .map((p) => (
                  <div
                    key={p.id}
                    className="flex items-start justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{p.recipient}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {ZAKAT_CATEGORY_LABEL[p.category]}
                        <span className="mx-1.5">·</span>
                        <span className="font-mono">{formatShortDate(p.date)}</span>
                        {p.linkedAccountId && (
                          <>
                            <span className="mx-1.5">·</span>
                            <span>from {accountName(p.linkedAccountId)}</span>
                          </>
                        )}
                      </p>
                      {p.note && <p className="mt-0.5 text-xs text-ink-muted">{p.note}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-semibold tabular-nums text-ledger-green">
                        {formatBDT(p.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRequestDeletePayment(activeCycle.id, p)}
                        className="rounded p-1 text-ink-muted hover:bg-ledger-crimson-soft hover:text-ledger-crimson"
                        aria-label={`Delete payment to ${p.recipient}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
