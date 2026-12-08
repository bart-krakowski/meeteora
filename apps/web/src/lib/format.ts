const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(
  key: string,
  timeZone: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const cacheKey = `${key}|${timeZone}`;
  let format = formatters.get(cacheKey);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, { ...options, timeZone });
    formatters.set(cacheKey, format);
  }
  return format;
}

export function formatDateTime(iso: string, timeZone: string): string {
  return formatter('dateTime', timeZone, 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function dayKey(iso: string, timeZone: string): string {
  return formatter('dayKey', timeZone, 'en-CA', {}).format(new Date(iso));
}

export function formatDayHeading(iso: string, timeZone: string): string {
  return formatter('dayHeading', timeZone, 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(iso));
}

export function formatTime(iso: string, timeZone: string): string {
  return formatter('time', timeZone, 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatShortDateTime(iso: string, timeZone: string): string {
  return formatter('shortDateTime', timeZone, 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

const relativeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
  ['second', 1],
];

export function formatRelative(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  const [unit, size] =
    RELATIVE_UNITS.find(
      ([, unitSeconds]) => Math.abs(seconds) >= unitSeconds,
    ) ?? RELATIVE_UNITS[RELATIVE_UNITS.length - 1];
  return relativeFormat.format(Math.round(seconds / size), unit);
}
