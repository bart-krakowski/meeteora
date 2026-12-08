'use client';

import {
  type ResourceHours,
  type TimeRange,
  type Weekday,
  type WeeklyHours,
  WEEKDAYS,
} from '@meeteora/contracts';
import { Button } from '@meeteora/ui/components/button';
import { Calendar } from '@meeteora/ui/components/calendar';
import { Checkbox } from '@meeteora/ui/components/checkbox';
import { CloseIcon, CopyIcon, PlusIcon } from '@meeteora/ui/components/icons';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@meeteora/ui/components/select';

const DAY_LABELS: Record<Weekday, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

const DAY_SHORT: Record<Weekday, string> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

const DEFAULT_RANGE: TimeRange = { start: '09:00', end: '17:00' };
const MAX_RANGES_PER_DAY = 8;

const dayOffFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatDayOff(day: string): string {
  return dayOffFormat.format(new Date(`${day}T00:00:00Z`));
}

export function rangeErrors(
  weekly: WeeklyHours,
): Partial<Record<Weekday, string>> {
  const errors: Partial<Record<Weekday, string>> = {};
  for (const day of WEEKDAYS) {
    const ranges = weekly[day].toSorted((a, b) =>
      a.start.localeCompare(b.start),
    );
    for (const [index, range] of ranges.entries()) {
      if (!range.start || !range.end) {
        errors[day] = 'Fill in both times.';
      } else if (range.end <= range.start) {
        errors[day] = `${range.start}–${range.end} ends before it starts.`;
      } else if (index > 0 && range.start < ranges[index - 1].end) {
        errors[day] = 'Ranges overlap.';
      }
      if (errors[day]) break;
    }
  }
  return errors;
}

function formatRanges(ranges: Array<TimeRange>): string {
  return ranges.map((range) => `${range.start}–${range.end}`).join(', ');
}

export function summarizeHours({ weekly, daysOff }: ResourceHours): string {
  const groups: Array<{ from: Weekday; to: Weekday; hours: string }> = [];
  for (const day of WEEKDAYS) {
    if (weekly[day].length === 0) continue;
    const hours = formatRanges(weekly[day]);
    const last = groups.at(-1);
    const previousDay = WEEKDAYS[WEEKDAYS.indexOf(day) - 1];
    if (last && last.hours === hours && last.to === previousDay) {
      last.to = day;
    } else {
      groups.push({ from: day, to: day, hours });
    }
  }
  const weeklyText =
    groups.length === 0
      ? 'Closed'
      : groups
          .map(({ from, to, hours }) =>
            from === to
              ? `${DAY_SHORT[from]} ${hours}`
              : `${DAY_SHORT[from]}–${DAY_SHORT[to]} ${hours}`,
          )
          .join('; ');
  const count = daysOff.length;
  return count === 0
    ? weeklyText
    : `${weeklyText} · ${count} ${count === 1 ? 'day' : 'days'} off`;
}

const QUARTER_HOURS = Array.from({ length: 97 }, (_, i) => {
  const minutes = i * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});
const START_TIMES = QUARTER_HOURS.slice(0, -1);
const END_TIMES = QUARTER_HOURS.slice(1);

