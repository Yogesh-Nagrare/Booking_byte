import { detailsRoutes } from './modules/details/details.routes';
import { checkInRoutes } from './modules/checkin/checkin.routes';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { buildContainer, type Container } from './container';
import { errorHandler, notFoundHandler } from './common/error-handler';
import { authRoutes } from './modules/auth/auth.routes';
import { eventRoutes } from './modules/events/event.routes';
import { bookingRoutes } from './modules/bookings/booking.routes';

/** App factory: no listening here, so tests can use it without opening a port. */
export function createApp(container: Container = buildContainer()) {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(',') }));
  // Event images are sent as resized data URLs, so allow bodies larger than the 100 KB default.
  app.use(express.json({ limit: '6mb' }));
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api', bookingRoutes(container.bookingController, container.tokens));
  app.use('/api/auth', authRoutes(container.authController));
  app.use('/api/auth', authRoutes(container.authController));
  app.use('/api/events', eventRoutes(container.eventController, container.eventQueryController, container.tokens));
  app.use('/api', checkInRoutes(container.prisma, container.tokens));
  app.use('/api', detailsRoutes(container.prisma, container.tokens));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}