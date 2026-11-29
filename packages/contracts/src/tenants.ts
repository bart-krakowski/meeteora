export const TenantPatterns = {
  resolve: "tenants.resolve",
  listForUser: "tenants.list-for-user",
  create: "tenants.create",
  update: "tenants.update",
  delete: "tenants.delete",
  bySlug: "tenants.by-slug",
  listMembers: "tenants.members.list",
  createInvitation: "tenants.invitations.create",
  listInvitations: "tenants.invitations.list",
  revokeInvitation: "tenants.invitations.revoke",
  getInvitation: "tenants.invitations.get",
  acceptInvitation: "tenants.invitations.accept",
} as const;

export const ACTIVE_ORGANIZATION_COOKIE = "meeteora.org";

export type MemberRole = "owner" | "member";

export interface Organization {
  id: string;
  slug: string;
  name: string;
  timeZone: string;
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
  token: string;
  role: MemberRole;
  email: string | null;
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
}

export interface InvitationPreview {
  organization: Pick<Organization, "name" | "slug">;
  role: MemberRole;
  invitedBy: string;
  expiresAt: string;
  status: "pending" | "expired" | "accepted" | "revoked";
}

export interface ResolveTenantRequest {
  userId: string;
  userName: string;
  organizationId?: string;
}

export type ResolveTenantResponse = Membership;

export interface ListTenantsRequest {
  userId: string;
}

export interface CreateTenantRequest {
  userId: string;
  name: string;
  slug?: string;
  timeZone?: string;
}

export interface UpdateTenantRequest {
  organizationId: string;
  name?: string;
  slug?: string;
  timeZone?: string;
}

export interface TenantIdRequest {
  organizationId: string;
}

export interface TenantBySlugRequest {
  slug: string;
}

export interface CreateInvitationRequest {
  organizationId: string;
  invitedByUserId: string;
  role: MemberRole;
  email?: string;
}

export interface RevokeInvitationRequest {
  organizationId: string;
  id: string;
}

export interface InvitationTokenRequest {
  token: string;
}

export interface AcceptInvitationRequest {
  token: string;
  userId: string;
}
