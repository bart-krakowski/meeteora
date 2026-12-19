'use client';

import {
  areaY,
  barX,
  barY,
  cell,
  defineChart,
  group,
  lineY,
  text,
} from '@tanstack/charts';
import { motion } from '@tanstack/charts/motion';
import { pie, polar, radialArc } from '@tanstack/charts/polar';
import { Chart } from '@tanstack/charts/react';
import { Chart as RendererChart } from '@tanstack/charts/react/core';
import { scaleBand } from '@tanstack/charts/scales/band';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal';
import { scalePoint } from '@tanstack/charts/scales/point';
import { tooltip } from '@tanstack/charts/tooltip';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@meeteora/ui/components/card';
import { cn } from '@meeteora/ui/lib/utils';
import { type ReactNode, useMemo } from 'react';
import type { Change, DayPoint, Heatmap, Share } from './overview-stats';

const CHART_SURFACE = cn(
  'text-xs text-muted-foreground',
  '[--ts-chart-1:var(--chart-5)] [--ts-chart-2:var(--chart-4)] [--ts-chart-3:var(--chart-3)] [--ts-chart-4:var(--chart-2)] [--ts-chart-5:var(--chart-1)]',
  'dark:[--ts-chart-1:var(--chart-1)] dark:[--ts-chart-2:var(--chart-2)] dark:[--ts-chart-4:var(--chart-4)] dark:[--ts-chart-5:var(--chart-5)]',
);

const CHART_THEME = {
  foreground: 'var(--muted-foreground)',
  grid: 'var(--border)',
  background: 'transparent',
};

const TOOLTIP_CLASS = cn(
  'min-w-32 rounded-lg! border! border-border! bg-card! px-2.5! py-1.5! text-xs text-card-foreground! shadow-[0_2px_6px_rgb(0_0_0/8%)]!',
);

const PALETTE = [
  'var(--ts-chart-1)',
  'var(--ts-chart-2)',
  'var(--ts-chart-3)',
  'var(--ts-chart-4)',
  'var(--ts-chart-5)',
] as const;

const SWATCHES = [
  'bg-(--ts-chart-1)',
  'bg-(--ts-chart-2)',
  'bg-(--ts-chart-3)',
  'bg-(--ts-chart-4)',
  'bg-(--ts-chart-5)',
] as const;

const fade = (color: string, amount: number) =>
  `color-mix(in oklch, ${color} ${amount}%, transparent)`;

function ChartSurface({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn(CHART_SURFACE, className)}>{children}</div>;
}

export function Sparkline({
  data,
}: {
  data: Array<{ key: string; value: number }>;
}) {
  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          areaY(data, {
            x: 'key',
            y: 'value',
            fill: 'url(#sparkline-fill)',
            fillOpacity: 1,
          }),
          lineY(data, {
            x: 'key',
            y: 'value',
            stroke: PALETTE[0],
            strokeWidth: 1.5,
          }),
        ],
        scales: {
          x: { scale: scalePoint },
          y: { scale: scaleLinear, nice: 4 },
        },
        guides: false,
        theme: CHART_THEME,
        margin: { top: 4, right: 0, bottom: 0, left: 0 },
        focus: false,
        keyboard: false,
        gradients: [
          {
            id: 'sparkline-fill',
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 1,
            stops: [
              { offset: 0, color: PALETTE[0], opacity: 0.25 },
              { offset: 1, color: PALETTE[0], opacity: 0 },
            ],
          },
        ],
      }),
    [data],
  );

  return (
    <ChartSurface>
      <Chart
        definition={definition}
        height={56}
        initialWidth={280}
        ariaLabel="Daily bookings over the last 28 days"
      />
    </ChartSurface>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className="mx-(--card-spacing) h-2 overflow-hidden rounded-full bg-muted"
    >
      <div
        className="h-full rounded-full bg-foreground transition-[width] duration-500"
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }}
      />
    </div>
  );
}

const TREND_SERIES = ['confirmed', 'cancelled'] as const;
type TrendSeries = (typeof TREND_SERIES)[number];
const TREND_LABELS: Record<TrendSeries, string> = {
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
};
const TREND_COLORS = [PALETTE[0], PALETTE[4]] as const;
const DAYS_PER_WEEK = 7;

