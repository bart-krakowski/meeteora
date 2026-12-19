import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import type {
  AcceptInvitationRequest,
  AuthenticatedRequest,
  CreateInvitationRequest,
  CreateTenantRequest,
  DeleteTenantRequest,
  ForwardedHeaders,
  Invitation,
  InvitationPreview,
  Member,
  MemberRole,
  Membership,
  Organization,
  RevokeInvitationRequest,
  RpcError,
  TenantIdRequest,
  UpdateTenantRequest,
} from '@meeteora/contracts';
import type { createDatabase } from '@meeteora/db';
import { APIError } from 'better-auth';
import { type Auth, AUTH } from '../auth/auth';
import { CONNECTION } from '../auth/connection';

const MAX_NAME_LENGTH = 80;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES: ReadonlyArray<MemberRole> = ['owner', 'member'];
const SLUG_CONFLICT_CODES = new Set([
  'ORGANIZATION_ALREADY_EXISTS',
  'ORGANIZATION_SLUG_ALREADY_TAKEN',
]);
const FREE_SLUG_ATTEMPTS = 5;
const FORMER_MEMBER = 'A former member';

type Connection = ReturnType<typeof createDatabase>;

interface OrganizationRecord {
  id: string;
  slug: string;
  name: string;
  createdAt: Date;
}

interface MemberRecord {
  userId: string;
  organizationId: string;
  role: string;
  createdAt: Date;
}

interface InvitationRecord {
  id: string;
  organizationId: string;
  email: string;
  role: string | null;
  status: string;
  inviterId: string;
  expiresAt: Date;
  createdAt: Date;
}

interface UserRecord {
  id: string;
  name: string;
}

type CreateOrganizationAs = (
  slug: string,
  name: string,
) => Promise<{ id: string; slug: string; name: string } | null>;

function rpcError(status: number, message: string): RpcException {
  return new RpcException({ status, message } satisfies RpcError);
}

function errorCode(error: APIError): string | undefined {
  const { body } = error;
  return body && typeof body.code === 'string' ? body.code : undefined;
}

function isSlugConflict(error: unknown): boolean {
  if (!(error instanceof APIError)) return false;
  const code = errorCode(error);
  return code !== undefined && SLUG_CONFLICT_CODES.has(code);
}

function toRpcException(error: unknown): unknown {
  if (!(error instanceof APIError)) return error;
  return rpcError(error.statusCode, error.body?.message ?? error.message);
}

async function viaBetterAuth<T>(
  call: () => Promise<T>,
  slugConflictMessage?: string,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (slugConflictMessage && isSlugConflict(error)) {
      throw rpcError(409, slugConflictMessage);
    }
    throw toRpcException(error);
  }
}

function toRequestHeaders(forwarded: ForwardedHeaders | undefined): Headers {
  const headers = new Headers();
  if (forwarded?.cookie) headers.set('cookie', forwarded.cookie);
  if (forwarded?.authorization) {
    headers.set('authorization', forwarded.authorization);
  }
  if (!headers.has('cookie') && !headers.has('authorization')) {
    throw rpcError(401, 'Sign in to do this');
  }
  return headers;
}

function toMemberRole(role: string | null | undefined): MemberRole {
  return (role ?? '')
    .split(',')
    .map((part) => part.trim())
    .includes('owner')
    ? 'owner'
    : 'member';
}

function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

function validName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) throw rpcError(400, 'name must be a non-empty string');
  if (trimmed.length > MAX_NAME_LENGTH) {
    throw rpcError(400, `name must be at most ${MAX_NAME_LENGTH} characters`);
  }
  return trimmed;
}

function validSlug(slug: unknown): string {
  if (typeof slug !== 'string' || !SLUG.test(slug)) {
    throw rpcError(
      400,
      'slug must be 3–40 lowercase letters, digits or dashes, starting and ending with a letter or digit',
    );
  }
  return slug;
}

function isMemberRole(role: unknown): role is MemberRole {
  return ROLES.some((candidate) => candidate === role);
}

function validRole(role: unknown): MemberRole {
  if (!isMemberRole(role)) {
    throw rpcError(400, `role must be one of: ${ROLES.join(', ')}`);
  }
  return role;
}

