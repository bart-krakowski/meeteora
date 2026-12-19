import type { AuthSession, Membership } from '@meeteora/contracts';
import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantsClient } from './tenants.client';

type TenantRequest = Request & { auth?: AuthSession; tenant?: Membership };

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(@Inject(TenantsClient) private readonly tenants: TenantsClient) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    if (!request.auth) throw new UnauthorizedException();
    const { cookie, authorization } = request.headers;
    request.tenant = await this.tenants.resolve({
      headers: { cookie, authorization },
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
