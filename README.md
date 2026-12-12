# Encore: Event Ticket Booking System

Encore lets people browse upcoming events, book tickets and manage their bookings, while admins create and maintain events. It is a full-stack TypeScript project (Express, Prisma and PostgreSQL on the backend, React and Tailwind on the frontend) built test-first for the Incubyte TDD kata.

## Contents

- [Overview](#overview)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Using the app](#using-the-app)
- [API overview](#api-overview)
- [Business rules](#business-rules)
- [Testing](#testing)
- [Development process](#development-process)
- [Design decisions](#design-decisions)
- [Known issues](#known-issues)
- [My AI Usage](#my-ai-usage)
- [Further reading](#further-reading)

---

## Overview

**For everyone who signs in**

- Register and log in (JWT based).
- Browse upcoming events and search them by name, venue, category, date range and price range. Filters live in the URL, so a filtered view can be shared.
- Book tickets with a live total. The Book button is disabled when an event is sold out or has started.
- See your bookings and cancel any that can still be cancelled (before the event starts). Cancelled seats go back on sale.

**For admins**

- Create, edit and delete events.
- Add seats to an event.

**Quality attributes**

- Seat counts are changed with atomic conditional updates, so concurrent requests cannot oversell. Tests prove it.
- Money is stored as `Decimal`, and every booking keeps the price paid at booking time.
- Every async action has loading, error and recovery states: skeletons, toasts, inline field errors and full failure screens with a retry button.
- Keyboard accessible, with focus management in dialogs and support for reduced motion.

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/login.png) **Login** | ![Dashboard](docs/screenshots/dashboard.png) **Events dashboard** |
| ![Search and filters](docs/screenshots/search-filters.png) **Search and filters** | ![Book dialog](docs/screenshots/book-dialog.png) **Booking dialog** |
| ![My bookings](docs/screenshots/my-bookings.png) **My bookings** | ![Cancel dialog](docs/screenshots/cancel-dialog.png) **Cancel confirmation** |
| ![Admin events](docs/screenshots/admin-events.png) **Manage events (admin)** | ![Event form](docs/screenshots/admin-event-form.png) **Event form (admin)** |
| ![Error state](docs/screenshots/dashboard-error.png) **Failure screen with retry** | ![Mobile](docs/screenshots/mobile-dashboard.png) **Mobile layout** |

## Tech stack

| Area | Choice |
|---|---|
| Language | TypeScript everywhere (strict mode) |
| Backend | Node.js 20+, Express 5, zod 4 |
| Database | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`) |
| Auth | JWT (`jsonwebtoken`, HS256) and `bcryptjs` |
| Frontend | React 19, React Router 7, TanStack Query, Vite, Tailwind CSS 4, HTML5 and CSS3 |
| Testing | Vitest, Supertest (backend), Testing Library and jsdom (frontend) |
| Tooling | pnpm workspaces, ESLint, `tsc` |

## Repository structure

```text
.
├── backend/        Express API, Prisma schema and migrations, backend tests
├── frontend/       React app and frontend tests
├── docs/
│   ├── architecture.md          Architecture notes
│   ├── known-issues.md          Identified issues and how to fix them in production
│   ├── requirements-checklist.md  The brief, line by line, with where each item is met
│   ├── screenshots/             Images used in this README
│   └── test-report.txt          Raw output of the full test run
├── prompts/        AI chat history, exactly as exported
├── pnpm-workspace.yaml
└── README.md
```

Each app has its own README with details: [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md).

## Getting started

### Prerequisites

- Node.js 20 or newer
- pnpm (`npm i -g pnpm`)
- PostgreSQL 14 or newer (local, or in Docker: `docker run --name encore-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16`)

### Setup

```bash
# 1. Install dependencies for every workspace
pnpm install

# 2. Create two databases: one for development, one for tests
createdb ticketbooking
createdb ticketbooking_test

# 3. Create the environment files, then edit them (see the table below)
cp backend/.env.example backend/.env
cp backend/.env.test.example backend/.env.test
cp frontend/.env.example frontend/.env

# 4. Prepare the databases
cd backend
pnpm db:generate            # generate the Prisma client
pnpm prisma migrate deploy  # create the tables in the development database
pnpm db:migrate:test        # create the tables in the test database

# 5. Create the first admin account (admins cannot register themselves)
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='ChangeMe123' pnpm db:seed
cd ..

# 6. Start the API and the web app together
pnpm dev
```

| Service | Default URL |
|---|---|
| Web app | http://localhost:5173 |
| API | http://localhost:3000/api (check `PORT` in `backend/.env`) |
| Health check | http://localhost:3000/api/health |

### Environment variables

| File | Variable | Purpose |
|---|---|---|
| `backend/.env` | `DATABASE_URL` | Development database connection string |
| | `JWT_SECRET` | At least 32 characters. Generate with `openssl rand -hex 32` |
| | `JWT_EXPIRES_IN` | Token lifetime, for example `1h` (optional) |
| | `PORT` | API port (optional, defaults to 3000) |
| | `CORS_ORIGIN` | The one web origin allowed to call the API (optional, defaults to `http://localhost:5173`) |
| `backend/.env.test` | `DATABASE_URL` | **Test** database. Tests wipe it, so never point it at real data |
| | `JWT_SECRET`, `NODE_ENV=test` | Same as above |
| `frontend/.env` | `VITE_API_BASE_URL` | API base URL, for example `http://localhost:3000/api`. It must match the backend port |

The full list, the Prisma commands and troubleshooting are in [backend/README.md](backend/README.md).

### Root scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Run the API and the web app |
| `pnpm lint` | ESLint across the repository |
| `pnpm typecheck` | Type check both apps |
| `pnpm test` | Run every test suite |
| `pnpm build` | Production build of both apps |

## Using the app

1. Open the web app and **create an account**, or sign in as the admin you seeded.
2. As a user, browse the **Events** page, search or filter, and press **Book** on an event. Choose the number of tickets and confirm.
3. Open **My bookings** to see what you booked. Press **Cancel booking** to release the seats.
4. As an admin, open **Manage events** to create, edit and delete events, or to add seats.

To see something on a fresh database, sign in as the admin and create two or three events from **Manage events**.

## API overview

All routes are under `/api`. Everything except `/health`, `/auth/register` and `/auth/login` needs `Authorization: Bearer <token>`.

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Create a user account |
| POST | `/auth/login` | Public | Log in, returns `{ token, user }` |
| GET | `/events` | User | Upcoming events, soonest first |
| GET | `/events/search` | User | Search by `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| POST | `/events` | Admin | Create an event |
| PUT | `/events/:id` | Admin | Update event details |
| DELETE | `/events/:id` | Admin | Delete an event that has no bookings |
| POST | `/events/:id/add-seats` | Admin | `{ "seats": 50 }` |
| POST | `/events/:id/book` | User | `{ "tickets": 2 }` |
| GET | `/bookings/me` | User | The caller's bookings |
| POST | `/bookings/:id/cancel` | Owner | Cancel a booking |

Responses wrap data in a named key (`{ event }`, `{ events }`, `{ booking }`, `{ bookings }`). Errors always look like `{ "error": { "message": "..." } }`. Request and response examples are in [backend/README.md](backend/README.md#api-reference).

## Business rules

| Rule | Behaviour | Where it is enforced |
|---|---|---|
| Unique event code | Codes are trimmed and uppercased. A duplicate on create or update returns **409** with a clear message | `events.service.ts`, database unique index |
| Ticket count | A whole number of at least 1 that does not exceed the seats available. Invalid requests are rejected (**400** for a bad number, **409** when it exceeds the seats) and seats do not change | `bookings.validation.ts`, `bookings.service.ts` |
| No past events | An event that has started cannot be booked (**400**) | `bookings.service.ts` (inside the same atomic update) |
| Booking record | Stores user, event, tickets, total price (price at booking time times tickets), booking time and status | `bookings.service.ts`, `Booking` model |
| Cancellation | Only the booking's owner (403 for anyone else, admins included), only before the event starts (400), never twice (409). Seats return to the event | `bookings.service.ts` |
| Admin-only actions | Create, update, delete, add-seats return **403** for regular users | `requireAdmin` middleware |

## Testing

Both apps were built test-first. The backend suite uses a **real PostgreSQL test database**, never mocks or an in-memory database.

```bash
pnpm test                  # everything
pnpm --filter ./backend test
pnpm --filter ./frontend test
```

- Backend tests send real HTTP requests through Supertest and reset the database before every test. They run one file at a time because they share a database.
- Frontend tests render the whole app with a fake API (`fetch` is mocked) and click through it like a user. Any request a test forgot to mock fails loudly instead of reaching a real server.
- Concurrency is tested explicitly: ten simultaneous bookings for five seats, and five simultaneous cancels of one booking.

## Development process

- **Red, Green, Refactor.** Each feature has a `test(...)` commit with failing tests, followed by a `feat(...)` commit that makes them pass, then `refactor(...)` commits once things are green. `git log --oneline` shows the rhythm.
- **Conventional commits:** `test`, `feat`, `fix`, `refactor`, `docs`, `style`, `chore`.
- **AI co-authorship.** Every commit made with AI help ends with a trailer:

  ```text
  Co-authored-by: Claude <noreply@anthropic.com>
  ```
- **Layering.** The backend is organised by feature (`routes`, `controller`, `service`, `validation`). Only services touch the database.

## Design decisions

- **Atomic seat changes.** Booking decrements seats with one conditional `UPDATE` (enough seats and event not started) inside a transaction with the booking insert. Cancelling flips the status with a conditional update first, so seats come back exactly once.
- **Money.** `Decimal(10,2)` for prices, `Decimal(15,2)` for booking totals, and Decimal arithmetic in the service. The frontend computes totals in whole cents.
- **Admins are seeded, not self-registered.** Registration always creates a `USER`, and a `role` in the request body is ignored.
- **Stateless JWT.** The role is stored in the token and is not re-checked on each request, so a demoted user keeps their role until the token expires (default 1 hour).
- **Upcoming events only.** The list and search endpoints return events that have not started. Booking and cancelling are also blocked once an event starts.
- **The API is permissive, the admin form is careful.** The API accepts any valid start time (the brief only forbids *booking* past events), and the admin form warns about past dates to prevent typos.
- **Per-order ticket limit.** The web app offers 1 to 10 tickets per order for a sensible checkout. The API itself only requires a whole number up to the seats available.
- **Error handling policy.** Field problems appear inline, action failures appear as toasts, and failed page loads show a full screen with Retry. Stale-data errors (409, 404) also refresh the list and explain what changed.
- **Server state.** TanStack Query owns server data. Auth lives in a small context, and toasts in another.

## Known issues

Two gaps in the delete flow and the admin list were identified during the final review and left as documented issues, with a production fix for each. They are written up in [docs/known-issues.md](docs/known-issues.md):

| ID | Issue |
|---|---|
| ISSUE-001 | An event that has ever had a booking can never be deleted |
| ISSUE-002 | The admin list shows only upcoming events, so started events disappear from it |

The same document lists smaller limitations (token storage, rate limiting, pagination and others).

## My AI Usage

I was transparent about AI use throughout: every commit made with AI help carries a `Co-authored-by` trailer, and the full chat history is in [`prompts/`](prompts/), exactly as exported and unedited.

### Tools used

| Tool | Used for |
|---|---|
| **Claude** (Anthropic, claude.ai chat) | The main pair-programming partner: planning, writing tests before code, implementation, debugging, refactoring and documentation |
| **[NAME THE SCAFFOLDING TOOL]** | **[Fill in.]** Generated the initial monorepo scaffold (pnpm workspace, Express app with a health endpoint, error handling, environment validation, Prisma setup, React and Tailwind shell) before the TDD work began |

### How I used them

- **Roadmap.** I asked Claude to break the brief into steps (schema, auth, events, search, booking, cancellation, frontend, polish) and followed that order.
- **Red first.** For every feature Claude wrote the failing tests first. I ran them, confirmed they failed for the right reason, and committed that state before any implementation existed.
- **Green and refactor.** Claude wrote the implementation against those tests. I ran lint, type checks and tests after every step, and reported results back, which is how mistakes were found.
- **Backend design.** Claude proposed the decisions listed in [Design decisions](#design-decisions) (atomic seat updates, price snapshots, seeded admins, error mapping). I reviewed each one and kept or changed it.
- **Frontend.** Claude drafted the design system (monochrome theme), the toast system, the modal with focus handling, and the pages. I tested every flow in the browser and sent back anything that looked or behaved wrong. The colour theme change came from my feedback.
- **Debugging.** I pasted failing output (a TypeScript overload error, ESLint picking up an editor-generated folder, failing tests) and Claude diagnosed the cause.
- **Documentation.** Claude drafted the READMEs and the issue write-ups, and I checked the commands against the repository.
- **My own work:** **[Fill in, for example: creating the repository, setting up the databases, running every test and manual check, reviewing and approving each change, deciding what to keep, committing, taking screenshots.]**

### Where the AI got things wrong (and how it was caught)

| What happened | How it was caught | Fix |
|---|---|---|
| Predicted test counts were off by one on two occasions | I ran the suites and compared | Counts corrected from real output |
| A JWT options cast failed under `exactOptionalPropertyTypes` | TypeScript error when I ran `typecheck` | Used `NonNullable<SignOptions['expiresIn']>` |
| CORS was configured with a single string origin, which sends the allow header to every caller | A test written for "other origins are rejected" failed | Switched to an allow-list array |
| Login and register tests assumed no further requests, and broke once the dashboard fetched data | Two tests failed after the dashboard was added | Responses are now routed by URL |
| The booking dialog waited for the list to refresh and could flash "Sold out" after booking the last seats | Found while designing the cancel dialog | Dialogs close at once and refresh in the background (with a test) |
| Two rules that go beyond the brief were added: a 10-ticket cap in the API, and rejecting events created with a past start time | A line-by-line review of the brief during the final polish step | The cap was removed from the API (kept as a UI convenience), and the API now accepts past start times while still refusing to book them. See [docs/requirements-checklist.md](docs/requirements-checklist.md) |

### Reflection

**[Rewrite this in your own words before submitting. A starting point:]**

Working test-first with an AI assistant made me faster and kept the code honest: the tests were the specification, so I never had to trust generated code on faith. The assistant was strongest at boilerplate, edge-case lists and spotting the failure modes of concurrent updates. It was weakest where the brief was ambiguous, where it sometimes added rules of its own, and in exact details such as counts and library types. I learned to treat its output as a draft from a fast but fallible colleague: run it, read it, and check it against the requirements.

## Further reading

- [backend/README.md](backend/README.md): setup, Prisma commands, environment, API reference, structure and conventions
- [frontend/README.md](frontend/README.md): structure, state management, design system, testing approach
- [docs/known-issues.md](docs/known-issues.md): identified issues and production fixes
- [docs/architecture.md](docs/architecture.md): architecture notes (adjust this link if the file lives elsewhere)
