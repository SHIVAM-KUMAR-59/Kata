# Event Ticket Booking System

A TypeScript monorepo foundation for an event ticket booking system. It contains an Express API, a React web app, PostgreSQL/Prisma configuration, and shared quality tooling. Booking and other business workflows are intentionally not implemented yet.

## Requirements

- Node.js 22.12 or newer
- pnpm 10 or newer
- PostgreSQL for database-backed development

## Getting started

```sh
pnpm install
cp .env.example backend/.env
cp .env.example frontend/.env
```

Set `DATABASE_URL` in `backend/.env` for your local PostgreSQL instance. The API can start and serve its health check without connecting to the database. Generate the Prisma client when you are ready to work with the database:

```sh
pnpm --filter @event-booking/backend db:generate
```

Start both applications:

```sh
pnpm dev
```

The API listens on `http://localhost:3000`; its health endpoint is `GET /api/health`. Vite prints the frontend URL when it starts. Run one package with `pnpm --filter @event-booking/backend dev` or `pnpm --filter @event-booking/frontend dev`.

## Quality checks

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Repository map

- `backend/src/features/health/` — health route, controller, service, and validation boundary.
- `backend/src/lib/` — environment parsing, async route wrapper, and error middleware.
- `backend/prisma/` — PostgreSQL Prisma schema.
- `frontend/src/app/` — router and application shell.
- `frontend/src/pages/` — routed page components.
- `docs/` — architecture and engineering guidance.
- `prompts/` — directory for AI interaction histories.
