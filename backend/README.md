# Event Ticket Booking System: Backend

REST API for browsing events, booking tickets and managing events as an admin. Built with Express 5, TypeScript, Prisma 7 and PostgreSQL, and developed test-first (Red, Green, Refactor).

## Contents

- [Overview](#overview)
- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Database and Prisma](#database-and-prisma)
- [Running the server](#running-the-server)
- [Scripts reference](#scripts-reference)
- [Testing](#testing)
- [API reference](#api-reference)
- [Business rules](#business-rules)
- [Project structure](#project-structure)
- [Naming conventions](#naming-conventions)
- [Architecture notes](#architecture-notes)
- [Troubleshooting](#troubleshooting)

---

## Overview

The backend exposes a JSON API under `/api`. Users register and log in to receive a JWT. Authenticated users can browse and search upcoming events, book tickets, view their bookings and cancel them. Admins can additionally create, update and delete events and add seats.

Highlights:

- **No overselling.** Seat changes use atomic conditional updates inside transactions, and concurrency tests prove it.
- **Exact money.** Prices are `Decimal(10,2)` in PostgreSQL, totals are computed with Decimal math, and each booking stores the price paid at booking time.
- **Secure by default.** bcrypt password hashing, JWT pinned to HS256, no self-service admin registration, and identical responses for unknown email and wrong password.
- **Real database in tests.** Tests run against a separate PostgreSQL database, never mocks or an in-memory database.

## Tech stack

| Area | Choice |
|---|---|
| Runtime | Node.js 20+ (ES modules) |
| Language | TypeScript (strict, `exactOptionalPropertyTypes`) |
| Framework | Express 5 |
| Database | PostgreSQL |
| ORM | Prisma 7 with the `@prisma/adapter-pg` driver adapter |
| Validation | zod 4 |
| Auth | `jsonwebtoken` (JWT) and `bcryptjs` |
| Testing | Vitest 4 and Supertest |
| Package manager | pnpm (workspace monorepo) |

## Prerequisites

- Node.js 20 or newer
- pnpm (`npm i -g pnpm`)
- PostgreSQL 14 or newer, running locally or in Docker
- `openssl` (only to generate a JWT secret)

Optional PostgreSQL via Docker:

```bash
docker run --name ticketbooking-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16
```

## Quick start

From the repository root:

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. Create the development and test databases
createdb ticketbooking
createdb ticketbooking_test
# or: psql -U postgres -c "CREATE DATABASE ticketbooking;"

# 3. Configure environment files
cd backend
cp .env.example .env
cp .env.test.example .env.test
# edit both files: set DATABASE_URL, and a JWT_SECRET (see Environment variables)

# 4. Apply migrations and generate the Prisma client
pnpm prisma migrate deploy
pnpm db:generate
pnpm db:migrate:test

# 5. Create the first admin account
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='ChangeMe123' pnpm db:seed

# 6. Start the API
pnpm dev
```

The API is now at `http://localhost:3000`. Check it with:

```bash
curl http://localhost:3000/api/health
```

Run everything in the monorepo (backend and frontend together) from the root with `pnpm dev`.

## Environment variables

Configuration is validated at startup with zod in `src/config/env.ts`. The server refuses to start if a required value is missing or invalid.

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | none | PostgreSQL connection string, e.g. `postgresql://user:pass@localhost:5432/ticketbooking` |
| `JWT_SECRET` | Yes | none | Signing secret, at least 32 characters |
| `JWT_EXPIRES_IN` | No | `1h` | Token lifetime, e.g. `15m`, `1h`, `7d` |
| `PORT` | No | `3000` | HTTP port |
| `NODE_ENV` | No | `development` | `development`, `test` or `production` |

Generate a secret:

```bash
openssl rand -hex 32
```

Seed-script variables (read only by `pnpm db:seed`, not by the server):

| Variable | Required | Description |
|---|---|---|
| `ADMIN_EMAIL` | Yes | Email of the admin to create or promote |
| `ADMIN_PASSWORD` | Yes | 8 to 72 characters. Ignored if the user already exists |
| `ADMIN_NAME` | No | Display name, defaults to `Admin` |

Files:

| File | Committed | Purpose |
|---|---|---|
| `.env.example` | Yes | Template for development |
| `.env` | **No** | Your real development settings |
| `.env.test.example` | Yes | Template for the test database |
| `.env.test` | **No** | Your real test settings. **Must point at the test database** |

## Database and Prisma

The schema lives in `prisma/schema.prisma` and has three models:

| Model | Key fields |
|---|---|
| `User` | `id`, `name`, `email` (unique), `passwordHash`, `role` (`USER` or `ADMIN`) |
| `Event` | `id`, `code` (unique), `name`, `venue`, `category`, `startsAt`, `price` (Decimal), `seatsAvailable` |
| `Booking` | `id`, `userId`, `eventId`, `tickets`, `totalPrice` (Decimal snapshot), `status` (`CONFIRMED` or `CANCELLED`), `bookedAt`, `cancelledAt` |

`Booking.event` uses `onDelete: Restrict`, so the database itself refuses to delete an event that has bookings.

Prisma 7 notes for this project:

- The connection URL is configured in `prisma.config.ts` (read from `DATABASE_URL`), not in the schema file.
- The client is generated into `src/generated/prisma` and is created at runtime in `src/lib/prisma.ts` with the `pg` driver adapter.
- Prisma 7 does not regenerate the client automatically after migrations. **Run `pnpm db:generate` after every schema change and after a fresh clone.**

Common commands (run from `backend/`):

| Task | Command |
|---|---|
| Validate the schema | `pnpm db:validate` |
| Generate the client | `pnpm db:generate` |
| Create and apply a new migration (development) | `pnpm prisma migrate dev --name <describe_change>` |
| Apply existing migrations (dev DB, CI, production) | `pnpm prisma migrate deploy` |
| Apply migrations to the **test** DB | `pnpm db:migrate:test` |
| Check migration status | `pnpm prisma migrate status` |
| Reset the dev DB (drops all data) | `pnpm prisma migrate reset` |
| Browse data in a web UI | `pnpm prisma studio` |
| Create or promote an admin | `ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm db:seed` |

Typical flow when changing the schema:

```bash
# edit prisma/schema.prisma
pnpm prisma migrate dev --name add_something
pnpm db:generate
pnpm db:migrate:test      # keep the test DB in sync
pnpm test
```

### Creating admins

`POST /api/auth/register` always creates a `USER`. A `role` field in the request body is ignored. Admins are created only through the seed script, which is idempotent: it creates the admin if the email is new, or promotes an existing user without changing their password.

## Running the server

| Mode | Command | Notes |
|---|---|---|
| Development | `pnpm dev` | `tsx watch`, restarts on file changes |
| Production build | `pnpm build` | Compiles to `dist/` using `tsconfig.build.json` |
| Production start | `pnpm start` | Runs `node dist/server.js`. Run `pnpm prisma migrate deploy` first |
| Type check only | `pnpm typecheck` | `tsc --noEmit` |

Health check: `GET /api/health` (no authentication).

## Scripts reference

All scripts are run from `backend/` (or from the root with `pnpm --filter backend <script>`).

| Script | What it does |
|---|---|
| `dev` | Start the API with auto-reload |
| `build` | Compile TypeScript to `dist/` |
| `start` | Run the compiled server |
| `typecheck` | Type check without emitting files |
| `test` | Run the whole suite once against `.env.test` |
| `test:watch` | Re-run tests on change against `.env.test` |
| `db:generate` | Generate the Prisma client |
| `db:validate` | Validate `schema.prisma` |
| `db:migrate:test` | Apply migrations to the test database |
| `db:seed` | Create or promote an admin user |

From the repository root, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` run across all workspaces.

## Testing

### How tests are set up

- **Runner:** Vitest (`vitest run`), with Supertest sending real HTTP requests to the Express `app` without opening a port.
- **Real database:** the `test` script is `dotenv -e .env.test -- vitest run`, so the suite always reads `.env.test` and uses the test database. The dev database is never touched.
- **Isolation:** `src/test/db.ts` exports `resetDb()`, which deletes all rows (bookings, then events, then users) before each test.
- **Sequential files:** `fileParallelism: false` in `vitest.config.ts`. All test files share one database, so running them in parallel would let them delete each other's data.
- **Helpers:** `src/test/helpers.ts` provides `createUserWithToken(role)`, `makeEvent(overrides)`, `makeBooking(...)` and `daysFromNow(n)`. They insert rows directly, which also lets tests create past events that the API would reject.
- **Co-located tests:** each feature keeps its tests next to its code (`*.test.ts`).

> **Warning:** `.env.test` must point at a database whose data you can lose. `resetDb()` deletes everything in it.

### Commands

```bash
pnpm test                                  # full backend suite
pnpm test:watch                            # watch mode
pnpm test src/features/bookings            # one folder
pnpm test src/features/events/events.test.ts   # one file
pnpm test -t "never oversells"             # tests matching a name
```

From the repository root, `pnpm test` runs the backend and frontend suites together.

### Coverage (optional setup)

```bash
pnpm add -D @vitest/coverage-v8
```

Add to `package.json` scripts: `"test:coverage": "dotenv -e .env.test -- vitest run --coverage"`, then run `pnpm test:coverage`. The HTML report is written to `coverage/index.html`.

### Test report

Latest run: **11 files, 109 tests, all passing.**

| Test file | Tests | Covers |
|---|---:|---|
| `app.test.ts` | 2 | Malformed JSON returns 400, unknown route returns JSON 404 |
| `features/health/health.test.ts` | 1 | Health endpoint |
| `features/auth/auth.test.ts` | 12 | Register and login, hashing, no role escalation, no user enumeration |
| `features/auth/auth.admin.test.ts` | 3 | Admin seed: creation, idempotency, promotion |
| `features/auth/auth.middleware.test.ts` | 10 | Missing, invalid, expired, forged (`alg: none`) tokens, admin guard |
| `features/events/events.test.ts` | 25 | Event CRUD, unique code, admin-only, delete with bookings |
| `features/events/events.search.test.ts` | 15 | Name, venue, category, date range, price range, combined filters |
| `features/events/events.addseats.test.ts` | 12 | Admin-only add-seats, validation, concurrent additions |
| `features/bookings/bookings.test.ts` | 16 | Ticket validation, seats, past events, price snapshot, concurrent booking |
| `features/bookings/bookings.me.test.ts` | 4 | My bookings, ordering, `canCancel` |
| `features/bookings/bookings.cancel.test.ts` | 9 | Owner-only cancel, seats returned once, double cancel, concurrent cancel |
| **Total** | **109** | |

Paste the raw output of `pnpm test` here before submitting:

```text
(paste the terminal output of `pnpm test` here)
```

### Development approach

Every feature was built in two commits: a `test(...)` commit with failing tests (Red), then a `feat(...)` commit that makes them pass (Green), with refactors as needed. See `git log` for the history.

## API reference

Base URL: `http://localhost:8000/api`. All bodies are JSON. Protected routes need the header `Authorization: Bearer <token>`.

### Endpoints

| Method | Path | Access | Success | Description |
|---|---|---|---|---|
| GET | `/health` | Public | 200 | Service health |
| POST | `/auth/register` | Public | 201 `{ user }` | Create a USER account |
| POST | `/auth/login` | Public | 200 `{ token, user }` | Log in and receive a JWT |
| GET | `/events` | Any user | 200 `{ events }` | Upcoming events, soonest first |
| GET | `/events/search` | Any user | 200 `{ events }` | Search upcoming events |
| POST | `/events` | Admin | 201 `{ event }` | Create an event |
| PUT | `/events/:id` | Admin | 200 `{ event }` | Update event details (not seats) |
| DELETE | `/events/:id` | Admin | 204 | Delete an event with no bookings |
| POST | `/events/:id/add-seats` | Admin | 200 `{ event }` | Add seats |
| POST | `/events/:id/book` | Any user | 201 `{ booking }` | Book tickets |
| GET | `/bookings/me` | Any user | 200 `{ bookings }` | The caller's bookings |
| POST | `/bookings/:id/cancel` | Booking owner | 200 `{ booking }` | Cancel a booking |

### Request examples

Register and log in:

```json
POST /api/auth/register
{ "name": "Asha Rao", "email": "asha@example.com", "password": "Password123" }

POST /api/auth/login
{ "email": "asha@example.com", "password": "Password123" }
```

Create an event (admin):

```json
POST /api/events
{
  "code": "ROCK-2027",
  "name": "Rock Night",
  "venue": "City Arena",
  "category": "concert",
  "startsAt": "2027-03-15T19:30:00Z",
  "price": 1499.5,
  "seatsAvailable": 200
}
```

Book, add seats:

```json
POST /api/events/:id/book        { "tickets": 2 }
POST /api/events/:id/add-seats   { "seats": 50 }
```

Search (all parameters optional, combined with AND):

```
GET /api/events/search?name=rock&venue=arena&category=concert&from=2027-01-01&to=2027-03-31&minPrice=500&maxPrice=2000
```

| Parameter | Meaning |
|---|---|
| `name`, `venue` | Case-insensitive partial match |
| `category` | Case-insensitive exact match |
| `from`, `to` | `YYYY-MM-DD` or full ISO datetime. A date-only `to` covers that whole day (UTC) |
| `minPrice`, `maxPrice` | Inclusive price bounds |

Omit empty filters rather than sending `?name=`, which returns 400.

### Response shapes

Event:

```json
{ "id": "…", "code": "ROCK-2027", "name": "Rock Night", "venue": "City Arena",
  "category": "concert", "startsAt": "2027-03-15T19:30:00.000Z", "price": 1499.5, "seatsAvailable": 200 }
```

Booking:

```json
{ "id": "…", "userId": "…", "eventId": "…", "tickets": 2, "totalPrice": 2999,
  "status": "CONFIRMED", "bookedAt": "…", "cancelledAt": null }
```

Items in `GET /bookings/me` also include `event` (id, code, name, venue, category, startsAt) and `canCancel` (true when the booking is confirmed and the event has not started).

### Errors

Every error uses the same shape:

```json
{ "error": { "message": "Only 2 seat(s) available" } }
```

| Status | Meaning | Examples |
|---|---|---|
| 400 | Invalid input or rule violation | Bad body, malformed JSON, event already started |
| 401 | Missing, invalid or expired token | No `Authorization` header |
| 403 | Authenticated but not allowed | User calling an admin route, cancelling another user's booking |
| 404 | Not found | Unknown event, booking or route |
| 409 | Conflict with current state | Duplicate email or event code, not enough seats, already cancelled, event has bookings |
| 500 | Unexpected server error | Details are logged, never returned |

## Business rules

| Rule | Behaviour |
|---|---|
| Unique event code | Codes are trimmed and uppercased. A duplicate on create or update returns 409 |
| Ticket count | Whole number from 1 to 10 per booking and not above seats available. Invalid requests are rejected and seats are unchanged |
| No past events | Events that have started cannot be booked (400). Lists and search show upcoming events only |
| Booking record | Stores user, event, tickets, total price (price at booking time times tickets), booking time and status |
| Cancellation | Only the booking owner (even admins cannot cancel others' bookings), only before the event starts, never twice. Seats return to the event |
| Seats | Changed only by booking, cancelling and add-seats. `PUT /events/:id` ignores `seatsAvailable` |
| Deleting events | Refused with 409 if the event has any bookings |
| Roles | Registration always creates a USER. Admins come from `pnpm db:seed` |

## Project structure

```text
backend/
├── prisma/
│   ├── schema.prisma             # Data model (User, Event, Booking)
│   └── migrations/               # SQL migrations, committed to git
├── src/
│   ├── server.ts                 # Entry point: starts the HTTP listener
│   ├── app.ts                    # Builds the Express app: middleware, routers, error handling
│   ├── config/
│   │   └── env.ts                # Environment variables validated with zod
│   ├── features/                 # One folder per feature (vertical slices)
│   │   ├── health/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts          # URL → controller wiring
│   │   │   ├── auth.controller.ts      # HTTP in/out: parse, call service, respond
│   │   │   ├── auth.service.ts         # Business logic and database access
│   │   │   ├── auth.validation.ts      # zod schemas and input types
│   │   │   ├── auth.middleware.ts      # authenticate, requireAdmin
│   │   │   └── auth*.test.ts           # Tests
│   │   ├── events/               # events.{routes,controller,service,validation}.ts + tests
│   │   └── bookings/             # bookings.{routes,controller,service,validation}.ts + tests
│   ├── lib/                      # Shared, feature-independent helpers
│   │   ├── prisma.ts             # Single Prisma client (pg driver adapter)
│   │   ├── prisma-errors.ts      # Reads Prisma error codes (P2002, P2003, P2025)
│   │   ├── http-error.ts         # HttpError(statusCode, message)
│   │   ├── error-handler.ts      # Central error → JSON response
│   │   ├── not-found.ts          # Catch-all 404
│   │   ├── async-handler.ts      # Forwards async errors to Express
│   │   └── validate.ts           # parseOrThrow(schema, data) → 400 on failure
│   ├── scripts/
│   │   └── seed-admin.ts         # `pnpm db:seed`
│   ├── test/                     # Shared test utilities
│   │   ├── db.ts                 # resetDb()
│   │   └── helpers.ts            # createUserWithToken, makeEvent, makeBooking, daysFromNow
│   └── generated/prisma/         # Generated Prisma client (do not edit by hand)
├── prisma.config.ts              # Prisma 7 config (schema path, DATABASE_URL)
├── vitest.config.ts              # Test configuration
├── tsconfig.json                 # Type checking (strict)
├── tsconfig.build.json           # Production build
├── .env.example                  # Development env template
├── .env.test.example             # Test env template
└── package.json
```

### Request flow

```text
request → app.ts → router → authenticate / requireAdmin → asyncHandler
        → controller (zod validation) → service (rules + Prisma) → JSON response
                                   any error → errorHandler → { error: { message } }
```

## Naming conventions

**Files**

| Kind | Pattern | Example |
|---|---|---|
| Feature file | `<feature>.<layer>.ts` | `events.service.ts`, `bookings.controller.ts` |
| Layers | `routes`, `controller`, `service`, `validation`, `middleware` | |
| Tests | `<feature>.<topic>.test.ts`, next to the code | `bookings.cancel.test.ts` |
| Shared helpers | kebab-case | `http-error.ts`, `async-handler.ts` |
| Folders | lowercase, kebab-case | `features/events` |

**Code**

| Kind | Convention | Example |
|---|---|---|
| Functions and variables | camelCase, verb first | `bookTickets`, `listMyBookings` |
| Controllers | `<action>Controller` | `cancelBookingController` |
| Routers | `<feature>Router` | `eventsRouter` |
| zod schemas | `<action>Schema` | `createEventSchema` |
| Types | PascalCase | `CreateEventInput`, `BookingDto` |
| DTO mappers | `to<Name>Dto` | `toEventDto` |
| Constants | UPPER_SNAKE_CASE | `MAX_TICKETS_PER_BOOKING` |
| Database enums | UPPER_CASE values | `CONFIRMED`, `ADMIN` |

**Other conventions**

- ES modules: relative imports end in `.js` (for example `'./events.service.js'`), even though the files are `.ts`.
- Responses wrap data in a named key (`{ event }`, `{ events }`, `{ booking }`).
- Prices cross the API as numbers and are stored as `Decimal(10,2)`.
- Commits follow Conventional Commits: `test(scope):` for Red, `feat(scope):` for Green, `refactor`, `fix`, `docs`, `chore`.
- Commits made with AI help carry a `Co-authored-by` trailer (see the root README, "My AI Usage").

## Architecture notes

- **Layering.** Routes only wire URLs. Controllers parse input and shape responses. Services hold business rules and are the only layer that touches Prisma. This keeps rules testable and swappable.
- **Validation.** zod schemas parse every request body, query and param. Unknown keys are stripped, which is what blocks a `role` field on registration.
- **Concurrency.** Booking uses `UPDATE … WHERE seatsAvailable >= n AND startsAt > now` inside a transaction. Cancellation uses `UPDATE … WHERE status = 'CONFIRMED'`. Add-seats uses an atomic `increment`. None of them read a value, change it in application code and write it back.
- **Security.**
  - Passwords are hashed with bcrypt, and an unknown email still triggers a hash comparison to avoid timing leaks.
  - JWTs are verified with the algorithm pinned to HS256, and the payload is checked.
  - The token carries the role and is not re-checked against the database on each request, so a demoted user keeps their role until the token expires (default 1 hour).
- **Error handling.** Services throw `HttpError`. Prisma errors are mapped to HTTP codes in services. Anything unexpected becomes a generic 500 and is logged.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Server exits with a zod error on startup | A required variable is missing or invalid. Check `DATABASE_URL` and that `JWT_SECRET` is at least 32 characters |
| `Cannot find module '../generated/prisma/client.js'` | The client has not been generated. Run `pnpm db:generate` |
| `P1001: Can't reach database server` | PostgreSQL is not running, or the host, port or credentials in `DATABASE_URL` are wrong |
| `relation "User" does not exist` in tests | The test DB has no tables. Run `pnpm db:migrate:test` |
| Tests wipe your development data | `.env.test` points at the dev database. Fix `DATABASE_URL` in `.env.test` and always run tests through `pnpm test` |
| Random test failures that disappear when run alone | Test files are running in parallel. Keep `fileParallelism: false` in `vitest.config.ts` |
| Seed fails with a validation error | `ADMIN_EMAIL` is missing or malformed, or `ADMIN_PASSWORD` is shorter than 8 or longer than 72 characters |
| `401 Invalid or expired token` right after login | The `Authorization` header must be exactly `Bearer <token>`. Tokens expire after `JWT_EXPIRES_IN` |
| Port already in use | Change `PORT` in `.env` or stop the other process |
