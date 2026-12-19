import type { Booking } from '@meeteora/contracts';

export const PERIOD_DAYS = 28;
export const FORECAST_DAYS = 14;
export const FILL_RATE_DAYS = 7;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const BREAKDOWN_LIMIT = 4;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DEFAULT_FIRST_HOUR = 8;
const DEFAULT_LAST_HOUR = 18;

export function historyFrom(nowIso: string): string {
  return new Date(
    new Date(nowIso).getTime() - PERIOD_DAYS * 2 * DAY_MS,
  ).toISOString();
}

export interface Change {
  current: number;
  previous: number;
  direction: 'up' | 'down' | 'flat';
  short: string;
  label: string;
}

export interface DayPoint {
  key: string;
  label: string;
  confirmed: number;
  cancelled: number;
  future: boolean;
}

export interface Share {
  id: string;
  name: string;
  value: number;
  share: number;
}

export interface Heatmap {
  weekdays: ReadonlyArray<string>;
  hours: Array<number>;
  cells: Array<Array<number>>;
  max: number;
  peak: { weekday: string; hour: number; count: number } | null;
}

export interface OverviewStats {
  bookings: Change & { sparkline: Array<{ key: string; value: number }> };
  bookedHours: Change;
  cancellationRate: Change;
  upcoming: { total: number; today: number; nextWeek: number };
  fillRate: { booked: number; open: number; rate: number };
  trend: Array<DayPoint>;
  todayKey: string;
  byEventType: Array<Share>;
  byResource: Array<Share>;
  heatmap: Heatmap;
}

interface OverviewInput {
  history: Array<Booking>;
  upcoming: Array<Booking>;
  openSlots: number;
  now: Date;
  timeZone: string;
  eventTypeNames: Map<string, string>;
  resourceNames: Map<string, string>;
}

const isConfirmed = (booking: Booking) => booking.status === 'confirmed';

const startMs = (booking: Booking) => new Date(booking.startAt).getTime();

const durationHours = (booking: Booking) =>
  Math.max(0, new Date(booking.endAt).getTime() - startMs(booking)) / HOUR_MS;

function inRange(booking: Booking, from: number, to: number) {
  const start = startMs(booking);
  return start >= from && start < to;
}

function sum(values: Array<number>) {
  return values.reduce((total, value) => total + value, 0);
}

function change(
  current: number,
  previous: number,
  format: (delta: number, previous: number) => string | null,
): Change {
  const delta = current - previous;
  const amount = format(delta, previous);
  const direction =
    amount === null || delta === 0 ? 'flat' : delta > 0 ? 'up' : 'down';
  if (direction === 'flat') {
    return { current, previous, direction, short: '0%', label: 'No change' };
  }
  if (amount === '') {
    return {
      current,
      previous,
      direction,
      short: 'New',
      label: 'New this period',
    };
  }
  return {
    current,
    previous,
    direction,
    short: `${delta > 0 ? '+' : '−'}${amount}`,
    label: `${delta > 0 ? 'Up' : 'Down'} ${amount}`,
  };
}

function percentChange(delta: number, previous: number) {
  if (delta === 0) return null;
  if (previous === 0) return '';
  const percent = Math.abs((delta / previous) * 100);
  return `${percent.toFixed(percent < 10 ? 1 : 0)}%`;
}

function pointChange(delta: number) {
  if (Math.abs(delta) < 0.0005) return null;
  return `${Math.abs(delta * 100).toFixed(1)} pts`;
}

function dayKeyFormat(timeZone: string) {
  const format = new Intl.DateTimeFormat('en-CA', { timeZone });
  return (date: Date) => format.format(date);
}

function shiftDayKey(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
}

function dayLabel(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function mergeById(...lists: Array<Array<Booking>>) {
  const byId = new Map<string, Booking>();
  for (const list of lists) {
    for (const booking of list) byId.set(booking.id, booking);
  }
  return [...byId.values()];
}

function shares(
  totals: Map<string, number>,
  names: Map<string, string>,
  limit: number,
): Array<Share> {
  const total = sum([...totals.values()]);
  const sorted = [...totals.entries()]
    .toSorted(([, a], [, b]) => b - a)
    .map(([id, value]) => ({
      id,
      name: names.get(id) ?? 'Unknown',
      value,
      share: total > 0 ? value / total : 0,
    }));
  if (sorted.length <= limit + 1) return sorted;
  const rest = sorted.slice(limit);
  const restValue = sum(rest.map((item) => item.value));
  return [
    ...sorted.slice(0, limit),
    {
      id: 'other',
      name: `${rest.length} more`,
      value: restValue,
      share: total > 0 ? restValue / total : 0,
    },
  ];
}

function buildHeatmap(bookings: Array<Booking>, timeZone: string): Heatmap {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: 'numeric',
    hourCycle: 'h23',
  });
  const placed = bookings.map((booking) => {
    const parts = format.formatToParts(new Date(booking.startAt));
    const weekday = parts.find((part) => part.type === 'weekday')?.value ?? '';
    const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
    return { weekday: WEEKDAYS.findIndex((day) => day === weekday), hour };
  });

  const bookedHours = placed.map((item) => item.hour);
  const firstHour = Math.min(DEFAULT_FIRST_HOUR, ...bookedHours);
  const lastHour = Math.max(DEFAULT_LAST_HOUR - 1, ...bookedHours);
  const hours = Array.from(
    { length: lastHour - firstHour + 1 },
    (_, index) => firstHour + index,
  );
  const cells = WEEKDAYS.map(() => hours.map(() => 0));
  for (const { weekday, hour } of placed) {
    if (weekday >= 0) cells[weekday][hour - firstHour] += 1;
  }

  let peak: Heatmap['peak'] = null;
  for (const [weekday, row] of cells.entries()) {
    for (const [index, count] of row.entries()) {
      if (count > 0 && (peak === null || count > peak.count)) {
        peak = { weekday: WEEKDAYS[weekday], hour: hours[index], count };
      }
    }
  }

  return {
    weekdays: WEEKDAYS,
    hours,
    cells,
    max: Math.max(0, ...cells.flat()),
    peak,
  };
}

