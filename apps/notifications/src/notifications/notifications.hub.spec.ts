import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { NotificationsHub, REPLAY_LIMIT } from './notifications.hub';
import {
  OTHER_ORGANIZATION_ID,
  TEST_ORGANIZATION_ID,
  testBooking,
} from './test-bookings';
import { toNotification } from './to-notification';

function created(id: string) {
  return toNotification('booking.created', testBooking(id));
}

describe('NotificationsHub', () => {
  it('pushes new notifications to live subscribers', async () => {
    const hub = new NotificationsHub();
    const received = firstValueFrom(hub.live);
    hub.publish(created('a'));
    expect((await received).id).toBe('booking.created:a');
  });

  it('returns notifications missed since a known event id', () => {
    const hub = new NotificationsHub();
    hub.publish(created('a'));
    hub.publish(created('b'));
    hub.publish(toNotification('booking.cancelled', testBooking('a')));
    expect(
      hub
        .missedSince('booking.created:a', TEST_ORGANIZATION_ID)
        ?.map(({ id }) => id),
    ).toEqual(['booking.created:b', 'booking.cancelled:a']);
  });

  it('returns undefined for an unknown event id', () => {
    const hub = new NotificationsHub();
    hub.publish(created('a'));
    expect(hub.missedSince('missing', TEST_ORGANIZATION_ID)).toBeUndefined();
  });

  it('ignores redelivered notifications', () => {
    const hub = new NotificationsHub();
    hub.publish(created('a'));
    hub.publish(created('a'));
    expect(hub.snapshot(TEST_ORGANIZATION_ID)).toHaveLength(1);
  });

  it('keeps only the most recent notifications', () => {
    const hub = new NotificationsHub();
    for (let index = 0; index <= REPLAY_LIMIT; index += 1) {
      hub.publish(created(String(index)));
    }
    const snapshot = hub.snapshot(TEST_ORGANIZATION_ID);
    expect(snapshot).toHaveLength(REPLAY_LIMIT);
    expect(snapshot[0].id).toBe('booking.created:1');
    expect(
      hub.missedSince('booking.created:0', TEST_ORGANIZATION_ID),
    ).toBeUndefined();
  });

  it('falls back when the last event id belongs to another organization', () => {
    const hub = new NotificationsHub();
    hub.publish(
      toNotification(
        'booking.created',
        testBooking('x', OTHER_ORGANIZATION_ID),
      ),
    );
    hub.publish(created('a'));
    expect(
      hub.missedSince('booking.created:x', TEST_ORGANIZATION_ID),
    ).toBeUndefined();
  });

  it('keeps replay capacity separate per organization', () => {
    const hub = new NotificationsHub();
    hub.publish(created('a'));
    for (let index = 0; index <= REPLAY_LIMIT; index += 1) {
      hub.publish(
        toNotification(
          'booking.created',
          testBooking(String(index), OTHER_ORGANIZATION_ID),
        ),
      );
    }
    expect(hub.snapshot(TEST_ORGANIZATION_ID).map(({ id }) => id)).toEqual([
      'booking.created:a',
    ]);
  });
});
