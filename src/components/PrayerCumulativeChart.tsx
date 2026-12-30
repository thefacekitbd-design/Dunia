import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PrayerLog } from '../types/dunia';
import { addDaysStr, countCompletedPrayers, todayStr } from '../lib/calculations';

type ChartMode = 'days' | 'month' | 'year';

interface SeriesKeyMeta {
  key: 'masjid' | 'home' | 'late' | 'qaza';
  label: string;
  color: string;
}

const SERIES_ORDER: SeriesKeyMeta[] = [
  { key: 'masjid', label: 'Masjid', color: '#1F4E3D' }, // Green
  { key: 'home', label: 'Home', color: '#CA8A04' },     // Yellow
  { key: 'late', label: 'Late', color: '#B91C1C' },     // Red
  { key: 'qaza', label: 'Qaza', color: '#7C3AED' },     // Purple
];

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const pad2 = (n: number) => String(n).padStart(2, '0');
const round2 = (n: number) => Math.round(n * 100) / 100;

interface PrayerDatum {
  label: string;
  fullLabel: string;
  masjid: number;
  home: number;
  late: number;
  qaza: number;
  totalSum: number;
  totalDays: number;
  loggedDays: number;
  isAverage: boolean;
}

interface PrayerCumulativeChartProps {
  prayerLogs: Record<string, PrayerLog>;
}

const CustomTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload: PrayerDatum }>;
}> = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const fmtVal = (v: number) => (d.isAverage ? v.toFixed(2) : String(v));

  return (
    <div className="rounded-md border border-ledger bg-sheet px-3 py-2.5 text-xs shadow-sm">
      <p className="font-serif text-sm font-semibold text-ink">{d.fullLabel}</p>
      {d.loggedDays === 0 ? (
        <p className="mt-1 text-ink-muted">No prayers logged</p>
      ) : (
        <>
          <div className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
            {SERIES_ORDER.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-ink">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.label}
                </span>
                <span className="text-ink-muted">{fmtVal(d[s.key])}</span>
              </div>
            ))}
          </div>
          <p className="mt-1.5 border-t border-ledger pt-1.5 font-mono text-[10px] tabular-nums text-ink-muted">
            {d.isAverage
              ? `Avg total ${d.totalSum.toFixed(2)}/5 (${d.loggedDays}/${d.totalDays} days logged)`
              : `Total ${d.totalSum}/5`}
          </p>
        </>
      )}
    </div>
  );
};

