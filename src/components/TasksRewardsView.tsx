import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  Clock,
  List,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { TaskCalendarView } from './TaskCalendarView';
import type {
  DuniaState,
  FocusSession,
  ReminderRepeat,
  RewardMilestone,
  RewardTriggerType,
  RewardType,
  TaskItem,
  TaskPriority,
} from '../types/dunia';
import {
  computeStreaks,
  createId,
  formatBDT,
  formatShortDate,
  getMilestoneProgress,
  todayStr,
} from '../lib/calculations';

interface TasksRewardsViewProps {
  state: DuniaState;
  onSaveTask: (task: TaskItem) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onSaveFocusSession: (session: FocusSession) => void;
  onClaimMilestone: (id: string) => void;
  onSaveMilestone: (milestone: RewardMilestone) => void;
  onDeleteMilestone: (id: string) => void;
}

const TRIGGER_LABELS: Record<RewardTriggerType, string> = {
  task_count: 'Tasks completed today',
  daily_streak: 'Daily task streak (days)',
  focus_minutes: 'Focus minutes (7 days)',
  masjid_streak: 'Masjid prayer streak (days)',
  zero_bad_deed_streak: 'Zero bad deeds streak (days)',
  no_spend_streak: 'No-spend day streak (days)',
};

export const TasksRewardsView: React.FC<TasksRewardsViewProps> = ({
  state,
  onSaveTask,
  onToggleTask,
  onDeleteTask,
  onSaveFocusSession,
  onClaimMilestone,
  onSaveMilestone,
  onDeleteMilestone,
}) => {
  const today = todayStr();
  const streaks = useMemo(() => computeStreaks(state), [state]);

  // View mode: List vs Google Calendar-style view
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('calendar');

  // Task Create/Edit Modal
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [reminderAt, setReminderAt] = useState('');
  const [reminderLead, setReminderLead] = useState('15');
  const [reminderRepeat, setReminderRepeat] = useState<ReminderRepeat>('none');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [completed, setCompleted] = useState(false);
  const [rewardAmount, setRewardAmount] = useState('');
  const [linkedGoalId, setLinkedGoalId] = useState(state.goals[0]?.id || '');

  // Milestone form
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [msTitle, setMsTitle] = useState('');
  const [msTrigger, setMsTrigger] = useState<RewardTriggerType>('task_count');
  const [msThreshold, setMsThreshold] = useState('5');
  const [msRewardType, setMsRewardType] = useState<RewardType>('savings_deposit');
  const [msAmount, setMsAmount] = useState('200');

  // Focus timer (pure local state, writes once on save)
  const [focusMode, setFocusMode] = useState<'pomodoro' | 'deep' | 'custom'>('pomodoro');
  const [focusTargetMin, setFocusTargetMin] = useState(25);
  const [focusRemainingSec, setFocusRemainingSec] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusTaskId, setFocusTaskId] = useState('');

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusRemainingSec((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          onSaveFocusSession({
            id: createId('fs'),
            taskId: focusTaskId || undefined,
            durationMinutes: focusTargetMin,
            date: todayStr(),
            mode: focusMode,
            createdAt: new Date().toISOString(),
          });
          return focusTargetMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, focusTargetMin, focusTaskId, focusMode, onSaveFocusSession]);

  const setPresetMode = (mode: 'pomodoro' | 'deep' | 'custom', mins: number) => {
    setFocusRunning(false);
    setFocusMode(mode);
    setFocusTargetMin(mins);
    setFocusRemainingSec(mins * 60);
  };

  const openCreateTaskModal = (presetDate?: string) => {
    setEditingTask(null);
    setTitle('');
    setDueDate(presetDate || today);
    setReminderAt('');
    setReminderLead('15');
    setReminderRepeat('none');
    setPriority('medium');
    setCompleted(false);
    setRewardAmount('');
    setLinkedGoalId(state.goals[0]?.id || '');
    setShowTaskModal(true);
  };

  const openEditTaskModal = (t: TaskItem) => {
    setEditingTask(t);
    setTitle(t.title);
    setDueDate(t.dueDate || today);
    setReminderAt(t.reminderAt || '');
    setReminderLead(String(t.reminderLeadMinutes ?? 15));
    setReminderRepeat(t.reminderRepeat || 'none');
    setPriority(t.priority);
    setCompleted(t.completed);
    setRewardAmount(t.rewardAmount ? String(t.rewardAmount) : '');
    setLinkedGoalId(t.linkedGoalId || '');
    setShowTaskModal(true);
  };

  const closeTaskModal = () => {
    setShowTaskModal(false);
    setEditingTask(null);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSaveTask({
      id: editingTask ? editingTask.id : createId('tsk'),
      title: title.trim(),
      dueDate: dueDate || today,
      reminderAt: reminderAt || undefined,
      reminderLeadMinutes: Number(reminderLead) || 0,
      reminderRepeat,
      priority,
      completed: editingTask ? completed : false,
      focusedMinutes: editingTask ? editingTask.focusedMinutes : 0,
      rewardAmount: rewardAmount ? Math.max(0, Number(rewardAmount)) : undefined,
      linkedGoalId: linkedGoalId || undefined,
      snoozedUntil:
        editingTask && editingTask.reminderAt === (reminderAt || undefined)
          ? editingTask.snoozedUntil
          : undefined,
      createdAt: editingTask ? editingTask.createdAt : new Date().toISOString(),
    });
    closeTaskModal();
  };

  const handleSaveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) return;
    onSaveMilestone({
      id: createId('rm'),
      title: msTitle.trim(),
      triggerType: msTrigger,
      threshold: Math.max(1, Number(msThreshold) || 1),
      rewardType: msRewardType,
      rewardAmount: Math.max(1, Number(msAmount) || 100),
      linkedGoalId: msRewardType === 'savings_deposit' ? state.goals[0]?.id : undefined,
      timesClaimed: 0,
    });
    setMsTitle('');
    setShowMilestoneForm(false);
  };

  const groups = useMemo(() => {
    const overdue = state.tasks.filter((t) => !t.completed && t.dueDate < today);
    const dueToday = state.tasks.filter((t) => t.dueDate === today);
    const upcoming = state.tasks.filter((t) => !t.completed && t.dueDate > today);
    const completedEarlier = state.tasks.filter((t) => t.completed && t.dueDate < today);
    return { overdue, dueToday, upcoming, completedEarlier };
  }, [state.tasks, today]);

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const renderTaskRow = (t: TaskItem) => (
    <div key={t.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onToggleTask(t.id)}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
            t.completed
              ? 'border-ledger-green bg-ledger-green text-white'
              : 'border-ledger bg-paper text-transparent hover:border-ink-muted'
          }`}
          aria-label={`Toggle ${t.title}`}
        >
          <Check className="h-3.5 w-3.5" />
        </button>
        <div className="min-w-0">
          <p className={`text-sm font-medium ${t.completed ? 'line-through text-ink-muted' : 'text-ink'}`}>
            {t.title}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
            <span className="capitalize">{t.priority}</span>
            <span>·</span>
            <span className="font-mono">{formatShortDate(t.dueDate)}</span>
            {t.reminderAt && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-mono text-ledger-amber">
                  <Bell className="h-3 w-3" />
                  {t.reminderAt.replace('T', ' ')}
                </span>
              </>
            )}
            {t.focusedMinutes > 0 && (
              <>
                <span>·</span>
                <span className="font-mono">{t.focusedMinutes}m focused</span>
              </>
            )}
            {t.rewardAmount ? (
              <>
                <span>·</span>
                <span className="font-mono text-ledger-green">
                  Reward {formatBDT(t.rewardAmount)}
                </span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {!t.completed && t.reminderAt && (
          <button
            type="button"
            onClick={() =>
              onSaveTask({
                ...t,
                snoozedUntil: new Date(Date.now() + 15 * 60000).toISOString(),
              })
            }
            className="rounded border border-ledger px-2 py-1 text-[11px] text-ink-muted hover:text-ink"
          >
            Snooze 15m
          </button>
        )}
        <button
          type="button"
          onClick={() => openEditTaskModal(t)}
          className="rounded p-1.5 text-ink-muted hover:bg-ledger-green-soft hover:text-ledger-green"
          aria-label={`Edit ${t.title}`}
          title="Edit task"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDeleteTask(t.id)}
          className="rounded p-1.5 text-ink-muted hover:bg-ledger-crimson-soft hover:text-ledger-crimson"
          aria-label={`Delete ${t.title}`}
          title="Delete task"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
          <span>Task streak: <strong className="font-mono text-ink">{streaks.taskStreak}d</strong></span>
          <span>Total rewards claimed: <strong className="font-mono text-ledger-green">{formatBDT(state.profile.totalRewardsClaimed)}</strong></span>
          <span>Budget bonus unlocked: <strong className="font-mono text-ledger-green">{formatBDT(state.profile.bonusBudgetUnlocked)}</strong></span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border border-ledger bg-sheet p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 transition-colors ${
                viewMode === 'list' ? 'bg-paper font-medium text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 transition-colors ${
                viewMode === 'calendar' ? 'bg-paper font-medium text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" /> Calendar
            </button>
          </div>
          <button
            type="button"
            onClick={() => openCreateTaskModal(today)}
            className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" /> Add Task
          </button>
        </div>
      </div>

      {/* Create / Edit Task Modal */}
      {showTaskModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
          onClick={closeTaskModal}
        >
          <form
            onSubmit={handleSaveTask}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-lg border border-ledger bg-sheet p-5 shadow-xl sm:p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-xl font-semibold text-ink">
                  {editingTask ? 'Edit Task & Reminder' : 'New Task & Custom Reminder'}
                </h3>
                <p className="text-xs text-ink-muted">
                  {editingTask
                    ? 'Update schedule, reminder time, priority, or reward pledge'
                    : 'Schedule a task to appear on your calendar and upcoming list'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeTaskModal}
                className="rounded-md p-1.5 text-ink-muted hover:bg-paper hover:text-ink"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-muted">Task Title</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Pay monthly DPS, finish proposal..."
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink focus:border-ledger-green focus:outline-none"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">Custom Reminder Time</label>
                <input
                  type="datetime-local"
                  value={reminderAt}
                  onChange={(e) => setReminderAt(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Lead Time</label>
                  <select
                    value={reminderLead}
                    onChange={(e) => setReminderLead(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-2 py-2 text-xs text-ink"
                  >
                    <option value="0">At time</option>
                    <option value="15">15m before</option>
                    <option value="60">1h before</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Repeat</label>
                  <select
                    value={reminderRepeat}
                    onChange={(e) => setReminderRepeat(e.target.value as ReminderRepeat)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-2 py-2 text-xs text-ink"
                  >
                    <option value="none">Once</option>
                    <option value="daily">Daily</option>
                    <option value="weekdays">Weekdays</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Reward Pledge (৳, optional)
                </label>
                <input
                  type="number"
                  min="0"
                  value={rewardAmount}
                  onChange={(e) => setRewardAmount(e.target.value)}
                  placeholder="e.g., 100"
                  className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ledger-green focus:outline-none"
                />
              </div>
              {state.goals.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-ink-muted">Link to Savings Goal</label>
                  <select
                    value={linkedGoalId}
                    onChange={(e) => setLinkedGoalId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
                  >
                    <option value="">None</option>
                    {state.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {editingTask && (
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setCompleted((c) => !c)}
                    className={`flex w-full items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                      completed
                        ? 'border-ledger-green bg-ledger-green-soft text-ledger-green'
                        : 'border-ledger bg-paper text-ink hover:bg-ledger/30'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {completed ? 'Marked Completed' : 'Mark Completed'}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-ledger pt-4">
              <div>
                {editingTask && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTask(editingTask.id);
                      closeTaskModal();
                    }}
                    className="flex items-center gap-1.5 rounded-md border border-ledger-crimson/35 px-3 py-2 text-xs font-medium text-ledger-crimson hover:bg-ledger-crimson-soft"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Task
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeTaskModal}
                  className="rounded-md border border-ledger px-4 py-2 text-xs text-ink hover:bg-paper"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90"
                >
                  {editingTask ? 'Update Task' : 'Save Task'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Main Content: Calendar OR List */}
      {viewMode === 'calendar' && (
        <TaskCalendarView
          tasks={state.tasks}
          onToggleTask={onToggleTask}
          onEditTask={openEditTaskModal}
          onCreateTaskOnDate={openCreateTaskModal}
        />
      )}

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {viewMode === 'list' && (
          <div className="space-y-4 lg:col-span-7">
            {groups.overdue.length > 0 && (
              <div className="rounded-lg border border-ledger-crimson/35 bg-sheet p-5">
                <h2 className="font-serif text-lg font-semibold text-ledger-crimson">
                  Overdue ({groups.overdue.length})
                </h2>
                <div className="mt-2 divide-y divide-ledger">{groups.overdue.map(renderTaskRow)}</div>
              </div>
            )}

            <div className="rounded-lg border border-ledger bg-sheet p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Today&apos;s Tasks ({groups.dueToday.filter((t) => t.completed).length}/
                {groups.dueToday.length})
              </h2>
              {groups.dueToday.length === 0 ? (
                <p className="py-6 text-sm text-ink-muted">No tasks scheduled for today yet.</p>
              ) : (
                <div className="mt-2 divide-y divide-ledger">{groups.dueToday.map(renderTaskRow)}</div>
              )}
            </div>

            {groups.upcoming.length > 0 && (
              <div className="rounded-lg border border-ledger bg-sheet p-5">
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Upcoming ({groups.upcoming.length})
                </h2>
                <div className="mt-2 divide-y divide-ledger">{groups.upcoming.map(renderTaskRow)}</div>
              </div>
            )}
          </div>
        )}

        {/* Focus Timer + Financial Reward Milestones */}
        <div
          className={
            viewMode === 'calendar'
              ? 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:col-span-12'
              : 'space-y-6 lg:col-span-5'
          }
        >
          {/* Focus Timer */}
          <div className="rounded-lg border border-ledger bg-sheet p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-ink">
                <Clock className="h-4 w-4 text-ledger-green" />
                Focus Timer
              </h2>
              <div className="flex items-center gap-1 rounded bg-paper p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPresetMode('pomodoro', 25)}
                  className={`rounded px-2 py-1 ${focusMode === 'pomodoro' ? 'bg-sheet text-ink' : 'text-ink-muted'}`}
                >
                  25m
                </button>
                <button
                  type="button"
                  onClick={() => setPresetMode('deep', 50)}
                  className={`rounded px-2 py-1 ${focusMode === 'deep' ? 'bg-sheet text-ink' : 'text-ink-muted'}`}
                >
                  50m
                </button>
                <button
                  type="button"
                  onClick={() => setPresetMode('custom', 15)}
                  className={`rounded px-2 py-1 ${focusMode === 'custom' ? 'bg-sheet text-ink' : 'text-ink-muted'}`}
                >
                  15m
                </button>
              </div>
            </div>

            <p className="mt-5 text-center font-mono text-5xl font-semibold tabular-nums text-ink">
              {formatSec(focusRemainingSec)}
            </p>

            <div className="mt-4">
              <select
                value={focusTaskId}
                onChange={(e) => setFocusTaskId(e.target.value)}
                className="w-full rounded-md border border-ledger bg-paper px-3 py-2 text-xs text-ink"
              >
                <option value="">General focus session (optional task link)</option>
                {state.tasks
                  .filter((t) => !t.completed)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </div>

            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setFocusRunning((r) => !r)}
                className="flex items-center gap-1.5 rounded-md bg-ledger-green px-4 py-2 text-xs font-medium text-white hover:opacity-90"
              >
                {focusRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {focusRunning ? 'Pause' : 'Start Focus'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const elapsedMin = Math.max(
                    1,
                    Math.round((focusTargetMin * 60 - focusRemainingSec) / 60)
                  );
                  onSaveFocusSession({
                    id: createId('fs'),
                    taskId: focusTaskId || undefined,
                    durationMinutes: elapsedMin,
                    date: today,
                    mode: focusMode,
                    createdAt: new Date().toISOString(),
                  });
                  setFocusRunning(false);
                  setFocusRemainingSec(focusTargetMin * 60);
                }}
                className="rounded-md border border-ledger bg-paper px-3 py-2 text-xs font-medium text-ink hover:bg-ledger/40"
              >
                Log Session
              </button>
              <button
                type="button"
                onClick={() => {
                  setFocusRunning(false);
                  setFocusRemainingSec(focusTargetMin * 60);
                }}
                className="rounded-md border border-ledger p-2 text-ink-muted hover:text-ink"
                aria-label="Reset focus timer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Financial Reward Milestones */}
          <div className="rounded-lg border border-ledger bg-sheet p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 font-serif text-lg font-semibold text-ink">
                  <Sparkles className="h-4 w-4 text-ledger-green" />
                  Streak → Financial Rewards
                </h2>
                <p className="text-xs text-ink-muted">
                  Tie discipline directly to savings deposits or budget bonuses
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMilestoneForm((v) => !v)}
                className="rounded border border-ledger px-2.5 py-1 text-xs text-ink hover:bg-paper whitespace-nowrap"
              >
                {showMilestoneForm ? 'Close' : '+ Rule'}
              </button>
            </div>

            {showMilestoneForm && (
              <form onSubmit={handleSaveMilestone} className="mt-3 space-y-2 rounded border border-ledger bg-paper/60 p-3">
                <input
                  type="text"
                  required
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="Rule title"
                  className="w-full rounded border border-ledger bg-sheet px-2.5 py-1.5 text-xs text-ink"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={msTrigger}
                    onChange={(e) => setMsTrigger(e.target.value as RewardTriggerType)}
                    className="rounded border border-ledger bg-sheet px-2 py-1.5 text-xs text-ink"
                  >
                    {(Object.keys(TRIGGER_LABELS) as RewardTriggerType[]).map((k) => (
                      <option key={k} value={k}>
                        {TRIGGER_LABELS[k]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={msThreshold}
                    onChange={(e) => setMsThreshold(e.target.value)}
                    placeholder="Target"
                    className="rounded border border-ledger bg-sheet px-2 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={msRewardType}
                    onChange={(e) => setMsRewardType(e.target.value as RewardType)}
                    className="rounded border border-ledger bg-sheet px-2 py-1.5 text-xs text-ink"
                  >
                    <option value="savings_deposit">Savings deposit</option>
                    <option value="budget_unlock">Budget bonus unlock</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={msAmount}
                    onChange={(e) => setMsAmount(e.target.value)}
                    placeholder="Reward ৳"
                    className="rounded border border-ledger bg-sheet px-2 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded bg-ledger-green py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  Save Reward Rule
                </button>
              </form>
            )}

            <div className="mt-4 divide-y divide-ledger">
              {state.rewardMilestones.map((m) => {
                const prog = getMilestoneProgress(m, state);
                return (
                  <div key={m.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-ink">{m.title}</p>
                        <p className="text-xs text-ink-muted">
                          {formatBDT(m.rewardAmount)} ·{' '}
                          {m.rewardType === 'savings_deposit' ? 'Savings deposit' : 'Budget unlock'}
                          {m.timesClaimed > 0 ? ` · Claimed ${m.timesClaimed}x` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {prog.isReady && (
                          <button
                            type="button"
                            onClick={() => onClaimMilestone(m.id)}
                            className="rounded bg-ledger-green px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                          >
                            Claim
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteMilestone(m.id)}
                          className="rounded p-1 text-ink-muted hover:text-ledger-crimson"
                          aria-label="Delete rule"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
                        <div
                          className="h-full rounded-full bg-ledger-green"
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                        {prog.current}/{prog.target}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
