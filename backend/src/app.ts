import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { notFoundHandler } from './common/error-handler';

/** App factory: no listening here, so tests can use it without opening a port. */
export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(',') }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(notFoundHandler);

  return app;
}