interface TrendWeek {
  key: string;
  label: string;
  range: string;
  confirmed: number;
  cancelled: number;
  future: boolean;
  current: boolean;
}

interface TrendRow {
  id: string;
  week: string;
  series: TrendSeries;
  count: number;
  future: boolean;
}

function groupWeeks(days: Array<DayPoint>, todayKey: string): Array<TrendWeek> {
  const weeks: Array<TrendWeek> = [];
  for (let index = 0; index < days.length; index += DAYS_PER_WEEK) {
    const chunk = days.slice(index, index + DAYS_PER_WEEK);
    const first = chunk[0];
    const last = chunk[chunk.length - 1];
    weeks.push({
      key: first.key,
      label: first.label,
      range: `${first.label} – ${last.label}`,
      confirmed: chunk.reduce((total, day) => total + day.confirmed, 0),
      cancelled: chunk.reduce((total, day) => total + day.cancelled, 0),
      future: first.future,
      current: chunk.some((day) => day.key === todayKey),
    });
  }
  return weeks;
}

const trendMotion = motion({
  initial: 'always',
  transition: { type: 'spring', stiffness: 170, damping: 18, mass: 1 },
});

function TrendingIcon({ direction }: { direction: Change['direction'] }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn(
        'size-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]',
        direction === 'down' && '-scale-y-100',
      )}
    >
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M14 7h7v7" />
    </svg>
  );
}

function trendSentence(change: Change) {
  if (change.direction === 'flat')
    return 'Holding steady vs the previous period';
  if (change.short === 'New') return 'First bookings this period';
  return `Trending ${change.direction} by ${change.short.slice(1)} vs the previous period`;
}

export function BookingsTrendCard({
  data,
  todayKey,
  change,
  className,
}: {
  data: Array<DayPoint>;
  todayKey: string;
  change: Change;
  className?: string;
}) {
  const weeks = useMemo(() => groupWeeks(data, todayKey), [data, todayKey]);
  const pastWeeks = weeks.filter((week) => !week.future).length;
  const first = data[0];
  const last = data.at(-1);

  const definition = useMemo(() => {
    const byKey = new Map(weeks.map((week) => [week.key, week]));
    const rows: Array<TrendRow> = weeks.flatMap((week) =>
      TREND_SERIES.map((series) => ({
        id: `${week.key}:${series}`,
        week: week.key,
        series,
        count: week[series],
        future: week.future,
      })),
    );
    const weekTitle = (key: string) => {
      const week = byKey.get(key);
      if (!week) return key;
      if (week.current) return `${week.range} · This week`;
      return week.future ? `${week.range} · Scheduled` : week.range;
    };

    return defineChart(
      {
        marks: [
          barY(rows, {
            id: 'booking-bars',
            x: 'week',
            y: 'count',
            z: 'series',
            color: 'series',
            key: 'id',
            layout: group({
              scale: scaleBand()
                .domain(TREND_SERIES)
                .paddingInner(0.08)
                .paddingOuter(0),
            }),
            fill: (row) => {
              const color = TREND_COLORS[TREND_SERIES.indexOf(row.series)];
              return row.future ? fade(color, 40) : color;
            },
            radius: 4,
          }),
        ],
        scales: {
          x: {
            scale: () =>
              scaleBand()
                .domain(weeks.map((week) => week.key))
                .paddingInner(0.2)
                .paddingOuter(0.1),
            axis: {
              line: false,
              ticks: {
                size: 0,
                padding: 10,
                format: (key) => byKey.get(key)?.label ?? key,
              },
            },
          },
          y: { scale: scaleLinear, grid: true, axis: false },
        },
        color: { domain: TREND_SERIES, range: TREND_COLORS },
        margin: { top: 5, right: 5, bottom: 35, left: 5 },
        theme: CHART_THEME,
      },
      {
        svgAnimation: false,
        focus: 'group-x',
        tooltip: {
          use: tooltip,
          className: TOOLTIP_CLASS,
          anchor: 'group-center',
          placement: ['top', 'right', 'left', 'bottom'],
          offset: 12,
          motion: { type: 'tween', duration: 120 },
          sort: 'color-domain',
          content: (points) => ({
            title: points[0] ? weekTitle(points[0].datum.week) : '',
            rows: points.map((point) => ({
              label: TREND_LABELS[point.datum.series],
              value: point.datum.count.toLocaleString('en-US'),
              color: point.color,
            })),
          }),
        },
      },
    );
  }, [weeks]);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Bookings per week</CardTitle>
        <CardDescription>
          {first && last ? `${first.label} – ${last.label}` : 'No data yet'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartSurface>
          <RendererChart
            definition={definition}
            renderer={trendMotion}
            aspectRatio={16 / 7}
            initialWidth={720}
            ariaLabel="Confirmed and cancelled bookings per week"
          />
        </ChartSurface>
      </CardContent>
      <CardFooter className="flex-col items-start gap-2 text-sm">
        <div className="flex items-center gap-2 leading-none font-medium">
          {trendSentence(change)} <TrendingIcon direction={change.direction} />
        </div>
        <div className="leading-none text-muted-foreground">
          Confirmed and cancelled bookings for the last {pastWeeks} weeks. Faded
          bars are already scheduled.
        </div>
      </CardFooter>
    </Card>
  );
}

