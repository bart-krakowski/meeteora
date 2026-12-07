import type { Attendee, Booking, Membership } from '@meeteora/contracts';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentTenant, TenantGuard } from '../tenants/tenant.guard';
import { parseDate } from './parse-date';
import { SchedulingClient } from './scheduling.client';

export interface CreateBookingBody {
  ruleId?: unknown;
  start?: unknown;
  attendee?: { name?: unknown; email?: unknown };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseAttendee(value: CreateBookingBody['attendee']): Attendee {
  const name = typeof value?.name === 'string' ? value.name.trim() : '';
  const email = typeof value?.email === 'string' ? value.email.trim() : '';
  if (!name)
    throw new BadRequestException('attendee.name must be a non-empty string');
  if (!EMAIL_PATTERN.test(email))
    throw new BadRequestException('attendee.email must be a valid email');
  return { name, email };
}

export function parseCreateBooking(body: CreateBookingBody): {
  ruleId: string;
  start: string;
  attendee: Attendee;
} {
  if (typeof body?.ruleId !== 'string')
    throw new BadRequestException('ruleId must be a string');
  if (typeof body.start !== 'string')
    throw new BadRequestException('start must be a string');
  return {
    ruleId: body.ruleId,
    start: parseDate(body.start).toISOString(),
    attendee: parseAttendee(body.attendee),
  };
}

@Controller('bookings')
@UseGuards(AuthGuard, TenantGuard)
export class BookingsController {
  constructor(
    @Inject(SchedulingClient) private readonly scheduling: SchedulingClient,
  ) {}

  @Post()
  create(
    @CurrentTenant() tenant: Membership,
    @Body() body: CreateBookingBody,
  ): Promise<Booking> {
    return this.scheduling.createBooking({
      organizationId: tenant.organization.id,
      ...parseCreateBooking(body),
    });
  }

  @Get()
  list(
    @CurrentTenant() tenant: Membership,
    @Query('from') fromParam?: string,
  ): Promise<Array<Booking>> {
    const from = fromParam === undefined ? new Date() : parseDate(fromParam);
    return this.scheduling.listBookings({
      organizationId: tenant.organization.id,
      from: from.toISOString(),
    });
  }

  @Get(':id')
  get(
    @CurrentTenant() tenant: Membership,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<Booking> {
    return this.scheduling.getBooking({
      organizationId: tenant.organization.id,
      id,
    });
  }

  @Patch(':id')
  reschedule(
    @CurrentTenant() tenant: Membership,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { start?: unknown },
  ): Promise<Booking> {
    if (typeof body.start !== 'string')
      throw new BadRequestException('start must be a string');
    return this.scheduling.rescheduleBooking({
      organizationId: tenant.organization.id,
      id,
      start: parseDate(body.start).toISOString(),
    });
  }

  @Delete(':id')
  cancel(
    @CurrentTenant() tenant: Membership,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<Booking> {
    return this.scheduling.cancelBooking({
      organizationId: tenant.organization.id,
      id,
    });
  }
}
