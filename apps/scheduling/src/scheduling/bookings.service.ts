import { Inject, Injectable } from "@nestjs/common";
import { RpcException } from "@nestjs/microservices";
import {
  type Booking,
  type BookingIdRequest,
  type CreateBookingRequest,
  Events,
  type ListBookingsRequest,
  type RescheduleBookingRequest,
  type RpcError,
} from "@meeteora/contracts";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { DATABASE, type Database } from "../database/database";
import { bookings, eventTypes, outbox } from "@meeteora/db";
import { parseInstant } from "./instant";
import { BookingRulesService } from "./booking-rules.service";
import { SlotsService } from "./slots.service";
import { resourceTimeZone } from "./resource-time-zone";

const LIST_LIMIT = 200;
const MINUTE_MS = 60_000;

function rpcError(status: number, message: string): RpcException {
  return new RpcException({ status, message } satisfies RpcError);
}

function formatInstant(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(instant);
}

function formatNotice(minutes: number): string {
  if (minutes % 60 !== 0) return `${minutes} min`;
  return `${minutes / 60}h`;
}

function toBooking(row: typeof bookings.$inferSelect): Booking {
  return {
    status: row.status,
    attendee: { name: row.attendeeName, email: row.attendeeEmail },
    id: row.id,
    organizationId: row.organizationId,
    ruleId: row.ruleId,
    resourceId: row.resourceId,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
  };
}

async function lockOrganization(
  tx: Pick<Database, "execute">,
  organizationId: string,
): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${`bookings:${organizationId}`}))`,
  );
}

@Injectable()
export class BookingsService {
  @Inject(DATABASE)
  private readonly db: Database;

  constructor(
    @Inject(SlotsService) private readonly slots: SlotsService,
    @Inject(BookingRulesService)
    private readonly bookingRules: BookingRulesService,
  ) {}

  async create({
    organizationId,
    ruleId,
    start,
    attendee,
  }: CreateBookingRequest): Promise<Booking> {
    const startAt = parseInstant(start);

    const row = await this.db.transaction(async (tx) => {
      await lockOrganization(tx, organizationId);

      const [rule] = await tx
        .select({ id: eventTypes.id })
        .from(eventTypes)
        .where(
          and(
            eq(eventTypes.id, ruleId),
            eq(eventTypes.organizationId, organizationId),
          ),
        );
      if (!rule) throw rpcError(404, `Unknown rule: ${ruleId}`);

      const slot = await this.slots.find(organizationId, ruleId, startAt, tx);
      const resourceId = slot?.availableResourceIds[0];
      if (!slot || !resourceId) throw rpcError(409, "Slot is not available");

      const [inserted] = await tx
        .insert(bookings)
        .values({
          organizationId,
          ruleId,
          resourceId,
          attendeeName: attendee.name,
          attendeeEmail: attendee.email,
          startAt: new Date(slot.startEpochMs),
          endAt: new Date(slot.endEpochMs),
        })
        .returning();
      await this.queueEvent(tx, Events.bookingCreated, toBooking(inserted));
      return inserted;
    });

    return toBooking(row);
  }

  async reschedule({
    organizationId,
    id,
    start,
  }: RescheduleBookingRequest): Promise<Booking> {
    const startAt = parseInstant(start);

    const row = await this.db.transaction(async (tx) => {
      await lockOrganization(tx, organizationId);

      const [booking] = await tx
        .select()
        .from(bookings)
        .where(
          and(
            eq(bookings.id, id),
            eq(bookings.organizationId, organizationId),
          ),
        );
      if (!booking) throw rpcError(404, `Unknown booking: ${id}`);
      if (booking.status !== "confirmed") {
        throw rpcError(409, "Only confirmed bookings can be moved");
      }
      if (booking.startAt.getTime() === startAt.getTime()) return booking;
      const { minNoticeMinutes } = await this.bookingRules.settings(
        organizationId,
        tx,
      );
      const earliest = Date.now() + minNoticeMinutes * MINUTE_MS;
      if (startAt.getTime() < earliest) {
        const timeZone = await resourceTimeZone(
          tx,
          organizationId,
          booking.resourceId,
        );
        throw rpcError(
          409,
          `Too soon: bookings need ${formatNotice(minNoticeMinutes)} notice. Earliest: ${formatInstant(new Date(earliest), timeZone)}`,
        );
      }

      const slot = await this.slots.find(
        organizationId,
        booking.ruleId,
        startAt,
        tx,
        id,
      );
      if (!slot) {
        throw rpcError(
          409,
          "That time isn't an open slot for this event type (check the host's hours and the slot grid)",
        );
      }
      if (!slot.availableResourceIds.includes(booking.resourceId)) {
        throw rpcError(409, "The host is already fully booked at that time");
      }

      const [updated] = await tx
        .update(bookings)
        .set({
          startAt: new Date(slot.startEpochMs),
          endAt: new Date(slot.endEpochMs),
        })
        .where(eq(bookings.id, id))
        .returning();
      await this.queueEvent(tx, Events.bookingRescheduled, toBooking(updated));
      return updated;
    });

    return toBooking(row);
  }

  async list({
    organizationId,
    from,
  }: ListBookingsRequest): Promise<Array<Booking>> {
    const rows = await this.db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.organizationId, organizationId),
          gte(bookings.startAt, parseInstant(from)),
        ),
      )
      .orderBy(asc(bookings.startAt))
      .limit(LIST_LIMIT);
    return rows.map(toBooking);
  }

  async get({ organizationId, id }: BookingIdRequest): Promise<Booking> {
    const [row] = await this.db
      .select()
      .from(bookings)
      .where(
        and(eq(bookings.id, id), eq(bookings.organizationId, organizationId)),
      );
    if (!row) throw rpcError(404, `Unknown booking: ${id}`);
    return toBooking(row);
  }

  async cancel({ organizationId, id }: BookingIdRequest): Promise<Booking> {
    const row = await this.db.transaction(async (tx) => {
      const [cancelled] = await tx
        .update(bookings)
        .set({ status: "cancelled", cancelledAt: new Date() })
        .where(
          and(
            eq(bookings.id, id),
            eq(bookings.organizationId, organizationId),
            eq(bookings.status, "confirmed"),
          ),
        )
        .returning();
      if (cancelled) {
        await this.queueEvent(
          tx,
          Events.bookingCancelled,
          toBooking(cancelled),
        );
      }
      return cancelled;
    });
    if (!row) return this.get({ organizationId, id });
    return toBooking(row);
  }

  private async queueEvent(
    db: Pick<Database, "insert">,
    topic: string,
    payload: Booking,
  ): Promise<void> {
    await db.insert(outbox).values({ topic, payload });
  }
}
