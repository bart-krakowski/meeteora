import type { ForwardedHeaders } from './auth';

export const TenantPatterns = {
  resolve: 'tenants.resolve',
  listForUser: 'tenants.list-for-user',
  create: 'tenants.create',
  update: 'tenants.update',
  delete: 'tenants.delete',
  bySlug: 'tenants.by-slug',
  listMembers: 'tenants.members.list',
  createInvitation: 'tenants.invitations.create',
  listInvitations: 'tenants.invitations.list',
  revokeInvitation: 'tenants.invitations.revoke',
  getInvitation: 'tenants.invitations.get',
  acceptInvitation: 'tenants.invitations.accept',
} as const;

export type MemberRole = 'owner' | 'member';

export interface Organization {
  id: string;
  slug: string;
  name: string;
}

export interface Membership {
  organization: Organization;
  role: MemberRole;
}

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: MemberRole;
  joinedAt: string;
}

export interface Invitation {
  id: string;
  role: MemberRole;
  email: string;
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
}

export interface InvitationPreview {
  organization: Pick<Organization, 'name' | 'slug'>;
  email: string;
  role: MemberRole;
  invitedBy: string;
  expiresAt: string;
  status: 'pending' | 'expired' | 'accepted' | 'revoked';
}

export interface AuthenticatedRequest {
  headers: ForwardedHeaders;
}

export type ResolveTenantRequest = AuthenticatedRequest;

export type ResolveTenantResponse = Membership;

export type ListTenantsRequest = AuthenticatedRequest;

export interface CreateTenantRequest extends AuthenticatedRequest {
  name: string;
  slug?: string;
}

export interface UpdateTenantRequest extends AuthenticatedRequest {
  organizationId: string;
  name?: string;
  slug?: string;
}

export interface TenantIdRequest extends AuthenticatedRequest {
  organizationId: string;
}

export interface DeleteTenantRequest extends AuthenticatedRequest {
  organizationId: string;
}

export interface TenantBySlugRequest {
  slug: string;
}

export interface CreateInvitationRequest extends AuthenticatedRequest {
  organizationId: string;
  role: MemberRole;
  email: string;
}

export interface RevokeInvitationRequest extends AuthenticatedRequest {
  organizationId: string;
  id: string;
}

export interface InvitationIdRequest {
  invitationId: string;
}

export interface AcceptInvitationRequest extends AuthenticatedRequest {
  invitationId: string;
}
