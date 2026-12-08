import { connection } from 'next/server';
import { SettingsView } from '@/components/settings/settings-view';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

export default async function SettingsPage() {
  await connection();
  const queryClient = getQueryClient();
  const { role } = await queryClient.fetchQuery(
    trpc.organizations.current.queryOptions(),
  );
  await Promise.all([
    queryClient.prefetchQuery(trpc.organizations.members.queryOptions()),
    queryClient.prefetchQuery(trpc.eventTypes.list.queryOptions()),

    role === 'owner'
      ? queryClient.prefetchQuery(trpc.organizations.invitations.queryOptions())
      : undefined,
  ]);

  return (
    <HydrateClient>
      <SettingsView />
    </HydrateClient>
  );
}
