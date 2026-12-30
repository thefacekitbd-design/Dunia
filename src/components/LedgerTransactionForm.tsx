import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type {
  Account,
  AccountClass,
  AccountSubType,
  DuniaState,
  OutflowStyle,
  Transaction,
} from '../types/dunia';
import {
  ACCOUNT_CLASS_META,
  ACCOUNT_SUBTYPE_LABEL,
  computeBalanceSheet,
  createId,
  formatBDT,
  todayStr,
} from '../lib/calculations';

export type LedgerTxType = 'income' | 'expense' | 'transfer';

interface LedgerTransactionFormProps {
  state: DuniaState;
  onSubmitTransaction: (tx: Transaction) => void;
  onNavigateBudgets?: () => void;
  onCancel?: () => void;
  submitLabel?: string;
  compact?: boolean;
  defaultType?: LedgerTxType;
}

const TX_TYPE_OPTIONS: { value: LedgerTxType; label: string; hint: string }[] = [
  { value: 'income', label: 'Income', hint: 'From Source of Fund' },
  { value: 'expense', label: 'Expense', hint: 'From Budget Item' },
  { value: 'transfer', label: 'Transfer', hint: 'By Asset Type' },
];

const TRANSFER_CLASSES: AccountClass[] = ['fixed_asset', 'current_asset', 'liability'];

const inferOutflowStyle = (category: string): OutflowStyle => {
  const c = category.trim().toLowerCase();
  if (/\b(sadaka|sadakah|sadaqa|sadaqah|charity|zakat|donation)\b/.test(c)) return 'sadaka';
  if (/\b(rent|housing|mortgage|health|medical|education)\b/.test(c)) return 'essential';
  if (/\b(util|bill|electric|gas|water|internet|phone|mobile|wifi)\b/.test(c)) return 'bills';
  if (/\b(groc|food|bazaar|meal|transport|fuel|bus|rickshaw|uber|commute)\b/.test(c))
    return 'food_transport';
  return 'discretionary';
};

const encodeBudgetChoice = (category: string, subCategory?: string) =>
  `${category}::${subCategory || ''}`;

const decodeBudgetChoice = (encoded: string): { category: string; subCategory?: string } => {
  const idx = encoded.indexOf('::');
  if (idx === -1) return { category: encoded };
  const category = encoded.slice(0, idx);
  const sub = encoded.slice(idx + 2).trim();
  return sub ? { category, subCategory: sub } : { category };
};

