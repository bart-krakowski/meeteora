import { Inject, Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import type {
  CreateEventTypeRequest,
  EventType,
  EventTypeIdRequest,
  RpcError,
  TenantScoped,
} from '@meeteora/contracts';
import type { BookingRulesSettings } from '@meeteora/contracts';
import type { SlotRule } from '@tanstack/time';
import { and, asc, eq } from 'drizzle-orm';
import {
  DATABASE,
  type Database,
  type DatabaseExecutor,
} from '../database/database';
import { eventTypes } from '@meeteora/db';
import { resourceCalendarId, toRuleSettings } from './schedule';

const SLUG_PATTERN = /^[a-z0-9-]+$/;
const PG_UNIQUE_VIOLATION = '23505';

function isUniqueViolation(error: unknown): boolean {
  for (let current = error; typeof current === 'object' && current !== null;) {
    if ('code' in current && current.code === PG_UNIQUE_VIOLATION) return true;
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
}

function rpcError(status: number, message: string): RpcException {
  return new RpcException({ status, message } satisfies RpcError);
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toEventType(row: typeof eventTypes.$inferSelect): EventType {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    durationMinutes: row.durationMinutes,
  };
}

function toSlotRule(
  row: typeof eventTypes.$inferSelect,
  resourceId: string,
  rules: BookingRulesSettings,
): SlotRule {
  return {
    id: row.id,
    calendarId: resourceCalendarId(resourceId),
    duration: row.durationMinutes,
    ...toRuleSettings(rules),
    resourceIds: [resourceId],
  };
}

@Injectable()
export class EventTypesService {
  @Inject(DATABASE)
  private readonly db: Database;

  async list({ organizationId }: TenantScoped): Promise<Array<EventType>> {
    const rows = await this.db
      .select()
      .from(eventTypes)
      .where(eq(eventTypes.organizationId, organizationId))
      .orderBy(asc(eventTypes.createdAt));
    return rows.map(toEventType);
  }

  async create({
    organizationId,
    name,
    slug,
    durationMinutes,
  }: CreateEventTypeRequest): Promise<EventType> {
    const trimmed = name.trim();
    if (!trimmed) throw rpcError(400, 'name must be a non-empty string');
    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 5 ||
      durationMinutes > 480
    ) {
      throw rpcError(
        400,
        'durationMinutes must be an integer between 5 and 480',
      );
    }
    const finalSlug = slug?.trim() || slugify(trimmed);
    if (!SLUG_PATTERN.test(finalSlug)) {
      throw rpcError(400, 'slug must be kebab-case (a-z, 0-9, dashes)');
    }
    try {
      const [row] = await this.db
        .insert(eventTypes)
        .values({
          organizationId,
          slug: finalSlug,
          name: trimmed,
          durationMinutes,
        })
        .returning();
      return toEventType(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw rpcError(409, `Event type slug is taken: ${finalSlug}`);
      }
      throw error;
    }
  }

  async delete({ organizationId, id }: EventTypeIdRequest): Promise<EventType> {
    const [row] = await this.db
      .delete(eventTypes)
      .where(
        and(
          eq(eventTypes.id, id),
          eq(eventTypes.organizationId, organizationId),
        ),
      )
      .returning();
    if (!row) throw rpcError(404, `Unknown event type: ${id}`);
    return toEventType(row);
  }

  async listRules(
    organizationId: string,
    resourceIds: Array<string>,
    rules: BookingRulesSettings,
    executor: DatabaseExecutor = this.db,
  ): Promise<Array<SlotRule>> {
    const rows = await executor
      .select()
      .from(eventTypes)
      .where(eq(eventTypes.organizationId, organizationId));
    return rows.flatMap((row) =>
      resourceIds.map((resourceId) => toSlotRule(row, resourceId, rules)),
    );
  }
}