export const PrayerCumulativeChart: React.FC<PrayerCumulativeChartProps> = ({ prayerLogs }) => {
  const [chartMode, setChartMode] = useState<ChartMode>('days');
  const [windowOffset, setWindowOffset] = useState(0);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  const today = todayStr();

  const data = useMemo<PrayerDatum[]>(() => {
    const [ty, tm, td] = today.split('-').map(Number);
    const todayDate = new Date(ty, tm - 1, td);

    if (chartMode === 'days') {
      const endOffset = -windowOffset * 7;
      const rows: PrayerDatum[] = [];
      for (let i = 6; i >= 0; i--) {
        const ds = addDaysStr(today, endOffset - i);
        const c = countCompletedPrayers(prayerLogs[ds]);
        // Each prayer holds exactly one status, so m + h + l + q <= 5 always
        const m = c.masjid;
        const h = c.home;
        const l = c.late;
        const q = c.qaza;
        const totalSum = Math.min(5, m + h + l + q);
        const [yy, mm, dd] = ds.split('-').map(Number);
        const label = `${dd} ${MONTH_SHORT[mm - 1]}`;
        const fullLabel = new Date(yy, mm - 1, dd).toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });

        rows.push({
          label,
          fullLabel,
          masjid: m,
          home: h,
          late: l,
          qaza: q,
          totalSum,
          totalDays: 1,
          loggedDays: totalSum > 0 ? 1 : 0,
          isAverage: false,
        });
      }
      return rows;
    }

    if (chartMode === 'month') {
      const rows: PrayerDatum[] = [];
      for (let i = 6; i >= 0; i--) {
        const dt = new Date(todayDate.getFullYear(), todayDate.getMonth() - windowOffset * 7 - i, 1);
        const y = dt.getFullYear();
        const mIdx = dt.getMonth();
        const daysInM = new Date(y, mIdx + 1, 0).getDate();
        let sumM = 0;
        let sumH = 0;
        let sumL = 0;
        let sumQ = 0;
        let totalDays = 0;
        let loggedDays = 0;

        for (let day = 1; day <= daysInM; day++) {
          const ds = `${y}-${pad2(mIdx + 1)}-${pad2(day)}`;
          if (ds > today) continue;
          totalDays++;
          const c = countCompletedPrayers(prayerLogs[ds]);
          if (c.total + c.qaza > 0) loggedDays++;
          sumM += c.masjid;
          sumH += c.home;
          sumL += c.late;
          sumQ += c.qaza;
        }

        const denom = Math.max(1, totalDays);
        const avgM = loggedDays > 0 ? round2(sumM / denom) : 0;
        const avgH = loggedDays > 0 ? round2(sumH / denom) : 0;
        const avgL = loggedDays > 0 ? round2(sumL / denom) : 0;
        const avgQ = loggedDays > 0 ? round2(sumQ / denom) : 0;

        rows.push({
          label: `${MONTH_SHORT[mIdx]} '${String(y).slice(2)}`,
          fullLabel: dt.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
          masjid: avgM,
          home: avgH,
          late: avgL,
          qaza: avgQ,
          totalSum: Math.min(5, round2(avgM + avgH + avgL + avgQ)),
          totalDays,
          loggedDays,
          isAverage: true,
        });
      }
      return rows;
    }

    // year mode: 7-year window ending at current year - windowOffset * 7
    const rows: PrayerDatum[] = [];
    for (let i = 6; i >= 0; i--) {
      const y = ty - windowOffset * 7 - i;
      let sumM = 0;
      let sumH = 0;
      let sumL = 0;
      let sumQ = 0;
      let loggedDays = 0;

      const startOfYear = new Date(y, 0, 1);
      const endOfYear = y === ty ? todayDate : new Date(y, 11, 31);
      const totalDays = Math.max(
        1,
        Math.round((endOfYear.getTime() - startOfYear.getTime()) / 86400000) + 1
      );

      const prefix = `${y}-`;
      for (const [ds, log] of Object.entries(prayerLogs)) {
        if (!ds.startsWith(prefix) || ds > today) continue;
        const c = countCompletedPrayers(log);
        if (c.total + c.qaza > 0) loggedDays++;
        sumM += c.masjid;
        sumH += c.home;
        sumL += c.late;
        sumQ += c.qaza;
      }

      const avgM = loggedDays > 0 ? round2(sumM / totalDays) : 0;
      const avgH = loggedDays > 0 ? round2(sumH / totalDays) : 0;
      const avgL = loggedDays > 0 ? round2(sumL / totalDays) : 0;
      const avgQ = loggedDays > 0 ? round2(sumQ / totalDays) : 0;

      rows.push({
        label: String(y),
        fullLabel: `Year ${y}`,
        masjid: avgM,
        home: avgH,
        late: avgL,
        qaza: avgQ,
        totalSum: Math.min(5, round2(avgM + avgH + avgL + avgQ)),
        totalDays,
        loggedDays,
        isAverage: true,
      });
    }
    return rows;
  }, [prayerLogs, chartMode, windowOffset, today]);

  const toggleSeries = (key: string) => {
    setHidden((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section className="rounded-lg border border-ledger bg-sheet p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ledger pb-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">
            5-Prayer Status Trend
          </h2>
          <p className="text-xs text-ink-muted">
            Direct count per status from 0 to 5 (sum never exceeds 5 per day)
            {chartMode !== 'days' ? ' · daily average per period' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setWindowOffset((o) => o + 1)}
              aria-label={`Previous 7 ${chartMode}`}
              title={`Previous 7 ${chartMode}`}
              className="rounded-md border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/50"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWindowOffset((o) => Math.max(0, o - 1))}
              disabled={windowOffset === 0}
              aria-label={`Next 7 ${chartMode}`}
              title={`Next 7 ${chartMode}`}
              className="rounded-md border border-ledger bg-paper p-1.5 text-ink hover:bg-ledger/50 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            {windowOffset > 0 && (
              <button
                type="button"
                onClick={() => setWindowOffset(0)}
                className="rounded-md border border-ledger bg-sheet px-2 py-1 text-[11px] text-ink-muted hover:bg-paper hover:text-ink whitespace-nowrap"
              >
                Latest
              </button>
            )}
          </div>

          <div className="flex items-center gap-0.5 rounded-md bg-paper p-0.5">
            {(['days', 'month', 'year'] as ChartMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setChartMode(mode);
                  setWindowOffset(0);
                }}
                className={`rounded px-3 py-1 text-xs font-medium capitalize whitespace-nowrap shrink-0 ${
                  chartMode === mode
                    ? 'bg-sheet text-ink shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Series Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
        {SERIES_ORDER.map((s) => {
          const isHidden = Boolean(hidden[s.key]);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => toggleSeries(s.key)}
              className={`flex items-center gap-1.5 transition-opacity whitespace-nowrap ${
                isHidden ? 'opacity-40 line-through' : 'text-ink'
              }`}
              title={isHidden ? `Show ${s.label} line` : `Hide ${s.label} line`}
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.label}</span>
            </button>
          );
        })}
        <span className="ml-auto text-[11px] text-ink-muted">
          Example: 1 Masjid · 4 Home · 0 Late · 0 Qaza = 5/5
        </span>
      </div>

      <div className="mt-4 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" />
            <XAxis
              dataKey="label"
              tick={{ fill: '#6B665D', fontSize: 11 }}
              axisLine={{ stroke: '#E4DFD4' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 5]}
              ticks={[0, 1, 2, 3, 4, 5]}
              allowDecimals={false}
              tick={{ fill: '#6B665D', fontSize: 11 }}
              axisLine={{ stroke: '#E4DFD4' }}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />

            {SERIES_ORDER.map((s) =>
              hidden[s.key] ? null : (
                <Line
                  key={s.key}
                  type="linear"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: '#FCFBF8', stroke: s.color, strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: s.color, stroke: '#FCFBF8', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              )
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};
