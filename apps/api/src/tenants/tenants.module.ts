import { Module } from "@nestjs/common";
import { InvitationsController } from "./invitations.controller";
import { OrganizationsController } from "./organizations.controller";

@Module({
  controllers: [OrganizationsController, InvitationsController],
})
export class TenantsModule {}
