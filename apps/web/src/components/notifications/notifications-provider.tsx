'use client';

import {
  type AppNotification,
  NOTIFICATION_EVENT,
  NOTIFICATIONS_SNAPSHOT_EVENT,
} from '@meeteora/contracts';
import { toast } from '@meeteora/ui/components/sonner';
import { useQuery } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { formatDateTime } from '@/lib/format';
import { useCurrentMembership } from '@/lib/organizations/hooks';
import { useInvalidateBookings } from '@/components/bookings/use-invalidate-bookings';
import { useTRPC } from '@/trpc/provider';
import { useViewerTimeZone } from '@/components/time-zone-select';

const STREAM_URL = '/notifications/stream';
const STORAGE_KEY = 'meeteora.notifications';
const MAX_NOTIFICATIONS = 100;
const NO_NOTIFICATIONS: Array<AppNotification> = [];

interface ReceivedNotifications {
  organizationId: string;
  notifications: Array<AppNotification>;
}

interface Markers {
  readAt: string;
  clearedAt: string;
}

interface NotificationsContextValue {
  notifications: Array<AppNotification>;
  isUnread: (notification: AppNotification) => boolean;
  unreadCount: number;
  markAllRead: () => void;
  clear: () => void;

  serviceName: (ruleId: string) => string;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(
  null,
);

export function useNotifications(): NotificationsContextValue {
  const value = useContext(NotificationsContext);
  if (!value) {
    throw new Error(
      'useNotifications must be used within NotificationsProvider',
    );
  }
  return value;
}

export function describeNotification(
  { booking }: AppNotification,
  timeZone: string,
  serviceName: (ruleId: string) => string = (ruleId) => ruleId,
): string {
  return `${booking.attendee.name} · ${serviceName(booking.ruleId)} · ${formatDateTime(booking.startAt, timeZone)}`;
}

function storageKey(organizationId: string): string {
  return `${STORAGE_KEY}:${organizationId}`;
}

function readMarkers(organizationId: string): Markers {
  try {
    const stored = JSON.parse(
      localStorage.getItem(storageKey(organizationId)) ?? '{}',
    );
    return { readAt: stored.readAt ?? '', clearedAt: stored.clearedAt ?? '' };
  } catch {
    return { readAt: '', clearedAt: '' };
  }
}

function newestFirst(
  notifications: Array<AppNotification>,
): Array<AppNotification> {
  return [...notifications]
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_NOTIFICATIONS);
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const trpc = useTRPC();
  const { organization } = useCurrentMembership();
  const organizationId = organization.id;
  const timeZone = useViewerTimeZone();
  const timeZoneRef = useRef(timeZone);
  timeZoneRef.current = timeZone;
  const invalidateBookings = useInvalidateBookings();
  const { data: eventTypes } = useQuery(trpc.eventTypes.list.queryOptions());
  const serviceName = useMemo(() => {
    const names = new Map(eventTypes?.map(({ id, name }) => [id, name]));
    return (ruleId: string) => names.get(ruleId) ?? ruleId;
  }, [eventTypes]);
  const serviceNameRef = useRef(serviceName);
  serviceNameRef.current = serviceName;
  const [stream, setStream] = useState<ReceivedNotifications>({
    organizationId,
    notifications: NO_NOTIFICATIONS,
  });
  const received =
    stream.organizationId === organizationId
      ? stream.notifications
      : NO_NOTIFICATIONS;
  const [markers, setMarkers] = useState<Markers>({
    readAt: '',
    clearedAt: '',
  });

  useEffect(() => setMarkers(readMarkers(organizationId)), [organizationId]);

  useEffect(() => {
    const source = new EventSource(STREAM_URL);
    const onSnapshot = (event: MessageEvent<string>) => {
      setStream({
        organizationId,
        notifications: newestFirst(JSON.parse(event.data)),
      });
    };
    const onNotification = (event: MessageEvent<string>) => {
      const notification: AppNotification = JSON.parse(event.data);
      setStream((current) => {
        const known =
          current.organizationId === organizationId
            ? current.notifications
            : NO_NOTIFICATIONS;
        return known.some(({ id }) => id === notification.id)
          ? current
          : {
              organizationId,
              notifications: newestFirst([notification, ...known]),
            };
      });
      toast(notification.title, {
        description: describeNotification(
          notification,
          timeZoneRef.current,
          serviceNameRef.current,
        ),
      });
      void invalidateBookings();
    };
    source.addEventListener(NOTIFICATIONS_SNAPSHOT_EVENT, onSnapshot);
    source.addEventListener(NOTIFICATION_EVENT, onNotification);
    return () => {
      source.removeEventListener(NOTIFICATIONS_SNAPSHOT_EVENT, onSnapshot);
      source.removeEventListener(NOTIFICATION_EVENT, onNotification);
      source.close();
    };
  }, [invalidateBookings, organizationId]);

  const updateMarkers = useCallback(
    (update: (latest: string) => Partial<Markers>) => {
      setMarkers((current) => {
        const now = new Date().toISOString();
        const newest = received[0]?.createdAt ?? '';
        const latest = newest > now ? newest : now;
        const next = { ...current, ...update(latest) };
        localStorage.setItem(storageKey(organizationId), JSON.stringify(next));
        return next;
      });
    },
    [received, organizationId],
  );

  const value = useMemo<NotificationsContextValue>(() => {
    const notifications = received.filter(
      ({ createdAt }) => createdAt > markers.clearedAt,
    );
    const isUnread = ({ createdAt }: AppNotification) =>
      createdAt > markers.readAt;
    return {
      notifications,
      isUnread,
      unreadCount: notifications.filter(isUnread).length,
      serviceName,
      markAllRead: () => updateMarkers((latest) => ({ readAt: latest })),
      clear: () =>
        updateMarkers((latest) => ({ readAt: latest, clearedAt: latest })),
    };
  }, [received, markers, updateMarkers, serviceName]);

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}
