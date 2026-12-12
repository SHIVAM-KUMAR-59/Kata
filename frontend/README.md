# Encore Frontend

The React single-page app for the Event Ticket Booking System. It talks to the REST API in [`../backend`](../backend/README.md).

## Contents

- [Overview](#overview)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Routes](#routes)
- [Project structure](#project-structure)
- [Naming and code conventions](#naming-and-code-conventions)
- [State management and data flow](#state-management-and-data-flow)
- [Error and loading states](#error-and-loading-states)
- [Design system](#design-system)
- [Accessibility](#accessibility)
- [Testing](#testing)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

---

## Overview

| Page | Path | Who | What it does |
|---|---|---|---|
| Sign in, Create account | `/login`, `/register` | Signed-out visitors | Forms with inline validation |
| Events | `/` | Signed-in users | Upcoming events, search and filters, Book dialog |
| My bookings | `/bookings` | Signed-in users | Booking history, cancel with confirmation |
| Manage events | `/admin/events` | Admins | Create, edit, delete events and add seats |

## Tech stack

| Area | Choice |
|---|---|
| UI | React 19, HTML5, CSS3 |
| Styling | Tailwind CSS 4 (via `@tailwindcss/vite`), a small set of design tokens in `src/styles.css` |
| Routing | React Router 7 |
| Server state | TanStack Query |
| Icons | `lucide-react` |
| Build | Vite, TypeScript (strict) |
| Tests | Vitest, Testing Library, `user-event`, jsdom |

## Getting started

Start the backend first (see the [root README](../README.md#getting-started)), then:

```bash
cd frontend
cp .env.example .env     # set VITE_API_BASE_URL
pnpm install             # or run `pnpm install` once at the repository root
pnpm dev
```

The app runs at http://localhost:5173.

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Base URL of the API, for example `http://localhost:3000/api`. It must match the backend `PORT`. The backend's `CORS_ORIGIN` must match this app's URL |

Vite reads this value when it starts and at build time, so restart `pnpm dev` after changing it.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Dev server with hot reload (listens on all interfaces, so phones on the same network can open it) |
| `pnpm build` | Type check, then production build into `dist/` |
| `pnpm preview` | Serve the production build locally |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Run the test suite once |
| `pnpm test:coverage` | Run the suite with a coverage report |

## Routes

Defined in `src/app/routes.tsx`, wrapped by guards from `src/features/auth/guards.tsx`.

| Guard | Behaviour |
|---|---|
| `RequireAuth` | Signed-out visitors are redirected to `/login`, and sent back to the page they wanted after signing in |
| `PublicOnly` | Signed-in users are redirected away from `/login` and `/register` |
| `RequireAdmin` | Signed-in users who are not admins see an "Admins only" page. The API enforces this too with a 403 |

## Project structure

```text
src/
├── api/                  HTTP layer
│   ├── client.ts         fetch wrapper: JSON, bearer token, ApiError, 401 handling
│   └── types.ts          Types for API data
├── app/                  Application wiring
│   ├── providers.tsx     Query client, toasts and auth providers
│   ├── routes.tsx        Route table (kept separate so tests can reuse it)
│   └── router.tsx        Browser router
├── components/           Shared, feature-independent UI
│   ├── feedback/         ErrorScreen, EmptyState, DialogNotice, RouteError
│   ├── layout/           AppShell (header, nav, footer), AmbientBackground
│   ├── toast/            ToastProvider and useToast
│   └── ui/               Button, ButtonLink, TextField, Modal, Spinner
├── features/             One folder per feature, with its components, hooks and rules
│   ├── auth/             Context, provider, guards, form validation
│   ├── events/           Event card, filters, status rules, queries
│   ├── bookings/         Book and cancel dialogs, booking card, rules, mutations
│   └── admin/            Event form, delete and add-seats dialogs, form rules
├── hooks/                use-now, use-debounced-value, use-document-title
├── lib/                  cx, errors, format, query-client, session-storage, use-form
├── pages/                One component per route
├── test/                 Test helpers (fake API, factories, app renderer)
├── main.tsx              Entry point
├── styles.css            Tailwind import, theme tokens, animations
└── test-setup.ts         Global test setup
```

## Naming and code conventions

- **Files:** kebab-case (`event-card.tsx`). Tests sit next to the code as `<name>.test.ts(x)`.
- **Components:** PascalCase, one main component per file, named exports only (no default exports).
- **Hooks:** start with `use`. Query hooks are `useEvents`, `useBookings`. Mutation hooks are `useBookTickets`, `useCancelBooking`, `useCreateEvent` and so on.
- **Pure rules live outside components** (`event-status.ts`, `booking-rules.ts`, `event-form.ts`, `event-filters.ts`) so they are easy to test.
- **Imports end in `.js`** (for example `'./event-card.js'`) because the project uses ES modules with `NodeNext` resolution.
- **Styling:** Tailwind utility classes. Shared button styles are in `button-styles.ts`. Colours come from the theme tokens in `styles.css`.
- **Types:** `exactOptionalPropertyTypes` is on, so optional props are typed `prop?: T | undefined` when callers may pass `undefined`.

## State management and data flow

| Kind of state | Where it lives |
|---|---|
| Server data (events, bookings) | TanStack Query. Keys: `['events', filters]` and `['bookings']` |
| Signed-in user and token | `AuthProvider`, persisted in `localStorage` under `encore.session` |
| Search and filters | `useEventFilters`: inputs update at once, a debounced copy drives the request and the URL |
| Form fields | `useForm` (values, touched fields, validation messages) |
| Toasts | `ToastProvider` |
| Open dialog | Local state in the page that owns it |

How a write flows (booking as the example):

1. The dialog calls the `useBookTickets` mutation.
2. On success the dialog closes at once, a toast confirms, and the events and bookings lists refresh in the background.
3. On a stale-data error (not enough seats, event started or gone) the lists are refreshed first, then the dialog reacts to the new numbers and explains what changed.
4. On a 401 the API client signs the user out and shows one "session expired" toast. The dialog does not add a second error.

Client-side rules (ticket limits, form validation) mirror the API for fast feedback, but **the API is the source of truth** and its errors are always handled.

## Error and loading states

| Situation | What the user sees |
|---|---|
| A page is loading | Skeleton placeholders (`role="status"`) |
| A page fails to load | Full failure screen with the server's message and a Try again button |
| A background refresh fails | A toast, and the data already on screen stays |
| A search is running | Previous results stay, dimmed and marked busy, so the page does not flash |
| A form field is wrong | Inline message under the field |
| An action fails | A toast with the server's message, and the dialog stays open so the user can retry |
| An action is running | Button spinner, controls locked, dialog cannot be dismissed |
| Data changed under the user | The dialog switches to an explanation ("Sold out", "Already cancelled", "Event has bookings") |
| The server is unreachable | A friendly "Unable to reach the server" message |
| A page crashes | A route-level error screen with a Reload button |

## Design system

- **Palette:** near-black surfaces (`ink-950`, `ink-900`, `ink-800`), white and white-with-opacity for text, borders and hover fills. White is the primary action colour. Muted red is used only for errors and destructive actions.
- **Buttons:** `primary` (white), `secondary` (outlined), `ghost`, `danger`. All have hover, active (slight press), focus-visible, disabled and loading states.
- **Surfaces:** translucent white cards with a border and a backdrop blur over soft, slow-moving glows.
- **Motion:** short fade-up and fade-in animations, and a progress bar on toasts. Everything respects `prefers-reduced-motion`.
- **Responsive:** one column on phones, two on tablets, three on desktops. Dialogs become bottom sheets on small screens.
- **Currency and dates:** prices in rupees with Indian digit grouping, dates in the viewer's locale and time zone.

## Accessibility

- Dialogs trap focus, close on Escape, lock page scrolling, and return focus to the button that opened them.
- Toasts use `role="alert"` for errors and `role="status"` for everything else, and pause while hovered or focused.
- Every input has a label, and errors are linked with `aria-describedby`. The ticket stepper is a `spinbutton` that works with arrow keys, Home and End.
- Loading skeletons are announced as status messages. Decorative icons are hidden from screen readers.
- A "Skip to content" link, a descriptive page title for each route, and a visible focus ring everywhere.
- Secondary text colours were chosen to keep contrast above the WCAG AA minimum on the dark background.

## Testing

```bash
pnpm test             # run once
```

- Tests render the real app (`renderApp` in `src/test/render-app.tsx`) with the real router, providers and pages, and fake only the network.
- **`mockFetch`** (`src/test/fetch-mock.ts`) replaces `fetch` per test. **`serveEvents`** (`src/test/events-server.ts`) is a small fake of the events API that behaves like the real one, so a refreshed list shows the effect of a booking or an edit.
- **Hermetic by default:** `test-setup.ts` makes any `fetch` call that a test did not mock fail with a network error, so tests can never reach a real server.
- Pure rules (status, totals, form validation, filters) have plain unit tests. Every dialog has tests for success, loading lock, stale-data errors, network failure and session expiry.
- Authentication state is set up with `signIn()`, which writes a session to `localStorage` before the app renders.

## Deployment

`pnpm build` writes a static site to `dist/`. Host it anywhere that can serve static files, with a rewrite of every path to `index.html` so deep links such as `/bookings` work (`vercel.json` in this folder does this for Vercel; for Netlify add `/* /index.html 200` to a `public/_redirects` file). Set `VITE_API_BASE_URL` at build time, and set the backend's `CORS_ORIGIN` to the site's URL.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Every request shows "Unable to reach the server" | The backend is not running, `VITE_API_BASE_URL` has the wrong port, or the backend's `CORS_ORIGIN` does not match this app's URL. Restart `pnpm dev` after editing `.env` |
| Signed out right after signing in | The backend's `JWT_SECRET` changed, or the token expired. Sign in again |
| "Admins only" for an admin | The account is not an admin in the database. Run the seed script from the backend |
| A test fails with "Unmocked fetch call in a test" | The test rendered something that fetches data but did not call `mockFetch` or `serveEvents` first |
| Styles missing | Make sure `src/styles.css` is imported in `main.tsx` and the `@tailwindcss/vite` plugin is in the Vite config |
