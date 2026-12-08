import type { Membership } from '@meeteora/contracts';
import { getSession } from '@/lib/auth/session';
import { fetchCurrentMembership } from '@/lib/api';
import { ApiError } from '@/lib/api-client';

const NOTIFICATIONS_URL =
  process.env.NOTIFICATIONS_URL ?? 'http://localhost:3002';

export async function GET(request: Request): Promise<Response> {
  if (!(await getSession())) {
    return new Response('Unauthorized', { status: 401 });
  }
  let membership: Membership;
  try {
    membership = await fetchCurrentMembership();
  } catch (error) {
    return error instanceof ApiError && error.status === 401
      ? new Response('Unauthorized', { status: 401 })
      : new Response('Organization lookup is unavailable', { status: 503 });
  }

  const lastEventId = request.headers.get('last-event-id');
  const upstream = new URL('/notifications/stream', NOTIFICATIONS_URL);
  upstream.searchParams.set('organizationId', membership.organization.id);
  const response = await fetch(upstream, {
    headers: lastEventId ? { 'last-event-id': lastEventId } : undefined,
    signal: request.signal,
    cache: 'no-store',
  }).catch(() => undefined);

  if (!response?.ok || !response.body) {
    return new Response('Notifications are unavailable', { status: 502 });
  }

  return new Response(response.body, {
    headers: {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      'x-accel-buffering': 'no',
    },
  });
}
