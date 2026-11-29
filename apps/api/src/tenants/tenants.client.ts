import {
  type AcceptInvitationRequest,
  type CreateInvitationRequest,
  type CreateTenantRequest,
  type Invitation,
  type InvitationPreview,
  type Member,
  type Membership,
  type Organization,
  type ResolveTenantRequest,
  type RevokeInvitationRequest,
  type RpcError,
  TenantPatterns,
  type UpdateTenantRequest,
} from "@meeteora/contracts";
import {
  HttpException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { ClientProxy } from "@nestjs/microservices";
import { firstValueFrom, timeout } from "rxjs";
import { AUTH_SERVICE } from "../auth/auth.client";

const REQUEST_TIMEOUT_MS = 5000;

function isRpcError(error: unknown): error is RpcError {
  return (
    typeof error === "object" &&
    error !== null &&
    typeof (error as RpcError).status === "number" &&
    typeof (error as RpcError).message === "string"
  );
}

@Injectable()
export class TenantsClient {
  @Inject(AUTH_SERVICE)
  private readonly client: ClientProxy;

  resolve(request: ResolveTenantRequest): Promise<Membership> {
    return this.send(TenantPatterns.resolve, request);
  }

  listForUser(userId: string): Promise<Array<Membership>> {
    return this.send(TenantPatterns.listForUser, { userId });
  }

  create(request: CreateTenantRequest): Promise<Organization> {
    return this.send(TenantPatterns.create, request);
  }

  update(request: UpdateTenantRequest): Promise<Organization> {
    return this.send(TenantPatterns.update, request);
  }

  delete(organizationId: string): Promise<Organization> {
    return this.send(TenantPatterns.delete, { organizationId });
  }

  bySlug(slug: string): Promise<Organization | null> {
    return this.send(TenantPatterns.bySlug, { slug });
  }

  listMembers(organizationId: string): Promise<Array<Member>> {
    return this.send(TenantPatterns.listMembers, { organizationId });
  }

  createInvitation(request: CreateInvitationRequest): Promise<Invitation> {
    return this.send(TenantPatterns.createInvitation, request);
  }

  listInvitations(organizationId: string): Promise<Array<Invitation>> {
    return this.send(TenantPatterns.listInvitations, { organizationId });
  }

  revokeInvitation(request: RevokeInvitationRequest): Promise<{ ok: true }> {
    return this.send(TenantPatterns.revokeInvitation, request);
  }

  getInvitation(token: string): Promise<InvitationPreview | null> {
    return this.send(TenantPatterns.getInvitation, { token });
  }

  acceptInvitation(request: AcceptInvitationRequest): Promise<Membership> {
    return this.send(TenantPatterns.acceptInvitation, request);
  }

  private async send<TResult>(
    pattern: string,
    payload: object,
  ): Promise<TResult> {
    try {
      return await firstValueFrom(
        this.client
          .send<TResult>(pattern, payload)
          .pipe(timeout(REQUEST_TIMEOUT_MS)),
      );
    } catch (error) {
      if (isRpcError(error))
        throw new HttpException(error.message, error.status);
      throw new ServiceUnavailableException(
        `Auth service failed on ${pattern}`,
        {
          cause: error,
        },
      );
    }
  }
}
