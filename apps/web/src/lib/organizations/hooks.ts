"use client";

import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { useTRPC } from "@/trpc/provider";
import { clearOrganizationAction, switchOrganizationAction } from "./actions";

export function useCurrentMembership() {
  const trpc = useTRPC();
  return useSuspenseQuery(trpc.organizations.current.queryOptions()).data;
}

export function useTimeZone(): string {
  return useCurrentMembership().organization.timeZone;
}

export function useSwitchOrganization() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useCallback(
    async (organizationId: string | null, redirectTo = "/") => {
      if (organizationId) await switchOrganizationAction(organizationId);
      else await clearOrganizationAction();
      queryClient.clear();
      router.replace(redirectTo);
      router.refresh();
    },
    [queryClient, router],
  );
}
