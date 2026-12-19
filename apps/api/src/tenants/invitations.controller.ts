import type {
  ForwardedHeaders,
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
import { AuthGuard, AuthHeaders } from '../auth/auth.guard';
import { TenantsClient } from './tenants.client';

@Controller('invitations')
export class InvitationsController {
  constructor(@Inject(TenantsClient) private readonly tenants: TenantsClient) {}

  @Get(':id')
  async preview(
    @Param('id') id: string,
  ): Promise<InvitationPreview> {
    const invitation = await this.tenants.getInvitation(id);
    if (!invitation) throw new NotFoundException('Invitation not found');
    return invitation;
  }

  @Post(':id/accept')
  @UseGuards(AuthGuard)
  accept(
    @AuthHeaders() headers: ForwardedHeaders,
    @Param('id') id: string,
  ): Promise<Membership> {
    return this.tenants.acceptInvitation({ invitationId: id, headers });
  }
}
