"use client";

import { PageBody, PageHeader } from "@/components/page-header";
import { useCurrentMembership } from "@/lib/organizations/hooks";
import { BookingLinksCard } from "./booking-links-card";
import { DeleteOrganizationCard } from "./delete-organization-card";
import { GeneralSettingsCard } from "./general-settings-card";
import { InvitationsCard } from "./invitations-card";
import { MembersCard } from "./members-card";

export function SettingsView() {
  const { organization, role } = useCurrentMembership();
  const isOwner = role === "owner";

  return (
    <PageBody>
      <PageHeader
        title="Settings"
        description={
          isOwner
            ? `Settings for ${organization.name}.`
            : `Settings for ${organization.name}. Only owners can change them.`
        }
      />
      <div className="flex max-w-3xl flex-col gap-6">
        <GeneralSettingsCard key={organization.id} canEdit={isOwner} />
        <BookingLinksCard />
        <MembersCard />
        {isOwner && <InvitationsCard />}
        {isOwner && <DeleteOrganizationCard />}
      </div>
    </PageBody>
  );
}
