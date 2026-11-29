"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@meeteora/ui/components/sidebar";
import type * as React from "react";
import { CommandMenu } from "@/components/command-menu";
import { Logo } from "@/components/logo";
import { NavDevelopment } from "@/components/nav-development";
import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import { OrganizationSwitcher } from "@/components/organizations/organization-switcher";
import { NotificationsPanel } from "@/components/notifications/notifications-panel";

export function AppSidebar({
  user,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: React.ComponentProps<typeof NavUser>["user"];
}) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <div className="flex items-center justify-between px-2">
          <Logo className="size-8 text-white" />
          <div>
            <CommandMenu />
            <NotificationsPanel />
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavMain />
      </SidebarContent>
      <SidebarFooter>
        {process.env.NODE_ENV === "development" && <NavDevelopment />}
        <OrganizationSwitcher />
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
