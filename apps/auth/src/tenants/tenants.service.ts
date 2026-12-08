import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import type {
  AcceptInvitationRequest,
  CreateInvitationRequest,
  CreateTenantRequest,
  Invitation,
  InvitationPreview,
  Member,
  MemberRole,
  Membership,
  Organization,
  ResolveTenantRequest,
  RevokeInvitationRequest,
  RpcError,
  UpdateTenantRequest,
} from '@meeteora/contracts';
import {
  type Database,
  type DatabaseExecutor,
  invitations,
  memberships,
  organizations,
  users,
} from '@meeteora/db';
import { and, asc, desc, eq, gt, isNull } from 'drizzle-orm';
import { CONNECTION } from '../auth/connection';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_NAME_LENGTH = 80;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
const PG_UNIQUE_VIOLATION = '23505';
const ROLES: ReadonlyArray<MemberRole> = ['owner', 'member'];

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

function rpcError(status: number, message: string): RpcException {
  return new RpcException({ status, message } satisfies RpcError);
}

function isUniqueViolation(error: unknown): boolean {
  for (let current = error; typeof current === 'object' && current !== null;) {
    if ('code' in current && current.code === PG_UNIQUE_VIOLATION) return true;
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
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

function validRole(role: unknown): MemberRole {
  if (!ROLES.includes(role as MemberRole)) {
    throw rpcError(400, `role must be one of: ${ROLES.join(', ')}`);
  }
  return role as MemberRole;
}

function toOrganization(row: typeof organizations.$inferSelect): Organization {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
  };
}

function toInvitation(
  row: typeof invitations.$inferSelect,
  invitedBy: string,
): Invitation {
  return {
    id: row.id,
    token: row.token,
    role: row.role,
    email: row.email,
    invitedBy,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  };
}

@Injectable()
export class TenantsService {
  constructor(
    @Inject(CONNECTION) private readonly connection: { db: Database },
  ) {}

  private get db(): Database {
    return this.connection.db;
  }

  async resolve({
    userId,
    userName,
    organizationId,
  }: ResolveTenantRequest): Promise<Membership> {
    const all = await this.listForUser({ userId });
    const requested = organizationId
      ? all.find((membership) => membership.organization.id === organizationId)
      : undefined;
    if (requested) return requested;
    if (all[0]) return all[0];
    return this.ensurePersonal(userId, userName);
  }

  async listForUser(
    { userId }: { userId: string },
    executor: DatabaseExecutor = this.db,
  ): Promise<Array<Membership>> {
    const rows = await executor
      .select({ organization: organizations, role: memberships.role })
      .from(memberships)
      .innerJoin(
        organizations,
        eq(organizations.id, memberships.organizationId),
      )
      .where(eq(memberships.userId, userId))
      .orderBy(asc(memberships.createdAt));
    return rows.map(({ organization, role }) => ({
      organization: toOrganization(organization),
      role,
    }));
  }

  async ensurePersonal(userId: string, userName: string): Promise<Membership> {
    const name = `${userName.trim() || 'My'}'s team`.slice(0, MAX_NAME_LENGTH);
    return this.db.transaction(async (tx) => {
      await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, userId))
        .for('update');
      const [existing] = await this.listForUser({ userId }, tx);
      if (existing) return existing;
      const organization = await this.insertOwnedOrganization(tx, {
        userId,
        name,
      });
      return { organization, role: 'owner' };
    });
  }

  async create(request: CreateTenantRequest): Promise<Organization> {
    return this.db.transaction((tx) =>
      this.insertOwnedOrganization(tx, request),
    );
  }

  private async insertOwnedOrganization(
    tx: Transaction,
    { userId, name, slug }: CreateTenantRequest,
  ): Promise<Organization> {
    const validated = { name: validName(name) };
    const requestedSlug = slug === undefined ? undefined : validSlug(slug);

    const insertWith = async (candidate: string) => {
      const [row] = await tx
        .insert(organizations)
        .values({ ...validated, slug: candidate })
        .onConflictDoNothing({ target: organizations.slug })
        .returning();
      return row;
    };

    let row: typeof organizations.$inferSelect | undefined;
    if (requestedSlug) {
      row = await insertWith(requestedSlug);
      if (!row) throw rpcError(409, `The slug "${requestedSlug}" is taken`);
    } else {
      const base = slugify(validated.name).padEnd(3, '0');
      row = await insertWith(base);
      for (let attempt = 0; !row && attempt < 5; attempt++) {
        const suffix = randomBytes(3).toString('hex');
        row = await insertWith(`${base.slice(0, 33)}-${suffix}`);
      }
      if (!row) throw rpcError(409, "Couldn't find a free slug; pick one");
    }

    await tx
      .insert(memberships)
      .values({ organizationId: row.id, userId, role: 'owner' });
    return toOrganization(row);
  }

  async update({
    organizationId,
    name,
    slug,
  }: UpdateTenantRequest): Promise<Organization> {
    const changes: Partial<typeof organizations.$inferInsert> = {};
    if (name !== undefined) changes.name = validName(name);
    if (slug !== undefined) changes.slug = validSlug(slug);
    if (Object.keys(changes).length === 0) {
      throw rpcError(400, 'Nothing to update');
    }
    try {
      const [row] = await this.db
        .update(organizations)
        .set(changes)
        .where(eq(organizations.id, organizationId))
        .returning();
      if (!row) throw rpcError(404, 'Organization not found');
      return toOrganization(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw rpcError(409, `The slug "${changes.slug}" is taken`);
      }
      throw error;
    }
  }

  async delete({
    organizationId,
  }: {
    organizationId: string;
  }): Promise<Organization> {
    const [row] = await this.db
      .delete(organizations)
      .where(eq(organizations.id, organizationId))
      .returning();
    if (!row) throw rpcError(404, 'Organization not found');
    return toOrganization(row);
  }

  async bySlug({ slug }: { slug: string }): Promise<Organization | null> {
    const [row] = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, slug));
    return row ? toOrganization(row) : null;
  }

  async listMembers({
    organizationId,
  }: {
    organizationId: string;
  }): Promise<Array<Member>> {
    const rows = await this.db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        role: memberships.role,
        joinedAt: memberships.createdAt,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.organizationId, organizationId))
      .orderBy(asc(memberships.createdAt));
    return rows.map((row) =>
      Object.assign(row, { joinedAt: row.joinedAt.toISOString() }),
    );
  }

  async createInvitation({
    organizationId,
    invitedByUserId,
    role,
    email,
  }: CreateInvitationRequest): Promise<Invitation> {
    const note = typeof email === 'string' ? email.trim() || null : null;
    const [row] = await this.db
      .insert(invitations)
      .values({
        organizationId,
        invitedByUserId,
        role: validRole(role),
        email: note,
        token: randomBytes(24).toString('base64url'),
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      })
      .returning();
    const [inviter] = await this.db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, invitedByUserId));
    return toInvitation(row, inviter?.name ?? '');
  }

  async listInvitations({
    organizationId,
  }: {
    organizationId: string;
  }): Promise<Array<Invitation>> {
    const rows = await this.db
      .select({ invitation: invitations, invitedBy: users.name })
      .from(invitations)
      .innerJoin(users, eq(users.id, invitations.invitedByUserId))
      .where(
        and(
          eq(invitations.organizationId, organizationId),
          isNull(invitations.acceptedAt),
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(invitations.createdAt));
    return rows.map(({ invitation, invitedBy }) =>
      toInvitation(invitation, invitedBy),
    );
  }

  async revokeInvitation({
    organizationId,
    id,
  }: RevokeInvitationRequest): Promise<void> {
    const [row] = await this.db
      .update(invitations)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(invitations.id, id),
          eq(invitations.organizationId, organizationId),
          isNull(invitations.acceptedAt),
        ),
      )
      .returning({ id: invitations.id });
    if (!row) throw rpcError(404, 'Invitation not found');
  }

  async getInvitation({
    token,
  }: {
    token: string;
  }): Promise<InvitationPreview | null> {
    const [row] = await this.db
      .select({
        invitation: invitations,
        organization: { name: organizations.name, slug: organizations.slug },
        invitedBy: users.name,
      })
      .from(invitations)
      .innerJoin(
        organizations,
        eq(organizations.id, invitations.organizationId),
      )
      .innerJoin(users, eq(users.id, invitations.invitedByUserId))
      .where(eq(invitations.token, token));
    if (!row) return null;
    const { invitation } = row;
    return {
      organization: row.organization,
      role: invitation.role,
      invitedBy: row.invitedBy,
      expiresAt: invitation.expiresAt.toISOString(),
      status: invitation.revokedAt
        ? 'revoked'
        : invitation.acceptedAt
          ? 'accepted'
          : invitation.expiresAt.getTime() <= Date.now()
            ? 'expired'
            : 'pending',
    };
  }

  async acceptInvitation({
    token,
    userId,
  }: AcceptInvitationRequest): Promise<Membership> {
    return this.db.transaction(async (tx) => {
      const [invitation] = await tx
        .select()
        .from(invitations)
        .where(eq(invitations.token, token))
        .for('update');
      if (!invitation || invitation.revokedAt) {
        throw rpcError(404, "This invitation doesn't exist or was revoked");
      }
      if (invitation.acceptedAt) {
        throw rpcError(409, 'This invitation was already used');
      }
      if (invitation.expiresAt.getTime() <= Date.now()) {
        throw rpcError(410, 'This invitation has expired');
      }

      const membership = tx.insert(memberships).values({
        organizationId: invitation.organizationId,
        userId,
        role: invitation.role,
      });
      await (invitation.role === 'owner'
        ? membership.onConflictDoUpdate({
            target: [memberships.organizationId, memberships.userId],
            set: { role: 'owner' },
          })
        : membership.onConflictDoNothing());
      await tx
        .update(invitations)
        .set({ acceptedAt: new Date(), acceptedByUserId: userId })
        .where(eq(invitations.id, invitation.id));

      const [row] = await tx
        .select({ organization: organizations, role: memberships.role })
        .from(memberships)
        .innerJoin(
          organizations,
          eq(organizations.id, memberships.organizationId),
        )
        .where(
          and(
            eq(memberships.organizationId, invitation.organizationId),
            eq(memberships.userId, userId),
          ),
        );
      return { organization: toOrganization(row.organization), role: row.role };
    });
  }
}