function validEmail(email: unknown): string {
  const trimmed = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!EMAIL.test(trimmed)) throw rpcError(400, 'email must be a valid address');
  return trimmed;
}

function toOrganization(row: {
  id: string;
  slug: string;
  name: string;
}): Organization {
  return { id: row.id, slug: row.slug, name: row.name };
}

function toInvitation(row: InvitationRecord, invitedBy: string): Invitation {
  return {
    id: row.id,
    role: toMemberRole(row.role),
    email: row.email,
    invitedBy,
    createdAt: new Date(row.createdAt).toISOString(),
    expiresAt: new Date(row.expiresAt).toISOString(),
  };
}

function isOpen(row: InvitationRecord): boolean {
  return (
    row.status === 'pending' && new Date(row.expiresAt).getTime() > Date.now()
  );
}

function previewStatus(row: InvitationRecord): InvitationPreview['status'] {
  if (row.status === 'accepted') return 'accepted';
  if (row.status !== 'pending') return 'revoked';
  return isOpen(row) ? 'pending' : 'expired';
}

function byCreatedAt(a: { createdAt: Date }, b: { createdAt: Date }): number {
  return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
}

function personalOrganizationName(userName: string): string {
  return `${userName.trim() || 'My'}'s team`.slice(0, MAX_NAME_LENGTH);
}

@Injectable()
export class TenantsService {
  constructor(
    @Inject(CONNECTION) private readonly connection: Connection,
    @Inject(AUTH) private readonly auth: Auth,
  ) {}

  private async adapter() {
    return (await this.auth.$context).adapter;
  }

  private findOrganization(
    field: 'id' | 'slug',
    value: string,
  ): Promise<OrganizationRecord | null> {
    return this.adapter().then((adapter) =>
      adapter.findOne<OrganizationRecord>({
        model: 'organization',
        where: [{ field, value }],
      }),
    );
  }

  private async findUserName(userId: string): Promise<string> {
    const adapter = await this.adapter();
    const user = await adapter.findOne<UserRecord>({
      model: 'user',
      where: [{ field: 'id', value: userId }],
    });
    return user?.name ?? FORMER_MEMBER;
  }

  private async session(headers: Headers) {
    const session = await viaBetterAuth(() =>
      this.auth.api.getSession({ headers }),
    );
    if (!session) throw rpcError(401, 'Sign in to do this');
    return session;
  }

  async defaultOrganizationId(userId: string): Promise<string | null> {
    const adapter = await this.adapter();
    const memberships = await adapter.findMany<MemberRecord>({
      model: 'member',
      where: [{ field: 'userId', value: userId }],
    });
    return memberships.toSorted(byCreatedAt)[0]?.organizationId ?? null;
  }

  async resolve({ headers }: AuthenticatedRequest): Promise<Membership> {
    const requestHeaders = toRequestHeaders(headers);
    const { session, user } = await this.session(requestHeaders);
    const active = await this.activeMembership(requestHeaders, session);
    if (active) return active;
    const [first] = await this.listForUser({ headers });
    return first ?? this.ensurePersonal(user.id, user.name);
  }

  private async activeMembership(
    headers: Headers,
    session: { activeOrganizationId?: string | null },
  ): Promise<Membership | null> {
    if (!session.activeOrganizationId) return null;
    const [member, organization] = await Promise.all([
      this.auth.api.getActiveMember({ headers }).catch(() => null),
      this.findOrganization('id', session.activeOrganizationId),
    ]);
    if (!member || !organization) return null;
    return {
      organization: toOrganization(organization),
      role: toMemberRole(member.role),
    };
  }

  async listForUser({
    headers,
  }: AuthenticatedRequest): Promise<Array<Membership>> {
    const requestHeaders = toRequestHeaders(headers);
    const organizations = await viaBetterAuth(() =>
      this.auth.api.listOrganizations({ headers: requestHeaders }),
    );
    const memberships = await Promise.all(
      organizations.toSorted(byCreatedAt).map(async (organization) => {
        const { role } = await viaBetterAuth(() =>
          this.auth.api.getActiveMemberRole({
            headers: requestHeaders,
            query: { organizationId: organization.id },
          }),
        );
        return {
          organization: toOrganization(organization),
          role: toMemberRole(role),
        };
      }),
    );
    return memberships;
  }

