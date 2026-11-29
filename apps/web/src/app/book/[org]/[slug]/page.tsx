import { connection } from "next/server";
import { notFound } from "next/navigation";
import { TRPCError } from "@trpc/server";
import { BookingForm } from "@/components/booking/booking-form";
import { Logo } from "@/components/logo";
import { api } from "@/trpc/server";
import { BadgeCheckIcon } from "@meeteora/ui/components/icons";

async function findOrganization(org: string) {
  try {
    return await api.publicBooking.organization({ org });
  } catch (error) {
    if (error instanceof TRPCError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

export default async function BookPage({
  params,
  searchParams,
}: PageProps<"/book/[org]/[slug]">) {
  await connection();
  const { org, slug } = await params;
  const { booked } = await searchParams;

  const organization = await findOrganization(org);
  if (!organization) notFound();

  const eventTypes = await api.publicBooking.eventTypes({ org });
  const eventType = eventTypes.find((candidate) => candidate.slug === slug);
  if (!eventType) notFound();

  if (booked === "1") {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <BadgeCheckIcon className="size-12 text-primary" />
        <h1 className="text-xl font-semibold">Booking confirmed</h1>
        <p className="text-sm text-muted-foreground">
          You're booked for {eventType.name} with {organization.name}. See you
          soon.
        </p>
      </main>
    );
  }

  const { slots } = await api.publicBooking.slots({ org });
  const available = slots
    .filter((slot) => slot.ruleId === eventType.id)
    .map((slot) => ({
      start: new Date(slot.startEpochMs).toISOString(),
      end: new Date(slot.endEpochMs).toISOString(),
    }));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-2">
        <Logo className="size-8" />
        <p className="mt-4 text-sm font-medium text-muted-foreground">
          {organization.name}
        </p>
        <h1 className="text-2xl font-semibold">{eventType.name}</h1>
        <p className="text-sm text-muted-foreground">
          {eventType.durationMinutes} minutes · {organization.timeZone} time
        </p>
      </header>
      {available.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No available times right now. Check back later.
        </p>
      ) : (
        <BookingForm
          org={org}
          slug={slug}
          ruleId={eventType.id}
          slots={available}
          timeZone={organization.timeZone}
        />
      )}
    </main>
  );
}
