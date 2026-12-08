'use client';

import { Separator } from '@meeteora/ui/components/separator';
import { SidebarTrigger } from '@meeteora/ui/components/sidebar';
import { usePathname } from 'next/navigation';
import { findNavItem } from '@/components/nav-items';

export function SiteHeader() {
  const title = findNavItem(usePathname())?.title ?? 'Meeteora';
  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height) sticky top-0 z-30 bg-background">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 h-4 data-vertical:self-auto"
        />
        <h1 className="text-base font-medium">{title}</h1>
      </div>
    </header>
  );
}
