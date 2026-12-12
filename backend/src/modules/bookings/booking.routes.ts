import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import type { TokenService } from '../auth/token.service';
import type { BookingController } from './booking.controller';

/** Mounted at /api. Authentication is per route so unknown paths still return 404. */
export function bookingRoutes(controller: BookingController, tokens: TokenService): Router {
  const router = Router();
  const authed = authenticate(tokens);

  router.get('/bookings/me', authed, controller.listMine);
  router.post('/bookings/:id/cancel', authed, controller.cancel);
  router.post('/events/:id/book', authed, controller.book);
  // Phase 5: GET /bookings/me and POST /bookings/:id/cancel

  return router;
}