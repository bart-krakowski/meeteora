import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { ListSlotsResponse, Membership } from '@meeteora/contracts';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentTenant, TenantGuard } from '../tenants/tenant.guard';
import { parseDate } from './parse-date';
import { SchedulingClient } from './scheduling.client';

const DEFAULT_WINDOW_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export function slotsWindow(
  fromParam?: string,
  toParam?: string,
  maxDays?: number,
): { from: string; to: string } {
  const from = fromParam === undefined ? new Date() : parseDate(fromParam);
  const to =
    toParam === undefined
      ? new Date(from.getTime() + DEFAULT_WINDOW_DAYS * DAY_MS)
      : parseDate(toParam);
  if (maxDays !== undefined) {
    if (to.getTime() <= from.getTime()) {
      throw new BadRequestException('to must be after from');
    }
    if (to.getTime() - from.getTime() > maxDays * DAY_MS) {
      throw new BadRequestException(
        `The slot window must be at most ${maxDays} days`,
      );
    }
  }
  return { from: from.toISOString(), to: to.toISOString() };
}

@Controller('slots')
@UseGuards(AuthGuard, TenantGuard)
export class SlotsController {
  constructor(
    @Inject(SchedulingClient) private readonly scheduling: SchedulingClient,
  ) {}

  @Get()
  list(
    @CurrentTenant() tenant: Membership,
    @Query('from') fromParam?: string,
    @Query('to') toParam?: string,
  ): Promise<ListSlotsResponse> {
    return this.scheduling.listSlots({
      organizationId: tenant.organization.id,
      ...slotsWindow(fromParam, toParam),
    });
  }
}
