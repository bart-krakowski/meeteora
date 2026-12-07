import type {
  AuthSession,
  InvitationPreview,
  Membership,
} from '@meeteora/contracts';
import {
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, CurrentSession } from '../auth/auth.guard';
import { TenantsClient } from './tenants.client';

@Controller('invitations')
export class InvitationsController {
  constructor(@Inject(TenantsClient) private readonly tenants: TenantsClient) {}

  @Get(':token')
  async preview(@Param('token') token: string): Promise<InvitationPreview> {
    const invitation = await this.tenants.getInvitation(token);
    if (!invitation) throw new NotFoundException('Invitation not found');
    return invitation;
  }

  @Post(':token/accept')
  @UseGuards(AuthGuard)
  accept(
    @CurrentSession() session: AuthSession,
    @Param('token') token: string,
  ): Promise<Membership> {
    return this.tenants.acceptInvitation({ token, userId: session.user.id });
  }
}
