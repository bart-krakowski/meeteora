'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@meeteora/ui/components/dropdown-menu';
import {
  CheckIcon,
  ChevronsUpDownIcon,
  PlusIcon,
} from '@meeteora/ui/components/icons';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@meeteora/ui/components/sidebar';
import { toast } from '@meeteora/ui/components/sonner';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  useCurrentMembership,
  useSwitchOrganization,
} from '@/lib/organizations/hooks';
import { useTRPC } from '@/trpc/provider';
import { CreateOrganizationDialog } from './create-organization-dialog';

function Monogram({ name }: { name: string }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-sidebar-primary-foreground [[data-slot=dropdown-menu-item][data-variant]:focus_&]:text-sidebar-primary-foreground">
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

export function OrganizationSwitcher() {
  const trpc = useTRPC();
  const { isMobile } = useSidebar();
  const { organization, role } = useCurrentMembership();
  const { data: memberships } = useSuspenseQuery(
    trpc.organizations.list.queryOptions(),
  );
  const switchOrganization = useSwitchOrganization();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                />
              }
            >
              <Monogram name={organization.name} />
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">
                  {organization.name}
                </span>
                <span className="truncate text-xs text-muted-foreground capitalize">
                  {role}
                </span>
              </div>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="min-w-60"
              side={isMobile ? 'bottom' : 'right'}
              align="start"
              sideOffset={4}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Organizations
                </DropdownMenuLabel>
                {memberships.map((membership) => {
                  const active = membership.organization.id === organization.id;
                  return (
                    <DropdownMenuItem
                      key={membership.organization.id}
                      onClick={() => {
                        if (!active) {
                          void switchOrganization(
                            membership.organization.id,
                          ).catch(() =>
                            toast.error(
                              `Couldn't switch to ${membership.organization.name}. Try again.`,
                            ),
                          );
                        }
                      }}
                    >
                      <Monogram name={membership.organization.name} />
                      <span className="flex-1 truncate">
                        {membership.organization.name}
                      </span>
                      {active && <CheckIcon className="size-4" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setCreating(true)}>
                <PlusIcon />
                New organization
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
      <CreateOrganizationDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
