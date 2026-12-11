import type { Request, Response } from 'express';
import { HttpError } from '../../lib/http-error.js';
import { parseOrThrow } from '../../lib/validate.js';
import { idParamSchema } from '../events/events.validation.js';
import { bookTickets, cancelBooking, listMyBookings } from './bookings.service.js';
import { bookTicketsSchema } from './bookings.validation.js';

export async function bookTicketsController(request: Request, response: Response): Promise<void> {
  if (!request.user) throw new HttpError(401, 'Authentication required');
  const { id } = parseOrThrow(idParamSchema, request.params);
  const { tickets } = parseOrThrow(bookTicketsSchema, request.body);
  const booking = await bookTickets(request.user.id, id, tickets);
  response.status(201).json({ booking });
}

export async function myBookingsController(request: Request, response: Response): Promise<void> {
  if (!request.user) throw new HttpError(401, 'Authentication required');
  response.status(200).json({ bookings: await listMyBookings(request.user.id) });
}

export async function cancelBookingController(request: Request, response: Response): Promise<void> {
  if (!request.user) throw new HttpError(401, 'Authentication required');
  const { id } = parseOrThrow(idParamSchema, request.params);
  response.status(200).json({ booking: await cancelBooking(request.user.id, id) });
}
