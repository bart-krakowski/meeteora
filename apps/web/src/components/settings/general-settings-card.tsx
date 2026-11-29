"use client";

import { Button } from "@meeteora/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@meeteora/ui/components/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@meeteora/ui/components/field";
import { Input } from "@meeteora/ui/components/input";
import { toast } from "@meeteora/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { TimeZoneSelect } from "@/components/organizations/time-zone-select";
import { useCurrentMembership } from "@/lib/organizations/hooks";
import { useTRPC } from "@/trpc/provider";

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

function slugError(slug: string): string | undefined {
  if (SLUG.test(slug)) return undefined;
  return "3–40 lowercase letters, digits or dashes; start and end with a letter or digit.";
}

export function GeneralSettingsCard({ canEdit }: { canEdit: boolean }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { organization } = useCurrentMembership();
  const [name, setName] = useState(organization.name);
  const [slug, setSlug] = useState(organization.slug);
  const [timeZone, setTimeZone] = useState(organization.timeZone);
  const [origin, setOrigin] = useState("");
  const nameId = useId();
  const slugId = useId();
  const timeZoneId = useId();

  useEffect(() => setOrigin(window.location.origin), []);

  const save = useMutation(
    trpc.organizations.update.mutationOptions({
      onSuccess: () => {
        toast.success("Settings saved");
        void queryClient.invalidateQueries();
        router.refresh();
      },
      onError: (error) =>
        toast.error(error.message || "Couldn't save. Try again."),
    }),
  );

  const trimmedName = name.trim();
  const nameInvalid = !trimmedName || trimmedName.length > 80;
  const slugInvalid = slugError(slug);
  const changes = {
    ...(trimmedName !== organization.name && { name: trimmedName }),
    ...(slug !== organization.slug && { slug }),
    ...(timeZone !== organization.timeZone && { timeZone }),
  };
  const isDirty = Object.keys(changes).length > 0;

  return (
    <Card>
      <form
        className="contents"
        onSubmit={(event) => {
          event.preventDefault();
          if (isDirty && !nameInvalid && !slugInvalid) save.mutate(changes);
        }}
      >
        <CardHeader>
          <CardTitle>General</CardTitle>
          <CardDescription>
            How this organization is named, found and scheduled.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={nameInvalid} className="gap-2">
              <FieldLabel htmlFor={nameId}>Name</FieldLabel>
              <Input
                id={nameId}
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={!canEdit}
                maxLength={80}
                aria-invalid={nameInvalid}
                className="max-w-sm"
              />
              {nameInvalid && (
                <FieldError errors={[{ message: "Enter a name." }]} />
              )}
            </Field>
            <Field data-invalid={Boolean(slugInvalid)} className="gap-2">
              <FieldLabel htmlFor={slugId}>Booking link</FieldLabel>
              <div className="flex max-w-xl items-center gap-0 rounded-3xl bg-input/50 pl-3 text-sm">
                <span className="shrink-0 text-muted-foreground">
                  {origin}/book/
                </span>
                <Input
                  id={slugId}
                  value={slug}
                  onChange={(event) =>
                    setSlug(event.target.value.toLowerCase())
                  }
                  disabled={!canEdit}
                  maxLength={40}
                  aria-invalid={Boolean(slugInvalid)}
                  className="min-w-0 flex-1 bg-transparent pl-0"
                />
              </div>
              {slugInvalid ? (
                <FieldError errors={[{ message: slugInvalid }]} />
              ) : (
                <FieldDescription>
                  {slug !== organization.slug
                    ? "Links already shared with the old address will stop working."
                    : "Guests book at this address followed by the event type."}
                </FieldDescription>
              )}
            </Field>
            <Field className="gap-2">
              <FieldLabel htmlFor={timeZoneId}>Time zone</FieldLabel>
              {canEdit ? (
                <TimeZoneSelect
                  id={timeZoneId}
                  value={timeZone}
                  onChange={setTimeZone}
                />
              ) : (
                <Input
                  id={timeZoneId}
                  value={timeZone}
                  disabled
                  className="max-w-sm"
                />
              )}
              <FieldDescription>
                Resource hours, days off and every date in the app are read in
                this zone. Changing it keeps bookings at the same moment, so
                their local times shift.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
        {canEdit && (
          <CardFooter className="justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!isDirty || save.isPending}
              onClick={() => {
                setName(organization.name);
                setSlug(organization.slug);
                setTimeZone(organization.timeZone);
              }}
            >
              Reset
            </Button>
            <Button
              type="submit"
              disabled={
                !isDirty || nameInvalid || Boolean(slugInvalid) || save.isPending
              }
            >
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </CardFooter>
        )}
      </form>
    </Card>
  );
}