export function computeOverview({
  history,
  upcoming,
  openSlots,
  now,
  timeZone,
  eventTypeNames,
  resourceNames,
}: OverviewInput): OverviewStats {
  const nowMs = now.getTime();
  const periodStart = nowMs - PERIOD_DAYS * DAY_MS;
  const previousStart = periodStart - PERIOD_DAYS * DAY_MS;
  const all = mergeById(history, upcoming);
  const current = all.filter((b) => inRange(b, periodStart, nowMs));
  const previous = all.filter((b) => inRange(b, previousStart, periodStart));

  const toDayKey = dayKeyFormat(timeZone);
  const todayKey = toDayKey(now);

  const confirmedCurrent = current.filter(isConfirmed);
  const confirmedPrevious = previous.filter(isConfirmed);

  const trendKeys = Array.from(
    { length: PERIOD_DAYS + FORECAST_DAYS },
    (_, index) => shiftDayKey(todayKey, index - PERIOD_DAYS + 1),
  );
  const trendIndex = new Map(
    trendKeys.map((key, index): [string, DayPoint] => [
      key,
      {
        key,
        label: dayLabel(key),
        confirmed: 0,
        cancelled: 0,
        future: index >= PERIOD_DAYS,
      },
    ]),
  );
  for (const booking of all) {
    const point = trendIndex.get(toDayKey(new Date(booking.startAt)));
    if (!point) continue;
    if (isConfirmed(booking)) point.confirmed += 1;
    else point.cancelled += 1;
  }
  const trend = [...trendIndex.values()];

  const rate = (list: Array<Booking>) =>
    list.length > 0
      ? list.filter((booking) => !isConfirmed(booking)).length / list.length
      : 0;

  const upcomingConfirmed = all.filter(
    (booking) => isConfirmed(booking) && startMs(booking) >= nowMs,
  );
  const nextWeek = upcomingConfirmed.filter(
    (booking) => startMs(booking) < nowMs + FILL_RATE_DAYS * DAY_MS,
  ).length;

  const breakdownWindow = all.filter(
    (booking) =>
      isConfirmed(booking) &&
      inRange(booking, periodStart, nowMs + FORECAST_DAYS * DAY_MS),
  );
  const eventTypeTotals = new Map<string, number>();
  const resourceTotals = new Map<string, number>();
  for (const booking of breakdownWindow) {
    eventTypeTotals.set(
      booking.ruleId,
      (eventTypeTotals.get(booking.ruleId) ?? 0) + 1,
    );
    resourceTotals.set(
      booking.resourceId,
      (resourceTotals.get(booking.resourceId) ?? 0) + durationHours(booking),
    );
  }

  return {
    bookings: {
      ...change(
        confirmedCurrent.length,
        confirmedPrevious.length,
        percentChange,
      ),
      sparkline: trend
        .filter((point) => !point.future)
        .map((point) => ({ key: point.key, value: point.confirmed })),
    },
    bookedHours: change(
      sum(confirmedCurrent.map(durationHours)),
      sum(confirmedPrevious.map(durationHours)),
      percentChange,
    ),
    cancellationRate: change(rate(current), rate(previous), pointChange),
    upcoming: {
      total: upcomingConfirmed.length,
      today: upcomingConfirmed.filter(
        (booking) => toDayKey(new Date(booking.startAt)) === todayKey,
      ).length,
      nextWeek,
    },
    fillRate: {
      booked: nextWeek,
      open: openSlots,
      rate: nextWeek + openSlots > 0 ? nextWeek / (nextWeek + openSlots) : 0,
    },
    trend,
    todayKey,
    byEventType: shares(eventTypeTotals, eventTypeNames, BREAKDOWN_LIMIT),
    byResource: shares(resourceTotals, resourceNames, BREAKDOWN_LIMIT),
    heatmap: buildHeatmap(breakdownWindow, timeZone),
  };
}
