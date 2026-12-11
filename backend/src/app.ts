import express, { type Application } from 'express';
import { healthRouter } from './features/health/health.routes.js';
import { errorHandler } from './lib/error-handler.js';
import { authRouter } from './features/auth/auth.routes.js';
import { notFound } from './lib/not-found.js';

export const app: Application = express();
app.disable('x-powered-by');
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);

app.use(notFound);
app.use(errorHandler);
