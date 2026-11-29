import { Inject, Injectable } from "@nestjs/common";
import { RpcException } from "@nestjs/microservices";
import type {
  BookingRules,
  BookingRulesSettings,
  RpcError,
  TenantScoped,
  UpdateBookingRulesRequest,
} from "@meeteora/contracts";
import { availability } from "@meeteora/db";
import { eq } from "drizzle-orm";
import {
  DATABASE,
  type Database,
  type DatabaseExecutor,
} from "../database/database";
import { DEFAULT_BOOKING_RULES } from "./schedule";
import { organizationTimeZone } from "./tenant";

function rpcError(status: number, message: string): RpcException {
  return new RpcException({ status, message } satisfies RpcError);
}

function integerIn(
  value: unknown,
  name: string,
  min: number,
  max: number,
): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw rpcError(400, `${name} must be an integer between ${min} and ${max}`);
  }
  return value;
}

function validRules(request: UpdateBookingRulesRequest): BookingRulesSettings {
  return {
    slotStepMinutes:
      request.slotStepMinutes === null
        ? null
        : integerIn(request.slotStepMinutes, "slotStepMinutes", 5, 240),
    minNoticeMinutes: integerIn(
      request.minNoticeMinutes,
      "minNoticeMinutes",
      0,
      30 * 24 * 60,
    ),
    bufferAfterMinutes: integerIn(
      request.bufferAfterMinutes,
      "bufferAfterMinutes",
      0,
      240,
    ),
    maxHorizonDays: integerIn(request.maxHorizonDays, "maxHorizonDays", 1, 365),
  };
}

@Injectable()
export class BookingRulesService {
  @Inject(DATABASE)
  private readonly db: Database;

  async get({ organizationId }: TenantScoped): Promise<BookingRules> {
    return {
      timeZone: await organizationTimeZone(this.db, organizationId),
      ...(await this.settings(organizationId)),
    };
  }

  async update(request: UpdateBookingRulesRequest): Promise<BookingRules> {
    const { organizationId } = request;
    const rules = validRules(request);
    const timeZone = await organizationTimeZone(this.db, organizationId);
    const values = { ...rules, updatedAt: new Date() };
    await this.db
      .insert(availability)
      .values({ organizationId, ...values })
      .onConflictDoUpdate({ target: availability.organizationId, set: values });
    return { timeZone, ...rules };
  }


  async settings(
    organizationId: string,
    executor: DatabaseExecutor = this.db,
  ): Promise<BookingRulesSettings> {
    const [row] = await executor
      .select({
        slotStepMinutes: availability.slotStepMinutes,
        minNoticeMinutes: availability.minNoticeMinutes,
        bufferAfterMinutes: availability.bufferAfterMinutes,
        maxHorizonDays: availability.maxHorizonDays,
      })
      .from(availability)
      .where(eq(availability.organizationId, organizationId));
    return row ?? DEFAULT_BOOKING_RULES;
  }
}
