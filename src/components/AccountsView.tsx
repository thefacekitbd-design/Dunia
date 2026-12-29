import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Download, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import type { Account, AccountClass, DuniaState, OutflowStyle, Transaction } from '../types/dunia';
import {
  ACCOUNT_CLASS_META,
  computeBalanceSheet,
  createId,
  downloadCsv,
  formatBDT,
  formatShortDate,
  OUTFLOW_STYLE_META,
  todayStr,
} from '../lib/calculations';

interface AccountsViewProps {
  state: DuniaState;
  onSaveAccount: (account: Account) => void;
  onRequestDeleteAccount: (account: Account) => void;
  onAddTransaction: (tx: Transaction) => void;
  onRequestDeleteTransaction: (tx: Transaction) => void;
}

const ACCOUNT_CLASSES: AccountClass[] = [
  'current_asset',
  'saving',
  'fixed_asset',
  'loan_given',
  'loan_from',
  'income',
];

export const AccountsView: React.FC<AccountsViewProps> = ({
  state,
  onSaveAccount,
  onRequestDeleteAccount,
  onAddTransaction,
  onRequestDeleteTransaction,
}) => {
  const [classFilter, setClassFilter] = useState<'all' | AccountClass>('all');
  const [search, setSearch] = useState('');
  const [txFilterType, setTxFilterType] = useState<'all' | Transaction['type']>('all');
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [showAccountForm, setShowAccountForm] = useState(false);

  // Account form state
  const [name, setName] = useState('');
  const [accountClass, setAccountClass] = useState<AccountClass>('current_asset');
  const [channel, setChannel] = useState('Bank');
  const [balance, setBalance] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [originalPrincipal, setOriginalPrincipal] = useState('');
  const [purchaseValue, setPurchaseValue] = useState('');
  const [isZakatGold, setIsZakatGold] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  // Quick Loan Repayment / Transaction form state
  const [showTxForm, setShowTxForm] = useState(false);
  const [txType, setTxType] = useState<Transaction['type']>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Groceries');
  const [txOutflowStyle, setTxOutflowStyle] = useState<OutflowStyle>('essential');
  const [txAccountId, setTxAccountId] = useState(state.accounts[0]?.id || '');
  const [txDestId, setTxDestId] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txDate, setTxDate] = useState(todayStr());

  const bs = useMemo(() => computeBalanceSheet(state.accounts), [state.accounts]);

  const openNewAccount = (presetClass: AccountClass = 'current_asset') => {
    setEditingAccount(null);
    setName('');
    setAccountClass(presetClass);
    setChannel(
      presetClass === 'income'
        ? 'Salary'
        : presetClass === 'saving'
        ? 'DPS'
        : presetClass === 'fixed_asset'
        ? 'Property'
        : presetClass === 'loan_given' || presetClass === 'loan_from'
        ? 'Personal'
        : 'Bank'
    );
    setBalance('');
    setCounterparty('');
    setOriginalPrincipal('');
    setPurchaseValue('');
    setIsZakatGold(false);
    setDueDate('');
    setNotes('');
    setShowAccountForm(true);
  };

  const openEditAccount = (acc: Account) => {
    setEditingAccount(acc);
    setName(acc.name);
    setAccountClass(acc.accountClass);
    setChannel(acc.channel);
    setBalance(String(acc.balance));
    setCounterparty(acc.counterparty || '');
    setOriginalPrincipal(acc.originalPrincipal ? String(acc.originalPrincipal) : '');
    setPurchaseValue(acc.purchaseValue ? String(acc.purchaseValue) : '');
    setIsZakatGold(Boolean(acc.isZakatGold));
    setDueDate(acc.dueDate || '');
    setNotes(acc.notes || '');
    setShowAccountForm(true);
  };

  const handleSaveAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date().toISOString();
    const numericBalance = Math.max(0, Number(balance) || 0);
    const saved: Account = {
      id: editingAccount?.id || createId('acc'),
      name: name.trim(),
      accountClass,
      channel: channel.trim() || ACCOUNT_CLASS_META[accountClass].shortLabel,
      balance: numericBalance,
      counterparty: counterparty.trim() || undefined,
      originalPrincipal: originalPrincipal ? Math.max(0, Number(originalPrincipal)) : undefined,
      purchaseValue: purchaseValue ? Math.max(0, Number(purchaseValue)) : undefined,
      isZakatGold: accountClass === 'fixed_asset' ? isZakatGold : undefined,
      dueDate: dueDate || undefined,
      notes: notes.trim() || undefined,
      createdAt: editingAccount?.createdAt || now,
      updatedAt: now,
    };
    onSaveAccount(saved);
    setShowAccountForm(false);
    setEditingAccount(null);
  };

  const handleAddTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!amt || amt <= 0) return;
    const sourceId = txAccountId || state.accounts[0]?.id || '';
    if (!sourceId) return;

    onAddTransaction({
      id: createId('tx'),
      type: txType,
      outflowStyle: txType === 'expense' ? txOutflowStyle : undefined,
      amount: amt,
      category: txCategory.trim() || (txType === 'income' ? 'Income' : 'General'),
      accountId: sourceId,
      destinationAccountId: txType === 'transfer' && txDestId ? txDestId : undefined,
      note: txNote.trim(),
      date: txDate || todayStr(),
      createdAt: new Date().toISOString(),
    });
    setTxAmount('');
    setTxNote('');
    setShowTxForm(false);
  };

  const visibleAccounts = useMemo(() => {
    return state.accounts.filter((a) => {
      if (classFilter !== 'all' && a.accountClass !== classFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          a.channel.toLowerCase().includes(q) ||
          (a.counterparty || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.accounts, classFilter, search]);

  const visibleTx = useMemo(() => {
    return [...state.transactions]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .filter((tx) => {
        if (txFilterType !== 'all' && tx.type !== txFilterType) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            tx.note.toLowerCase().includes(q) ||
            tx.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 60);
  }, [state.transactions, txFilterType, search]);

  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name || 'Deleted account';

  const handleExportAccounts = () => {
    downloadCsv(
      `dunia-accounts-${todayStr()}.csv`,
      ['Name', 'Class', 'Channel', 'Balance (BDT)', 'Counterparty', 'Original Principal', 'Purchase Value', 'Due Date', 'Notes'],
      state.accounts.map((a) => [
        a.name,
        ACCOUNT_CLASS_META[a.accountClass].label,
        a.channel,
        a.balance,
        a.counterparty || '',
        a.originalPrincipal ?? '',
        a.purchaseValue ?? '',
        a.dueDate || '',
        a.notes || '',
      ])
    );
  };

  const handleExportTransactions = () => {
    downloadCsv(
      `dunia-transactions-${todayStr()}.csv`,
      ['Date', 'Type', 'Outflow Style', 'Category', 'Account', 'Amount (BDT)', 'Note'],
      state.transactions.map((tx) => [
        tx.date,
        tx.type,
        tx.outflowStyle ? OUTFLOW_STYLE_META[tx.outflowStyle].label : '',
        tx.category,
        accountName(tx.accountId),
        tx.amount,
        tx.note,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* 6-Class Balance Sheet Summary Strip */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ledger pb-4">
          <div>
            <p className="text-xs text-ink-muted">Net Worth (Current + Savings + Fixed + Loans Given − Loans From Others)</p>
            <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-ink">
              {formatBDT(bs.netWorth)}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-ink-muted">Reference Zakat snapshot (2.5% incl. gold)</p>
            <p className="mt-1 font-mono text-sm font-medium tabular-nums text-ledger-green">
              {formatBDT(bs.zakatEstimate)}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {ACCOUNT_CLASSES.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => setClassFilter(classFilter === cls ? 'all' : cls)}
              className={`rounded-md border p-3 text-left ${
                classFilter === cls
                  ? 'border-ledger-green bg-ledger-green-soft'
                  : 'border-ledger bg-paper/60 hover:bg-paper'
              }`}
            >
              <p className="text-xs text-ink-muted truncate">{ACCOUNT_CLASS_META[cls].shortLabel}</p>
              <p
                className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                  cls === 'loan_from' && bs.byClass[cls] > 0 ? 'text-ledger-crimson' : 'text-ink'
                }`}
              >
                {formatBDT(bs.byClass[cls])}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search accounts, people, or notes..."
            className="w-full rounded-md border border-ledger bg-sheet py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-ledger-green focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportAccounts}
            className="flex items-center gap-1.5 rounded-md border border-ledger bg-sheet px-3 py-2 text-xs font-medium text-ink hover:bg-paper whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Export Accounts CSV
          </button>
          <button
            type="button"
            onClick={() => setShowTxForm((v) => !v)}
            className="flex items-center gap-1.5 rounded-md border border-ledger bg-sheet px-3 py-2 text-xs font-medium text-ink hover:bg-paper whitespace-nowrap"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" /> Record Transaction
          </button>
          <button
            type="button"
            onClick={() => openNewAccount(classFilter === 'all' ? 'current_asset' : classFilter)}
            className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3.5 py-2 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" /> Add Account
          </button>
        </div>
      </div>

      {/* Add / Edit Account Inline Sheet */}
      {showAccountForm && (
        <form
          onSubmit={handleSaveAccountSubmit}
          className="rounded-lg border border-ledger-green/40 bg-sheet p-5"
        >
          <div className="flex items-center justify-between gap-4 border-b border-ledger pb-3">
            <h3 className="font-serif text-lg font-semibold text-ink">
              {editingAccount ? 'Edit Account' : 'Add Account'}
            </h3>
            <button
              type="button"
              onClick={() => setShowAccountForm(false)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              Cancel
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted">Account Class</label>
              <select
                value={accountClass}
                onChange={(e) => setAccountClass(e.target.value as AccountClass)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              >
                {ACCOUNT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {ACCOUNT_CLASS_META[c].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">Account Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., bKash Personal, Gold, Loan to Karim"
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                {accountClass === 'income'
                  ? 'Monthly Expected Amount (৳)'
                  : accountClass === 'fixed_asset'
                  ? 'Current Estimated Value (৳)'
                  : accountClass === 'loan_given' || accountClass === 'loan_from'
                  ? 'Remaining Loan Balance (৳)'
                  : 'Current Balance (৳)'}
              </label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">Channel / Type</label>
              <input
                type="text"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                placeholder="Bank, Cash, DPS, Land, Gold..."
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            {(accountClass === 'loan_given' || accountClass === 'loan_from') && (
              <>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    {accountClass === 'loan_given' ? 'Borrower Name' : 'Lender Name'}
                  </label>
                  <input
                    type="text"
                    value={counterparty}
                    onChange={(e) => setCounterparty(e.target.value)}
                    placeholder="Person or organization"
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Original Principal (৳)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={originalPrincipal}
                    onChange={(e) => setOriginalPrincipal(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                  />
                </div>
              </>
            )}
            {accountClass === 'fixed_asset' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Purchase Value (৳)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={purchaseValue}
                    onChange={(e) => setPurchaseValue(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={isZakatGold}
                      onChange={(e) => setIsZakatGold(e.target.checked)}
                      className="h-4 w-4 rounded border-ledger accent-ledger-green"
                    />
                    <span>Include as Zakat-eligible gold</span>
                  </label>
                </div>
              </>
            )}
            {(accountClass === 'loan_given' ||
              accountClass === 'loan_from' ||
              accountClass === 'saving') && (
              <div>
                <label className="block text-xs font-medium text-ink-muted">Due / Deposit Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-medium text-ink-muted">Notes (optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Short detail"
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAccountForm(false)}
              className="rounded-md border border-ledger px-4 py-2 text-xs font-medium text-ink hover:bg-paper"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              {editingAccount ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      )}

      {/* Record Transaction Form */}
      {showTxForm && (
        <form
          onSubmit={handleAddTxSubmit}
          className="rounded-lg border border-ledger-green/40 bg-sheet p-5"
        >
          <div className="flex items-center justify-between gap-4 border-b border-ledger pb-3">
            <h3 className="font-serif text-lg font-semibold text-ink">Record Transaction</h3>
            <button
              type="button"
              onClick={() => setShowTxForm(false)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              Cancel
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted">Type</label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as Transaction['type'])}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              >
                <option value="expense">Expense / Cash Outflow</option>
                <option value="income">Income</option>
                <option value="transfer">Transfer</option>
                <option value="loan_repayment">Loan Repayment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">Amount (৳)</label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">Account</label>
              <select
                value={txAccountId || state.accounts[0]?.id || ''}
                onChange={(e) => setTxAccountId(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              >
                {state.accounts.length === 0 ? (
                  <option value="">Add an account first</option>
                ) : (
                  state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({ACCOUNT_CLASS_META[a.accountClass].shortLabel})
                    </option>
                  ))
                )}
              </select>
            </div>
            {txType === 'expense' && (
              <div>
                <label className="block text-xs font-medium text-ink-muted">Cash Outflow Style</label>
                <select
                  value={txOutflowStyle}
                  onChange={(e) => setTxOutflowStyle(e.target.value as OutflowStyle)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  {(Object.keys(OUTFLOW_STYLE_META) as OutflowStyle[]).map((st) => (
                    <option key={st} value={st}>
                      {OUTFLOW_STYLE_META[st].label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {txType === 'transfer' && (
              <div>
                <label className="block text-xs font-medium text-ink-muted">Destination Account</label>
                <select
                  value={txDestId}
                  onChange={(e) => setTxDestId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  <option value="">Select destination</option>
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-ink-muted">Category</label>
              <input
                type="text"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                placeholder="Rent, Groceries, Salary, Sadaka..."
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">Date</label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-ink-muted">Note</label>
              <input
                type="text"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
                placeholder="Optional description"
                className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowTxForm(false)}
              className="rounded-md border border-ledger px-4 py-2 text-xs font-medium text-ink hover:bg-paper"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={state.accounts.length === 0}
              className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              Save Transaction
            </button>
          </div>
        </form>
      )}

      {/* Accounts Table */}
      <section className="overflow-x-auto rounded-lg border border-ledger bg-sheet">
        <div className="flex items-center justify-between border-b border-ledger px-5 py-3.5">
          <h2 className="font-serif text-lg font-semibold text-ink">
            {classFilter === 'all' ? 'All Accounts' : ACCOUNT_CLASS_META[classFilter].label}
          </h2>
          {classFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setClassFilter('all')}
              className="text-xs text-ledger-green hover:underline"
            >
              Show all 6 classes
            </button>
          )}
        </div>
        {visibleAccounts.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-ink-muted">No accounts match this view yet.</p>
            <button
              type="button"
              onClick={() => openNewAccount(classFilter === 'all' ? 'current_asset' : classFilter)}
              className="mt-3 rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              Add Account
            </button>
          </div>
        ) : (
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-ledger bg-paper/50 text-xs text-ink-muted">
              <tr>
                <th className="px-5 py-2.5 font-medium">Account</th>
                <th className="px-4 py-2.5 font-medium">Class</th>
                <th className="px-4 py-2.5 font-medium">Details</th>
                <th className="px-4 py-2.5 text-right font-medium">Balance / Value</th>
                <th className="px-5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ledger">
              {visibleAccounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-paper/40">
                  <td className="px-5 py-3">
                    <p className="font-medium text-ink">{acc.name}</p>
                    {acc.notes && <p className="text-xs text-ink-muted">{acc.notes}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {ACCOUNT_CLASS_META[acc.accountClass].shortLabel} · {acc.channel}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {[
                      acc.counterparty ? `With ${acc.counterparty}` : '',
                      acc.dueDate ? `Due ${formatShortDate(acc.dueDate)}` : '',
                      acc.purchaseValue ? `Bought ${formatBDT(acc.purchaseValue)}` : '',
                      acc.accountClass === 'fixed_asset' && acc.isZakatGold ? 'Zakat gold' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-medium tabular-nums ${
                      acc.accountClass === 'loan_from' ? 'text-ledger-crimson' : 'text-ink'
                    }`}
                  >
                    {formatBDT(acc.balance)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditAccount(acc)}
                        className="rounded p-1.5 text-ink-muted hover:bg-paper hover:text-ink"
                        aria-label={`Edit ${acc.name}`}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteAccount(acc)}
                        className="rounded p-1.5 text-ink-muted hover:bg-ledger-crimson-soft hover:text-ledger-crimson"
                        aria-label={`Remove ${acc.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Transactions Ledger */}
      <section className="overflow-x-auto rounded-lg border border-ledger bg-sheet">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ledger px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-serif text-lg font-semibold text-ink">Transaction Ledger</h2>
            <div className="flex items-center gap-1 rounded-md bg-paper p-0.5">
              {(['all', 'expense', 'income', 'transfer', 'loan_repayment'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTxFilterType(t)}
                  className={`rounded px-2 py-1 text-xs font-medium capitalize whitespace-nowrap ${
                    txFilterType === t ? 'bg-sheet text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t === 'loan_repayment' ? 'Repayment' : t}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={handleExportTransactions}
            className="flex items-center gap-1.5 text-xs font-medium text-ledger-green hover:underline whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> Export Transactions CSV
          </button>
        </div>

        {visibleTx.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-muted">
            No transactions logged for this filter yet.
          </div>
        ) : (
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-ledger bg-paper/50 text-xs text-ink-muted">
              <tr>
                <th className="px-5 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Category &amp; Note</th>
                <th className="px-4 py-2.5 font-medium">Account / Outflow</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                <th className="px-5 py-2.5 text-right font-medium">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ledger">
              {visibleTx.map((tx) => (
                <tr key={tx.id} className="hover:bg-paper/40">
                  <td className="px-5 py-2.5 font-mono text-xs tabular-nums text-ink-muted">
                    {formatShortDate(tx.date)}
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-ink">{tx.category}</p>
                    {tx.note && <p className="text-xs text-ink-muted">{tx.note}</p>}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-ink-muted">
                    {accountName(tx.accountId)}
                    {tx.outflowStyle ? ` · ${OUTFLOW_STYLE_META[tx.outflowStyle].label}` : ''}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono font-medium tabular-nums ${
                      tx.type === 'income'
                        ? 'text-ledger-green'
                        : tx.type === 'expense'
                        ? 'text-ledger-crimson'
                        : 'text-ink'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {formatBDT(tx.amount)}
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onRequestDeleteTransaction(tx)}
                      className="rounded p-1.5 text-ink-muted hover:bg-ledger-crimson-soft hover:text-ledger-crimson"
                      aria-label="Delete transaction"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
};
