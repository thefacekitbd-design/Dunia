import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  Account,
  AccountClass,
  AccountSubType,
  DuniaState,
  LoanTerm,
  QuranLog,
  TaskItem,
  TaskPriority,
  Transaction,
} from '../types/dunia';
import {
  ACCOUNT_CLASS_META,
  BANK_NAME_PRESETS,
  CASH_TYPE_PRESETS,
  createId,
  getSubtypesForClass,
  LOAN_TERM_OPTIONS,
  MOBILE_WALLET_SUGGESTIONS,
  todayStr,
} from '../lib/calculations';
import { LedgerTransactionForm } from './LedgerTransactionForm';

export type QuickAddTab = 'transaction' | 'task' | 'account' | 'quran';

interface QuickAddDrawerProps {
  open: boolean;
  initialTab: QuickAddTab;
  state: DuniaState;
  onClose: () => void;
  onAddTransaction: (tx: Transaction) => void;
  onAddTask: (task: TaskItem) => void;
  onAddAccount: (account: Account) => void;
  onAddQuranLog: (log: QuranLog) => void;
  onNavigateBudgets?: () => void;
}

const PILLARS: AccountClass[] = ['fixed_asset', 'current_asset', 'liability'];

export const QuickAddDrawer: React.FC<QuickAddDrawerProps> = ({
  open,
  initialTab,
  state,
  onClose,
  onAddTransaction,
  onAddTask,
  onAddAccount,
  onAddQuranLog,
  onNavigateBudgets,
}) => {
  const [tab, setTab] = useState<QuickAddTab>(initialTab);

  // Task state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDueDate, setTaskDueDate] = useState(todayStr());
  const [taskReminderAt, setTaskReminderAt] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskReward, setTaskReward] = useState('');
  const [taskGoalId, setTaskGoalId] = useState('');

  // Account state (new 3-pillar Balance Sheet)
  const [accClass, setAccClass] = useState<AccountClass>('current_asset');
  const [accSubType, setAccSubType] = useState<AccountSubType>('cash');
  const [accName, setAccName] = useState('');
  const [accDetailChoice, setAccDetailChoice] = useState(CASH_TYPE_PRESETS[0]);
  const [accCustomDetail, setAccCustomDetail] = useState('');
  const [accLoanTerm, setAccLoanTerm] = useState<LoanTerm>('short_term');
  const [accOpeningBalance, setAccOpeningBalance] = useState('');
  const [accIsZakatGold, setAccIsZakatGold] = useState(false);

  // Quran state
  const [quranMinutes, setQuranMinutes] = useState('20');
  const [quranNote, setQuranNote] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  if (!open) return null;

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask({
      id: createId('tsk'),
      title: taskTitle.trim(),
      dueDate: taskDueDate || todayStr(),
      reminderAt: taskReminderAt || undefined,
      reminderLeadMinutes: taskReminderAt ? 15 : 0,
      reminderRepeat: 'none',
      priority: taskPriority,
      completed: false,
      focusedMinutes: 0,
      rewardAmount: taskReward ? Number(taskReward) : undefined,
      linkedGoalId: taskGoalId || undefined,
      createdAt: new Date().toISOString(),
    });
    setTaskTitle('');
    setTaskReward('');
    setTaskReminderAt('');
    onClose();
  };

  const handleAccClassChange = (nextClass: AccountClass) => {
    setAccClass(nextClass);
    const nextSub = getSubtypesForClass(nextClass)[0].value;
    handleAccSubTypeChange(nextSub);
  };

  const handleAccSubTypeChange = (nextSub: AccountSubType) => {
    setAccSubType(nextSub);
    if (nextSub === 'cash') {
      setAccDetailChoice(CASH_TYPE_PRESETS[0]);
      setAccCustomDetail('');
    } else if (nextSub === 'bank') {
      setAccDetailChoice(BANK_NAME_PRESETS[0]);
      setAccCustomDetail('');
    } else {
      setAccDetailChoice('');
      setAccCustomDetail('');
    }
    setAccIsZakatGold(nextSub === 'jewelry');
  };

  const handleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const now = new Date().toISOString();
    const opening = Number(accOpeningBalance) || 0;
    const detailName =
      accSubType === 'cash' || accSubType === 'bank'
        ? accDetailChoice === '__custom__'
          ? accCustomDetail.trim()
          : accDetailChoice
        : accCustomDetail.trim();

    onAddAccount({
      id: createId('acc'),
      name: accName.trim(),
      accountClass: accClass,
      subType: accSubType,
      detailName,
      loanTerm: accSubType === 'loan' ? accLoanTerm : undefined,
      openingBalance: opening,
      balance: opening,
      isZakatEligible: accIsZakatGold,
      isZakatGold: accClass === 'fixed_asset' ? accIsZakatGold : undefined,
      createdAt: now,
      updatedAt: now,
    });
    setAccName('');
    setAccCustomDetail('');
    setAccOpeningBalance('');
    onClose();
  };

  const handleQuranSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(quranMinutes);
    if (!mins || mins <= 0) return;
    onAddQuranLog({
      id: createId('ql'),
      date: todayStr(),
      minutes: mins,
      note: quranNote.trim() || 'Daily recitation',
      source: 'manual',
      createdAt: new Date().toISOString(),
    });
    setQuranNote('');
    onClose();
  };

  const tabs: { id: QuickAddTab; label: string }[] = [
    { id: 'transaction', label: 'Transaction' },
    { id: 'task', label: 'Task' },
    { id: 'account', label: 'Account' },
    { id: 'quran', label: 'Quran' },
  ];

  const subtypeOptions = getSubtypesForClass(accClass);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-ledger bg-sheet">
        <div className="flex items-center justify-between border-b border-ledger px-5 py-4">
          <h2 className="font-serif text-lg font-semibold text-ink">Quick Entry</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-ink-muted hover:bg-paper hover:text-ink"
            aria-label="Close quick entry"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-ledger px-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap ${
                tab === t.id
                  ? 'border-ledger-green text-ledger-green'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'transaction' && (
            <LedgerTransactionForm
              state={state}
              compact
              onSubmitTransaction={(tx) => {
                onAddTransaction(tx);
                onClose();
              }}
              onNavigateBudgets={
                onNavigateBudgets
                  ? () => {
                      onClose();
                      onNavigateBudgets();
                    }
                  : undefined
              }
            />
          )}

          {tab === 'task' && (
            <form onSubmit={handleTaskSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted">Task Title</label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="What needs to be completed?"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Due Date</label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-xs text-ink focus:border-ledger-green focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Custom Reminder Date &amp; Time (optional)
                </label>
                <input
                  type="datetime-local"
                  value={taskReminderAt}
                  onChange={(e) => setTaskReminderAt(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-xs text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    Reward Bonus (৳, optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={taskReward}
                    onChange={(e) => setTaskReward(e.target.value)}
                    placeholder="e.g. 100"
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Link to Goal</label>
                  <select
                    value={taskGoalId}
                    onChange={(e) => setTaskGoalId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    <option value="">None</option>
                    {state.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-md bg-ledger-green py-2.5 text-sm font-medium text-white hover:opacity-90"
              >
                Add Task
              </button>
            </form>
          )}

          {tab === 'account' && (
            <form onSubmit={handleAccountSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Balance Sheet Section
                </label>
                <select
                  value={accClass}
                  onChange={(e) => handleAccClassChange(e.target.value as AccountClass)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  {PILLARS.map((c) => (
                    <option key={c} value={c}>
                      {ACCOUNT_CLASS_META[c].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted">Category / Type</label>
                <select
                  value={accSubType}
                  onChange={(e) => handleAccSubTypeChange(e.target.value as AccountSubType)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  {subtypeOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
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
                  placeholder="e.g. Pocket Cash, Salary Bank, Home Loan..."
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>

              {accSubType === 'loan' && (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Loan Term</label>
                  <select
                    value={accLoanTerm}
                    onChange={(e) => setAccLoanTerm(e.target.value as LoanTerm)}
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

              {accSubType === 'cash' ? (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Cash Type</label>
                  <select
                    value={accDetailChoice}
                    onChange={(e) => setAccDetailChoice(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    {CASH_TYPE_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    <option value="__custom__">Other (custom)…</option>
                  </select>
                  {accDetailChoice === '__custom__' && (
                    <input
                      type="text"
                      value={accCustomDetail}
                      onChange={(e) => setAccCustomDetail(e.target.value)}
                      placeholder="Custom cash type"
                      className="mt-2 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                    />
                  )}
                </div>
              ) : accSubType === 'bank' ? (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Bank Name</label>
                  <select
                    value={accDetailChoice}
                    onChange={(e) => setAccDetailChoice(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  >
                    {BANK_NAME_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    <option value="__custom__">Other bank…</option>
                  </select>
                  {accDetailChoice === '__custom__' && (
                    <input
                      type="text"
                      value={accCustomDetail}
                      onChange={(e) => setAccCustomDetail(e.target.value)}
                      placeholder="Enter bank name"
                      className="mt-2 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                    />
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    {accSubType === 'mobile_wallet'
                      ? 'Mobile Wallet Name'
                      : accSubType === 'stock'
                      ? 'Stock House Name'
                      : accSubType === 'insurance_premium'
                      ? 'Insurance House Name'
                      : accSubType === 'loan'
                      ? 'Destination / Lender Name'
                      : accSubType === 'support'
                      ? 'Support Recipient'
                      : 'Details (optional)'}
                  </label>
                  <input
                    type="text"
                    value={accCustomDetail}
                    onChange={(e) => setAccCustomDetail(e.target.value)}
                    placeholder="Enter name or detail"
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                  />
                  {accSubType === 'mobile_wallet' && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {MOBILE_WALLET_SUGGESTIONS.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setAccCustomDetail(w)}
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
                  value={accOpeningBalance}
                  onChange={(e) => setAccOpeningBalance(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={accIsZakatGold}
                  onChange={(e) => setAccIsZakatGold(e.target.checked)}
                  className="h-4 w-4 rounded border-ledger accent-ledger-green"
                />
                <span>
                  {accClass === 'liability'
                    ? 'Deduct from Zakat calculation'
                    : 'Include in Zakat calculation'}
                </span>
              </label>

              <button
                type="submit"
                className="w-full rounded-md bg-ledger-green py-2.5 text-sm font-medium text-white hover:opacity-90"
              >
                Register Account
              </button>
            </form>
          )}

          {tab === 'quran' && (
            <form onSubmit={handleQuranSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Reading Duration (minutes)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={quranMinutes}
                  onChange={(e) => setQuranMinutes(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Surah / Pages Note</label>
                <input
                  type="text"
                  value={quranNote}
                  onChange={(e) => setQuranNote(e.target.value)}
                  placeholder="e.g. Surah Kahf, 4 pages"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-md bg-ledger-green py-2.5 text-sm font-medium text-white hover:opacity-90"
              >
                Log Quran Time
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
