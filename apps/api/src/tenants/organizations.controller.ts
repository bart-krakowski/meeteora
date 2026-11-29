import type {
  AuthSession,
  Invitation,
  Member,
  MemberRole,
  Membership,
  Organization,
} from "@meeteora/contracts";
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
} from "@nestjs/common";
import { AuthGuard, CurrentSession } from "../auth/auth.guard";
import { CurrentTenant, requireOwner, TenantGuard } from "./tenant.guard";
import { TenantsClient } from "./tenants.client";

interface OrganizationBody {
  name?: unknown;
  slug?: unknown;
  timeZone?: unknown;
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new BadRequestException(`${field} must be a string`);
  }
  return value;
}


function organizationFields(body: OrganizationBody) {
  return {
    name: optionalString(body.name, "name"),
    slug: optionalString(body.slug, "slug"),
    timeZone: optionalString(body.timeZone, "timeZone"),
  };
}

function requireRole(value: unknown): MemberRole {
  if (value !== "owner" && value !== "member") {
    throw new BadRequestException('role must be "owner" or "member"');
  }
  return value;
}

@Controller("organizations")
@UseGuards(AuthGuard)
export class OrganizationsController {
  constructor(@Inject(TenantsClient) private readonly tenants: TenantsClient) {}


  @Get()
  list(@CurrentSession() session: AuthSession): Promise<Array<Membership>> {
    return this.tenants.listForUser(session.user.id);
  }

  @Post()
  create(
    @CurrentSession() session: AuthSession,
    @Body() body: OrganizationBody,
  ): Promise<Organization> {
    const { name, slug, timeZone } = organizationFields(body);
    if (!name?.trim()) throw new BadRequestException("name is required");
    return this.tenants.create({ userId: session.user.id, name, slug, timeZone });
  }

  @Get("current")
  @UseGuards(TenantGuard)
  current(@CurrentTenant() tenant: Membership): Membership {
    return tenant;
  }

  @Patch("current")
  @UseGuards(TenantGuard)
  update(
    @CurrentTenant() tenant: Membership,
    @Body() body: OrganizationBody,
  ): Promise<Organization> {
    requireOwner(tenant);
    return this.tenants.update({
      organizationId: tenant.organization.id,
      ...organizationFields(body),
    });
  }

  @Delete("current")
  @UseGuards(TenantGuard)
  remove(
    @CurrentTenant() tenant: Membership,
    @Body() body: { confirmSlug?: unknown },
  ): Promise<Organization> {
    requireOwner(tenant);
    if (body?.confirmSlug !== tenant.organization.slug) {
      throw new BadRequestException(
        "confirmSlug must match the organization's slug",
      );
    }
    return this.tenants.delete(tenant.organization.id);
  }

  @Get("current/members")
  @UseGuards(TenantGuard)
  members(@CurrentTenant() tenant: Membership): Promise<Array<Member>> {
    return this.tenants.listMembers(tenant.organization.id);
  }

  @Get("current/invitations")
  @UseGuards(TenantGuard)
  invitations(@CurrentTenant() tenant: Membership): Promise<Array<Invitation>> {
    requireOwner(tenant);
    return this.tenants.listInvitations(tenant.organization.id);
  }

  @Post("current/invitations")
  @UseGuards(TenantGuard)
  invite(
    @CurrentSession() session: AuthSession,
    @CurrentTenant() tenant: Membership,
    @Body() body: { role?: unknown; email?: unknown },
  ): Promise<Invitation> {
    requireOwner(tenant);
    return this.tenants.createInvitation({
      organizationId: tenant.organization.id,
      invitedByUserId: session.user.id,
      role: requireRole(body?.role ?? "member"),
      email: optionalString(body?.email, "email"),
    });
  }

  @Delete("current/invitations/:id")
  @UseGuards(TenantGuard)
  @HttpCode(204)
  async revoke(
    @CurrentTenant() tenant: Membership,
    @Param("id", new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    requireOwner(tenant);
    await this.tenants.revokeInvitation({
      organizationId: tenant.organization.id,
      id,
    });
  }
}
