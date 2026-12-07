import { Injectable } from '@nestjs/common';
import type { AppNotification } from '@meeteora/contracts';
import { filter, type Observable, Subject } from 'rxjs';

export const REPLAY_LIMIT = 100;

@Injectable()
export class NotificationsHub {
  private readonly recent: Array<AppNotification> = [];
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
    if (this.recent.some(({ id }) => id === notification.id)) return;
    this.recent.push(notification);
    if (this.recent.length > REPLAY_LIMIT) this.recent.shift();
    this.published.next(notification);
  }

  snapshot(organizationId?: string): Array<AppNotification> {
    return organizationId === undefined
      ? [...this.recent]
      : this.recent.filter(
          ({ booking }) => booking.organizationId === organizationId,
        );
  }

  missedSince(
    lastEventId: string,
    organizationId?: string,
  ): Array<AppNotification> | undefined {
    const index = this.recent.findIndex(({ id }) => id === lastEventId);
    if (index === -1) return undefined;
    const missed = this.recent.slice(index + 1);
    return organizationId === undefined
      ? missed
      : missed.filter(
          ({ booking }) => booking.organizationId === organizationId,
        );
  }
}
