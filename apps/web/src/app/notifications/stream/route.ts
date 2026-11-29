import { getSession } from '@/lib/auth/session';
import { fetchCurrentMembership } from '@/lib/api';

const NOTIFICATIONS_URL =
  process.env.NOTIFICATIONS_URL ?? 'http://localhost:3002';

export async function GET(request: Request): Promise<Response> {
  if (!(await getSession())) {
    return new Response('Unauthorized', { status: 401 });
  }
  const membership = await fetchCurrentMembership().catch(() => undefined);
  if (!membership) {
    return new Response('No organization', { status: 403 });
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
