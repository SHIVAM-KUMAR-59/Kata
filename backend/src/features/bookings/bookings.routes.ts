import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import { authenticate } from '../auth/auth.middleware.js';
import { cancelBookingController, myBookingsController } from './bookings.controller.js';

export const bookingsRouter: Router = Router();

bookingsRouter.use(authenticate);

bookingsRouter.get('/me', asyncHandler(myBookingsController));
bookingsRouter.post('/:id/cancel', asyncHandler(cancelBookingController));
