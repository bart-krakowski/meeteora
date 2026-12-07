import type {
  Booking,
  BookingRules,
  BookingRulesSettings,
  CreateBookingRequest,
  CreateEventTypeRequest,
  EventType,
  Invitation,
  InvitationPreview,
  Member,
  MemberRole,
  Membership,
  Organization,
  Resource,
  ResourceHours,
} from '@meeteora/contracts';
import type { GenerateSlotsResult } from '@tanstack/time';
import { headers } from 'next/headers';
import { ApiClient } from './api-client';

async function forwardCookie(): Promise<Record<string, string>> {
  const cookie = (await headers()).get('cookie');
  return cookie ? { cookie } : {};
}

const client = new ApiClient(
  process.env.API_URL ?? 'http://localhost:3001',
  forwardCookie,
);

export const fetchSlots = () => client.get<GenerateSlotsResult>('/slots');

export const fetchBookings = (from: Date) =>
  client.get<Array<Booking>>('/bookings', { from: from.toISOString() });

export const createBooking = (
  input: Omit<CreateBookingRequest, 'organizationId'>,
) => client.post<Booking>('/bookings', input);

export const rescheduleBooking = (id: string, start: string) =>
  client.patch<Booking>(`/bookings/${encodeURIComponent(id)}`, { start });

export const cancelBooking = (id: string) =>
  client.delete<Booking>(`/bookings/${encodeURIComponent(id)}`);

export const fetchEventTypes = () =>
  client.get<Array<EventType>>('/event-types');

export const createEventType = (
  input: Omit<CreateEventTypeRequest, 'organizationId'>,
) => client.post<EventType>('/event-types', input);

export const deleteEventType = (id: string) =>
  client.delete<EventType>(`/event-types/${encodeURIComponent(id)}`);

export const fetchResources = () => client.get<Array<Resource>>('/resources');

export interface ResourceInput {
  name: string;
  capacity: number;
  timeZone: string;
}

export const createResource = (input: ResourceInput) =>
  client.post<Resource>('/resources', input);

export const updateResource = (
  id: string,
  input: Partial<ResourceInput & ResourceHours>,
) => client.patch<Resource>(`/resources/${encodeURIComponent(id)}`, input);

export const deleteResource = (id: string) =>
  client.delete<Resource>(`/resources/${encodeURIComponent(id)}`);

export const fetchBookingRules = () =>
  client.get<BookingRules>('/booking-rules');

export const updateBookingRules = (input: BookingRulesSettings) =>
  client.put<BookingRules>('/booking-rules', input);

export const fetchMemberships = () =>
  client.get<Array<Membership>>('/organizations');

export const fetchCurrentMembership = () =>
  client.get<Membership>('/organizations/current');

export interface OrganizationInput {
  name: string;
  slug?: string;
}

export const createOrganization = (input: OrganizationInput) =>
  client.post<Organization>('/organizations', input);

export const updateCurrentOrganization = (input: Partial<OrganizationInput>) =>
  client.patch<Organization>('/organizations/current', input);

export const deleteCurrentOrganization = (confirmSlug: string) =>
  client.delete<Organization>('/organizations/current', { confirmSlug });

export const fetchMembers = () =>
  client.get<Array<Member>>('/organizations/current/members');

export const fetchInvitations = () =>
  client.get<Array<Invitation>>('/organizations/current/invitations');

export const createInvitation = (input: { role: MemberRole; email?: string }) =>
  client.post<Invitation>('/organizations/current/invitations', input);

export const revokeInvitation = (id: string) =>
  client.delete<void>(
    `/organizations/current/invitations/${encodeURIComponent(id)}`,
  );

export const fetchInvitationPreview = (token: string) =>
  client.get<InvitationPreview>(`/invitations/${encodeURIComponent(token)}`);

export const acceptInvitation = (token: string) =>
  client.post<Membership>(
    `/invitations/${encodeURIComponent(token)}/accept`,
    {},
  );

const publicPath = (slug: string) =>
  `/public/organizations/${encodeURIComponent(slug)}`;

export const fetchPublicOrganization = (slug: string) =>
  client.get<Organization>(publicPath(slug));

export const fetchPublicEventTypes = (slug: string) =>
  client.get<Array<EventType>>(`${publicPath(slug)}/event-types`);

export const fetchPublicSlots = (slug: string) =>
  client.get<GenerateSlotsResult>(`${publicPath(slug)}/slots`);

export const createPublicBooking = (
  slug: string,
  input: Omit<CreateBookingRequest, 'organizationId'>,
) => client.post<Booking>(`${publicPath(slug)}/bookings`, input);
