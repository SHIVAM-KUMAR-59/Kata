import type { Request, Response } from 'express';
import { idParamSchema } from '../../lib/schemas.js';
import { parseOrThrow } from '../../lib/validate.js';
import { requireUser } from '../auth/auth.middleware.js';
import { bookTickets, cancelBooking, listMyBookings } from './bookings.service.js';
import { bookTicketsSchema } from './bookings.validation.js';

export async function bookTicketsController(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const { id } = parseOrThrow(idParamSchema, request.params);
  const { tickets } = parseOrThrow(bookTicketsSchema, request.body);
  response.status(201).json({ booking: await bookTickets(user.id, id, tickets) });
}

export async function myBookingsController(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  response.status(200).json({ bookings: await listMyBookings(user.id) });
}

export async function cancelBookingController(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const { id } = parseOrThrow(idParamSchema, request.params);
  response.status(200).json({ booking: await cancelBooking(user.id, id) });
}
