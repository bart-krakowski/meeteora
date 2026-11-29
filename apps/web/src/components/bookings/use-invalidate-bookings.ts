"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useTRPC } from "@/trpc/provider";

export function useInvalidateBookings() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: trpc.bookings.list.pathKey(),
        }),
        queryClient.invalidateQueries({ queryKey: trpc.slots.list.pathKey() }),
      ]),
    [queryClient, trpc],
  );
}
