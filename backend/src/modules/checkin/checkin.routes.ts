import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { requireRole } from '../../middleware/authorize';
import type { TokenService } from '../auth/token.service';
import { CheckInService, type CheckInRepository } from './checkin.service';

const bodySchema = z.object({ reference: z.string().trim().min(1).max(40) }).strict();

const prismaRepository = (prisma: PrismaClient): CheckInRepository => ({
  async findByReference(reference) {
    const booking = await prisma.booking.findUnique({
      where: { reference },
      include: { event: { select: { name: true } } },
    });
    return booking && { ...booking, eventName: booking.event.name };
  },
  // One guarded update, so two gates scanning the same code cannot both admit it.
  async markCheckedIn(id, at) {
    const { count } = await prisma.booking.updateMany({
      where: { id, status: 'CONFIRMED', checkedInAt: null },
      data: { checkedInAt: at },
    });
    return count === 1;
  },
});

export function checkInRoutes(prisma: PrismaClient, tokens: TokenService): Router {
  const router = Router();
  const service = new CheckInService(prismaRepository(prisma), { now: () => new Date() });

  router.post('/checkin', authenticate(tokens), requireRole('ADMIN'), async (req, res) => {
    const { reference } = bodySchema.parse(req.body);
    res.json(await service.checkIn(reference));
  });

  return router;
}
