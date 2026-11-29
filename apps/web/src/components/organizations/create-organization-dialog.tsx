"use client";

import { Button } from "@meeteora/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@meeteora/ui/components/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@meeteora/ui/components/field";
import { Input } from "@meeteora/ui/components/input";
import { toast } from "@meeteora/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useSwitchOrganization } from "@/lib/organizations/hooks";
import { useTRPC } from "@/trpc/provider";
import { browserTimeZone, TimeZoneSelect } from "./time-zone-select";

export function CreateOrganizationDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const trpc = useTRPC();
  const switchOrganization = useSwitchOrganization();
  const [name, setName] = useState("");
  const [timeZone, setTimeZone] = useState(browserTimeZone);
  const nameId = useId();
  const timeZoneId = useId();

  const create = useMutation(
    trpc.organizations.create.mutationOptions({
      onSuccess: async (organization) => {
        onOpenChange(false);
        toast.success(`${organization.name} created`);
        await switchOrganization(organization.id, "/resources");
      },
      onError: (error) =>
        toast.error(error.message || "Couldn't create it. Try again."),
    }),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next) {
          setName("");
          setTimeZone(browserTimeZone());
        }
      }}
    >
      <DialogContent>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) create.mutate({ name: name.trim(), timeZone });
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
            <Field className="gap-2">
              <FieldLabel htmlFor={timeZoneId}>Time zone</FieldLabel>
              <TimeZoneSelect
                id={timeZoneId}
                value={timeZone}
                onChange={setTimeZone}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="ghost" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={!name.trim() || create.isPending}>
              {create.isPending ? "Creating…" : "Create organization"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
