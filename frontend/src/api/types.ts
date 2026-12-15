export type Role = 'USER' | 'ADMIN';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Session {
  token: string;
  user: AuthUser;
}

export type LoginResponse = Session;

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface EventItem {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  /** ISO 8601 timestamp */
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  /** ISO 8601 timestamps */
  bookedAt: string;
  cancelledAt: string | null;
}

export interface TicketHoldRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  expiresAt: string;
  createdAt: string;
  event?: EventSummary;
}

/** The parts of an event shown on a booking. */
export type EventSummary = Pick<EventItem, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'>;

/** A booking as returned by GET /bookings/me. */
export interface BookingSummary extends BookingRecord {
  event: EventSummary;
  /** Computed by the server: confirmed and the event has not started. */
  canCancel: boolean;
}
