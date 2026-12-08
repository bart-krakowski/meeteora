import type {
  Membership,
  Resource,
  UpdateResourceRequest,
  WeeklyHours,
} from '@meeteora/contracts';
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
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentTenant, TenantGuard } from '../tenants/tenant.guard';
import { SchedulingClient } from './scheduling.client';

interface ResourceBody {
  name?: unknown;
  capacity?: unknown;
  timeZone?: unknown;
  weekly?: unknown;
  daysOff?: unknown;
}

function requireName(body: ResourceBody): string {
  if (typeof body.name !== 'string' || !body.name.trim()) {
    throw new BadRequestException('name must be a non-empty string');
  }
  return body.name;
}

function requireCapacity(body: ResourceBody): number {
  const { capacity } = body;
  if (
    typeof capacity !== 'number' ||
    !Number.isInteger(capacity) ||
    capacity < 1
  ) {
    throw new BadRequestException('capacity must be a positive integer');
  }
  return capacity;
}

function requireTimeZone(body: ResourceBody): string {
  if (typeof body.timeZone !== 'string' || !body.timeZone) {
    throw new BadRequestException('timeZone must be a non-empty string');
  }
  return body.timeZone;
}

type ResourceChanges = Omit<UpdateResourceRequest, 'id' | 'organizationId'>;

function isWeeklyHoursShape(value: unknown): value is WeeklyHours {
  return typeof value === 'object' && value !== null;
}

function isStringList(value: unknown): value is Array<string> {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function resourceChanges(body: ResourceBody): ResourceChanges {
  const changes: ResourceChanges = {};
  if (body.name !== undefined) changes.name = requireName(body);
  if (body.capacity !== undefined) changes.capacity = requireCapacity(body);
  if (body.timeZone !== undefined) changes.timeZone = requireTimeZone(body);
  if (body.weekly !== undefined) {
    if (!isWeeklyHoursShape(body.weekly)) {
      throw new BadRequestException('weekly must be an object');
    }
    changes.weekly = body.weekly;
  }
  if (body.daysOff !== undefined) {
    if (!isStringList(body.daysOff)) {
      throw new BadRequestException('daysOff must be a list of strings');
    }
    changes.daysOff = body.daysOff;
  }
  if (Object.keys(changes).length === 0) {
    throw new BadRequestException('Nothing to update');
  }
  return changes;
}

@Controller('resources')
@UseGuards(AuthGuard, TenantGuard)
export class ResourcesController {
  constructor(
    @Inject(SchedulingClient) private readonly scheduling: SchedulingClient,
  ) {}

  @Get()
  list(@CurrentTenant() tenant: Membership): Promise<Array<Resource>> {
    return this.scheduling.listResources({
      organizationId: tenant.organization.id,
    });
  }

  @Post()
  create(
    @CurrentTenant() tenant: Membership,
    @Body() body: ResourceBody,
  ): Promise<Resource> {
    return this.scheduling.createResource({
      organizationId: tenant.organization.id,
      name: requireName(body),
      timeZone: requireTimeZone(body),
      ...(body.capacity !== undefined && { capacity: requireCapacity(body) }),
    });
  }

  @Patch(':id')
  update(
    @CurrentTenant() tenant: Membership,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ResourceBody,
  ): Promise<Resource> {
    return this.scheduling.updateResource({
      organizationId: tenant.organization.id,
      id,
      ...resourceChanges(body),
    });
  }

  @Delete(':id')
  remove(
    @CurrentTenant() tenant: Membership,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<Resource> {
    return this.scheduling.deleteResource({
      organizationId: tenant.organization.id,
      id,
    });
  }
}
