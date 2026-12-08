import { Inject, Injectable } from '@nestjs/common';
import { generateSlots } from '@tanstack/time';
import type { Slot, SlotOccupyingEvent } from '@tanstack/time';
import type { ListSlotsResponse } from '@meeteora/contracts';
import { and, eq, gt, lt, ne } from 'drizzle-orm';
import {
  DATABASE,
  type Database,
  type DatabaseExecutor,
} from '../database/database';
import { bookings } from '@meeteora/db';
import { toCivil } from './civil-time';
import { EventTypesService } from './event-types.service';
import {
  ResourcesService,
  type SlotResourceWithHours,
} from './resources.service';
import { BookingRulesService } from './booking-rules.service';
import { toWorkingCalendar } from './schedule';

const EVENT_PADDING_MS = 24 * 60 * 60 * 1000;
const SLOT_LOOKUP_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_SLOTS = 50_000;

function groupByTimeZone(
  resources: Array<SlotResourceWithHours>,
): Map<string, Array<SlotResourceWithHours>> {
  const groups = new Map<string, Array<SlotResourceWithHours>>();
  for (const resource of resources) {
    const group = groups.get(resource.timeZone);
    if (group) group.push(resource);
    else groups.set(resource.timeZone, [resource]);
  }
  return groups;
}

function toOccupyingEvent(
  row: typeof bookings.$inferSelect,
  timeZone: string,
): SlotOccupyingEvent {
  return {
    id: row.id,
    start: toCivil(row.startAt, timeZone),
    end: toCivil(row.endAt, timeZone),
    resourceIds: [row.resourceId],
    expiresAt: row.expiresAt ? toCivil(row.expiresAt, timeZone) : undefined,
  };
}

function byStartThenRule(a: Slot, b: Slot): number {
  return a.startEpochMs - b.startEpochMs || a.ruleId.localeCompare(b.ruleId);
}

function mergeByTime(slots: Array<Slot>): Array<Slot> {
  const merged = new Map<string, Slot>();
  for (const slot of slots) {
    const key = `${slot.ruleId}|${slot.startEpochMs}`;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, {
        ...slot,
        start: new Date(slot.startEpochMs).toISOString(),
        end: new Date(slot.endEpochMs).toISOString(),
        availableResourceIds: [...slot.availableResourceIds],
      });
      continue;
    }
    existing.availableResourceIds.push(...slot.availableResourceIds);
    existing.remainingCapacity += slot.remainingCapacity;
  }
  return [...merged.values()];
}

@Injectable()
export class SlotsService {
  @Inject(DATABASE)
  private readonly db: Database;

  @Inject(EventTypesService)
  private readonly eventTypes: EventTypesService;

  @Inject(ResourcesService)
  private readonly resources: ResourcesService;

  @Inject(BookingRulesService)
  private readonly bookingRules: BookingRulesService;

  async list(
    organizationId: string,
    from: Date,
    to: Date,
    executor: DatabaseExecutor = this.db,
    ignoreBookingId?: string,
  ): Promise<ListSlotsResponse> {
    const resources = await this.resources.listSlotResources(
      organizationId,
      executor,
    );
    const rules = await this.eventTypes.listRules(
      organizationId,
      resources.map(({ resource }) => resource.id),
      await this.bookingRules.settings(organizationId, executor),
      executor,
    );
    const occupying = await this.confirmedBookings(
      organizationId,
      from,
      to,
      executor,
      ignoreBookingId,
    );
    const now = new Date();

    const results = [...groupByTimeZone(resources)].map(([timeZone, group]) => {
      const resourceIds = new Set(group.map(({ resource }) => resource.id));
      return generateSlots({
        rules: rules.filter((rule) =>
          rule.resourceIds?.some((id) => resourceIds.has(id)),
        ),
        range: { start: toCivil(from, timeZone), end: toCivil(to, timeZone) },
        now: toCivil(now, timeZone),
        timeZone,
        calendars: group.map(({ resource, hours }) =>
          toWorkingCalendar(resource.id, hours, timeZone),
        ),
        resources: group.map(({ resource }) => resource),
        events: occupying.map((row) => toOccupyingEvent(row, timeZone)),
        maxSlots: MAX_SLOTS,
      });
    });

    const slots = mergeByTime(
      results.flatMap((result) => result.slots),
    ).toSorted(byStartThenRule);
    return {
      slots: slots.slice(0, MAX_SLOTS),
      truncated:
        slots.length > MAX_SLOTS || results.some((result) => result.truncated),
    };
  }

  async find(
    organizationId: string,
    ruleId: string,
    start: Date,
    executor: DatabaseExecutor = this.db,
    ignoreBookingId?: string,
  ): Promise<Slot | undefined> {
    const { slots } = await this.list(
      organizationId,
      start,
      new Date(start.getTime() + SLOT_LOOKUP_WINDOW_MS),
      executor,
      ignoreBookingId,
    );
    return slots.find(
      (slot) => slot.ruleId === ruleId && slot.startEpochMs === start.getTime(),
    );
  }

  private confirmedBookings(
    organizationId: string,
    from: Date,
    to: Date,
    executor: DatabaseExecutor,
    ignoreBookingId?: string,
  ): Promise<Array<typeof bookings.$inferSelect>> {
    return executor
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.organizationId, organizationId),
          eq(bookings.status, 'confirmed'),
          lt(bookings.startAt, new Date(to.getTime() + EVENT_PADDING_MS)),
          gt(bookings.endAt, new Date(from.getTime() - EVENT_PADDING_MS)),
          ignoreBookingId ? ne(bookings.id, ignoreBookingId) : undefined,
        ),
      );
  }
}
