import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import { authenticate, requireAdmin } from '../auth/auth.middleware.js';
import {
  addSeatsController,
  createEventController,
  deleteEventController,
  listEventsController,
  searchEventsController,
  updateEventController,
} from './events.controller.js';
import { bookTicketsController, holdTicketsController } from '../bookings/bookings.controller.js';

export const eventsRouter: Router = Router();

eventsRouter.use(authenticate); // every events route is protected

eventsRouter.get('/', asyncHandler(listEventsController));
eventsRouter.post('/', requireAdmin, asyncHandler(createEventController));
eventsRouter.get('/search', asyncHandler(searchEventsController));
eventsRouter.put('/:id', requireAdmin, asyncHandler(updateEventController));
eventsRouter.delete('/:id', requireAdmin, asyncHandler(deleteEventController));
eventsRouter.post('/:id/book', asyncHandler(bookTicketsController));
eventsRouter.post('/:id/hold', asyncHandler(holdTicketsController));
eventsRouter.post('/:id/add-seats', requireAdmin, asyncHandler(addSeatsController));
