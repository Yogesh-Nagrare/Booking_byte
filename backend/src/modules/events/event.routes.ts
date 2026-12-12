import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireRole } from '../../middleware/authorize';
import type { TokenService } from '../auth/token.service';
import type { EventController } from './event.controller';

export function eventRoutes(controller: EventController, tokens: TokenService): Router {
  const router = Router();
  const adminOnly = requireRole('ADMIN');

  router.use(authenticate(tokens));
  // Phase 3: register GET '/' and GET '/search' BEFORE '/:id'.
  router.post('/', adminOnly, controller.create);
  router.get('/:id', controller.getById);
  router.put('/:id', adminOnly, controller.update);
  router.delete('/:id', adminOnly, controller.remove);

  return router;
}