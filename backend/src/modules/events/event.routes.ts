import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireRole } from '../../middleware/authorize';
import type { TokenService } from '../auth/token.service';
import type { EventController } from './event.controller';
import type { EventQueryController } from './event-query.controller';

export function eventRoutes(
  commands: EventController,
  queries: EventQueryController,
  tokens: TokenService,
): Router {
  const router = Router();
  const adminOnly = requireRole('ADMIN');

  router.use(authenticate(tokens));

  // Static paths must be registered BEFORE '/:id', or "search" would be treated as an id.
  router.get('/', queries.list);
  router.get('/search', queries.search);

  router.post('/', adminOnly, commands.create);
  router.post('/:id/add-seats', adminOnly, commands.addSeats);
  router.get('/:id', commands.getById);
  router.put('/:id', adminOnly, commands.update);
  router.delete('/:id', adminOnly, commands.remove);

  return router;
}