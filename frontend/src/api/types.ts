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
