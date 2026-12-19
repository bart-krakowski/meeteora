'use client';

import type { MemberRole } from '@meeteora/contracts';
import { Badge } from '@meeteora/ui/components/badge';
import { Button } from '@meeteora/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@meeteora/ui/components/card';
import { Field, FieldLabel } from '@meeteora/ui/components/field';
import { Input } from '@meeteora/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@meeteora/ui/components/select';
import { toast } from '@meeteora/ui/components/sonner';
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { useId, useState } from 'react';
import { CopyLinkButton } from '@/components/events/copy-link-button';
import { formatDateTime } from '@/lib/format';
import { useViewerTimeZone } from '@/components/time-zone-select';
import { useTRPC } from '@/trpc/provider';

const ROLE_OPTIONS: Array<{ value: MemberRole; label: string }> = [
  { value: 'member', label: 'Member' },
  { value: 'owner', label: 'Owner' },
];

export function InvitationsCard() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const timeZone = useViewerTimeZone();
  const { data: invitations } = useSuspenseQuery(
    trpc.organizations.invitations.queryOptions(),
  );
  const [role, setRole] = useState<MemberRole>('member');
  const [email, setEmail] = useState('');
  const roleId = useId();
  const emailId = useId();

  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: trpc.organizations.invitations.queryKey(),
    });

  const invite = useMutation(
    trpc.organizations.invite.mutationOptions({
      onSuccess: async (invitation) => {
        setEmail('');
        await refresh();
        await navigator.clipboard
          .writeText(`${window.location.origin}/join/${invitation.id}`)
          .then(
            () => toast.success('Invitation created and link copied'),
            () => toast.success('Invitation created'),
          );
      },
      onError: (error) =>
        toast.error(
          error.message || "Couldn't create the invitation. Try again.",
        ),
    }),
  );

  const revoke = useMutation(
    trpc.organizations.revokeInvitation.mutationOptions({
      onSuccess: () => {
        toast.success('Invitation revoked');
        void refresh();
      },
      onError: (error) =>
        toast.error(error.message || "Couldn't revoke it. Try again."),
    }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invite people</CardTitle>
        <CardDescription>
          Invite someone by email, then send them the join link. Only that
          email can accept it, once, within 7 days.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            invite.mutate({ role, email: email.trim() });
          }}
        >
          <Field className="gap-2">
            <FieldLabel htmlFor={roleId}>Role</FieldLabel>
            <Select
              items={ROLE_OPTIONS}
              value={role}
              onValueChange={(next) => {
                if (next === 'owner' || next === 'member') setRole(next);
              }}
            >
              <SelectTrigger id={roleId} className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field className="min-w-48 flex-1 gap-2">
            <FieldLabel htmlFor={emailId}>Email</FieldLabel>
            <Input
              id={emailId}
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
            />
          </Field>
          <Button type="submit" disabled={invite.isPending}>
            {invite.isPending ? 'Inviting…' : 'Invite'}
          </Button>
        </form>

        {invitations.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No pending invitations.
          </p>
        ) : (
          <ul className="flex flex-col divide-y">
            {invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {invitation.email}
                    <Badge variant="secondary" className="capitalize">
                      {invitation.role}
                    </Badge>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    By {invitation.invitedBy} · expires{' '}
                    {formatDateTime(invitation.expiresAt, timeZone)}
                  </span>
                </div>
                <div className="flex shrink-0 gap-2">
                  <CopyLinkButton path={`/join/${invitation.id}`} />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate({ id: invitation.id })}
                  >
                    Revoke
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
