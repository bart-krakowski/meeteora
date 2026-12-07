import type { MessageEvent } from '@nestjs/common';
import { firstValueFrom, take, toArray } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { NotificationsHub } from './notifications.hub';
import { NotificationsStreamController } from './notifications-stream.controller';
import {
  OTHER_ORGANIZATION_ID,
  TEST_ORGANIZATION_ID,
  testBooking,
} from './test-bookings';
import { toNotification } from './to-notification';

function setup() {
  const hub = new NotificationsHub();
  hub.publish(toNotification('booking.created', testBooking('a')));
  hub.publish(toNotification('booking.created', testBooking('b')));
  return { hub, controller: new NotificationsStreamController(hub) };
}

function collect(events: Promise<Array<MessageEvent>>) {
  return events.then((list) => list.map(({ type, id }) => ({ type, id })));
}

describe('NotificationsStreamController', () => {
  it('starts a fresh connection with a snapshot, then streams live events', async () => {
    const { hub, controller } = setup();
    const events = firstValueFrom(
      controller.stream(TEST_ORGANIZATION_ID).pipe(take(2), toArray()),
    );
    hub.publish(toNotification('booking.created', testBooking('c')));
    expect(await collect(events)).toEqual([
      { type: 'snapshot', id: 'booking.created:b' },
      { type: 'notification', id: 'booking.created:c' },
    ]);
  });

  it('replays missed events for a known last event id', async () => {
    const { controller } = setup();
    const events = firstValueFrom(
      controller
        .stream(TEST_ORGANIZATION_ID, 'booking.created:a')
        .pipe(take(1), toArray()),
    );
    expect(await collect(events)).toEqual([
      { type: 'notification', id: 'booking.created:b' },
    ]);
  });

  it('gives an empty snapshot an empty id so the browser resets its last event id', async () => {
    const controller = new NotificationsStreamController(
      new NotificationsHub(),
    );
    const [event] = await firstValueFrom(
      controller.stream(TEST_ORGANIZATION_ID).pipe(take(1), toArray()),
    );
    expect(event).toMatchObject({ type: 'snapshot', id: '', data: [] });
  });

  it('falls back to a snapshot for an unknown last event id', async () => {
    const { controller } = setup();
    const [event] = await firstValueFrom(
      controller.stream(TEST_ORGANIZATION_ID, 'gone').pipe(take(1), toArray()),
    );
    expect(event.type).toBe('snapshot');
    expect(event.data).toHaveLength(2);
  });

  it("only streams the requested organization's notifications", async () => {
    const { hub, controller } = setup();
    hub.publish(
      toNotification(
        'booking.created',
        testBooking('x', OTHER_ORGANIZATION_ID),
      ),
    );
    const events = firstValueFrom(
      controller.stream(TEST_ORGANIZATION_ID).pipe(take(2), toArray()),
    );
    hub.publish(
      toNotification(
        'booking.created',
        testBooking('y', OTHER_ORGANIZATION_ID),
      ),
    );
    hub.publish(toNotification('booking.created', testBooking('c')));
    const [snapshot, live] = await events;
    expect(snapshot.data).toHaveLength(2);
    expect(live.id).toBe('booking.created:c');
  });

  it('refuses a stream without an organization', () => {
    const { controller } = setup();
    expect(() => controller.stream(undefined)).toThrow('organizationId');
  });
});
