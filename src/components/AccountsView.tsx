import React, { useMemo, useState } from 'react';
import { ArrowRight, Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type {
  Account,
  AccountClass,
  AccountSubType,
  DuniaState,
  LoanTerm,
  Transaction,
} from '../types/dunia';
import {
  ACCOUNT_CLASS_META,
  ACCOUNT_SUBTYPE_LABEL,
  BANK_NAME_PRESETS,
  CASH_TYPE_PRESETS,
  computeBalanceSheet,
  createId,
  downloadCsv,
  formatBDT,
  formatShortDate,
  getSubtypesForClass,
  isAccountZakatChecked,
  LOAN_TERM_OPTIONS,
  MOBILE_WALLET_SUGGESTIONS,
  todayStr,
} from '../lib/calculations';
import { LedgerTransactionForm } from './LedgerTransactionForm';

interface AccountsViewProps {
  state: DuniaState;
  onSaveAccount: (account: Account) => void;
  onRequestDeleteAccount: (account: Account) => void;
  onAddTransaction: (tx: Transaction) => void;
  onRequestDeleteTransaction: (tx: Transaction) => void;
  onNavigateBudgets?: () => void;
}

const PILLAR_ORDER: AccountClass[] = ['fixed_asset', 'current_asset', 'liability'];

export const AccountsView: React.FC<AccountsViewProps> = ({
  state,
  onSaveAccount,
  onRequestDeleteAccount,
  onAddTransaction,
  onRequestDeleteTransaction,
  onNavigateBudgets,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [txFilterType, setTxFilterType] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');

  // Account Add / Edit Form
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accountClass, setAccountClass] = useState<AccountClass>('current_asset');
  const [subType, setSubType] = useState<AccountSubType>('cash');
  const [accName, setAccName] = useState('');
  const [detailChoice, setDetailChoice] = useState('');
  const [customDetail, setCustomDetail] = useState('');
  const [loanTerm, setLoanTerm] = useState<LoanTerm>('short_term');
  const [openingBalance, setOpeningBalance] = useState('');
  const [isZakatGold, setIsZakatGold] = useState(false);
  const [accNotes, setAccNotes] = useState('');

  const bs = useMemo(
    () => computeBalanceSheet(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );

  const openCreateAccount = (presetClass: AccountClass, presetSubType?: AccountSubType) => {
    setEditingAccount(null);
    setAccountClass(presetClass);
    const defaultSub =
      presetSubType || getSubtypesForClass(presetClass)[0].value;
    setSubType(defaultSub);
    setAccName('');
    if (defaultSub === 'cash') {
      setDetailChoice(CASH_TYPE_PRESETS[0]);
      setCustomDetail('');
    } else if (defaultSub === 'bank') {
      setDetailChoice(BANK_NAME_PRESETS[0]);
      setCustomDetail('');
    } else {
      setDetailChoice('');
      setCustomDetail('');
    }
    setLoanTerm('short_term');
    setOpeningBalance('');
    setIsZakatGold(defaultSub === 'jewelry');
    setAccNotes('');
    setShowAccountForm(true);
  };

  const openEditAccount = (acc: Account) => {
    setEditingAccount(acc);
    setAccountClass(acc.accountClass);
    setSubType(acc.subType);
    setAccName(acc.name);
    if (acc.subType === 'cash') {
      if (CASH_TYPE_PRESETS.includes(acc.detailName)) {
        setDetailChoice(acc.detailName);
        setCustomDetail('');
      } else {
        setDetailChoice('__custom__');
        setCustomDetail(acc.detailName || '');
      }
    } else if (acc.subType === 'bank') {
      if (BANK_NAME_PRESETS.includes(acc.detailName)) {
        setDetailChoice(acc.detailName);
        setCustomDetail('');
      } else {
        setDetailChoice('__custom__');
        setCustomDetail(acc.detailName || '');
      }
    } else {
      setDetailChoice('');
      setCustomDetail(acc.detailName || '');
    }
    setLoanTerm(acc.loanTerm || 'short_term');
    setOpeningBalance(String(acc.openingBalance ?? acc.balance ?? 0));
    setIsZakatGold(isAccountZakatChecked(acc));
    setAccNotes(acc.notes || '');
    setShowAccountForm(true);
  };

  const handleClassChange = (nextClass: AccountClass) => {
    setAccountClass(nextClass);
    const nextSub = getSubtypesForClass(nextClass)[0].value;
    handleSubTypeChange(nextSub);
  };

  const handleSubTypeChange = (nextSub: AccountSubType) => {
    setSubType(nextSub);
    if (nextSub === 'cash') {
      setDetailChoice(CASH_TYPE_PRESETS[0]);
      setCustomDetail('');
    } else if (nextSub === 'bank') {
      setDetailChoice(BANK_NAME_PRESETS[0]);
      setCustomDetail('');
    } else {
      setDetailChoice('');
      setCustomDetail('');
    }
    if (nextSub === 'jewelry') setIsZakatGold(true);
    else if (accountClass !== 'fixed_asset') setIsZakatGold(false);
  };

  const resolveDetailName = (): string => {
    if (subType === 'cash' || subType === 'bank') {
      return detailChoice === '__custom__' ? customDetail.trim() : detailChoice;
    }
    return customDetail.trim();
  };

  const handleSubmitAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = accName.trim();
    if (!cleanedName) return;
    const now = new Date().toISOString();
    const opening = Number(openingBalance) || 0;
    const detailName = resolveDetailName();

    const saved: Account = {
      id: editingAccount?.id || createId('acc'),
      name: cleanedName,
      accountClass,
      subType,
      detailName,
      loanTerm: subType === 'loan' ? loanTerm : undefined,
      openingBalance: opening,
      balance: opening,
      isZakatEligible: isZakatGold,
      isZakatGold: accountClass === 'fixed_asset' ? isZakatGold : undefined,
      notes: accNotes.trim() || undefined,
      createdAt: editingAccount?.createdAt || now,
      updatedAt: now,
    };

    onSaveAccount(saved);
    setShowAccountForm(false);
    setEditingAccount(null);
  };

  const getAccountName = (id?: string) => {
    if (!id) return '—';
    return state.accounts.find((a) => a.id === id)?.name || 'Legacy account';
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.transactions]
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt.localeCompare(a.createdAt)))
      .filter((tx) => {
        if (txFilterType !== 'all' && tx.type !== txFilterType) return false;
        if (!q) return true;
        return (
          tx.category.toLowerCase().includes(q) ||
          tx.note.toLowerCase().includes(q) ||
          getAccountName(tx.accountId).toLowerCase().includes(q) ||
          (tx.destinationAccountId && getAccountName(tx.destinationAccountId).toLowerCase().includes(q))
        );
      });
  }, [state.transactions, state.accounts, searchQuery, txFilterType]);

  const handleExportBalanceSheetCsv = () => {
    downloadCsv(
      `dunia-balance-sheet-${todayStr()}.csv`,
      ['Section', 'Type', 'Account Name', 'Detail / House / Lender', 'Loan Term', 'Opening Balance (BDT)', 'Net Activity (BDT)', 'Closing Balance (BDT)'],
      [
        ...state.accounts.map((a) => {
          const b = bs.byAccountId[a.id];
          return [
            ACCOUNT_CLASS_META[a.accountClass].label,
            ACCOUNT_SUBTYPE_LABEL[a.subType],
            a.name,
            a.detailName || '',
            a.loanTerm === 'short_term' ? 'Short term' : a.loanTerm === 'long_term' ? 'Long term' : '',
            b?.opening ?? a.openingBalance,
            b?.netActivity ?? 0,
            b?.closing ?? a.openingBalance,
          ];
        }),
        ['Summary', 'Total', 'Total Fixed Assets', '', '', '', '', bs.fixedAssets],
        ['Summary', 'Total', 'Total Current Assets', '', '', '', '', bs.currentAssets],
        ['Summary', 'Total', 'Total Assets', '', '', '', '', bs.totalAssets],
        ['Summary', 'Total', 'Total Liabilities', '', '', '', '', bs.totalLiabilities],
        ['Summary', 'Calculated', 'Equity (Assets - Liabilities)', '', '', '', '', bs.equity],
      ]
    );
  };

  // Live preview of closing balance while editing an account
  const previewNetActivity = editingAccount ? bs.byAccountId[editingAccount.id]?.netActivity ?? 0 : 0;
  const previewClosing = (Number(openingBalance) || 0) + previewNetActivity;

  const subtypeOptions = getSubtypesForClass(accountClass);

  const detailFieldLabel =
    subType === 'cash'
      ? 'Cash Type'
      : subType === 'bank'
      ? 'Bank Name'
      : subType === 'mobile_wallet'
      ? 'Mobile Wallet Name'
      : subType === 'stock'
      ? 'Stock House / Brokerage Name'
      : subType === 'insurance_premium'
      ? 'Insurance House Name'
      : subType === 'loan'
      ? 'Destination / Lender Name'
      : subType === 'support'
      ? 'Support Recipient / Name'
      : 'Details (optional)';

  const renderPillarSection = (pillar: AccountClass) => {
    const items = state.accounts.filter((a) => a.accountClass === pillar);
    const total = bs.byClass[pillar];
    const isLiability = pillar === 'liability';
    const meta = ACCOUNT_CLASS_META[pillar];

    return (
      <div key={pillar} className="rounded-lg border border-ledger bg-sheet">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ledger px-5 py-3.5">
          <div>
            <h3 className="font-serif text-lg font-semibold text-ink">{meta.label}</h3>
            <p className="text-xs text-ink-muted">{meta.description}</p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`font-mono text-base font-semibold tabular-nums ${
                isLiability && total > 0 ? 'text-ledger-crimson' : 'text-ink'
              }`}
            >
              {formatBDT(total)}
            </span>
            <button
              type="button"
              onClick={() => openCreateAccount(pillar)}
              className="flex items-center gap-1 rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger-green-soft hover:text-ledger-green"
            >
              <Plus className="h-3.5 w-3.5" /> Add {meta.shortLabel}
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="px-5 py-7 text-center text-xs text-ink-muted">
            No {meta.label.toLowerCase()} registered yet. Click &ldquo;Add {meta.shortLabel}&rdquo; to register one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-ledger bg-paper/45 text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                  <th className="px-5 py-2.5">Account / Item</th>
                  <th className="px-4 py-2.5">Type &amp; Details</th>
                  <th className="px-4 py-2.5 text-center">Zakat</th>
                  <th className="px-4 py-2.5 text-right">Opening Balance</th>
                  <th className="px-4 py-2.5 text-right">Net Activity</th>
                  <th className="px-4 py-2.5 text-right">Closing Balance</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger">
                {items.map((acc) => {
                  const bal = bs.byAccountId[acc.id] || {
                    opening: acc.openingBalance,
                    inflow: 0,
                    outflow: 0,
                    netActivity: 0,
                    closing: acc.openingBalance,
                  };
                  const loanTermLabel =
                    acc.subType === 'loan' && acc.loanTerm
                      ? acc.loanTerm === 'short_term'
                        ? 'Short term'
                        : 'Long term'
                      : null;
                  const zakatChecked = isAccountZakatChecked(acc);

                  return (
                    <tr key={acc.id} className="hover:bg-paper/40">
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink">{acc.name}</p>
                        {acc.notes && (
                          <p className="truncate text-[11px] text-ink-muted max-w-[240px]">
                            {acc.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted">
                        <span className="font-medium text-ink">
                          {ACCOUNT_SUBTYPE_LABEL[acc.subType]}
                        </span>
                        {loanTermLabel && <span> · {loanTermLabel}</span>}
                        {acc.detailName && <span> · {acc.detailName}</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={zakatChecked}
                          onChange={(e) => {
                            const next = e.target.checked;
                            onSaveAccount({
                              ...acc,
                              isZakatEligible: next,
                              isZakatGold: acc.accountClass === 'fixed_asset' ? next : undefined,
                              updatedAt: new Date().toISOString(),
                            });
                          }}
                          className="h-4 w-4 cursor-pointer rounded border-ledger accent-ledger-green"
                          aria-label={`${isLiability ? 'Deduct' : 'Include'} ${acc.name} ${isLiability ? 'from' : 'in'} Zakat`}
                          title={
                            isLiability
                              ? 'Check to deduct this liability from Zakat'
                              : 'Check to include this asset in Zakat'
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-muted">
                        {formatBDT(bal.opening)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono text-xs tabular-nums ${
                          bal.netActivity === 0
                            ? 'text-ink-muted'
                            : isLiability
                            ? bal.netActivity > 0
                              ? 'text-ledger-crimson'
                              : 'text-ledger-green'
                            : bal.netActivity > 0
                            ? 'text-ledger-green'
                            : 'text-ledger-crimson'
                        }`}
                      >
                        {bal.netActivity > 0 ? '+' : ''}
                        {formatBDT(bal.netActivity)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                          isLiability && bal.closing > 0 ? 'text-ledger-crimson' : 'text-ink'
                        }`}
                      >
                        {formatBDT(bal.closing)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditAccount(acc)}
                            className="rounded p-1.5 text-ink-muted hover:bg-ledger-green-soft hover:text-ledger-green"
                            aria-label={`Edit ${acc.name}`}
                            title="Edit account"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteAccount(acc)}
                            className="rounded p-1.5 text-ink-muted hover:bg-ledger-crimson-soft hover:text-ledger-crimson"
                            aria-label={`Delete ${acc.name}`}
                            title="Delete account"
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
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Checkbox-First Transaction Entry */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-ledger pb-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">
              Record Transaction
            </h2>
            <p className="text-xs text-ink-muted">
              Check Income, Expense, or Transfer first — account closing balances update automatically.
            </p>
          </div>
          {onNavigateBudgets && (
            <button
              type="button"
              onClick={onNavigateBudgets}
              className="rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger-green-soft hover:text-ledger-green"
            >
              Manage Budgets &amp; Sources
            </button>
          )}
        </div>

        <LedgerTransactionForm
          state={state}
          onSubmitTransaction={onAddTransaction}
          onNavigateBudgets={onNavigateBudgets}
        />
      </section>

      {/* Section 2: Balance Sheet */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">Balance Sheet</h2>
            <p className="text-xs text-ink-muted">
              3 registered components + auto-calculated Equity (Assets − Liabilities) with Opening &amp; Closing Balances
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBalanceSheetCsv}
              className="flex items-center gap-1.5 rounded-md border border-ledger bg-sheet px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => openCreateAccount('current_asset')}
              className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" /> Add Account
            </button>
          </div>
        </div>

        {/* 4-Column Balance Sheet Summary Strip */}
        <div className="grid grid-cols-2 divide-y divide-ledger rounded-lg border border-ledger bg-sheet sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-xs text-ink-muted">1. Fixed Assets</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
              {formatBDT(bs.fixedAssets)}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Land, jewelry, vehicles</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-ink-muted">2. Current Assets</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
              {formatBDT(bs.currentAssets)}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Cash, bank, wallet, stock</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-ink-muted">3. Liabilities</p>
            <p
              className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                bs.totalLiabilities > 0 ? 'text-ledger-crimson' : 'text-ink'
              }`}
            >
              {formatBDT(bs.totalLiabilities)}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Loans &amp; support</p>
          </div>
          <div className="bg-paper/45 p-4">
            <p className="text-xs font-medium text-ink-muted">4. Equity (auto)</p>
            <p
              className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                bs.equity >= 0 ? 'text-ledger-green' : 'text-ledger-crimson'
              }`}
            >
              {formatBDT(bs.equity)}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">Assets − Liabilities</p>
          </div>
        </div>

        {/* Account Registration / Edit Form */}
        {showAccountForm && (
          <form
            onSubmit={handleSubmitAccount}
            className="rounded-lg border border-ledger-green/45 bg-sheet p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <p className="font-serif text-base font-semibold text-ink">
                {editingAccount ? `Edit ${editingAccount.name}` : 'Register Balance Sheet Item'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAccountForm(false);
                  setEditingAccount(null);
                }}
                className="text-xs text-ink-muted hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Balance Sheet Section
                </label>
                <select
                  value={accountClass}
                  onChange={(e) => handleClassChange(e.target.value as AccountClass)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  {PILLAR_ORDER.map((c) => (
                    <option key={c} value={c}>
                      {ACCOUNT_CLASS_META[c].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Category / Type
                </label>
                <select
                  value={subType}
                  onChange={(e) => handleSubTypeChange(e.target.value as AccountSubType)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  {subtypeOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Account / Item Name
                </label>
                <input
                  type="text"
                  required
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder={
                    subType === 'cash'
                      ? 'e.g. Pocket Cash'
                      : subType === 'bank'
                      ? 'e.g. Salary Account'
                      : subType === 'mobile_wallet'
                      ? 'e.g. bKash Personal'
                      : subType === 'stock'
                      ? 'e.g. Main BO Account'
                      : subType === 'insurance_premium'
                      ? 'e.g. Health Policy'
                      : subType === 'loan'
                      ? 'e.g. Home Loan'
                      : subType === 'support'
                      ? 'e.g. Family Support'
                      : 'e.g. Plot in Gazipur'
                  }
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* Conditional Loan Term dropdown */}
              {subType === 'loan' && (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Loan Term</label>
                  <select
                    value={loanTerm}
                    onChange={(e) => setLoanTerm(e.target.value as LoanTerm)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    {LOAN_TERM_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Cash Preset Dropdown or Bank Preset Dropdown or Custom Text */}
              {subType === 'cash' ? (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    {detailFieldLabel}
                  </label>
                  <select
                    value={detailChoice}
                    onChange={(e) => setDetailChoice(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    {CASH_TYPE_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    <option value="__custom__">Other (add custom type)…</option>
                  </select>
                  {detailChoice === '__custom__' && (
                    <input
                      type="text"
                      value={customDetail}
                      onChange={(e) => setCustomDetail(e.target.value)}
                      placeholder="Enter custom cash type"
                      className="mt-2 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                    />
                  )}
                </div>
              ) : subType === 'bank' ? (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    {detailFieldLabel}
                  </label>
                  <select
                    value={detailChoice}
                    onChange={(e) => setDetailChoice(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    {BANK_NAME_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    <option value="__custom__">Other bank (type name)…</option>
                  </select>
                  {detailChoice === '__custom__' && (
                    <input
                      type="text"
                      value={customDetail}
                      onChange={(e) => setCustomDetail(e.target.value)}
                      placeholder="Enter bank name"
                      className="mt-2 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                    />
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    {detailFieldLabel}
                  </label>
                  <input
                    type="text"
                    value={customDetail}
                    onChange={(e) => setCustomDetail(e.target.value)}
                    placeholder={
                      subType === 'mobile_wallet'
                        ? 'bKash, Nagad, Rocket...'
                        : subType === 'stock'
                        ? 'e.g. IDLC Securities, LankaBangla'
                        : subType === 'insurance_premium'
                        ? 'e.g. MetLife, Delta Life'
                        : subType === 'loan'
                        ? 'Lender / bank / person name'
                        : subType === 'support'
                        ? 'Who receives this support'
                        : 'Optional details'
                    }
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  />
                  {subType === 'mobile_wallet' && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {MOBILE_WALLET_SUGGESTIONS.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setCustomDetail(w)}
                          className="rounded border border-ledger bg-paper px-2 py-0.5 text-[11px] text-ink-muted hover:border-ledger-green hover:text-ledger-green"
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Opening Balance (৳)
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
                {editingAccount && (
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-muted">
                    Closing preview: {formatBDT(previewClosing)}
                  </p>
                )}
              </div>

              {subType !== 'loan' && (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    Notes (optional)
                  </label>
                  <input
                    type="text"
                    value={accNotes}
                    onChange={(e) => setAccNotes(e.target.value)}
                    placeholder="Account number hint or note"
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  />
                </div>
              )}
            </div>

            {subType === 'loan' && (
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={accNotes}
                  onChange={(e) => setAccNotes(e.target.value)}
                  placeholder="Repayment schedule or reference"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={isZakatGold}
                onChange={(e) => setIsZakatGold(e.target.checked)}
                className="h-4 w-4 rounded border-ledger accent-ledger-green"
              />
              <span>
                {accountClass === 'liability'
                  ? 'Deduct from Zakat calculation (Zakat column)'
                  : 'Include in Zakat calculation (Zakat column)'}
              </span>
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAccountForm(false);
                  setEditingAccount(null);
                }}
                className="rounded-md border border-ledger px-4 py-2 text-xs text-ink hover:bg-paper"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90"
              >
                {editingAccount ? 'Save Changes' : 'Register Account'}
              </button>
            </div>
          </form>
        )}

        {/* The 3 Registered Balance Sheet Sections */}
        {PILLAR_ORDER.map((pillar) => renderPillarSection(pillar))}

        {/* 4th Component: Auto-Calculated Equity Reconciliation */}
        <div className="rounded-lg border border-ledger bg-paper/65 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-serif text-base font-semibold text-ink">
                Equity Reconciliation (Auto-Calculated)
              </p>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                Total Assets ({formatBDT(bs.fixedAssets)} fixed + {formatBDT(bs.currentAssets)} current ={' '}
                {formatBDT(bs.totalAssets)}) − Liabilities ({formatBDT(bs.totalLiabilities)})
              </p>
            </div>
            <p
              className={`font-mono text-2xl font-semibold tabular-nums ${
                bs.equity >= 0 ? 'text-ledger-green' : 'text-ledger-crimson'
              }`}
            >
              = {formatBDT(bs.equity)}
            </p>
          </div>
        </div>
      </section>

      {/* Section 3: Transaction History */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-lg font-semibold text-ink">Transaction History</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search source, budget, account..."
                className="w-52 rounded-md border border-ledger bg-paper py-1.5 pl-8 pr-3 text-xs text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div className="flex items-center rounded-md border border-ledger bg-paper p-0.5">
              {(['all', 'income', 'expense', 'transfer'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTxFilterType(t)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium capitalize ${
                    txFilterType === t
                      ? 'bg-ledger-green text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-muted">
            No transactions match your current filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-ledger text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Source / Budget Item</th>
                  <th className="py-2 pr-3">Account</th>
                  <th className="py-2 pr-3">Note</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-paper/40">
                    <td className="py-2.5 pr-3 font-mono text-xs text-ink-muted whitespace-nowrap">
                      {formatShortDate(tx.date)}
                    </td>
                    <td className="py-2.5 pr-3 text-xs capitalize">
                      <span
                        className={`font-medium ${
                          tx.type === 'income'
                            ? 'text-ledger-green'
                            : tx.type === 'expense'
                            ? 'text-ledger-crimson'
                            : 'text-ledger-amber'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-ink">
                      {tx.type === 'transfer' ? (
                        'Account Transfer'
                      ) : tx.subCategory ? (
                        <>
                          {tx.category}
                          <span className="ml-1.5 font-normal text-xs text-ink-muted">
                            · {tx.subCategory}
                          </span>
                        </>
                      ) : (
                        tx.category
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-ink-muted">
                      {tx.type === 'transfer' ? (
                        <span className="inline-flex items-center gap-1">
                          <span>{getAccountName(tx.accountId)}</span>
                          <ArrowRight className="h-3 w-3 shrink-0" />
                          <span>{getAccountName(tx.destinationAccountId)}</span>
                        </span>
                      ) : (
                        getAccountName(tx.accountId)
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-ink-muted truncate max-w-[200px]">
                      {tx.note || '—'}
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-ledger-green'
                          : tx.type === 'expense'
                          ? 'text-ledger-crimson'
                          : 'text-ink'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : ''}
                      {formatBDT(tx.amount)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onRequestDeleteTransaction(tx)}
                        className="rounded p-1 text-ink-muted hover:bg-ledger-crimson-soft hover:text-ledger-crimson"
                        aria-label="Delete transaction"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
