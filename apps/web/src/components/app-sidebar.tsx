'use client';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from '@meeteora/ui/components/sidebar';
import type * as React from 'react';
import { CommandMenu } from '@/components/command-menu';
import { Logo } from '@/components/logo';
import { NavDevelopment } from '@/components/nav-development';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { OrganizationSwitcher } from '@/components/organizations/organization-switcher';
import { NotificationsPanel } from '@/components/notifications/notifications-panel';

export function AppSidebar({
  user,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: React.ComponentProps<typeof NavUser>['user'];
}) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <div className="flex min-w-0 items-center justify-between gap-2 px-2 in-data-[mobile=true]:pt-[env(safe-area-inset-top)] group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-0">
          <Logo className="size-8 shrink-0 text-white" />
          <div className="flex shrink-0 items-center gap-1 group-data-[collapsible=icon]:flex-col">
            <CommandMenu />
            <NotificationsPanel />
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavMain />
      </SidebarContent>
      <SidebarFooter>
        {process.env.NODE_ENV === 'development' && <NavDevelopment />}
        <OrganizationSwitcher />
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
