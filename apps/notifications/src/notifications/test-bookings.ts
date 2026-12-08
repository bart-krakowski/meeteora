import type { Booking } from '@meeteora/contracts';

export const TEST_ORGANIZATION_ID = '00000000-0000-4000-8000-000000000001';
export const OTHER_ORGANIZATION_ID = '00000000-0000-4000-8000-000000000002';

export function testBooking(
  id: string,
  organizationId: string = TEST_ORGANIZATION_ID,
): Booking {
  return {
    id,
    organizationId,
    ruleId: 'intro-call',
    resourceId: 'host-1',
    startAt: '2026-11-03T09:00:00.000Z',
    endAt: '2026-11-03T09:30:00.000Z',
    status: 'confirmed',
    attendee: { name: 'Ada', email: 'ada@example.com' },
  };
}
