'use client';

import { Button } from '@meeteora/ui/components/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@meeteora/ui/components/dialog';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@meeteora/ui/components/field';
import { Input } from '@meeteora/ui/components/input';
import { toast } from '@meeteora/ui/components/sonner';
import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useSwitchOrganization } from '@/lib/organizations/hooks';
import { useTRPC } from '@/trpc/provider';

export function CreateOrganizationDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const trpc = useTRPC();
  const switchOrganization = useSwitchOrganization();
  const [name, setName] = useState('');
  const nameId = useId();

  const close = () => {
    setName('');
    onOpenChange(false);
  };

  const create = useMutation(
    trpc.organizations.create.mutationOptions({
      onSuccess: async (organization) => {
        close();
        toast.success(`${organization.name} created`);
        await switchOrganization(organization.id, '/resources');
      },
      onError: (error) =>
        toast.error(error.message || "Couldn't create it. Try again."),
    }),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) onOpenChange(true);
        else if (!create.isPending) close();
      }}
    >
      <DialogContent>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) create.mutate({ name: name.trim() });
          }}
        >
          <DialogHeader>
            <DialogTitle>New organization</DialogTitle>
            <DialogDescription>
              A separate workspace with its own resources, event types, bookings
              and members. You'll be its owner.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field className="gap-2">
              <FieldLabel htmlFor={nameId}>Name</FieldLabel>
              <Input
                id={nameId}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Acme Clinic"
                maxLength={80}
                autoFocus
              />
              <FieldDescription>
                Its booking link is made from the name; change it later in
                Settings.
              </FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose
              disabled={create.isPending}
              render={<Button type="button" variant="ghost" />}
            >
              Cancel
            </DialogClose>
            <Button type="submit" disabled={!name.trim() || create.isPending}>
              {create.isPending ? 'Creating…' : 'Create organization'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
