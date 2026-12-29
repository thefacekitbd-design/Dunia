export type AccountClass =
  | 'income'
  | 'saving'
  | 'current_asset'
  | 'fixed_asset'
  | 'loan_given'
  | 'loan_from';

export type OutflowStyle =
  | 'essential'
  | 'bills'
  | 'food_transport'
  | 'discretionary'
  | 'sadaka'
  | 'loan_given'
  | 'savings_transfer';

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type PrayerStatus = 'pending' | 'masjid' | 'home' | 'late' | 'qaza';

export type HifzStatus = 'learning' | 'memorized' | 'needs_review';

export type TaskPriority = 'high' | 'medium' | 'low';

export type ReminderRepeat = 'none' | 'daily' | 'weekdays';

export type RewardTriggerType =
  | 'task_count'
  | 'daily_streak'
  | 'focus_minutes'
  | 'masjid_streak'
  | 'zero_bad_deed_streak'
  | 'no_spend_streak';

export type RewardType = 'savings_deposit' | 'budget_unlock';

export type ActiveView =
  | 'overview'
  | 'accounts'
  | 'budgets'
  | 'tasks'
  | 'islamic'
  | 'bills'
  | 'goals'
  | 'challenges'
  | 'opportunity'
  | 'analytics'
  | 'settings';

export type BangladeshCity =
  | 'Dhaka'
  | 'Chattogram'
  | 'Sylhet'
  | 'Rajshahi'
  | 'Khulna'
  | 'Barishal'
  | 'Rangpur'
  | 'Mymensingh';

export interface PrayerOverrides {
  fajr?: string;
  dhuhr?: string;
  asr?: string;
  maghrib?: string;
  isha?: string;
}

export interface UserProfile {
  displayName: string;
  currency: 'BDT';
  monthlyIncome: number;
  weeklyWorkHours: number;
  defaultReturnRate: number; // % per year
  monthlyNoSpendTarget: number;
  dailyDiscretionaryBaseline: number;
  dailyWaterTarget: number;
  cautionThreshold: number; // % e.g. 80
  criticalThreshold: number; // % e.g. 100
  city: BangladeshCity;
  prayerOverrides: PrayerOverrides;
  jamatTimes?: PrayerOverrides; // Mosque Jamat times (HH:mm) for 10-min pre-alert
  prayerLeadMinutes: number; // visual alert before prayer
  dailyQuranMinutesTarget: number;
  dailyHifzVersesTarget: number;
  browserNotificationsEnabled: boolean;
  bonusBudgetUnlocked: number;
  totalRewardsClaimed: number;
}

export interface Account {
  id: string;
  name: string;
  accountClass: AccountClass;
  channel: string; // e.g., Bank, bKash, Nagad, Cash, Land, Person
  balance: number; // Current balance / value / remaining loan amount
  originalPrincipal?: number; // For loans
  counterparty?: string; // For loans given/from
  purchaseValue?: number; // For fixed assets
  isZakatGold?: boolean; // Fixed assets included as Zakat-eligible gold
  dueDate?: string; // YYYY-MM-DD (optional)
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  type: 'expense' | 'income' | 'transfer' | 'loan_repayment';
  outflowStyle?: OutflowStyle;
  amount: number;
  category: string;
  accountId: string;
  destinationAccountId?: string;
  note: string;
  date: string; // YYYY-MM-DD
  linkedBillId?: string;
  linkedGoalId?: string;
  linkedTaskId?: string;
  linkedRewardId?: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  month: string; // YYYY-MM
  category: string;
  limit: number;
  cautionThreshold: number; // %
  isMinimumGoal?: boolean; // True for Sadaka & Charity — red & alerted until reached, green once met/exceeded
}

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  dueDate: string; // YYYY-MM-DD
  reminderAt?: string; // ISO local datetime YYYY-MM-DDTHH:mm
  reminderLeadMinutes: number; // 0, 15, 60
  reminderRepeat: ReminderRepeat;
  snoozedUntil?: string; // ISO string
  reminderDismissedDate?: string; // YYYY-MM-DD
  priority: TaskPriority;
  completed: boolean;
  completedAt?: string;
  focusedMinutes: number;
  rewardAmount?: number;
  linkedGoalId?: string;
  linkedBudgetCategory?: string;
  rewardClaimed?: boolean;
  createdAt: string;
}

export interface RewardMilestone {
  id: string;
  title: string;
  triggerType: RewardTriggerType;
  threshold: number;
  rewardType: RewardType;
  rewardAmount: number;
  linkedGoalId?: string;
  linkedBudgetCategory?: string;
  lastClaimedDate?: string;
  timesClaimed: number;
}

