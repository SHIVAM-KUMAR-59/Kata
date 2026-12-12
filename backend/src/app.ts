import express, { type Application } from 'express';
import cors from 'cors';
import { healthRouter } from './features/health/health.routes.js';
import { errorHandler } from './lib/error-handler.js';
import { authRouter } from './features/auth/auth.routes.js';
import { notFound } from './lib/not-found.js';
import { eventsRouter } from './features/events/events.routes.js';
import { bookingsRouter } from './features/bookings/bookings.routes.js';
import { env } from './config/env.js';
import helmet from 'helmet';

export const app: Application = express();
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // an API is read cross-origin by design
app.use(cors({ origin: [env.CORS_ORIGIN] }));
app.use(express.json({ limit: '100kb' }));
app.use(cors({ origin: [env.CORS_ORIGIN] }));
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/events', eventsRouter);
app.use('/api/bookings', bookingsRouter);

app.use(notFound);
app.use(errorHandler);
