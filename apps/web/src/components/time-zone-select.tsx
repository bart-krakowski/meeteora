"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@meeteora/ui/components/select";
import { useMemo, useSyncExternalStore } from "react";

const SERVER_TIME_ZONE = "UTC";

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function subscribeToNothing(): () => void {
  return () => {};
}

export function useViewerTimeZone(): string {
  return useSyncExternalStore(
    subscribeToNothing,
    browserTimeZone,
    () => SERVER_TIME_ZONE,
  );
}

function offsetLabel(timeZone: string, at: Date): string {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(at)
    .find(({ type }) => type === "timeZoneName");
  return part?.value.replace("GMT", "UTC") ?? "";
}

export function TimeZoneSelect({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: string;
  onChange: (timeZone: string) => void;
}) {
  const items = useMemo(() => {
    const now = new Date();
    const zones = Intl.supportedValuesOf("timeZone");
    if (!zones.includes(value)) zones.unshift(value);
    return zones.map((zone) => ({
      value: zone,
      label: `${zone.replaceAll("_", " ")} (${offsetLabel(zone, now)})`,
    }));
  }, [value]);

  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onChange(next);
      }}
    >
      <SelectTrigger id={id} className="w-full max-w-sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-80">
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
