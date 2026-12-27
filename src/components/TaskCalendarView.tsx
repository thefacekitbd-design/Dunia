import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import type { TaskItem } from '../types/dunia';
import { addDaysStr, formatBDT, formatShortDate, todayStr } from '../lib/calculations';

type CalendarMode = 'month' | 'week' | 'schedule';

interface TaskCalendarViewProps {
  tasks: TaskItem[];
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: TaskItem) => void;
  onCreateTaskOnDate: (date: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const toLocalYMD = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseYMD = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

const getReminderClock = (reminderAt?: string): string => {
  if (!reminderAt || !reminderAt.includes('T')) return '';
  const timePart = reminderAt.split('T')[1]?.slice(0, 5);
  if (!timePart) return '';
  const [hStr, mStr] = timePart.split(':');
  const h = Number(hStr);
  if (!Number.isFinite(h)) return '';
  const suffix = h >= 12 ? 'p' : 'a';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return mStr === '00' ? `${h12}${suffix}` : `${h12}:${mStr}${suffix}`;
};

const getTaskChipStyle = (t: TaskItem, today: string): string => {
  if (t.completed) {
    return 'bg-ledger-green-soft/70 text-ink-muted line-through border-ledger-green/25';
  }
  if (t.dueDate < today) {
    return 'bg-ledger-crimson-soft text-ledger-crimson border-ledger-crimson/35 font-medium';
  }
  if (t.priority === 'high') {
    return 'bg-ledger-crimson-soft/80 text-ink border-ledger-crimson/40';
  }
  if (t.priority === 'medium') {
    return 'bg-ledger-amber-soft text-ink border-ledger-amber/40';
  }
  return 'bg-ledger-green-soft text-ink border-ledger-green/40';
};

export const TaskCalendarView: React.FC<TaskCalendarViewProps> = ({
  tasks,
  onToggleTask,
  onEditTask,
  onCreateTaskOnDate,
}) => {
  const today = todayStr();
  const [mode, setMode] = useState<CalendarMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => parseYMD(today));
  const [selectedDay, setSelectedDay] = useState<string>(today);

  // Map tasks by dueDate YYYY-MM-DD (sorted: incomplete first, priority, reminder time)
  const tasksByDate = useMemo(() => {
    const priorityRank = { high: 0, medium: 1, low: 2 };
    const map: Record<string, TaskItem[]> = {};
    for (const t of tasks) {
      const key = t.dueDate || today;
      if (!map[key]) map[key] = [];
      map[key].push(t);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pDiff = priorityRank[a.priority] - priorityRank[b.priority];
        if (pDiff !== 0) return pDiff;
        return (a.reminderAt || '').localeCompare(b.reminderAt || '');
      });
    }
    return map;
  }, [tasks, today]);

  // Build 42-cell (6 week) Google Calendar month grid
  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = firstOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      cells.push({
        dateStr: toLocalYMD(d),
        dayNum: d.getDate(),
        inMonth: d.getMonth() === month,
      });
    }
    // Trim trailing row if completely outside month
    const lastRow = cells.slice(35);
    if (lastRow.every((c) => !c.inMonth)) {
      return cells.slice(0, 35);
    }
    return cells;
  }, [cursorDate]);

  // Build 7-day week grid
  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return {
        dateStr: toLocalYMD(d),
        weekday: WEEKDAYS[d.getDay()],
        dayNum: d.getDate(),
        monthShort: MONTH_NAMES[d.getMonth()].slice(0, 3),
      };
    });
  }, [cursorDate]);

  // Chronological schedule agenda: overdue incomplete + today & upcoming tasks
  const scheduleGroups = useMemo(() => {
    const relevant = tasks
      .filter((t) => t.dueDate >= today || !t.completed)
      .sort((a, b) => {
        const dDiff = a.dueDate.localeCompare(b.dueDate);
        if (dDiff !== 0) return dDiff;
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (a.reminderAt || '').localeCompare(b.reminderAt || '');
      });

    const grouped: { dateStr: string; items: TaskItem[] }[] = [];
    for (const t of relevant) {
      const last = grouped[grouped.length - 1];
      if (last && last.dateStr === t.dueDate) {
        last.items.push(t);
      } else {
        grouped.push({ dateStr: t.dueDate, items: [t] });
      }
    }
    return grouped;
  }, [tasks, today]);

  const headerTitle = useMemo(() => {
    if (mode === 'month') {
      return `${MONTH_NAMES[cursorDate.getMonth()]} ${cursorDate.getFullYear()}`;
    }
    if (mode === 'week') {
      const first = weekDays[0];
      const last = weekDays[6];
      if (first.monthShort === last.monthShort) {
        return `${first.monthShort} ${first.dayNum}–${last.dayNum}, ${parseYMD(last.dateStr).getFullYear()}`;
      }
      return `${first.monthShort} ${first.dayNum} – ${last.monthShort} ${last.dayNum}, ${parseYMD(last.dateStr).getFullYear()}`;
    }
    return 'Upcoming Schedule';
  }, [mode, cursorDate, weekDays]);

  const handleNavigate = (dir: -1 | 1) => {
    if (mode === 'month') {
      setCursorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + dir, 1));
    } else if (mode === 'week') {
      setCursorDate((prev) => {
        const next = new Date(prev);
        next.setDate(prev.getDate() + dir * 7);
        return next;
      });
    } else {
      setCursorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + dir, 1));
    }
  };

  const handleJumpToday = () => {
    setCursorDate(parseYMD(today));
    setSelectedDay(today);
  };

  const selectedDayTasks = tasksByDate[selectedDay] || [];

  return (
    <div className="rounded-lg border border-ledger bg-sheet overflow-hidden">
      {/* Google Calendar-style Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ledger bg-sheet px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handleJumpToday}
            className="rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger/40"
          >
            Today
          </button>
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => handleNavigate(-1)}
              className="rounded-md p-1.5 text-ink-muted hover:bg-paper hover:text-ink"
              aria-label="Previous period"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNavigate(1)}
              className="rounded-md p-1.5 text-ink-muted hover:bg-paper hover:text-ink"
              aria-label="Next period"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <h2 className="font-serif text-lg font-semibold text-ink sm:text-xl">
            {headerTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-ledger bg-paper p-0.5 text-xs">
            {(['month', 'week', 'schedule'] as CalendarMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded px-2.5 py-1 capitalize transition-colors ${
                  mode === m
                    ? 'bg-sheet font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MONTH VIEW */}
      {mode === 'month' && (
        <div className="grid grid-cols-1 xl:grid-cols-12">
          <div className="xl:col-span-9 overflow-x-auto">
            <div className="min-w-[640px]">
              {/* Weekday Header */}
              <div className="grid grid-cols-7 border-b border-ledger bg-paper/60">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day}
                    className="border-r border-ledger/60 px-2 py-2 text-center text-[11px] font-medium uppercase tracking-wider text-ink-muted last:border-r-0"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Day Cells */}
              <div className="grid grid-cols-7">
                {monthCells.map((cell, idx) => {
                  const dayTasks = tasksByDate[cell.dateStr] || [];
                  const isToday = cell.dateStr === today;
                  const isSelected = cell.dateStr === selectedDay;
                  const visible = dayTasks.slice(0, 3);
                  const hiddenCount = dayTasks.length - visible.length;

                  return (
                    <div
                      key={cell.dateStr}
                      onClick={() => setSelectedDay(cell.dateStr)}
                      className={`group relative min-h-[104px] cursor-pointer border-b border-r border-ledger/70 p-1.5 transition-colors ${
                        (idx + 1) % 7 === 0 ? 'border-r-0' : ''
                      } ${
                        !cell.inMonth
                          ? 'bg-paper/45'
                          : isSelected
                          ? 'bg-ledger-green-soft/35'
                          : 'bg-sheet hover:bg-paper/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 font-mono text-xs tabular-nums ${
                            isToday
                              ? 'bg-ledger-green font-semibold text-white'
                              : cell.inMonth
                              ? 'text-ink'
                              : 'text-ink-muted/60'
                          }`}
                        >
                          {cell.dayNum === 1 && !isToday
                            ? `${MONTH_NAMES[parseYMD(cell.dateStr).getMonth()].slice(0, 3)} 1`
                            : cell.dayNum}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDay(cell.dateStr);
                            onCreateTaskOnDate(cell.dateStr);
                          }}
                          className="rounded p-0.5 text-ink-muted opacity-0 transition-opacity hover:bg-ledger/50 hover:text-ink group-hover:opacity-100"
                          title={`Add task on ${cell.dateStr}`}
                          aria-label={`Add task on ${cell.dateStr}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-1 space-y-1">
                        {visible.map((t) => {
                          const clock = getReminderClock(t.reminderAt);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditTask(t);
                              }}
                              title="Click to edit task"
                              className={`flex w-full items-center gap-1 truncate rounded border px-1.5 py-0.5 text-left text-[11px] leading-tight transition-opacity hover:opacity-85 ${getTaskChipStyle(
                                t,
                                today
                              )}`}
                            >
                              {clock && (
                                <span className="shrink-0 font-mono text-[10px] opacity-75">
                                  {clock}
                                </span>
                              )}
                              <span className="truncate">{t.title}</span>
                            </button>
                          );
                        })}
                        {hiddenCount > 0 && (
                          <p className="px-1 text-[10px] font-medium text-ink-muted">
                            +{hiddenCount} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Day Side Agenda */}
          <div className="border-t border-ledger bg-paper/35 p-4 xl:col-span-3 xl:border-l xl:border-t-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                  {selectedDay === today
                    ? 'Today'
                    : selectedDay === addDaysStr(today, 1)
                    ? 'Tomorrow'
                    : WEEKDAYS[parseYMD(selectedDay).getDay()]}
                </p>
                <h3 className="font-serif text-lg font-semibold text-ink">
                  {formatShortDate(selectedDay)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onCreateTaskOnDate(selectedDay)}
                className="flex items-center gap-1 rounded-md bg-ledger-green px-2.5 py-1.5 text-[11px] font-medium text-white hover:opacity-90"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
            </div>

            {selectedDayTasks.length === 0 ? (
              <div className="mt-6 rounded-md border border-dashed border-ledger bg-sheet/60 px-3 py-6 text-center">
                <CalendarIcon className="mx-auto h-5 w-5 text-ink-muted/60" />
                <p className="mt-2 text-xs text-ink-muted">No tasks on this day.</p>
                <button
                  type="button"
                  onClick={() => onCreateTaskOnDate(selectedDay)}
                  className="mt-2 text-xs font-medium text-ledger-green hover:underline"
                >
                  Schedule a task
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {selectedDayTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-md border border-ledger bg-sheet p-3 transition-colors hover:border-ink-muted"
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleTask(t.id)}
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          t.completed
                            ? 'border-ledger-green bg-ledger-green text-white'
                            : 'border-ledger bg-paper text-transparent hover:border-ink-muted'
                        }`}
                        aria-label={`Toggle ${t.title}`}
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTask(t)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p
                          className={`text-xs font-medium leading-snug ${
                            t.completed ? 'line-through text-ink-muted' : 'text-ink'
                          }`}
                        >
                          {t.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-ink-muted">
                          <span className="capitalize">{t.priority}</span>
                          {t.reminderAt && (
                            <span className="inline-flex items-center gap-0.5 font-mono text-ledger-amber">
                              <Bell className="h-2.5 w-2.5" />
                              {t.reminderAt.split('T')[1]?.slice(0, 5) || t.reminderAt}
                            </span>
                          )}
                          {t.rewardAmount ? (
                            <span className="font-mono text-ledger-green">
                              +{formatBDT(t.rewardAmount)}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-4 text-[11px] text-ink-muted">
              Click any task on the calendar to edit its details or reminder.
            </p>
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {mode === 'week' && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[780px] grid-cols-7 divide-x divide-ledger/70">
            {weekDays.map((day) => {
              const items = tasksByDate[day.dateStr] || [];
              const isToday = day.dateStr === today;
              return (
                <div
                  key={day.dateStr}
                  className={`flex min-h-[340px] flex-col p-2.5 ${
                    isToday ? 'bg-ledger-green-soft/25' : 'bg-sheet'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-ledger/70 pb-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                        {day.weekday}
                      </p>
                      <span
                        className={`mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full font-mono text-sm font-semibold tabular-nums ${
                          isToday ? 'bg-ledger-green text-white' : 'text-ink'
                        }`}
                      >
                        {day.dayNum}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCreateTaskOnDate(day.dateStr)}
                      className="rounded p-1 text-ink-muted hover:bg-paper hover:text-ink"
                      aria-label={`Add task on ${day.dateStr}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex-1 space-y-2">
                    {items.length === 0 ? (
                      <p className="pt-4 text-center text-[11px] text-ink-muted/70">Free day</p>
                    ) : (
                      items.map((t) => {
                        const clock = getReminderClock(t.reminderAt);
                        return (
                          <div
                            key={t.id}
                            className={`rounded-md border p-2 ${getTaskChipStyle(t, today)}`}
                          >
                            <div className="flex items-start gap-1.5">
                              <button
                                type="button"
                                onClick={() => onToggleTask(t.id)}
                                className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                                  t.completed
                                    ? 'border-ledger-green bg-ledger-green text-white'
                                    : 'border-ink-muted/40 bg-sheet/80 text-transparent'
                                }`}
                                aria-label={`Toggle ${t.title}`}
                              >
                                <Check className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditTask(t)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <p className="text-[11px] font-medium leading-snug break-words">
                                  {t.title}
                                </p>
                                {clock && (
                                  <p className="mt-0.5 font-mono text-[10px] opacity-80">
                                    {clock}
                                  </p>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SCHEDULE (AGENDA) VIEW */}
      {mode === 'schedule' && (
        <div className="divide-y divide-ledger">
          {scheduleGroups.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <CalendarIcon className="mx-auto h-6 w-6 text-ink-muted/60" />
              <p className="mt-2 text-sm text-ink-muted">No upcoming tasks scheduled.</p>
              <button
                type="button"
                onClick={() => onCreateTaskOnDate(today)}
                className="mt-3 rounded-md bg-ledger-green px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
              >
                Add First Task
              </button>
            </div>
          ) : (
            scheduleGroups.map((group) => {
              const d = parseYMD(group.dateStr);
              const isToday = group.dateStr === today;
              const isPast = group.dateStr < today;
              return (
                <div
                  key={group.dateStr}
                  className="grid grid-cols-1 gap-3 px-4 py-3.5 sm:grid-cols-[120px_1fr] sm:px-5"
                >
                  <div className="flex items-baseline gap-2 sm:block">
                    <span
                      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full font-mono text-sm font-semibold tabular-nums ${
                        isToday
                          ? 'bg-ledger-green px-2 text-white'
                          : isPast
                          ? 'text-ledger-crimson'
                          : 'text-ink'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    <p
                      className={`text-xs ${
                        isToday
                          ? 'font-medium text-ledger-green'
                          : isPast
                          ? 'font-medium text-ledger-crimson'
                          : 'text-ink-muted'
                      }`}
                    >
                      {isToday
                        ? `Today · ${WEEKDAYS[d.getDay()]}`
                        : isPast
                        ? `Overdue · ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`
                        : `${MONTH_NAMES[d.getMonth()].slice(0, 3)}, ${WEEKDAYS[d.getDay()]}`}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {group.items.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-3 rounded-md border border-ledger bg-paper/45 px-3 py-2.5 hover:border-ink-muted"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleTask(t.id)}
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              t.completed
                                ? 'border-ledger-green bg-ledger-green text-white'
                                : 'border-ledger bg-sheet text-transparent hover:border-ink-muted'
                            }`}
                            aria-label={`Toggle ${t.title}`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTask(t)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p
                              className={`truncate text-sm font-medium ${
                                t.completed ? 'line-through text-ink-muted' : 'text-ink'
                              }`}
                            >
                              {t.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                              <span className="capitalize">{t.priority}</span>
                              {t.reminderAt && (
                                <span className="inline-flex items-center gap-1 font-mono text-ledger-amber">
                                  <Bell className="h-3 w-3" />
                                  {t.reminderAt.replace('T', ' ')}
                                </span>
                              )}
                              {t.rewardAmount ? (
                                <span className="font-mono text-ledger-green">
                                  Reward {formatBDT(t.rewardAmount)}
                                </span>
                              ) : null}
                            </div>
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditTask(t)}
                          className="shrink-0 rounded border border-ledger bg-sheet px-2.5 py-1 text-xs text-ink hover:bg-paper"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
