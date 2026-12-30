import React, { useEffect, useMemo, useState } from 'react';
import { Download, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import type {
  DuniaState,
  ZakatCycle,
  ZakatPayment,
  ZakatPaymentCategory,
} from '../types/dunia';
import {
  ACCOUNT_SUBTYPE_LABEL,
  computeBalanceSheet,
  computeZakatBreakdown,
  createDefaultZakatCycle,
  createId,
  downloadCsv,
  formatBDT,
  formatShortDate,
  isAccountZakatChecked,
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

  // New cycle inline form
  const [showNewCycleForm, setShowNewCycleForm] = useState(false);
  const [newHijriYear, setNewHijriYear] = useState(String(activeCycle.hijriYear + 1));

  const bs = useMemo(
    () => computeBalanceSheet(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );

  const liveBreakdown = useMemo(
    () => computeZakatBreakdown(state.accounts, activeCycle, state.transactions),
    [state.accounts, activeCycle, state.transactions]
  );

  const displayedBreakdown =
    activeCycle.isLocked && activeCycle.lockedBreakdown
      ? activeCycle.lockedBreakdown
      : liveBreakdown;

  const checkedAccounts = useMemo(() => {
    const list = state.accounts.filter((a) => isAccountZakatChecked(a));
    return {
      fixed: list.filter((a) => a.accountClass === 'fixed_asset'),
      current: list.filter((a) => a.accountClass === 'current_asset'),
      liabilities: list.filter((a) => a.accountClass === 'liability'),
      totalCount: list.length,
    };
  }, [state.accounts]);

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
    const created = createDefaultZakatCycle(yr);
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
      ['Type', 'Date / Account', 'Category / Detail', 'Notes / Recipient', 'Amount (BDT)'],
      [
        ['Cycle', activeCycle.label, `${activeCycle.startDate} to ${activeCycle.endDate}`, activeCycle.isLocked ? 'Locked Snapshot' : 'Live from Accounts', ''],
        ...checkedAccounts.fixed.map((a) => [
          'Fixed Asset',
          a.name,
          ACCOUNT_SUBTYPE_LABEL[a.subType],
          a.detailName || '',
          bs.byAccountId[a.id]?.closing ?? a.openingBalance,
        ]),
        ...checkedAccounts.current.map((a) => [
          'Current Asset',
          a.name,
          ACCOUNT_SUBTYPE_LABEL[a.subType],
          a.detailName || '',
          bs.byAccountId[a.id]?.closing ?? a.openingBalance,
        ]),
        ...checkedAccounts.liabilities.map((a) => [
          'Liability',
          a.name,
          ACCOUNT_SUBTYPE_LABEL[a.subType],
          a.detailName || '',
          -(bs.byAccountId[a.id]?.closing ?? a.openingBalance),
        ]),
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

  const fundingAccounts = state.accounts.filter((a) => a.accountClass === 'current_asset');

  const checkedFixedTotal =
    displayedBreakdown.checkedFixedAssets ?? displayedBreakdown.taggedGoldAssets;
  const checkedCurrentTotal =
    displayedBreakdown.checkedCurrentAssets ?? displayedBreakdown.currentAssets;
  const checkedLiabTotal =
    displayedBreakdown.checkedLiabilities ?? displayedBreakdown.totalDeductions;

  return (
    <section id="zakat-ledger" className="rounded-lg border border-ledger bg-sheet p-5">
      {/* Header & Cycle Toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ledger pb-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Zakat Ledger · Ramadan to Ramadan
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Calculated at 2.5% strictly from accounts checked in the Zakat column on the Accounts page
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
            : 'Live from checked Accounts · Updates automatically'}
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
              : 'No Zakat due on checked accounts'}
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

      {/* Checked Accounts Strip (Strictly from Accounts — No Breakdown Table) */}
      <div className="mt-5 rounded-md border border-ledger bg-paper/45 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-ink">
            Values from checked Accounts ({checkedAccounts.totalCount} selected)
          </p>
          {onNavigateAccounts && (
            <button
              type="button"
              onClick={onNavigateAccounts}
              className="text-xs font-medium text-ledger-green hover:underline"
            >
              Edit Zakat checkboxes in Accounts →
            </button>
          )}
        </div>

        <p className="mt-1.5 font-mono text-xs tabular-nums text-ink-muted">
          Fixed Assets <span className="text-ink">+{formatBDT(checkedFixedTotal)}</span>
          <span className="mx-2">·</span>
          Current Assets <span className="text-ink">+{formatBDT(checkedCurrentTotal)}</span>
          <span className="mx-2">·</span>
          Liabilities <span className="text-ledger-crimson">−{formatBDT(checkedLiabTotal)}</span>
        </p>

        {!activeCycle.isLocked && checkedAccounts.totalCount > 0 && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-ledger pt-2.5 text-xs">
            {[...checkedAccounts.fixed, ...checkedAccounts.current].map((a) => (
              <span key={a.id} className="font-mono tabular-nums text-ink">
                <span className="font-sans text-ink-muted">{a.name}:</span>{' '}
                +{formatBDT(Math.max(0, bs.byAccountId[a.id]?.closing ?? a.openingBalance))}
              </span>
            ))}
            {checkedAccounts.liabilities.map((a) => (
              <span key={a.id} className="font-mono tabular-nums text-ledger-crimson">
                <span className="font-sans text-ink-muted">{a.name}:</span>{' '}
                −{formatBDT(Math.max(0, bs.byAccountId[a.id]?.closing ?? a.openingBalance))}
              </span>
            ))}
          </div>
        )}

        {!activeCycle.isLocked && checkedAccounts.totalCount === 0 && (
          <p className="mt-2 text-xs text-ink-muted">
            No accounts are checked for Zakat yet. Check the Zakat column next to your Fixed Assets, Current Assets, or Liabilities in Accounts.
          </p>
        )}
      </div>

      {/* Zakat Payments & Spending (Full Width) */}
      <div className="mt-6">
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted">Recipient</label>
                <input
                  type="text"
                  required
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="Person, family, or org"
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
                      {a.name} ({formatBDT(bs.byAccountId[a.id]?.closing ?? a.openingBalance)})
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
    </section>
  );
};
