"use client";

import { Badge } from "@meeteora/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@meeteora/ui/components/card";
import { useSuspenseQuery } from "@tanstack/react-query";
import { formatDateTime } from "@/lib/format";
import { useViewerTimeZone } from "@/components/time-zone-select";
import { useTRPC } from "@/trpc/provider";

export function MembersCard() {
  const trpc = useTRPC();
  const timeZone = useViewerTimeZone();
  const { data: members } = useSuspenseQuery(
    trpc.organizations.members.queryOptions(),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Members</CardTitle>
        <CardDescription>
          Owners manage settings, invites and deletion. Members use the
          calendar, bookings and resources.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y">
          {members.map((member) => (
            <li
              key={member.userId}
              className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">
                  {member.name}
                </span>
                <span className="truncate text-sm text-muted-foreground">
                  {member.email}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  Joined {formatDateTime(member.joinedAt, timeZone)}
                </span>
                <Badge
                  variant={member.role === "owner" ? "default" : "secondary"}
                  className="capitalize"
                >
                  {member.role}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
