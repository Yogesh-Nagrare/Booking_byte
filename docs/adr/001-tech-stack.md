# ADR-001: Tech stack

Status: accepted

- Node.js + TypeScript + Express: typed, familiar, fast TDD loop.
- PostgreSQL: transactions, CHECK/UNIQUE constraints and atomic seat updates prevent overbooking.
- Vitest + Supertest: unit tests with fakes, integration tests against a real DB.
- React + Vite + Tailwind: required by the kata.
- GitHub Actions CI; Neon + Render + Vercel for deployment.