  async ensurePersonal(userId: string, userName: string): Promise<Membership> {
    const client = await this.connection.pool.connect();
    const lockKey = `personal-organization:${userId}`;
    try {
      await client.query('SELECT pg_advisory_lock(hashtext($1))', [lockKey]);
      const existingId = await this.defaultOrganizationId(userId);
      const existing = existingId
        ? await this.findOrganization('id', existingId)
        : null;
      if (existing) {
        const adapter = await this.adapter();
        const member = await adapter.findOne<MemberRecord>({
          model: 'member',
          where: [
            { field: 'userId', value: userId },
            { field: 'organizationId', value: existing.id },
          ],
        });
        return {
          organization: toOrganization(existing),
          role: toMemberRole(member?.role),
        };
      }
      const organization = await this.createWithFreeSlug(
        personalOrganizationName(userName),
        (slug, name) =>
          this.auth.api.createOrganization({ body: { name, slug, userId } }),
      );
      return { organization, role: 'owner' };
    } finally {
      await client
        .query('SELECT pg_advisory_unlock(hashtext($1))', [lockKey])
        .finally(() => client.release());
    }
  }

  async create({
    name,
    slug,
    headers,
  }: CreateTenantRequest): Promise<Organization> {
    const requestHeaders = toRequestHeaders(headers);
    const validatedName = validName(name);
    const createAs = (candidate: string, orgName: string) =>
      this.auth.api.createOrganization({
        headers: requestHeaders,
        body: {
          name: orgName,
          slug: candidate,
          keepCurrentActiveOrganization: true,
        },
      });

    if (slug === undefined) {
      return this.createWithFreeSlug(validatedName, createAs);
    }
    const requestedSlug = validSlug(slug);
    const created = await viaBetterAuth(
      () => createAs(requestedSlug, validatedName),
      `The slug "${requestedSlug}" is taken`,
    );
    return toOrganization(created);
  }

  private createWithFreeSlug(
    name: string,
    createAs: CreateOrganizationAs,
  ): Promise<Organization> {
    const base = slugify(validName(name)).padEnd(3, '0');
    const suffixed = Array.from(
      { length: FREE_SLUG_ATTEMPTS },
      () => `${base.slice(0, 33)}-${randomBytes(3).toString('hex')}`,
    );
    return this.createWithFirstFreeSlug(name, [base, ...suffixed], createAs);
  }

  private async createWithFirstFreeSlug(
    name: string,
    [candidate, ...rest]: Array<string>,
    createAs: CreateOrganizationAs,
  ): Promise<Organization> {
    if (candidate === undefined) {
      throw rpcError(409, "Couldn't find a free slug; pick one");
    }
    const tryNext = () => this.createWithFirstFreeSlug(name, rest, createAs);
    if (await this.bySlug({ slug: candidate })) return tryNext();
    try {
      const created = await createAs(candidate, name);
      return created ? toOrganization(created) : tryNext();
    } catch (error) {
      if (isSlugConflict(error)) return tryNext();
      throw toRpcException(error);
    }
  }

  async update({
    organizationId,
    name,
    slug,
    headers,
  }: UpdateTenantRequest): Promise<Organization> {
    const requestHeaders = toRequestHeaders(headers);
    const data: { name?: string; slug?: string } = {};
    if (name !== undefined) data.name = validName(name);
    if (slug !== undefined) data.slug = validSlug(slug);
    if (Object.keys(data).length === 0) {
      throw rpcError(400, 'Nothing to update');
    }
    const updated = await viaBetterAuth(
      () =>
        this.auth.api.updateOrganization({
          headers: requestHeaders,
          body: { organizationId, data },
        }),
      `The slug "${data.slug}" is taken`,
    );
    if (!updated) throw rpcError(404, 'Organization not found');
    return toOrganization(updated);
  }

  async delete({
    organizationId,
    headers,
  }: DeleteTenantRequest): Promise<Organization> {
    const requestHeaders = toRequestHeaders(headers);
    const deleted = await viaBetterAuth(() =>
      this.auth.api.deleteOrganization({
        headers: requestHeaders,
        body: { organizationId },
      }),
    );
    if (!deleted) throw rpcError(404, 'Organization not found');
    return toOrganization(deleted);
  }

