import type { Request, Response } from 'express';
import { parseOrThrow } from '../../lib/validate.js';
import { createEvent, deleteEvent, listUpcomingEvents, updateEvent, searchUpcomingEvents, addSeats } from './events.service.js';
import { createEventSchema, updateEventSchema, searchEventsSchema, addSeatsSchema } from './events.validation.js';
import { idParamSchema } from '../../lib/schemas.js';

export async function createEventController(request: Request, response: Response): Promise<void> {
  const event = await createEvent(parseOrThrow(createEventSchema, request.body));
  response.status(201).json({ event });
}

export async function listEventsController(_request: Request, response: Response): Promise<void> {
  response.status(200).json({ events: await listUpcomingEvents() });
}

export async function updateEventController(request: Request, response: Response): Promise<void> {
  const { id } = parseOrThrow(idParamSchema, request.params);
  const event = await updateEvent(id, parseOrThrow(updateEventSchema, request.body));
  response.status(200).json({ event });
}

export async function deleteEventController(request: Request, response: Response): Promise<void> {
  const { id } = parseOrThrow(idParamSchema, request.params);
  await deleteEvent(id);
  response.status(204).send();
}

export async function searchEventsController(request: Request, response: Response): Promise<void> {
  const filters = parseOrThrow(searchEventsSchema, request.query);
  response.status(200).json({ events: await searchUpcomingEvents(filters) });
}

export async function addSeatsController(request: Request, response: Response): Promise<void> {
  const { id } = parseOrThrow(idParamSchema, request.params);
  const { seats } = parseOrThrow(addSeatsSchema, request.body);
  response.status(200).json({ event: await addSeats(id, seats) });
}
