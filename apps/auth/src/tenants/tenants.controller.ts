import { Controller, Inject } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  type AcceptInvitationRequest,
  type CreateInvitationRequest,
  type CreateTenantRequest,
  type DeleteTenantRequest,
  type Invitation,
  type InvitationIdRequest,
  type InvitationPreview,
  type ListTenantsRequest,
  type Member,
  type Membership,
  type Organization,
  type ResolveTenantRequest,
  type RevokeInvitationRequest,
  type TenantBySlugRequest,
  type TenantIdRequest,
  TenantPatterns,
  type UpdateTenantRequest,
} from '@meeteora/contracts';
import { TenantsService } from './tenants.service';

@Controller()
export class TenantsController {
  constructor(
    @Inject(TenantsService) private readonly tenants: TenantsService,
  ) {}

  @MessagePattern(TenantPatterns.resolve)
  resolve(@Payload() request: ResolveTenantRequest): Promise<Membership> {
    return this.tenants.resolve(request);
  }

  @MessagePattern(TenantPatterns.listForUser)
  listForUser(
    @Payload() request: ListTenantsRequest,
  ): Promise<Array<Membership>> {
    return this.tenants.listForUser(request);
  }

  @MessagePattern(TenantPatterns.create)
  create(@Payload() request: CreateTenantRequest): Promise<Organization> {
    return this.tenants.create(request);
  }

  @MessagePattern(TenantPatterns.update)
  update(@Payload() request: UpdateTenantRequest): Promise<Organization> {
    return this.tenants.update(request);
  }

  @MessagePattern(TenantPatterns.delete)
  delete(@Payload() request: DeleteTenantRequest): Promise<Organization> {
    return this.tenants.delete(request);
  }

  @MessagePattern(TenantPatterns.bySlug)
  bySlug(
    @Payload() request: TenantBySlugRequest,
  ): Promise<Organization | null> {
    return this.tenants.bySlug(request);
  }

  @MessagePattern(TenantPatterns.listMembers)
  listMembers(@Payload() request: TenantIdRequest): Promise<Array<Member>> {
    return this.tenants.listMembers(request);
  }

  @MessagePattern(TenantPatterns.createInvitation)
  createInvitation(
    @Payload() request: CreateInvitationRequest,
  ): Promise<Invitation> {
    return this.tenants.createInvitation(request);
  }

  @MessagePattern(TenantPatterns.listInvitations)
  listInvitations(
    @Payload() request: TenantIdRequest,
  ): Promise<Array<Invitation>> {
    return this.tenants.listInvitations(request);
  }

  @MessagePattern(TenantPatterns.revokeInvitation)
  async revokeInvitation(
    @Payload() request: RevokeInvitationRequest,
  ): Promise<{ ok: true }> {
    await this.tenants.revokeInvitation(request);
    return { ok: true };
  }

  @MessagePattern(TenantPatterns.getInvitation)
  getInvitation(
    @Payload() request: InvitationIdRequest,
  ): Promise<InvitationPreview | null> {
    return this.tenants.getInvitation(request);
  }

  @MessagePattern(TenantPatterns.acceptInvitation)
  acceptInvitation(
    @Payload() request: AcceptInvitationRequest,
  ): Promise<Membership> {
    return this.tenants.acceptInvitation(request);
  }
}
