import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  Account,
  AccountClass,
  DuniaState,
  OutflowStyle,
  QuranLog,
  TaskItem,
  TaskPriority,
  Transaction,
} from '../types/dunia';
import {
  ACCOUNT_CLASS_META,
  createId,
  OUTFLOW_STYLE_META,
  todayStr,
} from '../lib/calculations';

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
}

export const QuickAddDrawer: React.FC<QuickAddDrawerProps> = ({
  open,
  initialTab,
  state,
  onClose,
  onAddTransaction,
  onAddTask,
  onAddAccount,
  onAddQuranLog,
}) => {
  const [tab, setTab] = useState<QuickAddTab>(initialTab);

  // Sync tab when drawer reopens with a different initial tab
  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  // Transaction fields
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Groceries');
  const [txOutflow, setTxOutflow] = useState<OutflowStyle>('essential');
  const [txAccount, setTxAccount] = useState('');
  const [txNote, setTxNote] = useState('');

  // Task fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(todayStr());
  const [taskReminder, setTaskReminder] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskReward, setTaskReward] = useState('');

  // Account fields
  const [accClass, setAccClass] = useState<AccountClass>('current_asset');
  const [accName, setAccName] = useState('');
  const [accChannel, setAccChannel] = useState('Bank');
  const [accBalance, setAccBalance] = useState('');

  // Quran fields
  const [qMinutes, setQMinutes] = useState('20');
  const [qNote, setQNote] = useState('');

  if (!open) return null;

  const handleSubmitTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!amt || amt <= 0) return;
    onAddTransaction({
      id: createId('tx'),
      type: txType,
      outflowStyle: txType === 'expense' ? txOutflow : undefined,
      amount: amt,
      category: txCategory.trim() || (txType === 'income' ? 'Income' : 'General'),
      accountId: txAccount || state.accounts[0]?.id || '',
      note: txNote.trim(),
      date: todayStr(),
      createdAt: new Date().toISOString(),
    });
    setTxAmount('');
    setTxNote('');
    onClose();
  };

  const handleSubmitTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask({
      id: createId('tsk'),
      title: taskTitle.trim(),
      dueDate: taskDue || todayStr(),
      reminderAt: taskReminder || undefined,
      reminderLeadMinutes: taskReminder ? 15 : 0,
      reminderRepeat: 'none',
      priority: taskPriority,
      completed: false,
      focusedMinutes: 0,
      rewardAmount: taskReward ? Math.max(0, Number(taskReward)) : undefined,
      createdAt: new Date().toISOString(),
    });
    setTaskTitle('');
    setTaskReminder('');
    setTaskReward('');
    onClose();
  };

  const handleSubmitAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const now = new Date().toISOString();
    onAddAccount({
      id: createId('acc'),
      name: accName.trim(),
      accountClass: accClass,
      channel: accChannel.trim() || ACCOUNT_CLASS_META[accClass].shortLabel,
      balance: Math.max(0, Number(accBalance) || 0),
      createdAt: now,
      updatedAt: now,
    });
    setAccName('');
    setAccBalance('');
    onClose();
  };

  const handleSubmitQuran = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Number(qMinutes) || 0);
    onAddQuranLog({
      id: createId('ql'),
      date: todayStr(),
      minutes: mins,
      note: qNote.trim() || 'Quran reading',
      source: 'manual',
      createdAt: new Date().toISOString(),
    });
    setQNote('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" role="dialog" aria-modal="true">
      <div className="flex h-full w-full max-w-md flex-col border-l border-ledger bg-sheet">
        <div className="flex items-center justify-between border-b border-ledger px-5 py-4">
          <h2 className="font-serif text-xl font-semibold text-ink">Quick Entry</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-ink-muted hover:bg-paper hover:text-ink"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-ledger bg-paper/50 px-5 pt-2">
          {(
            [
              { id: 'transaction', label: 'Expense/Income' },
              { id: 'task', label: 'Task' },
              { id: 'account', label: 'Account' },
              { id: 'quran', label: 'Quran' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3 py-2 text-xs font-medium whitespace-nowrap ${
                tab === t.id
                  ? 'border-ledger-green text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'transaction' && (
            <form onSubmit={handleSubmitTx} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {(['expense', 'income'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTxType(t)}
                    className={`rounded-md border py-2 text-xs font-medium capitalize ${
                      txType === t
                        ? 'border-ledger-green bg-ledger-green text-white'
                        : 'border-ledger bg-paper text-ink'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Amount (৳)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-base text-ink"
                />
              </div>
              {txType === 'expense' && (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Cash Outflow Style</label>
                  <select
                    value={txOutflow}
                    onChange={(e) => setTxOutflow(e.target.value as OutflowStyle)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                  >
                    {(Object.keys(OUTFLOW_STYLE_META) as OutflowStyle[]).map((st) => (
                      <option key={st} value={st}>
                        {OUTFLOW_STYLE_META[st].label}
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
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              {state.accounts.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Account</label>
                  <select
                    value={txAccount || state.accounts[0]?.id || ''}
                    onChange={(e) => setTxAccount(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                  >
                    {state.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-ink-muted">Note</label>
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="Optional detail"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-md bg-ledger-green py-2.5 text-sm font-medium text-white hover:opacity-90"
              >
                Save {txType === 'income' ? 'Income' : 'Expense'}
              </button>
            </form>
          )}

          {tab === 'task' && (
            <form onSubmit={handleSubmitTask} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted">Task Title</label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="What needs to get done?"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Due Date</label>
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-xs text-ink"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Custom Reminder (optional)
                </label>
                <input
                  type="datetime-local"
                  value={taskReminder}
                  onChange={(e) => setTaskReminder(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Reward Pledge on Completion (৳, optional)
                </label>
                <input
                  type="number"
                  min="0"
                  value={taskReward}
                  onChange={(e) => setTaskReward(e.target.value)}
                  placeholder="e.g., 50"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
                />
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
            <form onSubmit={handleSubmitAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted">Account Class</label>
                <select
                  value={accClass}
                  onChange={(e) => setAccClass(e.target.value as AccountClass)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                >
                  {(Object.keys(ACCOUNT_CLASS_META) as AccountClass[]).map((c) => (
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
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="e.g., bKash, DPS, Loan to Karim"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Channel / Label</label>
                <input
                  type="text"
                  value={accChannel}
                  onChange={(e) => setAccChannel(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Balance / Value (৳)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={accBalance}
                  onChange={(e) => setAccBalance(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-base text-ink"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-md bg-ledger-green py-2.5 text-sm font-medium text-white hover:opacity-90"
              >
                Create Account
              </button>
            </form>
          )}

          {tab === 'quran' && (
            <form onSubmit={handleSubmitQuran} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted">Minutes Read</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={qMinutes}
                  onChange={(e) => setQMinutes(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-base text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Surah / Juz / Pages</label>
                <input
                  type="text"
                  value={qNote}
                  onChange={(e) => setQNote(e.target.value)}
                  placeholder="e.g., Surah Yasin, 3 pages"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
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
