import { TRPCError } from '@trpc/server';
import Link from 'next/link';
import { connection } from 'next/server';
import { Button } from '@meeteora/ui/components/button';
import { AcceptInvitationButton } from '@/components/organizations/accept-invitation-button';
import { Logo } from '@/components/logo';
import { getSession } from '@/lib/auth/session';
import { api } from '@/trpc/server';

async function findInvitation(invitationId: string) {
  try {
    return await api.invitations.preview({ invitationId });
  } catch (error) {
    if (error instanceof TRPCError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
}

const UNUSABLE: Record<string, string> = {
  expired: 'This invitation has expired. Ask for a new one.',
  accepted: 'This invitation was already used. Ask for a new one.',
  revoked: 'This invitation was revoked.',
};

export default async function JoinPage({
  params,
}: PageProps<'/join/[invitationId]'>) {
  await connection();
  const { invitationId } = await params;
  const [invitation, session] = await Promise.all([
    findInvitation(invitationId),
    getSession(),
  ]);
  const here = `/join/${encodeURIComponent(invitationId)}`;
  const signedInAsInvitee =
    session?.user.email.toLowerCase() === invitation?.email.toLowerCase();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-12">
      <Logo className="size-8" />
      {!invitation ? (
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold">Invitation not found</h1>
          <p className="text-sm text-muted-foreground">
            Check the link, or ask for a new one.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <h1 className="text-xl font-semibold">
              Join {invitation.organization.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {invitation.invitedBy} invited {invitation.email} as{' '}
              {invitation.role === 'owner' ? 'an owner' : 'a member'}.
            </p>
          </div>
          {invitation.status !== 'pending' ? (
            <p className="text-sm text-muted-foreground">
              {UNUSABLE[invitation.status]}
            </p>
          ) : session && signedInAsInvitee ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Signed in as {session.user.email}.
              </p>
              <AcceptInvitationButton
                invitationId={invitationId}
                organizationName={invitation.organization.name}
              />
            </div>
          ) : session ? (
            <p className="text-sm text-muted-foreground">
              You&apos;re signed in as {session.user.email}. Sign in as{' '}
              {invitation.email} to accept this invitation.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Sign in or create an account as {invitation.email} to accept.
              </p>
              <div className="flex gap-2">
                <Button
                  render={
                    <Link href={`/sign-in?next=${encodeURIComponent(here)}`} />
                  }
                >
                  Sign in
                </Button>
                <Button
                  variant="outline"
                  render={
                    <Link href={`/sign-up?next=${encodeURIComponent(here)}`} />
                  }
                >
                  Create account
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
