# Prompt Log
---

## Phase 1: Backend foundation

### Prompt 1: Project kickoff
**Prompt:** I have initialised a pnpm monorepo with `backend/`, `frontend/`,
`docs/` and `prompts/`. The backend is an Express API with a health endpoint,
centralised error handling, environment validation and Prisma/PostgreSQL. The
frontend is a React/Vite shell with Tailwind and an API client. Guide me step by
step through building the full ticket-booking application. I will commit each
step.

**Outcome:** Claude proposed a roadmap (schema, auth, events CRUD, search,
booking, cancellation and add-seats, frontend, polish) and used red/green/refactor
commits with a co-author trailer.

### Prompt 2: Share project structure
**Prompt:** Here are the backend `src/` file tree and the `package.json`
scripts, so you can fit the implementation to the existing structure.

### Prompt 3: Clarify missing Prisma client
**Prompt:** There is no Prisma client file in `src/lib`. What should I do?

**Outcome:** Claude asked for the config files so the client could match Prisma 7
with the pg driver adapter.

### Prompt 4: Share configuration files
**Prompt:** Here are the contents of `app.ts`, `env.ts`, the error and async
helpers, the health feature, `schema.prisma`, `tsconfig.json` and the dependency
lists.

**Outcome:** Claude implemented registration and login (bcrypt and JWT) for the
Prisma 7 / Express 5 / zod 4 setup.

### Prompt 5: Fix a TypeScript error
**Prompt:** `pnpm typecheck` fails in `auth.service.ts` on `jwt.sign` (error
TS2769). Please explain the cause and fix it.

**Outcome:** The cause was `exactOptionalPropertyTypes`, and the fix was to use
`NonNullable<SignOptions['expiresIn']>`.

### Prompt 6: Fix lint errors from generated files
**Prompt:** `pnpm lint` reports errors in
`.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`. Is this
my code?

**Outcome:** The file was IDE-agent output, so Claude suggested adding it to the
ESLint ignores and `.gitignore`.

### Prompt 7: Confirm progress
**Prompt:** Auth tests are passing. Continue to the next step.

### Prompt 8: Confirm auth middleware and continue
**Prompt:** All tests pass (28). Proceed to events CRUD.

### Prompt 9: Confirm events CRUD and continue
**Prompt:** The events tests pass (53 backend). Proceed to event search.

### Prompt 10: Confirm search and continue
**Prompt:** Lint, typecheck and tests all pass (68 backend). Proceed to booking.

### Prompt 11: Confirm booking and continue
**Prompt:** Booking is committed. Proceed to cancellation, My Bookings and
admin add-seats.

---

## Phase 2: Documentation

### Prompt 12: Backend README
**Prompt:** All 109 backend tests are green. Write the backend README with
detailed server start-up steps, Prisma commands, test configuration, a clickable
table of contents, the folder structure, file naming conventions and everything
else a new developer needs.

---

## Phase 3: Frontend

### Prompt 13: Frontend requirements and structure
**Prompt:** Here are the frontend `package.json`, router, API client and file
list. Build the frontend cleanly. The UI should be minimal, aesthetic and
responsive. Every interactive element needs hover, active, focus, disabled and
loading states. Errors should appear as toasts, and every data load needs
loading and failure screens.

**Outcome:** Claude planned stages F1 to F7 and delivered F1 (design system,
API client, session handling, toasts, auth pages and route guards) test-first.

### Prompt 14: Resume after an interrupted response
**Prompt:** Continue. My connection dropped and the previous response was cut off.

### Prompt 15: Fix a failing CORS test
**Prompt:** The test "does not allow other origins" fails: the response returned
`http://localhost:5173` instead of undefined. Diagnose and fix it.

**Outcome:** A fixed-string `origin` made the `cors` package send the allow
header to every caller. An allow-list array fixed it.

### Prompt 16: Start integrated testing
**Prompt:** I will now run both servers and test the whole application
thoroughly, then fix and improve things. We have finished red-green, so the
refactor phase is next.

**Outcome:** Claude supplied a manual UI checklist, a curl smoke-test script and a
prioritised refactor list.

### Prompt 17: Change the colour theme
**Prompt:** The auth flow works well with proper toasts, but I do not like the
colour theme. Keep it simple: black and shades of black, with white and shades of
white for primary elements and hover states. Then move on to F2.

### Prompt 18: Approve theme, start F2
**Prompt:** That is much better. Proceed to F2 (events dashboard).

### Prompt 19: Approve F2, start F3
**Prompt:** The test count is correct and everything passes. Proceed to the next
step (search and filters).

### Prompt 20: Diagnose two failing tests
**Prompt:** Two tests fail (the login and register page tests). Identify the root
causes and fix them.

**Outcome:** The F1 tests assumed the home page made no API calls. They now route
mocks by URL and assert only on auth requests.

### Prompt 21: Proceed to F4
**Prompt:** Done. Let's do F4 (booking dialog).

### Prompt 22: Proceed to F5
**Prompt:** The test count is accurate. Move forward to F5 (My Bookings).

### Prompt 23: Proceed to F6
**Prompt:** Let's do it. The test count is accurate. Proceed to F6 (admin UI).

---

## Phase 4: Polish and final documentation

### Prompt 24: Known issues, full sweep, READMEs
**Prompt:** List the two product gaps you identified as known issues that can be
fixed in production. Then do the documentation and F7: a complete sweep against
the requirements, any refactoring needed, and the frontend and root READMEs.
All 377 tests pass (266 frontend, 111 backend). Verify every edge case against
the brief.

**Outcome:** Claude found rules that went beyond the brief (a 10-ticket cap and
rejecting past-dated events), fixed them test-first, added helmet and a 413
response for oversized bodies, refactored, and wrote the README and
`docs/` files.

### Prompt 25: Distinct toast styles
**Prompt:** The toasts look the same for every kind of message. Success, error and
info should each have their own style.

### Prompt 26: Report a runtime error
**Prompt:** I am getting this error when booking: a Prisma foreign key
constraint violation on `Booking_userId_fkey` (log pasted).

**Outcome:** The root cause was a valid token for a user that no longer existed.
The middleware now loads the account on every request, so such tokens get 401
and role changes apply immediately, with tests.

### Prompt 27: Wrap up
**Prompt:** The issue is resolved and I have rechecked every edge case. I will
now export this chat into the `prompts/` folder for transparency.
