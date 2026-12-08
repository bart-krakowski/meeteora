import { Injectable } from '@nestjs/common';
import type { AppNotification } from '@meeteora/contracts';
import { filter, type Observable, Subject } from 'rxjs';

export const REPLAY_LIMIT = 100;

@Injectable()
export class NotificationsHub {
  private readonly recentByOrganization = new Map<
    string,
    Array<AppNotification>
  >();
  private readonly published = new Subject<AppNotification>();

  readonly live: Observable<AppNotification> = this.published.asObservable();

  liveFor(organizationId: string): Observable<AppNotification> {
    return this.live.pipe(
      filter(
        (notification) =>
          notification.booking.organizationId === organizationId,
      ),
    );
  }

  publish(notification: AppNotification): void {
    const organizationId = notification.booking.organizationId;
    const recent = this.recentByOrganization.get(organizationId) ?? [];
    if (recent.some(({ id }) => id === notification.id)) return;
    recent.push(notification);
    if (recent.length > REPLAY_LIMIT) recent.shift();
    this.recentByOrganization.set(organizationId, recent);
    this.published.next(notification);
  }

  snapshot(organizationId: string): Array<AppNotification> {
    return [...(this.recentByOrganization.get(organizationId) ?? [])];
  }

  missedSince(
    lastEventId: string,
    organizationId: string,
  ): Array<AppNotification> | undefined {
    const recent = this.recentByOrganization.get(organizationId) ?? [];
    const index = recent.findIndex(({ id }) => id === lastEventId);
    if (index === -1) return undefined;
    return recent.slice(index + 1);
  }
}
