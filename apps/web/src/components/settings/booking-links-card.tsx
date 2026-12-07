'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@meeteora/ui/components/card';
import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { CopyLinkButton } from '@/components/events/copy-link-button';
import { useCurrentMembership } from '@/lib/organizations/hooks';
import { useTRPC } from '@/trpc/provider';

export function BookingLinksCard() {
  const trpc = useTRPC();
  const { organization } = useCurrentMembership();
  const { data: eventTypes } = useSuspenseQuery(
    trpc.eventTypes.list.queryOptions(),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Booking links</CardTitle>
        <CardDescription>
          Share these so guests can book. Anyone with a link can see open times
          and book without an account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {eventTypes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No event types yet, so there's nothing to book.
          </p>
        ) : (
          <ul className="flex flex-col divide-y">
            {eventTypes.map((eventType) => {
              const path = `/book/${organization.slug}/${eventType.slug}`;
              return (
                <li
                  key={eventType.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm font-medium">
                      {eventType.name}
                    </span>
                    <Link
                      href={path}
                      target="_blank"
                      className="truncate text-sm text-muted-foreground underline-offset-4 hover:underline"
                    >
                      {path}
                    </Link>
                  </div>
                  <CopyLinkButton path={path} />
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
