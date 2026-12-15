import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import { authenticate } from '../auth/auth.middleware.js';
import { bookHeldTicketsController, cancelBookingController, myBookingsController, myTicketHoldsController, releaseTicketHoldController } from './bookings.controller.js';

export const bookingsRouter: Router = Router();

bookingsRouter.use(authenticate);

bookingsRouter.get('/me', asyncHandler(myBookingsController));
bookingsRouter.get('/holds', asyncHandler(myTicketHoldsController));
bookingsRouter.post('/:id/cancel', asyncHandler(cancelBookingController));
bookingsRouter.post('/holds/:id/release', asyncHandler(releaseTicketHoldController));
bookingsRouter.post('/holds/:id/book', asyncHandler(bookHeldTicketsController));