export const LedgerTransactionForm: React.FC<LedgerTransactionFormProps> = ({
  state,
  onSubmitTransaction,
  onNavigateBudgets,
  onCancel,
  submitLabel,
  compact = false,
  defaultType = 'expense',
}) => {
  const [txType, setTxType] = useState<LedgerTxType>(defaultType);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState('');
  const [sourceOfFundId, setSourceOfFundId] = useState('');
  const [budgetChoice, setBudgetChoice] = useState('');
  const [accountId, setAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [fromClass, setFromClass] = useState<AccountClass>('current_asset');
  const [toClass, setToClass] = useState<AccountClass>('current_asset');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bs = useMemo(
    () => computeBalanceSheet(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );

  const sources = state.sourcesOfFund || [];
  const selectedMonth = (date || todayStr()).slice(0, 7);

  // Pull Budget Items for the transaction month; fall back to unique budgets across all months
  const budgetOptions = useMemo(() => {
    const monthBudgets = state.budgets.filter((b) => b.month === selectedMonth);
    const pool = monthBudgets.length > 0 ? monthBudgets : state.budgets;
    const seen = new Set<string>();
    const list: { category: string; limit: number; subcategories: string[] }[] = [];
    for (const b of pool) {
      const key = b.category.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const subs = Array.isArray(b.subcategories)
        ? b.subcategories.map((s) => s.trim()).filter(Boolean)
        : [];
      list.push({ category: b.category.trim(), limit: b.limit, subcategories: subs });
    }
    return list.sort((a, b) => a.category.localeCompare(b.category));
  }, [state.budgets, selectedMonth]);

  // All valid encoded expense options for keeping state in sync
  const allBudgetValues = useMemo(() => {
    const vals: string[] = [];
    for (const b of budgetOptions) {
      if (b.subcategories.length > 0) {
        for (const sub of b.subcategories) vals.push(encodeBudgetChoice(b.category, sub));
        vals.push(encodeBudgetChoice(b.category));
      } else {
        vals.push(encodeBudgetChoice(b.category));
      }
    }
    return vals;
  }, [budgetOptions]);

  // Asset accounts sorted Current Assets first for Income/Expense
  const assetAccounts = useMemo(() => {
    return [...state.accounts]
      .filter((a) => a.accountClass === 'current_asset' || a.accountClass === 'fixed_asset')
      .sort((a, b) => {
        if (a.accountClass !== b.accountClass) {
          return a.accountClass === 'current_asset' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
  }, [state.accounts]);

  const fromOptions = useMemo(
    () =>
      state.accounts
        .filter((a) => a.accountClass === fromClass)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [state.accounts, fromClass]
  );

  const toOptions = useMemo(
    () =>
      state.accounts
        .filter((a) => a.accountClass === toClass && a.id !== accountId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [state.accounts, toClass, accountId]
  );

  // Keep selections valid as data or txType changes
  useEffect(() => {
    if (txType === 'income') {
      if (sources.length > 0 && !sources.some((s) => s.id === sourceOfFundId)) {
        setSourceOfFundId(sources[0].id);
      }
      if (assetAccounts.length > 0 && !assetAccounts.some((a) => a.id === accountId)) {
        setAccountId(assetAccounts[0].id);
      }
    } else if (txType === 'expense') {
      if (allBudgetValues.length > 0 && !allBudgetValues.includes(budgetChoice)) {
        setBudgetChoice(allBudgetValues[0]);
      }
      if (assetAccounts.length > 0 && !assetAccounts.some((a) => a.id === accountId)) {
        setAccountId(assetAccounts[0].id);
      }
    } else {
      if (fromOptions.length > 0 && !fromOptions.some((a) => a.id === accountId)) {
        setAccountId(fromOptions[0].id);
      } else if (fromOptions.length === 0 && accountId) {
        setAccountId('');
      }

      if (toOptions.length > 0 && !toOptions.some((a) => a.id === destinationAccountId)) {
        setDestinationAccountId(toOptions[0].id);
      } else if (toOptions.length === 0 && destinationAccountId) {
        setDestinationAccountId('');
      }
    }
  }, [
    txType,
    sources,
    allBudgetValues,
    assetAccounts,
    fromOptions,
    toOptions,
    sourceOfFundId,
    budgetChoice,
    accountId,
    destinationAccountId,
  ]);

  const formatAccountOption = (acc: Account) => {
    const closing = bs.byAccountId[acc.id]?.closing ?? acc.openingBalance;
    const typeLabel = ACCOUNT_SUBTYPE_LABEL[acc.subType];
    const detail = acc.detailName ? ` · ${acc.detailName}` : '';
    if (acc.accountClass === 'liability') {
      return `${acc.name} (${typeLabel}${detail}) — ${formatBDT(closing)} owed`;
    }
    return `${acc.name} (${typeLabel}${detail}) — ${formatBDT(closing)}`;
  };

  const renderTransferAccountOptions = (cls: AccountClass, list: Account[]) => {
    if (cls === 'current_asset') {
      // Group Current Assets by item type so transfers clearly show type-to-type movement
      const groups = new Map<AccountSubType, Account[]>();
      for (const acc of list) {
        const arr = groups.get(acc.subType) || [];
        arr.push(acc);
        groups.set(acc.subType, arr);
      }
      return Array.from(groups.entries()).map(([sub, items]) => (
        <optgroup key={sub} label={ACCOUNT_SUBTYPE_LABEL[sub]}>
          {items.map((a) => (
            <option key={a.id} value={a.id}>
              {formatAccountOption(a)}
            </option>
          ))}
        </optgroup>
      ));
    }

    return list.map((a) => (
      <option key={a.id} value={a.id}>
        {formatAccountOption(a)}
      </option>
    ));
  };

  const handleSelectType = (next: LedgerTxType) => {
    setTxType(next);
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setErrorMsg('Enter an amount greater than 0.');
      return;
    }

    if (txType === 'income') {
      const src = sources.find((s) => s.id === sourceOfFundId);
      if (!src) {
        setErrorMsg('Add and select a Source of Fund in Budgets first.');
        return;
      }
      if (!accountId) {
        setErrorMsg('Select an account to deposit into.');
        return;
      }
      onSubmitTransaction({
        id: createId('tx'),
        type: 'income',
        amount: numAmount,
        category: src.name,
        sourceOfFundId: src.id,
        accountId,
        note: note.trim(),
        date: date || todayStr(),
        createdAt: new Date().toISOString(),
      });
    } else if (txType === 'expense') {
      const parsed = decodeBudgetChoice(budgetChoice);
      if (!parsed.category) {
        setErrorMsg('Add and select a Budget Item in Budgets first.');
        return;
      }
      if (!accountId) {
        setErrorMsg('Select an account to pay from.');
        return;
      }
      onSubmitTransaction({
        id: createId('tx'),
        type: 'expense',
        outflowStyle: inferOutflowStyle(parsed.category),
        amount: numAmount,
        category: parsed.category,
        subCategory: parsed.subCategory,
        accountId,
        note: note.trim(),
        date: date || todayStr(),
        createdAt: new Date().toISOString(),
      });
    } else {
      if (!accountId || !destinationAccountId) {
        setErrorMsg('Select both a source and destination item.');
        return;
      }
      if (accountId === destinationAccountId) {
        setErrorMsg('Source and destination must be different.');
        return;
      }
      onSubmitTransaction({
        id: createId('tx'),
        type: 'transfer',
        amount: numAmount,
        category: 'Transfer',
        accountId,
        destinationAccountId,
        note: note.trim(),
        date: date || todayStr(),
        createdAt: new Date().toISOString(),
      });
    }

    setAmount('');
    setNote('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Step 1: Mandatory Checkbox-First Selector */}
      <div>
        <p className="mb-2 text-xs font-medium text-ink-muted">1. Select transaction type</p>
        <div
          className={`grid gap-2.5 ${compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'}`}
          role="group"
          aria-label="Transaction type"
        >
          {TX_TYPE_OPTIONS.map((opt) => {
            const checked = txType === opt.value;
            return (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5 transition-colors ${
                  checked
                    ? opt.value === 'expense'
                      ? 'border-ledger-crimson/60 bg-ledger-crimson-soft text-ink'
                      : opt.value === 'income'
                      ? 'border-ledger-green/60 bg-ledger-green-soft text-ink'
                      : 'border-ledger-amber/60 bg-ledger-amber-soft text-ink'
                    : 'border-ledger bg-paper text-ink-muted hover:border-ink-muted/40 hover:text-ink'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleSelectType(opt.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                    checked
                      ? opt.value === 'expense'
                        ? 'border-ledger-crimson bg-ledger-crimson text-white'
                        : opt.value === 'income'
                        ? 'border-ledger-green bg-ledger-green text-white'
                        : 'border-ledger-amber bg-ledger-amber text-white'
                      : 'border-ink-muted/50 bg-sheet'
                  }`}
                >
                  {checked && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-semibold text-ink">{opt.label}</span>
                  {!compact && <span className="block text-[11px] text-ink-muted">{opt.hint}</span>}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Step 2: Type-specific fields */}
      {txType === 'income' && (
        <div className={`grid grid-cols-1 gap-3 ${compact ? '' : 'sm:grid-cols-2'}`}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-ink-muted">Source of Fund</label>
              {onNavigateBudgets && (
                <button
                  type="button"
                  onClick={onNavigateBudgets}
                  className="text-[11px] font-medium text-ledger-green hover:underline"
                >
                  + Manage in Budgets
                </button>
              )}
            </div>
            {sources.length === 0 ? (
              <div className="mt-1 rounded-md border border-dashed border-ledger bg-paper px-3 py-2 text-xs text-ink-muted">
                No Sources of Fund yet. Add one in Budgets.
              </div>
            ) : (
              <select
                required
                value={sourceOfFundId}
                onChange={(e) => setSourceOfFundId(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted">
              Deposit Into Account
            </label>
            {assetAccounts.length === 0 ? (
              <div className="mt-1 rounded-md border border-dashed border-ledger bg-paper px-3 py-2 text-xs text-ink-muted">
                Register a Current Asset account first.
              </div>
            ) : (
              <select
                required
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              >
                {assetAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatAccountOption(a)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {txType === 'expense' && (
        <div className={`grid grid-cols-1 gap-3 ${compact ? '' : 'sm:grid-cols-2'}`}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-ink-muted">
                Budget Item (grouped)
              </label>
              {onNavigateBudgets && (
                <button
                  type="button"
                  onClick={onNavigateBudgets}
                  className="text-[11px] font-medium text-ledger-green hover:underline"
                >
                  + Add in Budgets
                </button>
              )}
            </div>
            {budgetOptions.length === 0 ? (
              <div className="mt-1 rounded-md border border-dashed border-ledger bg-paper px-3 py-2 text-xs text-ink-muted">
                No budget items found yet. Add budgets in Budgets.
              </div>
            ) : (
              <select
                required
                value={budgetChoice}
                onChange={(e) => setBudgetChoice(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              >
                {budgetOptions.map((b) =>
                  b.subcategories.length > 0 ? (
                    <optgroup key={b.category} label={`${b.category} (limit ${formatBDT(b.limit)})`}>
                      {b.subcategories.map((sub) => (
                        <option
                          key={encodeBudgetChoice(b.category, sub)}
                          value={encodeBudgetChoice(b.category, sub)}
                        >
                          {sub}
                        </option>
                      ))}
                      <option value={encodeBudgetChoice(b.category)}>
                        General {b.category}
                      </option>
                    </optgroup>
                  ) : (
                    <option
                      key={encodeBudgetChoice(b.category)}
                      value={encodeBudgetChoice(b.category)}
                    >
                      {b.category} (limit {formatBDT(b.limit)})
                    </option>
                  )
                )}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted">Pay From Account</label>
            {assetAccounts.length === 0 ? (
              <div className="mt-1 rounded-md border border-dashed border-ledger bg-paper px-3 py-2 text-xs text-ink-muted">
                Register a Current Asset account first.
              </div>
            ) : (
              <select
                required
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              >
                {assetAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatAccountOption(a)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {txType === 'transfer' && (
        <div className="space-y-3">
          <div
            className={`grid grid-cols-1 gap-3 ${
              compact ? '' : 'sm:grid-cols-[1fr_auto_1fr] sm:items-start'
            }`}
          >
            {/* FROM Side: Asset Type 1st -> Item/Type Dropdown */}
            <div className="space-y-2 rounded-md border border-ledger bg-paper/45 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                From (deducted)
              </p>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Select Type
                </label>
                <select
                  value={fromClass}
                  onChange={(e) => {
                    setFromClass(e.target.value as AccountClass);
                    setAccountId('');
                  }}
                  className="mt-1 w-full rounded-md border border-ledger bg-sheet px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  {TRANSFER_CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {ACCOUNT_CLASS_META[c].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  {fromClass === 'fixed_asset'
                    ? 'Fixed Asset Item'
                    : fromClass === 'current_asset'
                    ? 'Current Asset Item / Type'
                    : 'Liability Item'}
                </label>
                {fromOptions.length === 0 ? (
                  <div className="mt-1 rounded-md border border-dashed border-ledger bg-sheet px-3 py-2 text-xs text-ink-muted">
                    No {ACCOUNT_CLASS_META[fromClass].label.toLowerCase()} added yet.
                  </div>
                ) : (
                  <select
                    required
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-sheet px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    {renderTransferAccountOptions(fromClass, fromOptions)}
                  </select>
                )}
              </div>
            </div>

            {!compact && (
              <div className="hidden pt-16 text-ink-muted sm:flex sm:justify-center">
                <ArrowRight className="h-4 w-4" />
              </div>
            )}

            {/* TO Side: Asset Type 1st -> Item/Type Dropdown */}
            <div className="space-y-2 rounded-md border border-ledger bg-paper/45 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                To (added / paid)
              </p>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Select Type
                </label>
                <select
                  value={toClass}
                  onChange={(e) => {
                    setToClass(e.target.value as AccountClass);
                    setDestinationAccountId('');
                  }}
                  className="mt-1 w-full rounded-md border border-ledger bg-sheet px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  {TRANSFER_CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {ACCOUNT_CLASS_META[c].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  {toClass === 'fixed_asset'
                    ? 'Fixed Asset Item'
                    : toClass === 'current_asset'
                    ? 'Current Asset Item / Type'
                    : 'Liability Item (pays down)'}
                </label>
                {toOptions.length === 0 ? (
                  <div className="mt-1 rounded-md border border-dashed border-ledger bg-sheet px-3 py-2 text-xs text-ink-muted">
                    No other {ACCOUNT_CLASS_META[toClass].label.toLowerCase()} available.
                  </div>
                ) : (
                  <select
                    required
                    value={destinationAccountId}
                    onChange={(e) => setDestinationAccountId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-sheet px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    {renderTransferAccountOptions(toClass, toOptions)}
                  </select>
                )}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-ink-muted">
            Select the asset or liability type first on each side. Current Assets are grouped by type (Cash, Bank, Mobile Wallet, Stock, Insurance Premium).
          </p>
        </div>
      )}

      {/* Amount, Date, Note */}
      <div className={`grid grid-cols-1 gap-3 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
        <div>
          <label className="block text-xs font-medium text-ink-muted">Amount (৳)</label>
          <input
            type="number"
            required
            min="0.01"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">Date</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
          />
        </div>
        <div className={compact ? 'sm:col-span-2' : ''}>
          <label className="block text-xs font-medium text-ink-muted">Note (optional)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              txType === 'transfer' ? 'Reason or reference...' : 'Brief description...'
            }
            className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
          />
        </div>
      </div>

      {errorMsg && <p className="text-xs font-medium text-ledger-crimson">{errorMsg}</p>}

      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-ledger px-4 py-2 text-xs text-ink hover:bg-paper"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90"
        >
          {submitLabel ||
            (txType === 'income'
              ? 'Record Income'
              : txType === 'expense'
              ? 'Record Expense'
              : 'Record Transfer')}
        </button>
      </div>
    </form>
  );
};
