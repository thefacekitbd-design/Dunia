import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  CalendarCheck2,
  CheckSquare,
  Download,
  LayoutDashboard,
  Menu,
  PieChart,
  Plus,
  Receipt,
  Settings,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import type {
  Account,
  ActiveView,
  Budget,
  CustomHabit,
  DuniaState,
  FocusSession,
  HifzEntry,
  MuhasabahLog,
  OpportunityDecision,
  OpportunityScenarioItem,
  PrayerLog,
  PrayerName,
  PrayerStatus,
  QuranLog,
  RecurringBill,
  RewardMilestone,
  SavingsGoal,
  SourceOfFund,
  TaskItem,
  Transaction,
  ZakatCycle,
  ZakatPayment,
} from './types/dunia';
import {
  ACCOUNT_CLASS_META,
  computeAccountClosingBalance,
  createId,
  downloadCsv,
  formatBDT,
  formatFullDate,
  formatTime12h,
  getDueReminders,
  getEffectivePrayerTimes,
  getEmptyMuhasabahLog,
  getEmptyPrayerLog,
  getNextPrayerInfo,
  getUpcomingJamatAlerts,
  nextCadenceDate,
  OUTFLOW_STYLE_META,
  todayStr,
} from './lib/calculations';
import { createEmptyState, createSampleState, migrateStateToV2 } from './lib/defaults';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
  type GoogleDriveUser,
} from './lib/driveAuth';
import {
  createLedgerOnDrive,
  deleteLedgerFromDrive,
  DriveAuthError,
  loadLedgerFromDrive,
  saveLedgerToDrive,
} from './lib/driveSync';
import { SignedOutScreen } from './components/SignedOutScreen';
import { ConfirmModal } from './components/ConfirmModal';
import { OverviewView } from './components/OverviewView';
import { AccountsView } from './components/AccountsView';
import { BudgetsView } from './components/BudgetsView';
import { IslamicView } from './components/IslamicView';
import { TasksRewardsView } from './components/TasksRewardsView';
import { BillsView, ChallengesView, GoalsView } from './components/FinanceToolsViews';
import { OpportunityView } from './components/OpportunityView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { QuickAddDrawer, QuickAddTab } from './components/QuickAddDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';