function TimeSelect({
  options,
  value,
  invalid,
  onChange,
  'aria-label': ariaLabel,
}: {
  options: Array<string>;
  value: string;
  invalid: boolean;
  onChange: (time: string) => void;
  'aria-label': string;
}) {
  const times = options.includes(value)
    ? options
    : [...options, value].toSorted();
  return (
    <Select
      items={times.map((time) => ({ value: time, label: time }))}
      value={value}
      onValueChange={(time) => {
        if (time) onChange(time);
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        aria-invalid={invalid}
        className="w-28 tabular-nums"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-72">
        {times.map((time) => (
          <SelectItem key={time} value={time} className="tabular-nums">
            {time}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function WeeklyHoursEditor({
  value,
  onChange,
}: {
  value: WeeklyHours;
  onChange: (weekly: WeeklyHours) => void;
}) {
  const errors = rangeErrors(value);
  const setDay = (day: Weekday, ranges: Array<TimeRange>) =>
    onChange({ ...value, [day]: ranges });

  const copyToWeekdays = (from: Weekday) => {
    const weekly = { ...value };
    for (const day of WEEKDAYS) {
      if (day === 'saturday' || day === 'sunday') continue;
      weekly[day] = value[from].map((range) => ({ ...range }));
    }
    onChange(weekly);
  };

  return (
    <div className="flex flex-col divide-y">
      {WEEKDAYS.map((day) => {
        const ranges = value[day];
        const open = ranges.length > 0;
        return (
          <div
            key={day}
            className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start"
          >
            <label className="flex h-9 w-32 shrink-0 items-center gap-2 text-sm font-medium">
              <Checkbox
                checked={open}
                onCheckedChange={(checked) =>
                  setDay(day, checked ? [{ ...DEFAULT_RANGE }] : [])
                }
              />
              {DAY_LABELS[day]}
            </label>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {!open && (
                <p className="flex h-9 items-center text-sm text-muted-foreground">
                  Closed
                </p>
              )}
              {ranges.map((range, index) => (
                <div key={index} className="flex items-center gap-2">
                  <TimeSelect
                    options={START_TIMES}
                    value={range.start}
                    aria-label={`${DAY_LABELS[day]} range ${index + 1} start`}
                    invalid={Boolean(errors[day])}
                    onChange={(start) =>
                      setDay(
                        day,
                        ranges.map((r, i) =>
                          i === index ? { ...r, start } : r,
                        ),
                      )
                    }
                  />
                  <span className="text-muted-foreground">–</span>
                  <TimeSelect
                    options={END_TIMES}
                    value={range.end}
                    aria-label={`${DAY_LABELS[day]} range ${index + 1} end`}
                    invalid={Boolean(errors[day])}
                    onChange={(end) =>
                      setDay(
                        day,
                        ranges.map((r, i) => (i === index ? { ...r, end } : r)),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove range"
                    onClick={() =>
                      setDay(
                        day,
                        ranges.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <CloseIcon />
                  </Button>
                </div>
              ))}
              {errors[day] && (
                <p className="text-sm text-destructive">{errors[day]}</p>
              )}
            </div>
            {open && (
              <div className="flex shrink-0 gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Add a range on ${DAY_LABELS[day]}`}
                  title="Add a range"
                  disabled={ranges.length >= MAX_RANGES_PER_DAY}
                  onClick={() => {
                    const last = ranges.at(-1);
                    setDay(day, [
                      ...ranges,
                      last && last.end < '23:00'
                        ? { start: last.end, end: '23:00' }
                        : { ...DEFAULT_RANGE },
                    ]);
                  }}
                >
                  <PlusIcon />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Copy ${DAY_LABELS[day]} to Monday–Friday`}
                  title="Copy to Monday–Friday"
                  onClick={() => copyToWeekdays(day)}
                >
                  <CopyIcon />
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const MAX_DAYS_OFF = 366;

function parseDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function DaysOffEditor({
  value,
  onChange,
  timeZone,
}: {
  value: Array<string>;
  onChange: (daysOff: Array<string>) => void;
  timeZone: string;
}) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone }).format(
    new Date(),
  );
  const past = value.filter((day) => day < today);

  return (
    <div className="flex flex-col gap-4">
      <Calendar
        mode="multiple"
        numberOfMonths={2}
        weekStartsOn={1}
        defaultMonth={parseDay(today)}
        startMonth={parseDay(today)}
        disabled={{ before: parseDay(today) }}
        selected={value.map(parseDay)}
        max={MAX_DAYS_OFF}
        onSelect={(dates = []) =>
          onChange([...new Set([...past, ...dates.map(formatDay)])].toSorted())
        }
        className="w-fit rounded-lg border"
      />
      {value.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No days off. Click dates above to add them.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {value.map((day) => (
            <li
              key={day}
              className={
                day < today
                  ? 'flex items-center gap-1 rounded-full bg-muted py-1 pr-1 pl-3 text-sm text-muted-foreground'
                  : 'flex items-center gap-1 rounded-full bg-muted py-1 pr-1 pl-3 text-sm'
              }
            >
              {formatDayOff(day)}
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Remove ${formatDayOff(day)}`}
                onClick={() => onChange(value.filter((d) => d !== day))}
              >
                <CloseIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
