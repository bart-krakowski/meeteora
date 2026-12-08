import type {
  BookingRules,
  BookingRulesSettings,
  Membership,
} from '@meeteora/contracts';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentTenant, TenantGuard } from '../tenants/tenant.guard';
import { SchedulingClient } from './scheduling.client';

interface BookingRulesBody {
  slotStepMinutes?: unknown;
  minNoticeMinutes?: unknown;
  bufferAfterMinutes?: unknown;
  maxHorizonDays?: unknown;
}

function requireInteger(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new BadRequestException(`${name} must be an integer`);
  }
  return value;
}

function requireRules(body: BookingRulesBody): BookingRulesSettings {
  return {
    slotStepMinutes:
      body.slotStepMinutes === null
        ? null
        : requireInteger(body.slotStepMinutes, 'slotStepMinutes'),
    minNoticeMinutes: requireInteger(body.minNoticeMinutes, 'minNoticeMinutes'),
    bufferAfterMinutes: requireInteger(
      body.bufferAfterMinutes,
      'bufferAfterMinutes',
    ),
    maxHorizonDays: requireInteger(body.maxHorizonDays, 'maxHorizonDays'),
  };
}

@Controller('booking-rules')
@UseGuards(AuthGuard, TenantGuard)
export class BookingRulesController {
  constructor(
    @Inject(SchedulingClient) private readonly scheduling: SchedulingClient,
  ) {}

  @Get()
  get(@CurrentTenant() tenant: Membership): Promise<BookingRules> {
    return this.scheduling.getBookingRules({
      organizationId: tenant.organization.id,
    });
  }

  @Put()
  update(
    @CurrentTenant() tenant: Membership,
    @Body() body: BookingRulesBody,
  ): Promise<BookingRules> {
    return this.scheduling.updateBookingRules({
      organizationId: tenant.organization.id,
      ...requireRules(body ?? {}),
    });
  }
}
