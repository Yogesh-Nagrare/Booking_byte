import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { NotFoundError } from '../../common/errors';
import { isForeignKeyViolation } from '../../common/prisma-errors';
import { authenticate } from '../../middleware/authenticate';
import { requireRole } from '../../middleware/authorize';
import type { TokenService } from '../auth/token.service';
import { detailsSchema } from './details.schema';

export function detailsRoutes(prisma: PrismaClient, tokens: TokenService): Router {
  const router = Router();
  const select = { description: true, imageUrl: true, days: true } as const;

  router.get('/events/:id/details', authenticate(tokens), async (req, res) => {
    const found = await prisma.eventDetail.findUnique({ where: { eventId: String(req.params.id) }, select });
    res.json(found ?? { description: '', imageUrl: null, days: [] });
  });

  router.put('/events/:id/details', authenticate(tokens), requireRole('ADMIN'), async (req, res) => {
    const eventId = String(req.params.id);
    const data = detailsSchema.parse(req.body);
    try {
      res.json(await prisma.eventDetail.upsert({ where: { eventId }, create: { eventId, ...data }, update: data, select }));
    } catch (err) {
      if (isForeignKeyViolation(err)) throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found.');
      throw err;
    }
  });

  return router;
}
