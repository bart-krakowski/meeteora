import { connection } from 'next/server';
import { PageBody, PageHeader } from '@/components/page-header';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { EventsTable } from './events-table';

export async function EventsView() {
  await connection();
  await getQueryClient().prefetchQuery(trpc.publicEvents.list.queryOptions());

  return (
    <HydrateClient>
      <PageBody>
        <PageHeader
          title="Events"
          description="Share an event's link; guests register on its invitation page."
        />
        <EventsTable />
      </PageBody>
    </HydrateClient>
  );
}
