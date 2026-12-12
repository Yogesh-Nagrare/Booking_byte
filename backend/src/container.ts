import { PrismaClient } from '@prisma/client';
import { SystemClock } from './common/clock';
import { env } from './config/env';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { BcryptPasswordHasher } from './modules/auth/bcrypt-password-hasher';
import { JwtTokenService } from './modules/auth/jwt-token.service';
import { PrismaUserRepository } from './modules/auth/prisma-user.repository';
import type { TokenService } from './modules/auth/token.service';
import { EventController } from './modules/events/event.controller';
import { EventQueryController } from './modules/events/event-query.controller';
import { EventQueryService } from './modules/events/event-query.service';
import { EventService } from './modules/events/event.service';
import { PrismaEventQueryRepository } from './modules/events/prisma-event-query.repository';
import { PrismaEventRepository } from './modules/events/prisma-event.repository';

import { BookingController } from './modules/bookings/booking.controller';
import { BookingService } from './modules/bookings/booking.service';
import { PrismaBookingRepository } from './modules/bookings/prisma-booking.repository';

export interface Container {
  prisma: PrismaClient;
  tokens: TokenService;
  authController: AuthController;
  eventController: EventController;
  eventQueryController: EventQueryController;
  bookingController: BookingController;
}

/** Composition root: the only place concrete classes are wired together. */
export function buildContainer(): Container {
  const prisma = new PrismaClient();
  const clock = new SystemClock();
  const tokens = new JwtTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);

  const authService = new AuthService(new PrismaUserRepository(prisma), new BcryptPasswordHasher(), tokens);
  const eventService = new EventService(new PrismaEventRepository(prisma), clock);
  const eventQueryService = new EventQueryService(new PrismaEventQueryRepository(prisma), clock);
  const bookingService = new BookingService(new PrismaBookingRepository(prisma), clock);
  return {
    prisma,
    tokens,
    authController: new AuthController(authService),
    eventController: new EventController(eventService),
    eventQueryController: new EventQueryController(eventQueryService),
    bookingController: new BookingController(bookingService),
  };
}