function EmptyState({ children }: { children: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function EventTypeDonutCard({ data }: { data: Array<Share> }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const definition = useMemo(() => {
    const colors = new Map(
      data.map((item, index) => [item.id, PALETTE[index % PALETTE.length]]),
    );
    return defineChart({
      marks: [
        polar({
          inset: 4,
          marks: [
            radialArc(pie(data, { value: 'value', gapAngle: 0.02 }), {
              innerRadius: ({ radius }) => radius * 0.7,
              cornerRadius: 3,
              key: 'id',
              fill: (slice) => colors.get(slice.id) ?? PALETTE[0],
            }),
          ],
          scales: { angle: null, radius: null },
        }),
      ],
      scales: { x: null, y: null },
      theme: CHART_THEME,
      tooltip: {
        use: tooltip,
        className: TOOLTIP_CLASS,
        format: (point) =>
          `${point.datum.name}: ${point.datum.value} (${percent(point.datum.share)})`,
      },
    });
  }, [data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Event types</CardTitle>
        <CardDescription>Share of confirmed bookings.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {total === 0 ? (
          <EmptyState>No bookings to break down yet.</EmptyState>
        ) : (
          <ChartSurface className="flex flex-col gap-4">
            <div className="relative mx-auto w-44">
              <Chart
                definition={definition}
                width={176}
                height={176}
                ariaLabel="Confirmed bookings by event type"
              />
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold text-foreground tabular-nums">
                  {total}
                </span>
                <span className="text-xs">bookings</span>
              </div>
            </div>
            <ul className="flex flex-col gap-2">
              {data.map((item, index) => (
                <li key={item.id} className="flex items-center gap-2 text-sm">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2.5 shrink-0 rounded-full',
                      SWATCHES[index % SWATCHES.length],
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate text-foreground">
                    {item.name}
                  </span>
                  <span className="tabular-nums">{item.value}</span>
                  <span className="w-10 text-right font-medium text-foreground tabular-nums">
                    {percent(item.share)}
                  </span>
                </li>
              ))}
            </ul>
          </ChartSurface>
        )}
      </CardContent>
    </Card>
  );
}

export function formatHours(hours: number) {
  if (hours > 0 && hours < 1) return `${Math.round(hours * 60)}m`;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}h`;
}

const RESOURCE_ROW_HEIGHT = 36;

export function ResourceBarListCard({ data }: { data: Array<Share> }) {
  const definition = useMemo(() => {
    const max = Math.max(1, ...data.map((item) => item.value));
    return defineChart({
      marks: [
        barX(data, {
          y: 'name',
          x: 'value',
          key: 'id',
          fill: PALETTE[3],
          radius: { end: 6 },
          inset: 4,
        }),
        text(data, {
          y: 'name',
          x: 'value',
          key: 'id',
          text: (item) => `${formatHours(item.value)} · ${percent(item.share)}`,
          anchor: 'start',
          dx: 8,
          fill: 'currentColor',
          fontSize: 12,
        }),
      ],
      scales: {
        x: { scale: scaleLinear().domain([0, max * 1.4]), axis: false },
        y: {
          scale: () =>
            scaleBand()
              .domain(data.map((item) => item.name))
              .padding(0.1),
          axis: { line: false, ticks: { size: 0 } },
        },
      },
      theme: CHART_THEME,
      tooltip: {
        use: tooltip,
        className: TOOLTIP_CLASS,
        format: (point) =>
          `${point.datum.name}: ${formatHours(point.datum.value)} booked`,
      },
    });
  }, [data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resources</CardTitle>
        <CardDescription>Booked hours per resource.</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <EmptyState>No booked hours yet.</EmptyState>
        ) : (
          <ChartSurface>
            <Chart
              definition={definition}
              height={data.length * RESOURCE_ROW_HEIGHT + 8}
              initialWidth={480}
              ariaLabel="Booked hours per resource"
            />
          </ChartSurface>
        )}
      </CardContent>
    </Card>
  );
}

function hourLabel(hour: number) {
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}${hour < 12 ? 'am' : 'pm'}`;
}

const HEAT_LEVELS = [0, 1, 2, 3, 4] as const;
type HeatLevel = (typeof HEAT_LEVELS)[number];
const HEAT_COLORS = [
  'var(--muted)',
  fade('var(--foreground)', 30),
  fade('var(--foreground)', 55),
  fade('var(--foreground)', 78),
  'var(--foreground)',
];

interface HeatCell {
  id: string;
  weekday: string;
  hour: string;
  count: number;
  level: HeatLevel;
}

function heatLevel(count: number, max: number): HeatLevel {
  if (count === 0 || max === 0) return 0;
  const ratio = count / max;
  if (ratio > 0.75) return 4;
  if (ratio > 0.5) return 3;
  if (ratio > 0.25) return 2;
  return 1;
}

export function BusiestTimesCard({ data }: { data: Heatmap }) {
  const definition = useMemo(() => {
    const hours = data.hours.map(hourLabel);
    const cells: Array<HeatCell> = data.weekdays.flatMap((weekday, row) =>
      data.hours.map((hour, column) => {
        const count = data.cells[row][column];
        return {
          id: `${weekday}-${hour}`,
          weekday,
          hour: hourLabel(hour),
          count,
          level: heatLevel(count, data.max),
        };
      }),
    );
    return defineChart({
      marks: [
        cell(cells, {
          x: 'hour',
          y: 'weekday',
          color: 'level',
          key: 'id',
          inset: 1.5,
          radius: 4,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand().domain(hours).padding(0),
          axis: {
            line: false,
            ticks: { size: 0 },
            tickLabels: { thin: { minGap: 8 } },
          },
        },
        y: {
          scale: () =>
            scaleBand()
              .domain([...data.weekdays])
              .padding(0),
          axis: { line: false, ticks: { size: 0 } },
        },
      },
      color: { scale: scaleOrdinal(HEAT_LEVELS, HEAT_COLORS) },
      theme: CHART_THEME,
      tooltip: {
        use: tooltip,
        className: TOOLTIP_CLASS,
        format: (point) =>
          `${point.datum.weekday} ${point.datum.hour} · ${point.datum.count} ${point.datum.count === 1 ? 'booking' : 'bookings'}`,
      },
    });
  }, [data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Busiest times</CardTitle>
        <CardDescription>
          {data.peak
            ? `Peak: ${data.peak.weekday} at ${hourLabel(data.peak.hour)}, ${data.peak.count} bookings.`
            : 'Start times of confirmed bookings.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartSurface>
          <Chart
            definition={definition}
            height={data.weekdays.length * 28 + 32}
            initialWidth={480}
            ariaLabel="Confirmed bookings by weekday and start hour"
          />
        </ChartSurface>
      </CardContent>
    </Card>
  );
}
