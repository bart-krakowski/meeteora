import type { GenerateSlotsResult } from "@tanstack/time";

export const SchedulingPatterns = {
  health: "scheduling.health",
  listSlots: "slots.list",
  createBooking: "bookings.create",
  listBookings: "bookings.list",
  getBooking: "bookings.get",
  cancelBooking: "bookings.cancel",
  rescheduleBooking: "bookings.reschedule",
  listEventTypes: "event-types.list",
  createEventType: "event-types.create",
  deleteEventType: "event-types.delete",
  listResources: "resources.list",
  createResource: "resources.create",
  updateResource: "resources.update",
  deleteResource: "resources.delete",
  getBookingRules: "booking-rules.get",
  updateBookingRules: "booking-rules.update",
} as const;

export interface TenantScoped {
  organizationId: string;
}

export interface ListSlotsRequest extends TenantScoped {
  from: string;
  to: string;
}

export type ListSlotsResponse = Omit<GenerateSlotsResult, "requiredRange">;

export interface Attendee {
  name: string;
  email: string;
}

export interface CreateBookingRequest extends TenantScoped {
  ruleId: string;
  start: string;
  attendee: Attendee;
}

export interface ListBookingsRequest extends TenantScoped {
  from: string;
}

export interface BookingIdRequest extends TenantScoped {
  id: string;
}

export interface RescheduleBookingRequest extends TenantScoped {
  id: string;
  start: string;
}

export type BookingStatus = "confirmed" | "cancelled";

export interface Booking {
  id: string;
  organizationId: string;
  ruleId: string;
  resourceId: string;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  attendee: Attendee;
}

export interface EventType {
  id: string;
  slug: string;
  name: string;
  durationMinutes: number;
}

export interface CreateEventTypeRequest extends TenantScoped {
  name: string;
  slug?: string;
  durationMinutes: number;
}

export interface EventTypeIdRequest extends TenantScoped {
  id: string;
}

export interface Resource extends ResourceHours {
  id: string;
  name: string;
  capacity: number;
  timeZone: string;
}

export interface CreateResourceRequest extends TenantScoped {
  name: string;
  capacity?: number;
  timeZone: string;
}

export interface UpdateResourceRequest
  extends TenantScoped, Partial<ResourceHours> {
  id: string;
  name?: string;
  capacity?: number;
  timeZone?: string;
}

export interface ResourceIdRequest extends TenantScoped {
  id: string;
}

export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export interface TimeRange {
  start: string;
  end: string;
}

export type WeeklyHours = Record<Weekday, Array<TimeRange>>;

export interface ResourceHours {
  weekly: WeeklyHours;
  daysOff: Array<string>;
}

export interface BookingRulesSettings {
  slotStepMinutes: number | null;
  minNoticeMinutes: number;
  bufferAfterMinutes: number;
  maxHorizonDays: number;
}

export type BookingRules = BookingRulesSettings;

export interface UpdateBookingRulesRequest
  extends TenantScoped, BookingRulesSettings {}

export interface HealthResponse {
  status: "ok";
}

export interface RpcError {
  status: number;
  message: string;
}