export interface PrayerLog {
  date: string; // YYYY-MM-DD
  fajr: PrayerStatus;
  dhuhr: PrayerStatus;
  asr: PrayerStatus;
  maghrib: PrayerStatus;
  isha: PrayerStatus;
  note?: string;
}

export interface MuhasabahLog {
  date: string; // YYYY-MM-DD
  goodDeedDone: boolean;
  goodDeedsCount?: number;
  goodDeedNote: string;
  sadakaDone: boolean;
  sadakaAmount: number;
  sadakaLoggedTxId?: string;
  waterGlasses: number;
  waterDone: boolean;
  noLieDone: boolean;
  noShoutDone: boolean;
  badDeedsCount: number;
  reflectionNote?: string;
}

export interface CustomHabit {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface HabitLog {
  id: string; // `${habitId}_${date}`
  habitId: string;
  date: string; // YYYY-MM-DD
  done: boolean;
}

export interface QuranLog {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  note: string;
  source: 'timer' | 'manual';
  createdAt: string;
}

export interface HifzEntry {
  id: string;
  surahName: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  verseCount: number;
  status: HifzStatus;
  lastReviewedDate: string; // YYYY-MM-DD
  notes?: string;
}

export interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  category: string;
  accountId: string;
  cadence: 'monthly' | 'quarterly' | 'yearly';
  nextDueDate: string; // YYYY-MM-DD
  reminderLeadDays: number;
  active: boolean;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentSaved: number;
  monthlyContribution: number;
  targetDate: string; // YYYY-MM-DD
  linkedAccountId?: string;
  notes?: string;
}

export interface NoSpendLog {
  date: string; // YYYY-MM-DD
  isNoSpend: boolean;
  estimatedSaved: number;
  note?: string;
}

export interface OpportunityScenarioItem {
  id: string;
  label: string;
  unitCost: number;
  frequency: 'daily' | 'weekdays' | 'weekly';
  active: boolean;
}

export interface OpportunityDecision {
  id: string;
  itemLabel: string;
  cost: number;
  mode: 'daily_habit' | 'one_off';
  workHours: number;
  projected5Y: number;
  projected10Y: number;
  decision: 'skipped' | 'purchased';
  date: string; // YYYY-MM-DD
  linkedGoalId?: string;
}

export interface FocusSession {
  id: string;
  taskId?: string;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
  mode: 'pomodoro' | 'deep' | 'custom';
  createdAt: string;
}

export type ZakatGoldUnit = 'vori' | 'gram';

export type ZakatPaymentCategory =
  | 'poor_miskeen'
  | 'relatives'
  | 'orphanage_madrasah'
  | 'mosque_charity'
  | 'medical'
  | 'other';

export interface ZakatLiability {
  id: string;
  label: string;
  amount: number;
}

export interface ZakatBreakdownSnapshot {
  currentAssets: number;
  savings: number;
  loansGiven: number;
  taggedGoldAssets: number;
  manualGoldValue: number;
  grossAssets: number;
  loansFromOthers: number;
  extraLiabilitiesTotal: number;
  totalDeductions: number;
  zakatEligibleBase: number;
  zakatDue: number;
}

export interface ZakatPayment {
  id: string;
  date: string; // YYYY-MM-DD
  recipient: string;
  category: ZakatPaymentCategory;
  amount: number;
  note?: string;
  linkedAccountId?: string;
  linkedTxId?: string;
}

export interface ZakatCycle {
  id: string;
  label: string; // e.g., "Ramadan 1447 → Ramadan 1448"
  hijriYear: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  goldWeight: number;
  goldUnit: ZakatGoldUnit;
  goldRatePerUnit: number; // BDT per vori or per gram
  extraLiabilities: ZakatLiability[];
  isLocked: boolean;
  lockedAt?: string;
  lockedBreakdown?: ZakatBreakdownSnapshot;
  payments: ZakatPayment[];
}

export interface DuniaState {
  version: number;
  updatedAt: string;
  profile: UserProfile;
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  tasks: TaskItem[];
  rewardMilestones: RewardMilestone[];
  prayerLogs: Record<string, PrayerLog>;
  muhasabahLogs: Record<string, MuhasabahLog>;
  customHabits: CustomHabit[];
  habitLogs: Record<string, HabitLog>;
  quranLogs: QuranLog[];
  hifzEntries: HifzEntry[];
  bills: RecurringBill[];
  goals: SavingsGoal[];
  noSpendLogs: Record<string, NoSpendLog>;
  opportunityItems: OpportunityScenarioItem[];
  opportunityDecisions: OpportunityDecision[];
  focusSessions: FocusSession[];
  zakatCycles?: ZakatCycle[];
}
