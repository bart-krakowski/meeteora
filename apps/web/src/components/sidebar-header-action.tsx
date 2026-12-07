"use client";

import {
  SidebarMenuButton,
  useSidebar,
} from "@meeteora/ui/components/sidebar";
import { cn } from "@meeteora/ui/lib/utils";
import type * as React from "react";

export function SidebarHeaderAction({
  label,
  className,
  ...props
}: Omit<React.ComponentProps<typeof SidebarMenuButton>, "tooltip"> & {
  label: string;
}) {
  const { isMobile, state } = useSidebar();
  return (
    <SidebarMenuButton
      aria-label={label}
      tooltip={{
        children: label,
        side: state === "collapsed" ? "right" : "bottom",
        hidden: isMobile,
      }}
      className={cn(
        "relative size-8 justify-center p-2 data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground",
        className,
      )}
      {...props}
    />
  );
}
