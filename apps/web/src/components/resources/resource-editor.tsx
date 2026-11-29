"use client";

import type { Resource, ResourceHours } from "@meeteora/contracts";
import { Button } from "@meeteora/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@meeteora/ui/components/field";
import { Input } from "@meeteora/ui/components/input";
import { toast } from "@meeteora/ui/components/sonner";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTRPC } from "@/trpc/provider";
import { DaysOffEditor, rangeErrors, WeeklyHoursEditor } from "./hours-editor";
import { MAX_CAPACITY, resourceSchema } from "./resource-dialogs";

interface Draft extends ResourceHours {
  name: string;
  capacity: number;
}

function draftOf({ name, capacity, weekly, daysOff }: Resource): Draft {
  return { name, capacity, weekly, daysOff };
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-4 border-t pt-6 lg:grid-cols-[16rem_1fr] lg:gap-8">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-sm font-medium">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function ResourceEditor({ id }: { id: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { data: resources } = useSuspenseQuery(
    trpc.resources.list.queryOptions(),
  );
  const {
    data: { timeZone },
  } = useSuspenseQuery(trpc.bookingRules.get.queryOptions());
  const resource = resources.find((r) => r.id === id) as Resource;
  const [draft, setDraft] = useState<Draft>(() => draftOf(resource));
  const [submitted, setSubmitted] = useState(false);
  const nameId = useId();
  const capacityId = useId();

  const updateDetails = useMutation(trpc.resources.update.mutationOptions());
  const updateHours = useMutation(trpc.resources.updateHours.mutationOptions());
  const pending = updateDetails.isPending || updateHours.isPending;

  const saved = draftOf(resource);
  const details = resourceSchema.safeParse(draft);
  const fieldErrors = details.success
    ? {}
    : details.error.flatten().fieldErrors;
  const isValid =
    details.success && Object.keys(rangeErrors(draft.weekly)).length === 0;
  const detailsDirty =
    draft.name !== saved.name || draft.capacity !== saved.capacity;
  const hoursDirty =
    JSON.stringify({ weekly: draft.weekly, daysOff: draft.daysOff }) !==
    JSON.stringify({ weekly: saved.weekly, daysOff: saved.daysOff });

  const save = async () => {
    setSubmitted(true);
    if (!isValid || !details.success) return;
    try {
      await Promise.all([
        detailsDirty
          ? updateDetails.mutateAsync({ id, ...details.data })
          : undefined,
        hoursDirty
          ? updateHours.mutateAsync({
              id,
              weekly: draft.weekly,
              daysOff: draft.daysOff,
            })
          : undefined,
      ]);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: trpc.resources.list.queryKey(),
        }),
        hoursDirty
          ? queryClient.invalidateQueries({
              queryKey: trpc.slots.list.queryKey(),
            })
          : undefined,
      ]);
      toast.success(`${details.data.name} saved`);
      router.push("/resources");
    } catch (error) {
      toast.error(
        (error as { message?: string }).message || "Couldn't save. Try again.",
      );
    }
  };

  const showError = (field: "name" | "capacity") =>
    (submitted || draft[field] !== saved[field]) && fieldErrors[field];

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Section
        title="Details"
        description="Existing bookings keep their host. A lower capacity only affects new bookings."
      >
        <FieldGroup className="max-w-md">
          <Field data-invalid={Boolean(showError("name"))} className="gap-2">
            <FieldLabel htmlFor={nameId}>Name</FieldLabel>
            <Input
              id={nameId}
              value={draft.name}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, name: event.target.value }))
              }
              aria-invalid={Boolean(showError("name"))}
              placeholder="e.g. Anna or Room 2"
            />
            {showError("name") && (
              <FieldError
                errors={fieldErrors.name?.map((message) => ({ message }))}
              />
            )}
          </Field>
          <Field
            data-invalid={Boolean(showError("capacity"))}
            className="gap-2"
          >
            <FieldLabel htmlFor={capacityId}>Capacity</FieldLabel>
            <Input
              id={capacityId}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_CAPACITY}
              step={1}
              value={Number.isNaN(draft.capacity) ? "" : draft.capacity}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  capacity: event.target.valueAsNumber,
                }))
              }
              aria-invalid={Boolean(showError("capacity"))}
              className="w-28 tabular-nums"
            />
            <FieldDescription>
              How many bookings may overlap on this resource at once.
            </FieldDescription>
            {showError("capacity") && (
              <FieldError
                errors={fieldErrors.capacity?.map((message) => ({ message }))}
              />
            )}
          </Field>
        </FieldGroup>
      </Section>

      <Section
        title="Weekly hours"
        description={`When ${resource.name} can be booked. Times are in ${timeZone}. Changes only affect new bookings and moves.`}
      >
        <WeeklyHoursEditor
          value={draft.weekly}
          onChange={(weekly) => setDraft((prev) => ({ ...prev, weekly }))}
        />
      </Section>

      <Section
        title="Days off"
        description="Whole days closed, e.g. holidays or leave."
      >
        <DaysOffEditor
          value={draft.daysOff}
          timeZone={timeZone}
          onChange={(daysOff) => setDraft((prev) => ({ ...prev, daysOff }))}
        />
      </Section>

      <div className="flex justify-end gap-2 border-t pt-6">
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link href="/resources" />}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!(detailsDirty || hoursDirty) || !isValid || pending}
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
