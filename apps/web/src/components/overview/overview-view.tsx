'use client';

import { Button } from '@meeteora/ui/components/button';
import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useMemo } from 'react';
import { BookingsTable } from '@/components/bookings/bookings-table';
import { useBookingNames } from '@/components/bookings/use-booking-names';
import { PageBody, PageHeader } from '@/components/page-header';
import { useViewerTimeZone } from '@/components/time-zone-select';
import { useTRPC } from '@/trpc/provider';
import { ChangeBadge, KpiCard } from './kpi-card';
import {
  BookingsTrendCard,
  BusiestTimesCard,
  EventTypeDonutCard,
  formatHours,
  ProgressBar,
  ResourceBarListCard,
  Sparkline,
} from './overview-charts';
import {
  computeOverview,
  FILL_RATE_DAYS,
  historyFrom,
  PERIOD_DAYS,
} from './overview-stats';

const VERSUS = `vs previous ${PERIOD_DAYS} days`;

function formatPercent(value: number) {
  return `${(value * 100).toFixed(value > 0 && value < 0.1 ? 1 : 0)}%`;
}

export function OverviewView({ now: nowIso }: { now: string }) {
  const trpc = useTRPC();
  const { data: bookings } = useSuspenseQuery(
    trpc.bookings.list.queryOptions({ from: nowIso }),
  );
  const {
    data: { slots },
  } = useSuspenseQuery(trpc.slots.list.queryOptions());
  const { data: history } = useSuspenseQuery(
    trpc.bookings.list.queryOptions({ from: historyFrom(nowIso) }),
  );
  const { eventTypeNames, resourceNames } = useBookingNames();

  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const timeZone = useViewerTimeZone();
  const stats = useMemo(
    () =>
      computeOverview({
        history,
        upcoming: bookings,
        openSlots: slots.length,
        now,
        timeZone,
        eventTypeNames,
        resourceNames,
      }),
    [
      history,
      bookings,
      slots.length,
      now,
      timeZone,
      eventTypeNames,
      resourceNames,
    ],
  );
  const confirmed = useMemo(
    () => bookings.filter((booking) => booking.status === 'confirmed'),
    [bookings],
  );

  return (
    <PageBody>
      <PageHeader
        title="Overview"
        description="Today's numbers and what's coming up."
      />
      <section className="grid grid-cols-1 gap-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
        <KpiCard
          label={`Bookings · last ${PERIOD_DAYS} days`}
          value={stats.bookings.current}
          badge={<ChangeBadge change={stats.bookings} />}
          summary={`${stats.bookings.label} ${VERSUS}`}
        >
          <Sparkline data={stats.bookings.sparkline} />
        </KpiCard>
        <KpiCard
          label="Upcoming"
          value={stats.upcoming.total}
          summary={
            stats.upcoming.today === 0
              ? 'Nothing else on today'
              : `${stats.upcoming.today} still to come today`
          }
          detail={`${stats.upcoming.nextWeek} in the next ${FILL_RATE_DAYS} days`}
        />
        <KpiCard
          label={`Booked hours · last ${PERIOD_DAYS} days`}
          value={formatHours(stats.bookedHours.current)}
          badge={<ChangeBadge change={stats.bookedHours} />}
          summary={`${stats.bookedHours.label} ${VERSUS}`}
          detail={`${formatHours(stats.bookedHours.previous)} the period before`}
        />
        <KpiCard
          label={`Fill rate · next ${FILL_RATE_DAYS} days`}
          value={formatPercent(stats.fillRate.rate)}
          summary={`${stats.fillRate.booked} booked · ${stats.fillRate.open} open slots`}
          detail={
            <>
              Cancellation rate {formatPercent(stats.cancellationRate.current)}{' '}
              <ChangeBadge
                change={stats.cancellationRate}
                sentiment="lower-is-better"
              />
            </>
          }
        >
          <ProgressBar value={stats.fillRate.rate} />
        </KpiCard>
      </section>

      <section className="grid grid-cols-1 gap-4 @5xl/main:grid-cols-3">
        <BookingsTrendCard
          className="@5xl/main:col-span-2"
          data={stats.trend}
          todayKey={stats.todayKey}
          change={stats.bookings}
        />
        <EventTypeDonutCard data={stats.byEventType} />
      </section>

      <section className="grid grid-cols-1 gap-4 @3xl/main:grid-cols-2">
        <BusiestTimesCard data={stats.heatmap} />
        <ResourceBarListCard data={stats.byResource} />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-base font-medium">
              Upcoming bookings
            </h2>
            <p className="text-sm text-muted-foreground">
              Confirmed appointments, {timeZone} time.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/bookings" />}
          >
            View all
          </Button>
        </div>
        <BookingsTable
          bookings={confirmed}
          eventTypeNames={eventTypeNames}
          resourceNames={resourceNames}
          now={now}
          emptyMessage="No upcoming bookings."
        />
      </section>
    </PageBody>
  );
}
