import type {
  Booking,
  EventType,
  ListSlotsResponse,
  Organization,
} from '@meeteora/contracts';
import {
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { TenantsClient } from '../tenants/tenants.client';
import {
  type CreateBookingBody,
  parseCreateBooking,
} from './bookings.controller';
import { SchedulingClient } from './scheduling.client';
import { slotsWindow } from './slots.controller';

@Controller('public/organizations/:slug')
export class PublicBookingController {
  constructor(
    @Inject(SchedulingClient) private readonly scheduling: SchedulingClient,
    @Inject(TenantsClient) private readonly tenants: TenantsClient,
  ) {}

  @Get()
  organization(@Param('slug') slug: string): Promise<Organization> {
    return this.resolve(slug);
  }

  @Get('event-types')
  async eventTypes(@Param('slug') slug: string): Promise<Array<EventType>> {
    const { id } = await this.resolve(slug);
    return this.scheduling.listEventTypes({ organizationId: id });
  }

  @Get('slots')
  async slots(
    @Param('slug') slug: string,
    @Query('from') fromParam?: string,
    @Query('to') toParam?: string,
  ): Promise<ListSlotsResponse> {
    const { id } = await this.resolve(slug);
    return this.scheduling.listSlots({
      organizationId: id,
      ...slotsWindow(fromParam, toParam),
    });
  }

  @Post('bookings')
  async book(
    @Param('slug') slug: string,
    @Body() body: CreateBookingBody,
  ): Promise<Booking> {
    const request = parseCreateBooking(body);
    const { id } = await this.resolve(slug);
    return this.scheduling.createBooking({ organizationId: id, ...request });
  }

  private async resolve(slug: string): Promise<Organization> {
    const organization = await this.tenants.bySlug(slug);
    if (!organization) throw new NotFoundException('Organization not found');
    return organization;
  }
}
