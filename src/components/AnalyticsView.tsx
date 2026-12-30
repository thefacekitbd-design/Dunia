import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DuniaState, OutflowStyle } from '../types/dunia';
import {
  ACCOUNT_CLASS_META,
  addDaysStr,
  computeBalanceSheet,
  countCompletedPrayers,
  formatBDT,
  formatBDTCompact,
  OUTFLOW_STYLE_META,
  todayStr,
} from '../lib/calculations';

interface AnalyticsViewProps {
  state: DuniaState;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ state }) => {
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const today = todayStr();

  const bs = useMemo(
    () => computeBalanceSheet(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );

  const netWorthPie = useMemo(() => {
    return [
      { name: 'Current Assets', value: bs.currentAssets, color: '#1F4E3D' },
      { name: 'Fixed Assets', value: bs.fixedAssets, color: '#7D6A4F' },
    ].filter((x) => x.value > 0);
  }, [bs]);

  const islamicTrend = useMemo(() => {
    const rows = [];
    for (let i = range - 1; i >= 0; i--) {
      const d = addDaysStr(today, -i);
      const p = countCompletedPrayers(state.prayerLogs[d]);
      const muh = state.muhasabahLogs[d];
      const quran = state.quranLogs
        .filter((q) => q.date === d)
        .reduce((s, q) => s + q.minutes, 0);
      rows.push({
        label: d.slice(5),
        masjid: p.masjid,
        home: p.home,
        late: p.late,
        qaza: p.qaza,
        quran,
        badDeeds: muh?.badDeedsCount || 0,
      });
    }
    return rows;
  }, [state.prayerLogs, state.muhasabahLogs, state.quranLogs, range, today]);

  const outflowByStyle = useMemo(() => {
    const start = addDaysStr(today, -(range - 1));
    const map: Record<OutflowStyle, number> = {
      essential: 0,
      bills: 0,
      food_transport: 0,
      discretionary: 0,
      sadaka: 0,
      loan_given: 0,
      savings_transfer: 0,
    };
    for (const tx of state.transactions) {
      if (tx.type === 'expense' && tx.date >= start && tx.date <= today) {
        const key: OutflowStyle = tx.outflowStyle || 'discretionary';
        map[key] += tx.amount;
      }
    }
    return Object.entries(map)
      .map(([k, value]) => ({
        name: OUTFLOW_STYLE_META[k as OutflowStyle].label,
        color: OUTFLOW_STYLE_META[k as OutflowStyle].color,
        value,
      }))
      .filter((x) => x.value > 0);
  }, [state.transactions, range, today]);

  const focusVsTasks = useMemo(() => {
    const rows = [];
    const span = Math.min(range, 30);
    for (let i = span - 1; i >= 0; i--) {
      const d = addDaysStr(today, -i);
      const tasks = state.tasks.filter((t) => t.completed && t.completedAt?.startsWith(d)).length;
      const focusMin = state.focusSessions
        .filter((f) => f.date === d)
        .reduce((s, f) => s + f.durationMinutes, 0);
      rows.push({ label: d.slice(5), tasks, focusMin });
    }
    return rows;
  }, [state.tasks, state.focusSessions, range, today]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-muted">
          Unified visual progress across Islamic life, balance sheet, and cash outflow
        </p>
        <div className="flex items-center gap-1 rounded-md border border-ledger bg-sheet p-1">
          {([7, 30, 90] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded px-3 py-1 text-xs font-medium ${
                range === r ? 'bg-ledger-green text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {r}D
            </button>
          ))}
        </div>
      </div>

      {/* Row 1: Masjid vs Home + Bad Deeds Trend */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-7">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Salah Consistency (Masjid, Home, Late, Qaza)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={islamicTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#6B665D', fontSize: 10 }} axisLine={{ stroke: '#E4DFD4' }} tickLine={false} />
                <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} allowDecimals={false} tick={{ fill: '#6B665D', fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                <Tooltip contentStyle={{ backgroundColor: '#FCFBF8', borderColor: '#E4DFD4', borderRadius: '6px', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="masjid" stackId="salah" name="Masjid" fill="#1F4E3D" />
                <Bar dataKey="home" stackId="salah" name="Home" fill="#CA8A04" />
                <Bar dataKey="late" stackId="salah" name="Late" fill="#B91C1C" />
                <Bar dataKey="qaza" stackId="salah" name="Qaza" fill="#7C3AED" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-5">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Bad Deeds Counter Trend
          </h2>
          <p className="text-xs text-ink-muted">Lower is better — track progress toward 0</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={islamicTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#6B665D', fontSize: 10 }} axisLine={{ stroke: '#E4DFD4' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#6B665D', fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                <Tooltip contentStyle={{ backgroundColor: '#FCFBF8', borderColor: '#E4DFD4', borderRadius: '6px', fontSize: '12px' }} />
                <Area type="monotone" dataKey="badDeeds" name="Bad Deeds" stroke="#B91C1C" fill="#FDF0F0" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Row 2: Net Worth Composition + Cash Outflow Style */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-6">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Asset Composition ({formatBDT(bs.totalAssets)})
          </h2>
          <p className="text-xs text-ink-muted">
            {ACCOUNT_CLASS_META.liability.label}: {formatBDT(bs.totalLiabilities)} · Equity: {formatBDT(bs.equity)}
          </p>
          {netWorthPie.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-ink-muted">
              Add asset accounts to see composition.
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={netWorthPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {netWorthPie.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown) => formatBDT(Number(value))}
                    contentStyle={{ backgroundColor: '#FCFBF8', borderColor: '#E4DFD4', borderRadius: '6px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-ledger bg-sheet p-5 lg:col-span-6">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Cash Outflow Style ({range}D)
          </h2>
          {outflowByStyle.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-ink-muted">
              No outflows recorded in this period.
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={outflowByStyle} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => formatBDTCompact(v)} tick={{ fill: '#6B665D', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={115} tick={{ fill: '#1F1E1A', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value: unknown) => formatBDT(Number(value))}
                    contentStyle={{ backgroundColor: '#FCFBF8', borderColor: '#E4DFD4', borderRadius: '6px', fontSize: '12px' }}
                  />
                  <Bar dataKey="value" name="Outflow" radius={[0, 3, 3, 0]}>
                    {outflowByStyle.map((e, i) => (
                      <Cell key={i} fill={e.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Row 3: Quran Time & Focus Minutes */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Focus Minutes &amp; Tasks Completed
        </h2>
        <div className="mt-4 h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={focusVsTasks}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#6B665D', fontSize: 10 }} axisLine={{ stroke: '#E4DFD4' }} tickLine={false} />
              <YAxis tick={{ fill: '#6B665D', fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
              <Tooltip contentStyle={{ backgroundColor: '#FCFBF8', borderColor: '#E4DFD4', borderRadius: '6px', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="focusMin" name="Focus (min)" fill="#1F4E3D" radius={[2, 2, 0, 0]} />
              <Bar dataKey="tasks" name="Tasks Done" fill="#B45309" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};
