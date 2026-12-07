import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { PageBody, PageHeader } from '@/components/page-header';
import { ResourceEditor } from '@/components/resources/resource-editor';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

export default async function ResourcePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const queryClient = getQueryClient();
  const [resources] = await Promise.all([
    queryClient.fetchQuery(trpc.resources.list.queryOptions()),
    queryClient.prefetchQuery(trpc.bookingRules.get.queryOptions()),
  ]);
  const resource = resources.find((r) => r.id === id);
  if (!resource) notFound();

  return (
    <HydrateClient>
      <PageBody>
        <PageHeader
          title={resource.name}
          description="Name, capacity and when this resource can be booked."
        />
        <ResourceEditor id={id} />
      </PageBody>
    </HydrateClient>
  );
}
