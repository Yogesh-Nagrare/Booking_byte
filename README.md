# EventHub: Event Ticket Booking System

A full-stack solution to the Incubyte TDD kata: browse events, book and cancel tickets, and manage events as an admin, with safety against overbooking.

- **Live app:** https://booking-byte-snowy.vercel.app/
- **API:** https://booking-byte.onrender.com/api/health

The free hosting tier sleeps when idle, so the first request can take about a minute.

## Features

**Kata scope**
- Register and log in (JWT), with user and admin roles
- Event create, view, update and delete (admin writes)
- Upcoming list and search with filters, sorting and pagination
- Ticket booking, cancellation, "My Bookings" and add-seats

**Extras**
- Map view (Leaflet and OpenStreetMap), directions and nearby search
- QR code [FILL: what it encodes and where it appears]
- Event detail page with a level-map style, day-by-day journey
- Notebook-style theme

## Tech stack

| Layer | Choice |
|---|---|
| Backend | Node.js, TypeScript, Express 5, Zod |
| Database | PostgreSQL (Neon), Prisma 6 |
| Auth | JWT, bcrypt |
| Frontend | React, Vite, TypeScript, Tailwind, TanStack Query |
| Tests | Vitest, Supertest, Testing Library |
| CI and hosting | GitHub Actions, Render, Vercel |

## Architecture

```
React SPA -> Express routes -> controllers -> services -> repositories -> Postgres
```

Controllers handle HTTP, services hold the business rules, and repositories hold data access. Services depend on interfaces (with in-memory fakes in tests), and `container.ts` wires the concrete classes. A `Clock` is injected so time rules are testable.

Decision records are in [`docs/adr`](docs/adr).

## Run locally

Needs Node 22 and two PostgreSQL databases (development and test).

```bash
# backend
cd backend
npm install
npm run db:migrate        # development database
npm run db:migrate:test   # test database
npm run db:seed           # creates the admin
npm run dev               # http://localhost:4000

# frontend, in a second terminal
cd frontend
npm install
npm run dev               # http://localhost:5173
```

`backend/.env` keys: `PORT`, `CORS_ORIGIN`, `DATABASE_URL`, `JWT_SECRET` (32+ characters), `JWT_EXPIRES_IN`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

`backend/.env.test` keys: `DATABASE_URL` (database name must contain "test"), `JWT_SECRET`, `JWT_EXPIRES_IN`.

`frontend/.env` key: `VITE_API_URL` (defaults to `http://localhost:4000`).

## API

All routes are under `/api`. Everything except register, login and health needs `Authorization: Bearer <token>`.

| Method | Path | Access |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Public |
| GET | `/events`, `/events/search`, `/events/:id` | User |
| POST | `/events` | Admin |
| PUT, DELETE | `/events/:id` | Admin |
| POST | `/events/:id/add-seats` | Admin |
| POST | `/events/:id/book` | User (optional `Idempotency-Key`) |
| GET | `/bookings/me` | User |
| POST | `/bookings/:id/cancel` | Booking owner |

Errors use one shape: `{ "error": { "code", "message", "details?" } }`. Money is stored as integer paise.

## Testing

```bash
cd backend && npm run test:coverage    # needs the test database
cd frontend && npm run test:coverage
```

| Suite | Result |
|---|---|
| Backend | [FILL: tests passed, coverage %] |
| Frontend | [FILL: tests passed] |

The backend suite includes concurrency tests: parallel bookings cannot oversell, a repeated idempotency key creates one booking, and parallel cancels return seats once.

### TDD history

The work follows red, green, refactor, with `test:` commits before `feat:` commits in much of the history. It is not uniform: early phases were committed in coarse batches, and some tests were committed after their implementation (their messages say so).

## Assumptions and trade-offs

- Seats are reserved with one guarded SQL `UPDATE` in the same transaction as the booking, so there is no read-then-write race.
- A booking stores the price at booking time and allows up to 100 tickets.
- Only the owner can cancel, only before the event starts, and only the whole booking.
- Events that have any booking cannot be deleted.
- Seats change only through booking, cancellation and add-seats, not through event update.
- The API lists upcoming events only, so admins cannot see past events.
- Nearby search uses Haversine distance, not PostGIS (default radius 25 km, maximum 500 km).
- The token is kept in `localStorage`. This is simple but exposed to XSS; an httpOnly cookie would be the next step.
- Dialogs have no full focus trap.

## Not built

Waitlist, attendee names per ticket and live schedule updates were designed but not built.

## Screenshots

| Events | Map | Event journey | Admin |
|---|---|---|---|
| ![Events](docs/screenshots/events.png) | ![Map](docs/screenshots/map.png) | ![Journey](docs/screenshots/journey.png) | ![Admin](docs/screenshots/admin.png) |

## My AI Usage

**Tool:** Claude (Anthropic). [FILL: add any other tool you used]

**How I used it:** planning the architecture, drafting code and tests, and debugging errors from my terminal. I ran the commands, checked the results and reported failures back. AI-assisted commits carry a `Co-authored-by` trailer, and the chat exports are in [`prompts/`](prompts), with credentials redacted.

**Reflection:** [FILL, in your own words: what you learned, one thing the AI got wrong, and what you changed or decided yourself]
