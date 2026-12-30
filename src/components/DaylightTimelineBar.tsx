import React, { useMemo } from 'react';
import { MapPin, Moon, Sun, Sunset } from 'lucide-react';
import type { BangladeshCity } from '../types/dunia';
import {
  BANGLADESH_CITIES,
  calculateCityDaylightInfo,
  formatTime12h,
} from '../lib/calculations';

interface DaylightTimelineBarProps {
  city: BangladeshCity;
  now: Date;
  onChangeCity: (city: BangladeshCity) => void;
}

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

const StarSparkle: React.FC<{ className?: string; size?: number; delay?: string }> = ({
  className = '',
  size = 8,
  delay = '0s',
}) => (
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    aria-hidden="true"
    className={`solar-night-star pointer-events-none ${className}`}
    style={{ animationDelay: delay }}
  >
    <path
      d="M8 1 L9.4 6.6 L15 8 L9.4 9.4 L8 15 L6.6 9.4 L1 8 L6.6 6.6 Z"
      fill="rgba(226, 232, 240, 0.85)"
    />
  </svg>
);

export const DaylightTimelineBar: React.FC<DaylightTimelineBarProps> = ({
  city,
  now,
  onChangeCity,
}) => {
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const info = useMemo(
    () => calculateCityDaylightInfo(city, now),
    // Recompute only when city or calendar date changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [city, todayKey]
  );

  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const nowPct = clamp((nowSeconds / 86400) * 100, 1.5, 98.5);
  const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
    2,
    '0'
  )}`;
  const isDaytime = nowPct >= info.sunrisePct && nowPct <= info.sunsetPct;

  // Keep callouts safely within container edges
  const nowCalloutLeft = clamp(nowPct, 9, 91);
  const sunriseLabelLeft = clamp(info.sunrisePct, 12, 42);
  const sunsetLabelLeft = clamp(info.sunsetPct, 58, 88);

  // Place moonrise label safely inside the bar/axis without colliding with sunset or right edge
  const moonIconLeft = info.moonriseIsNight
    ? clamp(info.moonrisePct, 5, 95)
    : clamp(info.sunsetPct + (100 - info.sunsetPct) * 0.55, info.sunsetPct + 6, 93);
  const showSeparateMoonAxis =
    info.moonrisePct > info.sunsetPct + 10 && info.moonrisePct < 88;
  const moonAxisLeft = showSeparateMoonAxis
    ? info.moonrisePct
    : clamp(info.sunsetPct + (100 - info.sunsetPct) * 0.52, info.sunsetPct + 11, 86);

  return (
    <section className="rounded-xl border border-ledger bg-sheet px-5 py-4 shadow-[0_1px_2px_rgba(31,30,26,0.03)]">
      {/* Subtle location switcher & current solar phase */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <div className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-ledger-green shrink-0" />
          <label htmlFor="overview-city-select" className="sr-only">
            Location
          </label>
          <select
            id="overview-city-select"
            value={city}
            onChange={(e) => onChangeCity(e.target.value as BangladeshCity)}
            className="rounded border border-transparent bg-transparent pr-1 font-medium text-ink hover:border-ledger hover:bg-paper focus:border-ledger-green focus:bg-paper focus:outline-none cursor-pointer"
          >
            {(Object.keys(BANGLADESH_CITIES) as BangladeshCity[]).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <span aria-hidden="true">·</span>
          <span>{isDaytime ? 'Daylight' : 'Nighttime'}</span>
        </div>
        <span className="font-mono text-[11px] tabular-nums">
          Solar noon {formatTime12h(info.solarNoonHHMM)}
        </span>
      </div>

      {/* Top Callouts: Sunrise · Now (dynamic) · Sunset */}
      <div
        className={`relative w-full transition-[height] duration-300 ${
          Math.abs(nowCalloutLeft - sunriseLabelLeft) < 14 ||
          Math.abs(nowCalloutLeft - sunsetLabelLeft) < 14
            ? 'h-[4.25rem]'
            : 'h-12'
        }`}
      >
        {/* Sunrise Top Callout */}
        <div
          className="absolute bottom-1 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap"
          style={{ left: `${sunriseLabelLeft}%` }}
        >
          <Sun className="h-4 w-4 text-amber-500 shrink-0" />
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-ink">Sunrise</p>
            <p className="font-mono text-[10px] tabular-nums text-ink-muted">
              {formatTime12h(info.sunriseHHMM)}
            </p>
          </div>
        </div>

        {/* Dynamic Live Now Callout */}
        <div
          className={`absolute z-20 -translate-x-1/2 text-center whitespace-nowrap transition-[left,bottom] duration-700 ease-linear ${
            Math.abs(nowCalloutLeft - sunriseLabelLeft) < 14 ||
            Math.abs(nowCalloutLeft - sunsetLabelLeft) < 14
              ? 'bottom-8'
              : 'bottom-1'
          }`}
          style={{ left: `${nowCalloutLeft}%` }}
        >
          <p className="text-[11px] font-semibold text-ink">Now</p>
          <p className="font-mono text-[10px] tabular-nums text-ink-muted">
            {formatTime12h(nowHHMM)}
          </p>
        </div>

        {/* Sunset Top Callout */}
        <div
          className="absolute bottom-1 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap"
          style={{ left: `${sunsetLabelLeft}%` }}
        >
          <Sunset className="h-4 w-4 text-orange-500 shrink-0" />
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-ink">Sunset</p>
            <p className="font-mono text-[10px] tabular-nums text-ink-muted">
              {formatTime12h(info.sunsetHHMM)}
            </p>
          </div>
        </div>
      </div>

      {/* Main Animated 24-Hour Day/Night Track */}
      <div className="relative py-1">
        <div
          className="relative h-12 w-full overflow-hidden rounded-xl border border-ledger/80"
          style={{
            background:
              'linear-gradient(90deg, #0D1626 0%, #17253B 50%, #0A111F 100%)',
          }}
        >
          {/* Delicate pre-sunrise stars */}
          <StarSparkle className="absolute left-[4%] top-[28%]" size={7} delay="0s" />
          <StarSparkle className="absolute left-[11%] top-[62%]" size={5} delay="1.2s" />
          <StarSparkle className="absolute left-[19%] top-[34%]" size={9} delay="0.6s" />
          <StarSparkle className="absolute left-[23%] top-[72%]" size={5} delay="2.1s" />

          {/* Post-sunset subtle stars */}
          <StarSparkle className="absolute left-[91%] top-[30%]" size={6} delay="1.6s" />
          <StarSparkle className="absolute left-[79%] top-[66%]" size={5} delay="2.4s" />

          {/* Crescent Moon placed in night sky */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-90"
            style={{ left: `${moonIconLeft}%` }}
            title={`Moonrise ~${formatTime12h(info.moonriseHHMM)}`}
          >
            <Moon className="h-5 w-5 fill-slate-200/80 text-slate-200 drop-shadow-[0_0_6px_rgba(226,232,240,0.45)]" />
          </div>

          {/* Glowing Animated Daytime Span (Sunrise -> Sunset) */}
          <div
            aria-hidden="true"
            className="solar-day-gradient absolute inset-y-0 rounded-md"
            style={{
              left: `${info.sunrisePct}%`,
              width: `${Math.max(4, info.sunsetPct - info.sunrisePct)}%`,
            }}
          />

          {/* Sunrise vertical boundary line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-[1.5px] bg-white/90"
            style={{ left: `${info.sunrisePct}%` }}
          />

          {/* Sunset vertical boundary line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-[1.5px] bg-white/90"
            style={{ left: `${info.sunsetPct}%` }}
          />
        </div>

        {/* Glowing Sunrise & Sunset Top Halo Beads */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-amber-400/35 shadow-[0_0_10px_rgba(245,158,11,0.75)]"
          style={{ left: `${info.sunrisePct}%` }}
        >
          <span className="h-2 w-2 rounded-full bg-amber-300 ring-1 ring-white/80" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-orange-400/35 shadow-[0_0_10px_rgba(249,115,22,0.75)]"
          style={{ left: `${info.sunsetPct}%` }}
        >
          <span className="h-2 w-2 rounded-full bg-orange-300 ring-1 ring-white/80" />
        </div>

        {/* Thin connector pin from Now callout to Live Orb */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 h-8 w-[1.5px] -translate-x-1/2 bg-white/90 transition-[left] duration-700 ease-linear"
          style={{ left: `${nowPct}%` }}
        />

        {/* Animated Live Now Glowing Orb */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 z-10 transition-[left] duration-700 ease-linear"
          style={{ left: `${nowPct}%` }}
        >
          <span
            className="solar-orb-halo absolute left-0 top-0 h-8 w-8 rounded-full"
            style={{
              backgroundColor: isDaytime
                ? 'rgba(255, 255, 255, 0.35)'
                : 'rgba(203, 213, 225, 0.28)',
            }}
          />
          <span
            className="absolute left-0 top-0 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-white shadow-[0_0_14px_rgba(255,255,255,0.95)]"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor: isDaytime ? '#F97316' : '#38BDF8',
              }}
            />
          </span>
        </div>
      </div>

      {/* Bottom Axis Timeline Labels */}
      <div className="relative mt-1.5 h-8 w-full font-mono text-[10px] tabular-nums text-ink-muted">
        <span className="absolute left-0 top-0">12:00 AM</span>

        <span
          className="absolute top-0 -translate-x-1/2 text-center leading-tight"
          style={{ left: `${info.sunrisePct}%` }}
        >
          <span className="block font-sans text-[10px] font-medium text-ink">Sunrise</span>
          <span>{formatTime12h(info.sunriseHHMM)}</span>
        </span>

        <span className="hidden sm:block absolute left-1/2 top-0 -translate-x-1/2 text-center">
          <span className="mx-auto mb-0.5 block h-1.5 w-[1px] bg-ledger" />
          12:00 PM
        </span>

        <span
          className="absolute top-0 -translate-x-1/2 text-center leading-tight"
          style={{ left: `${info.sunsetPct}%` }}
        >
          <span className="block font-sans text-[10px] font-medium text-ink">Sunset</span>
          <span>{formatTime12h(info.sunsetHHMM)}</span>
        </span>

        <span
          className="hidden md:block absolute top-0 -translate-x-1/2 text-center leading-tight"
          style={{ left: `${moonAxisLeft}%` }}
        >
          <span className="block font-sans text-[10px] font-medium text-ink">Moonrise</span>
          <span>~{formatTime12h(info.moonriseHHMM)}</span>
        </span>

        <span className="absolute right-0 top-0">11:59 PM</span>
      </div>
    </section>
  );
};
