'use client';

import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { authClient } from '@/lib/auth/client';
import { useTRPC } from '@/trpc/provider';

export function useCurrentMembership() {
  const trpc = useTRPC();
  return useSuspenseQuery(trpc.organizations.current.queryOptions()).data;
}

export function useSwitchOrganization() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useCallback(
    async (organizationId: string | null, redirectTo = '/') => {
      const { error } = await authClient.organization.setActive({
        organizationId,
      });
      if (error) throw new Error(error.message);
      queryClient.clear();
      router.replace(redirectTo);
      router.refresh();
    },
    [queryClient, router],
  );
}