  async bySlug({ slug }: { slug: string }): Promise<Organization | null> {
    const organization = await this.findOrganization('slug', slug);
    return organization ? toOrganization(organization) : null;
  }

  async listMembers({
    organizationId,
    headers,
  }: TenantIdRequest): Promise<Array<Member>> {
    const requestHeaders = toRequestHeaders(headers);
    const { members } = await viaBetterAuth(() =>
      this.auth.api.listMembers({
        headers: requestHeaders,
        query: { organizationId, sortBy: 'createdAt', sortDirection: 'asc' },
      }),
    );
    return members.map((member) => ({
      userId: member.userId,
      name: member.user.name,
      email: member.user.email,
      role: toMemberRole(member.role),
      joinedAt: new Date(member.createdAt).toISOString(),
    }));
  }

  async createInvitation({
    organizationId,
    role,
    email,
    headers,
  }: CreateInvitationRequest): Promise<Invitation> {
    const requestHeaders = toRequestHeaders(headers);
    const created = await viaBetterAuth(() =>
      this.auth.api.createInvitation({
        headers: requestHeaders,
        body: { organizationId, email: validEmail(email), role: validRole(role) },
      }),
    );
    return toInvitation(created, await this.findUserName(created.inviterId));
  }

  async listInvitations({
    organizationId,
    headers,
  }: TenantIdRequest): Promise<Array<Invitation>> {
    const requestHeaders = toRequestHeaders(headers);
    const invitations: Array<InvitationRecord> = await viaBetterAuth(() =>
      this.auth.api.listInvitations({
        headers: requestHeaders,
        query: { organizationId },
      }),
    );
    const open = invitations
      .filter(isOpen)
      .toSorted((a, b) => byCreatedAt(b, a));
    const inviterNames = new Map(
      await Promise.all(
        [...new Set(open.map((invitation) => invitation.inviterId))].map(
          async (inviterId) =>
            [inviterId, await this.findUserName(inviterId)] as const,
        ),
      ),
    );
    return open.map((invitation) =>
      toInvitation(
        invitation,
        inviterNames.get(invitation.inviterId) ?? FORMER_MEMBER,
      ),
    );
  }

  async revokeInvitation({
    id,
    headers,
  }: RevokeInvitationRequest): Promise<void> {
    const requestHeaders = toRequestHeaders(headers);
    await viaBetterAuth(() =>
      this.auth.api.cancelInvitation({
        headers: requestHeaders,
        body: { invitationId: id },
      }),
    );
  }

  async getInvitation({
    invitationId,
  }: {
    invitationId: string;
  }): Promise<InvitationPreview | null> {
    if (!UUID.test(invitationId)) return null;
    const adapter = await this.adapter();
    const invitation = await adapter.findOne<InvitationRecord>({
      model: 'invitation',
      where: [{ field: 'id', value: invitationId }],
    });
    if (!invitation) return null;
    const organization = await this.findOrganization(
      'id',
      invitation.organizationId,
    );
    if (!organization) return null;
    return {
      organization: { name: organization.name, slug: organization.slug },
      email: invitation.email,
      role: toMemberRole(invitation.role),
      invitedBy: await this.findUserName(invitation.inviterId),
      expiresAt: new Date(invitation.expiresAt).toISOString(),
      status: previewStatus(invitation),
    };
  }

  async acceptInvitation({
    invitationId,
    headers,
  }: AcceptInvitationRequest): Promise<Membership> {
    const requestHeaders = toRequestHeaders(headers);
    if (!UUID.test(invitationId)) {
      throw rpcError(404, "This invitation doesn't exist or was revoked");
    }
    const accepted = await viaBetterAuth(() =>
      this.auth.api.acceptInvitation({
        headers: requestHeaders,
        body: { invitationId },
      }),
    );
    if (!accepted) {
      throw rpcError(404, "This invitation doesn't exist or was revoked");
    }
    const organization = await this.findOrganization(
      'id',
      accepted.member.organizationId,
    );
    if (!organization) throw rpcError(500, 'The membership was not saved');
    return {
      organization: toOrganization(organization),
      role: toMemberRole(accepted.member.role),
    };
  }
}
