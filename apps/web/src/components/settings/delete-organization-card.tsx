'use client';

import { Button } from '@meeteora/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@meeteora/ui/components/card';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@meeteora/ui/components/dialog';
import { Field, FieldLabel } from '@meeteora/ui/components/field';
import { Input } from '@meeteora/ui/components/input';
import { toast } from '@meeteora/ui/components/sonner';
import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';
import {
  useCurrentMembership,
  useSwitchOrganization,
} from '@/lib/organizations/hooks';
import { useTRPC } from '@/trpc/provider';

export function DeleteOrganizationCard() {
  const trpc = useTRPC();
  const { organization } = useCurrentMembership();
  const switchOrganization = useSwitchOrganization();
  const [open, setOpen] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState('');
  const confirmId = useId();

  const remove = useMutation(
    trpc.organizations.delete.mutationOptions({
      onSuccess: async () => {
        setOpen(false);
        toast.success(`${organization.name} deleted`);
        await switchOrganization(null);
      },
      onError: (error) =>
        toast.error(error.message || "Couldn't delete it. Try again."),
    }),
  );

  const confirmed = confirmSlug === organization.slug;

  return (
    <Card className="ring-1 ring-destructive/30">
      <CardHeader>
        <CardTitle>Delete organization</CardTitle>
        <CardDescription>
          Permanently deletes {organization.name} with all its resources, event
          types, bookings, join links and memberships. Its booking links stop
          working. This can't be undone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Dialog
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (next) setConfirmSlug('');
          }}
        >
          <DialogTrigger
            render={<Button variant="destructive">Delete organization</Button>}
          />
          <DialogContent>
            <form
              className="flex flex-col gap-6"
              onSubmit={(event) => {
                event.preventDefault();
                if (confirmed) remove.mutate({ confirmSlug });
              }}
            >
              <DialogHeader>
                <DialogTitle>Delete {organization.name}?</DialogTitle>
                <DialogDescription>
                  Every resource, event type and booking in it is deleted for
                  all members. This can't be undone.
                </DialogDescription>
              </DialogHeader>
              <Field className="gap-2">
                <FieldLabel htmlFor={confirmId}>
                  Type <span className="font-mono">{organization.slug}</span> to
                  confirm
                </FieldLabel>
                <Input
                  id={confirmId}
                  value={confirmSlug}
                  onChange={(event) => setConfirmSlug(event.target.value)}
                  autoComplete="off"
                  autoFocus
                />
              </Field>
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="ghost" />}>
                  Cancel
                </DialogClose>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={!confirmed || remove.isPending}
                >
                  {remove.isPending ? 'Deleting…' : 'Delete forever'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
