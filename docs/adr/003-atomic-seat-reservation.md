# ADR-003: Atomic seat reservation and idempotent booking

Status: accepted

- Seats are taken with one guarded statement: UPDATE events SET seats_available = seats_available - n
  WHERE id = ? AND seats_available >= n AND starts_at > now RETURNING price_paise,
  in the same transaction as the booking insert. No read-then-write race exists, so overselling is impossible.
  Alternatives rejected: SELECT ... FOR UPDATE (extra round trip), optimistic versioning (retry loops).
- Concurrent bookings for one event queue on the row lock, trading some throughput for correctness.
- Idempotency-Key is optional and unique per user (partial uniqueness via a nullable column).
  A concurrent duplicate fails on the unique index, rolls back its seat decrement, and replays the winner.
- Max 100 tickets per booking keeps total price inside a 32-bit integer.
- The database also enforces CHECK constraints (0 <= seats_available <= capacity, tickets >= 1,
  total = unit price x tickets) as a last line of defence.