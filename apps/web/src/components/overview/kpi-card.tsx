'use client';

import { Badge } from '@meeteora/ui/components/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@meeteora/ui/components/card';
import { ChevronDownIcon, ChevronUpIcon } from '@meeteora/ui/components/icons';
import { cn } from '@meeteora/ui/lib/utils';
import type { ReactNode } from 'react';
import type { Change } from './overview-stats';

export type Sentiment = 'higher-is-better' | 'lower-is-better';

function tone(change: Change, sentiment: Sentiment) {
  if (change.direction === 'flat') return 'neutral';
  const improved =
    (change.direction === 'up') === (sentiment === 'higher-is-better');
  return improved ? 'good' : 'bad';
}

const TONE_CLASS = {
  neutral: 'bg-muted text-muted-foreground',
  good: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  bad: 'bg-destructive/10 text-destructive',
} as const;

export function ChangeBadge({
  change,
  sentiment = 'higher-is-better',
}: {
  change: Change;
  sentiment?: Sentiment;
}) {
  const Arrow = change.direction === 'down' ? ChevronDownIcon : ChevronUpIcon;
  return (
    <Badge
      variant="secondary"
      className={cn('tabular-nums', TONE_CLASS[tone(change, sentiment)])}
    >
      {change.direction !== 'flat' && <Arrow data-icon="inline-start" />}
      {change.short}
    </Badge>
  );
}

export function KpiCard({
  label,
  value,
  badge,
  summary,
  detail,
  children,
}: {
  label: string;
  value: ReactNode;
  badge?: ReactNode;
  summary: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Card size="sm" className="row-span-3 grid grid-rows-subgrid gap-0">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums">
          {value}
        </CardTitle>
        {badge && <CardAction>{badge}</CardAction>}
      </CardHeader>
      <CardContent className="flex flex-col justify-end px-0">
        {children}
      </CardContent>
      <CardFooter className="flex-col items-start gap-0.5 text-sm">
        <span className="font-medium">{summary}</span>
        {detail && <span className="text-muted-foreground">{detail}</span>}
      </CardFooter>
    </Card>
  );
}