const NAV_ITEMS: { id: ActiveView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'islamic', label: 'Islamic Life', icon: BookOpen },
  { id: 'accounts', label: 'Accounts', icon: Wallet },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'tasks', label: 'Tasks & Rewards', icon: CheckSquare },
  { id: 'bills', label: 'Bills', icon: Receipt },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'challenges', label: 'No-Spend', icon: CalendarCheck2 },
  { id: 'opportunity', label: 'Opportunity Cost', icon: Calculator },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<GoogleDriveUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [driveFileId, setDriveFileId] = useState<string | null>(null);
  const [state, setState] = useState<DuniaState | null>(null);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState<QuickAddTab>('transaction');
  const [toast, setToast] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  }>({ open: false, title: '', description: '', confirmLabel: 'Confirm', onConfirm: () => {} });

  // Live clock ticking locally for silent visual prayer countdown & task reminders
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Load real Drive file upon sign-in
  const loadFromDrive = useCallback(
    async (accessToken: string, displayName: string) => {
      setIsLoadingDrive(true);
      setDriveError(null);
      try {
        const res = await loadLedgerFromDrive(accessToken);
        if (res.file && res.state) {
          const needsUpgrade = (res.state.version || 1) < 2;
          const migrated = migrateStateToV2(res.state);
          setDriveFileId(res.file.id);
          setState(migrated);
          setLastSyncedAt(res.file.modifiedTime || new Date().toISOString());
          if (needsUpgrade) {
            try {
              await saveLedgerToDrive(accessToken, res.file.id, migrated);
            } catch {
              // Will auto-save on next edit if transient error occurs
            }
          }
        } else {
          const fresh = createEmptyState(displayName);
          const created = await createLedgerOnDrive(accessToken, fresh);
          setDriveFileId(created.id);
          setState(fresh);
          setLastSyncedAt(created.modifiedTime || new Date().toISOString());
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setToken(null);
          setNeedsAuth(true);
          setAuthNotice(err.message);
        } else {
          setDriveError(err instanceof Error ? err.message : 'Failed to load data from Google Drive.');
        }
      } finally {
        setIsLoadingDrive(false);
      }
    },
    []
  );

  // Initialize Google Identity Services popup flow (no persisted tokens or redirects)
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setState(null);
        setDriveFileId(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      await loadFromDrive(result.accessToken, result.user.displayName || 'My Ledger');
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Debounced auto-save to Google Drive
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  const persistNow = useCallback(
    async (nextState: DuniaState, explicitToast?: string) => {
      if (!token) return;
      setIsSyncing(true);
      setDriveError(null);
      try {
        const meta = await saveLedgerToDrive(token, driveFileId, nextState);
        setDriveFileId(meta.id);
        setLastSyncedAt(meta.modifiedTime || new Date().toISOString());
        dirtyRef.current = false;
        if (explicitToast) showToast(explicitToast);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setToken(null);
          setNeedsAuth(true);
          setAuthNotice(err.message);
        } else {
          setDriveError(err instanceof Error ? err.message : 'Google Drive save failed.');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [token, driveFileId, showToast]
  );

  const commitState = useCallback(
    (updater: (prev: DuniaState) => DuniaState) => {
      setState((prev) => {
        if (!prev) return prev;
        const next: DuniaState = { ...updater(prev), updatedAt: new Date().toISOString() };
        dirtyRef.current = true;
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          persistNow(next);
        }, 1200);
        return next;
      });
    },
    [persistNow]
  );

  // Prayer calculations (local, silent visual countdown)
  const prayerTimes = useMemo(() => {
    if (!state) return { fajr: '05:00', dhuhr: '12:05', asr: '15:30', maghrib: '17:20', isha: '18:45' };
    return getEffectivePrayerTimes(state.profile.city, state.profile.prayerOverrides, now);
  }, [state, now]);

  const today = todayStr(now);
  const nextPrayer = useMemo(() => {
    const lead = state?.profile.prayerLeadMinutes ?? 10;
    const tLog = state?.prayerLogs[today];
    return getNextPrayerInfo(prayerTimes, lead, tLog, now);
  }, [prayerTimes, state?.profile.prayerLeadMinutes, state?.prayerLogs, today, now]);

  const [dismissedJamatKeys, setDismissedJamatKeys] = useState<string[]>([]);
  const notifiedJamatRef = useRef<Set<string>>(new Set());

  const upcomingJamatAlerts = useMemo(() => {
    if (!state?.profile.jamatTimes) return [];
    return getUpcomingJamatAlerts(state.profile.jamatTimes, now, 10).filter(
      (a) => !dismissedJamatKeys.includes(`${today}_${a.key}`)
    );
  }, [state?.profile.jamatTimes, now, dismissedJamatKeys, today]);

  // Optional browser notification 10 minutes before mosque Jamat (deduplicated per day/prayer)
  useEffect(() => {
    if (!state?.profile.browserNotificationsEnabled) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    for (const alert of upcomingJamatAlerts) {
      const k = `${today}_${alert.key}`;
      if (notifiedJamatRef.current.has(k)) continue;
      notifiedJamatRef.current.add(k);
      try {
        new Notification(`${alert.label} Jamat in ${alert.countdownStr}`, {
          body: `Mosque Jamat at ${formatTime12h(alert.jamatHHMM)}`,
        });
      } catch {
        // Ignore restricted iframe notification errors
      }
    }
  }, [upcomingJamatAlerts, state?.profile.browserNotificationsEnabled, today]);

  const dueReminders = useMemo(
    () => (state ? getDueReminders(state.tasks, now) : []),
    [state, now]
  );

  // Actions
  const handleSaveAccount = (account: Account) => {
    commitState((prev) => {
      const exists = prev.accounts.some((a) => a.id === account.id);
      return {
        ...prev,
        accounts: exists
          ? prev.accounts.map((a) => (a.id === account.id ? account : a))
          : [...prev.accounts, account],
      };
    });
    showToast(`Saved ${account.name}`);
  };

  const handleRequestDeleteAccount = (account: Account) => {
    const closing = state
      ? computeAccountClosingBalance(account, state.transactions)
      : account.openingBalance;
    setConfirmState({
      open: true,
      title: `Remove "${account.name}"?`,
      description: `This removes the ${ACCOUNT_CLASS_META[account.accountClass].shortLabel} account (Closing: ${formatBDT(closing)}) from your Google Drive ledger and recalculates Equity immediately.`,
      confirmLabel: 'Remove Account',
      danger: true,
      onConfirm: () => {
        commitState((prev) => ({
          ...prev,
          accounts: prev.accounts.filter((a) => a.id !== account.id),
        }));
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(`Removed ${account.name}`);
      },
    });
  };

  const handleAddTransaction = (tx: Transaction) => {
    // Closing balances are auto-derived from openingBalance + linked transactions (zero drift)
    commitState((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
    }));
    showToast(`Recorded ${formatBDT(tx.amount)}`);
  };

  const handleRequestDeleteTransaction = (tx: Transaction) => {
    setConfirmState({
      open: true,
      title: 'Delete transaction?',
      description: `Remove ${tx.category} (${formatBDT(tx.amount)}) dated ${tx.date} from your ledger?`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: () => {
        commitState((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== tx.id),
        }));
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('Transaction deleted');
      },
    });
  };

  const handleUpdatePrayer = (date: string, prayer: PrayerName, status: PrayerStatus) => {
    commitState((prev) => {
      const existing = prev.prayerLogs[date] || getEmptyPrayerLog(date);
      return {
        ...prev,
        prayerLogs: {
          ...prev.prayerLogs,
          [date]: { ...existing, [prayer]: status },
        },
      };
    });
  };

  const handleUpdatePrayerLog = (date: string, patch: Partial<PrayerLog>) => {
    commitState((prev) => {
      const existing = prev.prayerLogs[date] || getEmptyPrayerLog(date);
      return {
        ...prev,
        prayerLogs: {
          ...prev.prayerLogs,
          [date]: { ...existing, ...patch, date },
        },
      };
    });
  };

  const handleUpdateMuhasabah = (date: string, patch: Partial<MuhasabahLog>) => {
    commitState((prev) => {
      const existing = prev.muhasabahLogs[date] || getEmptyMuhasabahLog(date);
      return {
        ...prev,
        muhasabahLogs: {
          ...prev.muhasabahLogs,
          [date]: { ...existing, ...patch },
        },
      };
    });
  };

  const handleLogSadakaExpense = (amount: number, accountId: string) => {
    handleAddTransaction({
      id: createId('tx'),
      type: 'expense',
      outflowStyle: 'sadaka',
      amount,
      category: 'Sadaka',
      accountId,
      note: 'Logged from Daily Muhasabah',
      date: todayStr(),
      createdAt: new Date().toISOString(),
    });
  };

  const handleSaveZakatCycle = (cycle: ZakatCycle) => {
    commitState((prev) => {
      const existing = prev.zakatCycles || [];
      const exists = existing.some((c) => c.id === cycle.id);
      return {
        ...prev,
        zakatCycles: exists
          ? existing.map((c) => (c.id === cycle.id ? cycle : c))
          : [cycle, ...existing],
      };
    });
  };

  const handleRecordZakatPayment = (
    cycle: ZakatCycle,
    payment: ZakatPayment,
    deductAccountId?: string
  ) => {
    const linkedTxId = deductAccountId ? createId('tx') : undefined;
    const savedPayment: ZakatPayment = { ...payment, linkedTxId };

    commitState((prev) => {
      const existingCycles = prev.zakatCycles || [];
      const cycleExists = existingCycles.some((c) => c.id === cycle.id);
      const nextCycles = cycleExists
        ? existingCycles.map((c) =>
            c.id === cycle.id ? { ...c, payments: [savedPayment, ...c.payments] } : c
          )
        : [{ ...cycle, payments: [savedPayment] }, ...existingCycles];

      let nextTransactions = prev.transactions;

      if (deductAccountId && linkedTxId) {
        const tx: Transaction = {
          id: linkedTxId,
          type: 'expense',
          outflowStyle: 'sadaka',
          amount: payment.amount,
          category: 'Zakat',
          accountId: deductAccountId,
          note: `Zakat to ${payment.recipient}${payment.note ? ` — ${payment.note}` : ''}`,
          date: payment.date,
          createdAt: new Date().toISOString(),
        };
        nextTransactions = [tx, ...prev.transactions];
      }

      return {
        ...prev,
        transactions: nextTransactions,
        zakatCycles: nextCycles,
      };
    });
    showToast(`Recorded Zakat payment of ${formatBDT(payment.amount)}`);
  };

  const handleRequestDeleteZakatPayment = (cycleId: string, payment: ZakatPayment) => {
    setConfirmState({
      open: true,
      title: 'Delete Zakat payment?',
      description: payment.linkedTxId
        ? `Remove the ${formatBDT(payment.amount)} payment to ${payment.recipient}? This will also remove its linked Zakat expense entry from your ledger.`
        : `Remove the ${formatBDT(payment.amount)} payment to ${payment.recipient} from this Ramadan cycle?`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: () => {
        commitState((prev) => ({
          ...prev,
          zakatCycles: (prev.zakatCycles || []).map((c) =>
            c.id === cycleId
              ? { ...c, payments: c.payments.filter((p) => p.id !== payment.id) }
              : c
          ),
          transactions: payment.linkedTxId
            ? prev.transactions.filter((t) => t.id !== payment.linkedTxId)
            : prev.transactions,
        }));
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('Zakat payment removed');
      },
    });
  };

  const handleToggleTask = (taskId: string) => {
    commitState((prev) => {
      const task = prev.tasks.find((t) => t.id === taskId);
      if (!task) return prev;
      const nowDone = !task.completed;
      let goals = prev.goals;
      let totalRewards = prev.profile.totalRewardsClaimed;
      let rewardClaimed = task.rewardClaimed;

      if (nowDone && task.rewardAmount && !task.rewardClaimed) {
        totalRewards += task.rewardAmount;
        rewardClaimed = true;
        if (task.linkedGoalId) {
          goals = goals.map((g) =>
            g.id === task.linkedGoalId
              ? { ...g, currentSaved: g.currentSaved + (task.rewardAmount || 0) }
              : g
          );
        }
        showToast(`Completed! +${formatBDT(task.rewardAmount)} reward added`);
      }

      return {
        ...prev,
        profile: { ...prev.profile, totalRewardsClaimed: totalRewards },
        goals,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                completed: nowDone,
                completedAt: nowDone ? new Date().toISOString() : undefined,
                rewardClaimed,
              }
            : t
        ),
      };
    });
  };

  const handleClaimMilestone = (id: string) => {
    commitState((prev) => {
      const ms = prev.rewardMilestones.find((m) => m.id === id);
      if (!ms) return prev;
      const todayKey = todayStr();
      const goals =
        ms.rewardType === 'savings_deposit' && ms.linkedGoalId
          ? prev.goals.map((g) =>
              g.id === ms.linkedGoalId ? { ...g, currentSaved: g.currentSaved + ms.rewardAmount } : g
            )
          : prev.goals;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          totalRewardsClaimed: prev.profile.totalRewardsClaimed + ms.rewardAmount,
          bonusBudgetUnlocked:
            ms.rewardType === 'budget_unlock'
              ? prev.profile.bonusBudgetUnlocked + ms.rewardAmount
              : prev.profile.bonusBudgetUnlocked,
        },
        goals,
        rewardMilestones: prev.rewardMilestones.map((m) =>
          m.id === id ? { ...m, lastClaimedDate: todayKey, timesClaimed: m.timesClaimed + 1 } : m
        ),
      };
    });
    showToast('Milestone reward claimed!');
  };

  const handleMarkBillPaid = (bill: RecurringBill) => {
    commitState((prev) => {
      const tx: Transaction = {
        id: createId('tx'),
        type: 'expense',
        outflowStyle: 'bills',
        amount: bill.amount,
        category: bill.category,
        accountId: bill.accountId || prev.accounts[0]?.id || '',
        note: `Recurring bill: ${bill.name}`,
        date: todayStr(),
        linkedBillId: bill.id,
        createdAt: new Date().toISOString(),
      };
      const updatedBills = prev.bills.map((b) =>
        b.id === bill.id ? { ...b, nextDueDate: nextCadenceDate(b.nextDueDate, b.cadence) } : b
      );
      return {
        ...prev,
        transactions: [tx, ...prev.transactions],
        bills: updatedBills,
      };
    });
    showToast(`Paid ${bill.name} · Next due date advanced`);
  };

  const handleExportActiveCsv = () => {
    if (!state) return;
    downloadCsv(
      `dunia-ledger-${todayStr()}.csv`,
      ['Date', 'Type', 'Outflow Style', 'Category', 'Amount (BDT)', 'Note'],
      state.transactions.map((tx) => [
        tx.date,
        tx.type,
        tx.outflowStyle ? OUTFLOW_STYLE_META[tx.outflowStyle].label : '',
        tx.category,
        tx.amount,
        tx.note,
      ])
    );
    showToast('Exported CSV');
  };

  // Auth Loading Gate
  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-ink-muted">
        Checking Google Drive session...
      </div>
    );
  }

  // Signed-Out Gate
  if (needsAuth) {
    return (
      <SignedOutScreen onSignIn={handleLogin} isSigningIn={isLoggingIn} notice={authNotice} />
    );
  }

  // Loading Drive File Gate
  if (isLoadingDrive || !state) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
        <p className="font-serif text-2xl font-semibold text-ink">Dunia</p>
        <p className="mt-2 text-sm text-ink-muted">
          {driveError || 'Loading your ledger from Google Drive...'}
        </p>
        {driveError && (
          <button
            type="button"
            onClick={() => token && loadFromDrive(token, user?.displayName || 'My Ledger')}
            className="mt-4 rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((i) => i.id === activeView) || NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar (240px on desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-ledger bg-sheet transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-ledger px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="Dunia logo"
              className="h-8 w-8 shrink-0 object-contain"
            />
            <span className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Dunia
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded p-1 text-ink-muted lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm whitespace-nowrap ${
                  active
                    ? 'bg-ledger-green-soft font-medium text-ledger-green'
                    : 'text-ink-muted hover:bg-paper hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-ledger px-5 py-3.5 text-xs text-ink-muted">
          <p className="truncate font-medium text-ink">{user?.displayName || state.profile.displayName}</p>
          <p className="truncate text-[11px]">
            {isSyncing ? 'Syncing Drive...' : driveError ? 'Sync issue' : 'Synced to Google Drive'}
          </p>
          <PWAInstallButton />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Single-Line Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-ledger bg-paper/95 px-4 py-3 backdrop-blur-xs lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded p-1.5 text-ink lg:hidden hover:bg-sheet"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-serif text-xl font-semibold text-ink whitespace-nowrap">
              {activeNav.label}
            </h1>
            <span className="hidden text-xs text-ink-muted sm:inline whitespace-nowrap">
              · {formatFullDate(now)}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportActiveCsv}
              className="hidden sm:flex items-center gap-1.5 rounded-md border border-ledger bg-sheet px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickAddTab('transaction');
                setQuickAddOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Quick Add
            </button>
          </div>
        </header>

        {/* Silent Visual Prayer Alert Banner (zero sound) */}
        {nextPrayer.activeAlertPrayer && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ledger-green/30 bg-ledger-green-soft px-4 py-2.5 text-xs lg:px-8">
            <span className="font-medium text-ledger-green">
              {nextPrayer.activeAlertPrayer.isNow
                ? `Time for ${nextPrayer.activeAlertPrayer.label} (${formatTime12h(nextPrayer.activeAlertPrayer.timeHHMM)})`
                : `${nextPrayer.activeAlertPrayer.label} approaching at ${formatTime12h(nextPrayer.activeAlertPrayer.timeHHMM)}`}
            </span>
            <div className="flex items-center gap-1.5">
              {(['masjid', 'home', 'late', 'qaza'] as PrayerStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleUpdatePrayer(today, nextPrayer.activeAlertPrayer!.name, st)}
                  className="rounded border border-ledger-green/40 bg-sheet px-2.5 py-1 text-xs font-medium capitalize text-ink hover:bg-ledger-green hover:text-white"
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 10-Minute Mosque Jamat Visual Alert Banner */}
        {upcomingJamatAlerts.length > 0 && (
          <div className="border-b border-ledger-amber/35 bg-ledger-amber-soft px-4 py-2.5 text-xs lg:px-8 space-y-1.5">
            {upcomingJamatAlerts.map((alert) => (
              <div key={alert.key} className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-medium text-ledger-amber">
                  <Bell className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {alert.isNow
                      ? `${alert.label} Jamat is starting now (${formatTime12h(alert.jamatHHMM)})`
                      : `${alert.label} Jamat at ${formatTime12h(alert.jamatHHMM)} · in ${alert.countdownStr}`}
                  </span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      handleUpdatePrayer(today, alert.key, 'masjid');
                      setDismissedJamatKeys((prev) => [...prev, `${today}_${alert.key}`]);
                    }}
                    className="rounded bg-ledger-green px-2.5 py-0.5 text-[11px] font-medium text-white hover:opacity-90"
                  >
                    Mark Masjid
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDismissedJamatKeys((prev) => [...prev, `${today}_${alert.key}`])
                    }
                    className="rounded border border-ledger-amber/40 bg-sheet px-2 py-0.5 text-[11px] text-ink-muted hover:text-ink"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Due Task Custom Reminder Banners */}
        {dueReminders.length > 0 && (
          <div className="border-b border-ledger-amber/30 bg-ledger-amber-soft px-4 py-2 text-xs lg:px-8 space-y-1.5">
            {dueReminders.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-medium text-ledger-amber">
                  <Bell className="h-3.5 w-3.5 shrink-0" />
                  Reminder: {t.title}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleTask(t.id)}
                    className="rounded bg-ledger-green px-2 py-0.5 text-[11px] font-medium text-white"
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitState((prev) => ({
                        ...prev,
                        tasks: prev.tasks.map((x) =>
                          x.id === t.id
                            ? { ...x, snoozedUntil: new Date(Date.now() + 15 * 60000).toISOString() }
                            : x
                        ),
                      }))
                    }
                    className="rounded border border-ledger-amber/40 bg-sheet px-2 py-0.5 text-[11px] text-ink"
                  >
                    Snooze 15m
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitState((prev) => ({
                        ...prev,
                        tasks: prev.tasks.map((x) =>
                          x.id === t.id ? { ...x, reminderDismissedDate: today } : x
                        ),
                      }))
                    }
                    className="rounded border border-ledger bg-sheet px-2 py-0.5 text-[11px] text-ink-muted"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {driveError && (
          <div className="flex items-center justify-between gap-3 border-b border-ledger-crimson/30 bg-ledger-crimson-soft px-4 py-2 text-xs text-ledger-crimson lg:px-8">
            <span>{driveError}</span>
            <button
              type="button"
              onClick={() => state && persistNow(state, 'Synced to Google Drive')}
              className="font-medium underline"
            >
              Retry Sync
            </button>
          </div>
        )}

        {/* Active View Viewport */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 lg:p-8">
          {activeView === 'overview' && (
            <OverviewView
              state={state}
              nextPrayer={nextPrayer}
              prayerTimes={prayerTimes}
              now={now}
              onNavigate={setActiveView}
              onUpdatePrayer={handleUpdatePrayer}
              onUpdateJamatTimes={(jamatTimes) => {
                commitState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, jamatTimes },
                }));
                showToast('Saved mosque Jamat times');
              }}
              onChangeCity={(city) => {
                commitState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, city },
                }));
                showToast(`Location updated to ${city}`);
              }}
              onUpdateMuhasabah={handleUpdateMuhasabah}
              onLoadSampleData={() => {
                setConfirmState({
                  open: true,
                  title: 'Load sample data?',
                  description:
                    'This populates Dunia with realistic BDT sample accounts, Cost vs. Income entries, prayers, Muhasabah logs, tasks, and Hifz records inside your Google Drive ledger file.',
                  confirmLabel: 'Load Sample Data',
                  onConfirm: () => {
                    const sample = createSampleState(user?.displayName || 'My Ledger');
                    setState(sample);
                    persistNow(sample, 'Sample data saved to Drive');
                    setConfirmState((s) => ({ ...s, open: false }));
                  },
                });
              }}
              onClaimMilestone={handleClaimMilestone}
              onOpenQuickAdd={(tab) => {
                setQuickAddTab(tab);
                setQuickAddOpen(true);
              }}
            />
          )}

          {activeView === 'accounts' && (
            <AccountsView
              state={state}
              onSaveAccount={handleSaveAccount}
              onRequestDeleteAccount={handleRequestDeleteAccount}
              onAddTransaction={handleAddTransaction}
              onRequestDeleteTransaction={handleRequestDeleteTransaction}
              onNavigateBudgets={() => setActiveView('budgets')}
            />
          )}

          {activeView === 'budgets' && (
            <BudgetsView
              state={state}
              onSaveBudget={(b: Budget) => {
                commitState((prev) => ({
                  ...prev,
                  budgets: [b, ...prev.budgets.filter((x) => x.id !== b.id)],
                }));
                showToast(`Saved ${b.category} budget`);
              }}
              onDeleteBudget={(id) => {
                commitState((prev) => ({
                  ...prev,
                  budgets: prev.budgets.filter((x) => x.id !== id),
                }));
                showToast('Budget removed');
              }}
              onSaveSourceOfFund={(src: SourceOfFund) => {
                commitState((prev) => {
                  const list = prev.sourcesOfFund || [];
                  const exists = list.some((s) => s.id === src.id);
                  return {
                    ...prev,
                    sourcesOfFund: exists
                      ? list.map((s) => (s.id === src.id ? src : s))
                      : [...list, src],
                  };
                });
                showToast(`Saved source: ${src.name}`);
              }}
              onDeleteSourceOfFund={(id) => {
                commitState((prev) => ({
                  ...prev,
                  sourcesOfFund: (prev.sourcesOfFund || []).filter((s) => s.id !== id),
                }));
                showToast('Source of fund removed');
              }}
            />
          )}

          {activeView === 'islamic' && (
            <IslamicView
              state={state}
              prayerTimes={prayerTimes}
              nextPrayer={nextPrayer}
              onUpdatePrayer={handleUpdatePrayer}
              onUpdatePrayerLog={handleUpdatePrayerLog}
              onUpdateMuhasabah={handleUpdateMuhasabah}
              onLogSadakaExpense={handleLogSadakaExpense}
              onUpdateProfile={(patch) =>
                commitState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }))
              }
              onAddQuranLog={(log: QuranLog) => {
                commitState((prev) => ({ ...prev, quranLogs: [log, ...prev.quranLogs] }));
                showToast(`Logged ${log.minutes} min Quran reading`);
              }}
              onDeleteQuranLog={(id) =>
                commitState((prev) => ({
                  ...prev,
                  quranLogs: prev.quranLogs.filter((q) => q.id !== id),
                }))
              }
              onSaveHifz={(entry: HifzEntry) => {
                commitState((prev) => {
                  const exists = prev.hifzEntries.some((h) => h.id === entry.id);
                  return {
                    ...prev,
                    hifzEntries: exists
                      ? prev.hifzEntries.map((h) => (h.id === entry.id ? entry : h))
                      : [entry, ...prev.hifzEntries],
                  };
                });
                showToast(`Updated Hifz: ${entry.surahName}`);
              }}
              onDeleteHifz={(id) =>
                commitState((prev) => ({
                  ...prev,
                  hifzEntries: prev.hifzEntries.filter((h) => h.id !== id),
                }))
              }
              onAddHabit={(habit: CustomHabit) =>
                commitState((prev) => ({ ...prev, customHabits: [...prev.customHabits, habit] }))
              }
              onDeleteHabit={(id) =>
                commitState((prev) => ({
                  ...prev,
                  customHabits: prev.customHabits.filter((h) => h.id !== id),
                }))
              }
              onToggleHabitLog={(habitId, date) => {
                const key = `${habitId}_${date}`;
                commitState((prev) => {
                  const cur = Boolean(prev.habitLogs[key]?.done);
                  return {
                    ...prev,
                    habitLogs: {
                      ...prev.habitLogs,
                      [key]: { id: key, habitId, date, done: !cur },
                    },
                  };
                });
              }}
              onSaveZakatCycle={handleSaveZakatCycle}
              onRecordZakatPayment={handleRecordZakatPayment}
              onRequestDeleteZakatPayment={handleRequestDeleteZakatPayment}
              onNavigateAccounts={() => setActiveView('accounts')}
            />
          )}

          {activeView === 'tasks' && (
            <TasksRewardsView
              state={state}
              onSaveTask={(task: TaskItem) => {
                commitState((prev) => {
                  const exists = prev.tasks.some((t) => t.id === task.id);
                  return {
                    ...prev,
                    tasks: exists
                      ? prev.tasks.map((t) => (t.id === task.id ? task : t))
                      : [task, ...prev.tasks],
                  };
                });
                showToast('Task saved');
              }}
              onToggleTask={handleToggleTask}
              onDeleteTask={(id) =>
                commitState((prev) => ({
                  ...prev,
                  tasks: prev.tasks.filter((t) => t.id !== id),
                }))
              }
              onSaveFocusSession={(session: FocusSession) => {
                commitState((prev) => ({
                  ...prev,
                  focusSessions: [session, ...prev.focusSessions],
                  tasks: session.taskId
                    ? prev.tasks.map((t) =>
                        t.id === session.taskId
                          ? { ...t, focusedMinutes: t.focusedMinutes + session.durationMinutes }
                          : t
                      )
                    : prev.tasks,
                }));
                showToast(`Logged ${session.durationMinutes}m focus session`);
              }}
              onClaimMilestone={handleClaimMilestone}
              onSaveMilestone={(ms: RewardMilestone) => {
                commitState((prev) => ({
                  ...prev,
                  rewardMilestones: [...prev.rewardMilestones, ms],
                }));
                showToast('Reward rule added');
              }}
              onDeleteMilestone={(id) =>
                commitState((prev) => ({
                  ...prev,
                  rewardMilestones: prev.rewardMilestones.filter((m) => m.id !== id),
                }))
              }
            />
          )}

          {activeView === 'bills' && (
            <BillsView
              state={state}
              onSaveBill={(b: RecurringBill) => {
                commitState((prev) => ({ ...prev, bills: [...prev.bills, b] }));
                showToast(`Added bill: ${b.name}`);
              }}
              onMarkBillPaid={handleMarkBillPaid}
              onDeleteBill={(id) =>
                commitState((prev) => ({ ...prev, bills: prev.bills.filter((b) => b.id !== id) }))
              }
            />
          )}

          {activeView === 'goals' && (
            <GoalsView
              state={state}
              onSaveGoal={(g: SavingsGoal) => {
                commitState((prev) => ({ ...prev, goals: [...prev.goals, g] }));
                showToast(`Added goal: ${g.name}`);
              }}
              onContributeGoal={(goalId, amount) => {
                commitState((prev) => ({
                  ...prev,
                  goals: prev.goals.map((g) =>
                    g.id === goalId ? { ...g, currentSaved: g.currentSaved + amount } : g
                  ),
                }));
                showToast(`Added ${formatBDT(amount)} to goal`);
              }}
              onDeleteGoal={(id) =>
                commitState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }))
              }
            />
          )}

          {activeView === 'challenges' && (
            <ChallengesView
              state={state}
              onToggleNoSpend={(date) => {
                commitState((prev) => {
                  const cur = Boolean(prev.noSpendLogs[date]?.isNoSpend);
                  return {
                    ...prev,
                    noSpendLogs: {
                      ...prev.noSpendLogs,
                      [date]: {
                        date,
                        isNoSpend: !cur,
                        estimatedSaved: !cur ? prev.profile.dailyDiscretionaryBaseline : 0,
                      },
                    },
                  };
                });
              }}
              onUpdateMuhasabah={handleUpdateMuhasabah}
            />
          )}

          {activeView === 'opportunity' && (
            <OpportunityView
              state={state}
              onSaveOpportunityItem={(item: OpportunityScenarioItem) => {
                commitState((prev) => ({
                  ...prev,
                  opportunityItems: [...prev.opportunityItems, item],
                }));
                showToast(`Added ${item.label}`);
              }}
              onToggleOpportunityItem={(id) =>
                commitState((prev) => ({
                  ...prev,
                  opportunityItems: prev.opportunityItems.map((i) =>
                    i.id === id ? { ...i, active: !i.active } : i
                  ),
                }))
              }
              onDeleteOpportunityItem={(id) =>
                commitState((prev) => ({
                  ...prev,
                  opportunityItems: prev.opportunityItems.filter((i) => i.id !== id),
                }))
              }
              onCommitDecision={(dec: OpportunityDecision, depositToGoal) => {
                commitState((prev) => ({
                  ...prev,
                  opportunityDecisions: [dec, ...prev.opportunityDecisions],
                  goals:
                    depositToGoal && dec.linkedGoalId
                      ? prev.goals.map((g) =>
                          g.id === dec.linkedGoalId
                            ? { ...g, currentSaved: g.currentSaved + dec.cost }
                            : g
                        )
                      : prev.goals,
                }));
                showToast(
                  dec.decision === 'skipped'
                    ? `Skipped & saved ${formatBDT(dec.cost)}`
                    : `Logged purchase ${formatBDT(dec.cost)}`
                );
              }}
            />
          )}

          {activeView === 'analytics' && <AnalyticsView state={state} />}

          {activeView === 'settings' && (
            <SettingsView
              state={state}
              userEmail={user?.email || null}
              driveFileId={driveFileId}
              lastSyncedAt={lastSyncedAt}
              isSyncing={isSyncing}
              onUpdateProfile={(patch) =>
                commitState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }))
              }
              onSyncNow={() => state && persistNow(state, 'Synced to Google Drive')}
              onReloadFromDrive={() =>
                token && loadFromDrive(token, user?.displayName || 'My Ledger')
              }
              onRequestImportState={(imported) => {
                setConfirmState({
                  open: true,
                  title: 'Overwrite Google Drive ledger with backup?',
                  description:
                    'Importing this JSON file will replace all current data in your Google Drive file dunia-ledger-data.json.',
                  confirmLabel: 'Import & Overwrite',
                  danger: true,
                  onConfirm: () => {
                    const migrated = migrateStateToV2(imported);
                    setState(migrated);
                    persistNow(migrated, 'Backup imported to Google Drive');
                    setConfirmState((s) => ({ ...s, open: false }));
                  },
                });
              }}
              onRequestLoadSample={() => {
                setConfirmState({
                  open: true,
                  title: 'Replace ledger with sample data?',
                  description:
                    'This overwrites your current Google Drive ledger file with sample BDT accounts, prayers, Muhasabah logs, tasks, and charts.',
                  confirmLabel: 'Load Sample Data',
                  danger: true,
                  onConfirm: () => {
                    const sample = createSampleState(user?.displayName || 'My Ledger');
                    setState(sample);
                    persistNow(sample, 'Sample data saved to Drive');
                    setConfirmState((s) => ({ ...s, open: false }));
                  },
                });
              }}
              onRequestResetDrive={() => {
                setConfirmState({
                  open: true,
                  title: 'Delete Drive file and start fresh?',
                  description:
                    'This permanently deletes dunia-ledger-data.json from your Google Drive and creates a brand-new empty ledger file.',
                  confirmLabel: 'Delete & Reset',
                  danger: true,
                  onConfirm: async () => {
                    setConfirmState((s) => ({ ...s, open: false }));
                    if (token && driveFileId) {
                      try {
                        await deleteLedgerFromDrive(token, driveFileId);
                      } catch {
                        // ignore if already removed
                      }
                    }
                    const fresh = createEmptyState(user?.displayName || 'My Ledger');
                    if (token) {
                      const created = await createLedgerOnDrive(token, fresh);
                      setDriveFileId(created.id);
                      setLastSyncedAt(created.modifiedTime || new Date().toISOString());
                    }
                    setState(fresh);
                    showToast('Google Drive ledger reset');
                  },
                });
              }}
              onSignOut={async () => {
                await logout();
                setNeedsAuth(true);
                setToken(null);
                setUser(null);
                setState(null);
              }}
            />
          )}
        </main>
      </div>

      {/* Quick Add Slide-Over */}
      <QuickAddDrawer
        open={quickAddOpen}
        initialTab={quickAddTab}
        state={state}
        onClose={() => setQuickAddOpen(false)}
        onAddTransaction={handleAddTransaction}
        onAddTask={(task) => {
          commitState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
          showToast('Task added');
        }}
        onAddAccount={handleSaveAccount}
        onAddQuranLog={(log) => {
          commitState((prev) => ({ ...prev, quranLogs: [log, ...prev.quranLogs] }));
          showToast(`Logged ${log.minutes} min Quran reading`);
        }}
        onNavigateBudgets={() => setActiveView('budgets')}
      />

      {/* Explicit Confirmation Modal for Destructive / Mutating Drive Actions */}
      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-md border border-ledger-green/30 bg-ink px-4 py-2.5 text-xs font-medium text-sheet">
          {toast}
        </div>
      )}
    </div>
  );
}
