export interface EventPrice {
  amount: number;
  currency: string;
  note?: string;
}

export interface EventOrganizer {
  name: string;
  bio?: string;
  url?: string;
}

export interface EventLocation {
  venue: string;
  area: string;
  city: string;
}

export interface EventCover {
  src: string;
  alt: string;
  credit?: string;
}

export type RegistrationStatus = "open" | "waitlist" | "closed";

export interface PublicAttendee {
  id: string;
  name: string;
}

export interface PublicEvent {
  slug: string;
  category: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  location: EventLocation;
  organizer: EventOrganizer;
  price: EventPrice | null;
  capacity: number | null;
  cover: EventCover | null;
  attendeeCount: number;
  recentAttendees: Array<PublicAttendee>;
  spotsLeft: number | null;
  status: RegistrationStatus;
  registrationClosesAt: string;
}

export type RegistrationOutcome = "confirmed" | "waitlisted";

export interface RegistrationResult {
  outcome: RegistrationOutcome;
  attendee: PublicAttendee;
}
