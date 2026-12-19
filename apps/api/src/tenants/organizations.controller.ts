import type {
  ForwardedHeaders,
  Invitation,
  Member,
  MemberRole,
  Membership,
  Organization,
} from '@meeteora/contracts';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthHeaders } from '../auth/auth.guard';
import { CurrentTenant, TenantGuard } from './tenant.guard';
import { TenantsClient } from './tenants.client';

interface OrganizationBody {
  name?: unknown;
  slug?: unknown;
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} must be a string`);
  }
  return value;
}

function organizationFields(body: OrganizationBody | null | undefined) {
  return {
    name: optionalString(body?.name, 'name'),
    slug: optionalString(body?.slug, 'slug'),
  };
}

function requireEmail(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException('email is required');
  }
  return value;
}

function requireRole(value: unknown): MemberRole {
  if (value !== 'owner' && value !== 'member') {
    throw new BadRequestException('role must be "owner" or "member"');
  }
  return value;
}

@Controller('organizations')
@UseGuards(AuthGuard)
export class OrganizationsController {
  constructor(@Inject(TenantsClient) private readonly tenants: TenantsClient) {}

  @Get()
  list(@AuthHeaders() headers: ForwardedHeaders): Promise<Array<Membership>> {
    return this.tenants.listForUser({ headers });
  }

  @Post()
  create(
    @AuthHeaders() headers: ForwardedHeaders,
    @Body() body: OrganizationBody,
  ): Promise<Organization> {
    const { name, slug } = organizationFields(body);
    if (!name?.trim()) throw new BadRequestException('name is required');
    return this.tenants.create({ name, slug, headers });
  }

  @Get('current')
  @UseGuards(TenantGuard)
  current(@CurrentTenant() tenant: Membership): Membership {
    return tenant;
  }

  @Patch('current')
  @UseGuards(TenantGuard)
  update(
    @AuthHeaders() headers: ForwardedHeaders,
    @CurrentTenant() tenant: Membership,
    @Body() body: OrganizationBody,
  ): Promise<Organization> {
    return this.tenants.update({
      organizationId: tenant.organization.id,
      ...organizationFields(body),
      headers,
    });
  }

  @Delete('current')
  @UseGuards(TenantGuard)
  remove(
    @AuthHeaders() headers: ForwardedHeaders,
    @CurrentTenant() tenant: Membership,
    @Body() body: { confirmSlug?: unknown },
  ): Promise<Organization> {
    if (body?.confirmSlug !== tenant.organization.slug) {
      throw new BadRequestException(
        "confirmSlug must match the organization's slug",
      );
    }
    return this.tenants.delete({
      organizationId: tenant.organization.id,
      headers,
    });
  }

  @Get('current/members')
  @UseGuards(TenantGuard)
  members(
    @AuthHeaders() headers: ForwardedHeaders,
    @CurrentTenant() tenant: Membership,
  ): Promise<Array<Member>> {
    return this.tenants.listMembers({
      organizationId: tenant.organization.id,
      headers,
    });
  }

  @Get('current/invitations')
  @UseGuards(TenantGuard)
  invitations(
    @AuthHeaders() headers: ForwardedHeaders,
    @CurrentTenant() tenant: Membership,
  ): Promise<Array<Invitation>> {
    return this.tenants.listInvitations({
      organizationId: tenant.organization.id,
      headers,
    });
  }

  @Post('current/invitations')
  @UseGuards(TenantGuard)
  invite(
    @AuthHeaders() headers: ForwardedHeaders,
    @CurrentTenant() tenant: Membership,
    @Body() body: { role?: unknown; email?: unknown },
  ): Promise<Invitation> {
    return this.tenants.createInvitation({
      organizationId: tenant.organization.id,
      role: requireRole(body?.role ?? 'member'),
      email: requireEmail(body?.email),
      headers,
    });
  }

  @Delete('current/invitations/:id')
  @UseGuards(TenantGuard)
  @HttpCode(204)
  async revoke(
    @AuthHeaders() headers: ForwardedHeaders,
    @CurrentTenant() tenant: Membership,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.tenants.revokeInvitation({
      organizationId: tenant.organization.id,
      id,
      headers,
    });
  }
}
