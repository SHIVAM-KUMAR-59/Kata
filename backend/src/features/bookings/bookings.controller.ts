import type { Request, Response } from 'express';
import { idParamSchema } from '../../lib/schemas.js';
import { parseOrThrow } from '../../lib/validate.js';
import { requireUser } from '../auth/auth.middleware.js';
import { bookHeldTickets, bookTickets, cancelBooking, holdTickets, listMyBookings, listMyTicketHolds, releaseTicketHold } from './bookings.service.js';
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

export async function holdTicketsController(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const { id } = parseOrThrow(idParamSchema, request.params);
  const { tickets } = parseOrThrow(bookTicketsSchema, request.body);
  response.status(201).json({ hold: await holdTickets(user.id, id, tickets) });
}

export async function releaseTicketHoldController(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const { id } = parseOrThrow(idParamSchema, request.params);
  response.status(200).json({ hold: await releaseTicketHold(user.id, id) });
}

export async function bookHeldTicketsController(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const { id } = parseOrThrow(idParamSchema, request.params);
  response.status(201).json({ booking: await bookHeldTickets(user.id, id) });
}

export async function myTicketHoldsController(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  response.status(200).json({ holds: await listMyTicketHolds(user.id) });
}
