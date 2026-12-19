'use client';

import { Button } from '@meeteora/ui/components/button';
import { toast } from '@meeteora/ui/components/sonner';
import { useMutation } from '@tanstack/react-query';
import { useSwitchOrganization } from '@/lib/organizations/hooks';
import { useTRPC } from '@/trpc/provider';

export function AcceptInvitationButton({
  invitationId,
  organizationName,
}: {
  invitationId: string;
  organizationName: string;
}) {
  const trpc = useTRPC();
  const switchOrganization = useSwitchOrganization();
  const accept = useMutation(
    trpc.invitations.accept.mutationOptions({
      onSuccess: async ({ organization }) => {
        toast.success(`You joined ${organization.name}`);
        await switchOrganization(organization.id, '/');
      },
    }),
  );

  return (
    <div className="flex flex-col gap-2">
      <Button
        disabled={accept.isPending || accept.isSuccess}
        onClick={() => accept.mutate({ invitationId })}
      >
        {accept.isPending ? 'Joining…' : `Join ${organizationName}`}
      </Button>
      {accept.isError && (
        <p role="alert" className="text-sm text-destructive">
          {accept.error.message || "Couldn't join. Try again."}
        </p>
      )}
    </div>
  );
}
