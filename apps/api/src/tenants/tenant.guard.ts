import {
  ACTIVE_ORGANIZATION_COOKIE,
  type AuthSession,
  type Membership,
} from '@meeteora/contracts';
import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantsClient } from './tenants.client';

type TenantRequest = Request & { auth?: AuthSession; tenant?: Membership };

export const ORGANIZATION_HEADER = 'x-organization-id';

function readCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return undefined;
}

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(@Inject(TenantsClient) private readonly tenants: TenantsClient) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    const session = request.auth;
    if (!session) throw new UnauthorizedException();

    const header = request.headers[ORGANIZATION_HEADER];
    const requested =
      (typeof header === 'string' ? header : undefined) ??
      readCookie(request.headers.cookie, ACTIVE_ORGANIZATION_COOKIE);

    request.tenant = await this.tenants.resolve({
      userId: session.user.id,
      userName: session.user.name,
      organizationId: requested,
    });
    return true;
  }
}

export const CurrentTenant = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Membership => {
    const tenant = context.switchToHttp().getRequest<TenantRequest>().tenant;
    if (!tenant) throw new UnauthorizedException();
    return tenant;
  },
);

export function requireOwner(tenant: Membership): void {
  if (tenant.role !== 'owner') {
    throw new ForbiddenException('Only owners can do this');
  }
}
