# Event Ticket Booking System Implementation Roadmap

This roadmap is derived from [`requirements.md`](./requirements.md). It is deliberately incremental: implement one vertical feature at a time, and use explicit Red-Green-Refactor cycles. Do not implement a later feature until its stated prerequisites exist. Each feature should be a reviewable unit with focused tests and a small, descriptive commit history.

## Working agreement for every feature

1. **Clarify** any open decision in `requirements.md` that changes the feature's API, data model, or user-visible behavior. Record the accepted decision before coding.
2. **Red:** write the smallest failing unit test for the business rule, then the relevant route/database/UI tests. Run the focused test and record the expected failure.
3. **Green:** add the minimum implementation to pass those tests. Avoid adding unrelated abstractions.
4. **Refactor:** simplify the implementation while keeping the tests green; run focused tests again.
5. Run the feature's relevant type check, lint, and full test suite. Include migration and database integration evidence for persistence/concurrency work.
6. Commit the completed cycle with a clear message. For every AI-assisted commit, append the required AI co-author trailer after two blank lines. Keep the first repository commit after assessment receipt.

Use a controllable clock for time-bound rules, database constraints for uniqueness/invariants, and integration tests against PostgreSQL for persistence behavior. Do not rely on UI validation as a substitute for backend validation.

## Feature sequence

### 0. Resolve contracts and preserve the assessment workflow

**Requirements:** SYS-01–04, DEV-01–07, DEL-01–07, SUB-01.

**Work:** Confirm the open decisions needed before auth/event APIs (event browsing access, user fields/admin bootstrap, token contract, timestamps/currency, HTTP/error shapes, and event deletion policy). Keep the approved specification in `docs/requirements.md`; preserve raw AI session exports separately under `prompts/`.

**TDD evidence:** No application feature is added here. For each later feature, make the first commit/test step demonstrably fail before implementation. Agree on how Red/Green/Refactor commits and AI trailers will be represented.

**Checks/deliverables:** Confirm fresh-repository provenance and first-commit timing; no reused assessment work. Do not claim test or screenshot deliverables before they exist.

### 1. User persistence and authentication

**Requirements:** SYS-03, API-01–03, and the confirmed registration/JWT decisions.

**Likely modules:** `backend/src/features/auth/` (routes, controller, service, validation, repository); Prisma `User` and role model/enum; authentication middleware; test fixtures/factories limited to test code.

**Red-Green-Refactor order:**

1. Unit tests for normalized registration input, invalid fields, password hashing verification, login success/failure, token claims/expiry, and role assignment safety.
2. PostgreSQL integration tests for unique normalized identity and persisted users.
3. HTTP tests for registration/login request and response contracts, duplicate-account errors, malformed payloads, and token behavior.
4. Implement schema/migration, hashing/token services, validation, endpoints, and refactor shared logic only after duplication appears.

**Important edge cases:** duplicate email with case/whitespace differences; invalid email; empty/weak/oversized password per agreed policy; unknown fields; duplicate concurrent registration; wrong password; nonexistent user; disabled/invalid/expired/malformed token; missing Bearer token; user attempts to self-assign admin; signing secret missing in production; consistent login error behavior to limit account enumeration.

**Exit criteria:** Both endpoints work against PostgreSQL; protected-route middleware can identify the caller; normal registration cannot create an admin; tests establish token and error contracts.

### 2. Event data model and administrator event creation

**Requirements:** SYS-03, API-04, EVT-01–03, EVT-04, and confirmed event/category/date/price decisions.

**Likely modules:** Prisma `Event` model and migration; `backend/src/features/events/` schemas, route, controller, service, and repository; shared admin authorization middleware.

**Red-Green-Refactor order:**

1. Unit tests for event input schema and canonical event-code handling.
2. PostgreSQL tests for required fields, category, unique code, primary key, and persisted event data.
3. HTTP tests: unauthenticated, non-admin, valid admin creation, invalid body, duplicate code, and exact response/status contract.
4. Implement create path and refactor validation/error mapping.

**Important edge cases:** missing/blank required values; unsupported category; date format and timezone offsets; invalid or past starts (whether creation accepts them remains a decision); negative/fractional seats or price; money precision; event code casing/spacing; duplicate code on create; concurrent duplicate creates; admin versus ordinary user; ID format; fields the client must not set (ID, ownership, or system timestamps).

**Exit criteria:** Event fields persist, duplicate event code is rejected by the database and returned as a clear conflict, and authorization is enforced at the API boundary.

### 3. Upcoming event listing and event search

**Requirements:** API-05–06 and UI-02–03 (API first); confirmed event access and search semantics.

**Likely modules:** event list/search query services and validation; frontend event list can follow in Feature 8.

**Red-Green-Refactor order:**

1. Unit tests for filter normalization/range validation and upcoming-time boundary.
2. PostgreSQL query tests for combined filters, ordering, pagination, and no past results.
3. HTTP tests for auth policy, empty result, invalid range, and supported query parameters.
4. Implement list/search and refactor shared query construction.

**Important edge cases:** event exactly at `now`; event just before/after `now`; date-only versus offset timestamp; inclusive range bounds; minimum greater than maximum; one-sided ranges; case-insensitive name/venue matching; multiple filters combined; special characters; empty query; zero results; large page/limit; stable ordering under equal timestamps; records crossing local/UTC day boundaries.

**Exit criteria:** Listing returns only upcoming events; search returns deterministic, bounded results and follows the approved query/error contract.

### 4. Administrator event update, delete, and add seats

**Requirements:** API-07–08, API-10, EVT-04, plus the confirmed policy for booked events.

**Likely modules:** event administration service/repository and tests; event edit/admin UI will follow in Feature 11.

**Red-Green-Refactor order:**

1. Unit tests for update/add-seat validation and immutable/derived fields.
2. PostgreSQL tests for duplicate code on update, additive seat changes, and delete constraints with bookings.
3. HTTP tests for admin authorization, missing event, valid update/delete/add-seat, malformed values, and conflict behavior.
4. Implement minimal commands; refactor common admin checks and persistence boundaries only if reused.

**Important edge cases:** duplicate code belongs to another event versus unchanged own code; concurrent code changes; partial update semantics versus full replacement (PUT contract to confirm); update start time while confirmed bookings exist; reduce capacity below already sold tickets; add zero/negative/fractional seats; add seats concurrently with booking; delete missing event; delete with confirmed or cancelled bookings; non-admin calls; event code uniqueness during update.

**Exit criteria:** Admin-only actions are enforced server-side, inventory is not reduced below sold tickets, and deletion follows the confirmed booking-retention policy.

### 5. Booking creation and inventory consistency

**Requirements:** API-09, BUS-01–05, SYS-03.

**Likely modules:** Prisma `Booking` model/migration; `backend/src/features/bookings/` request schema, controller, service, repository; shared transaction/clock seam only where required.

**Red-Green-Refactor order:**

1. Unit tests for ticket-count validation, eligibility, price snapshot/total calculation, and time boundary using a fixed clock.
2. PostgreSQL integration tests proving booking row and seat decrement commit or roll back together.
3. HTTP tests for unauthenticated/authorized calls and errors for missing event, past event, invalid quantity, and sold-out inventory.
4. Concurrency tests with simultaneous requests at the last available seats; demonstrate no oversell and no partial booking.
5. Implement the transaction and refactor only after correctness is demonstrated.

**Important edge cases:** zero, negative, fractional, nonnumeric, missing, and extremely large ticket counts; exactly available quantity; one over available; zero seats; event starting exactly now; event moves to started during request; event deleted/changed concurrently; ticket price changes concurrently; concurrent requests that individually fit but collectively exceed inventory; transaction failure leaves both booking and inventory unchanged; precise decimal total; caller ID always comes from verified auth context.

**Exit criteria:** Successful booking stores caller, event, quantity, booked unit/total price, timestamp, and `confirmed`; inventory cannot go negative under concurrency; failed requests leave inventory unchanged.

### 6. My Bookings and cancellation

**Requirements:** API-11–12, BUS-06–10.

**Likely modules:** booking query and cancellation operation in `backend/src/features/bookings/`; frontend page/action follows in Feature 10.

**Red-Green-Refactor order:**

1. Unit tests for ownership/state/time eligibility and cancellation transitions with fixed time.
2. PostgreSQL transaction tests for status change and seat restoration; repeat/concurrent cancellation tests.
3. HTTP tests for own bookings, empty list, foreign booking, missing booking, after-start cancellation, already-cancelled booking, and valid cancellation.
4. Implement and refactor cancellation as a single atomic state/inventory transition.

**Important edge cases:** user A requests user B's booking; unauthenticated call; nonexistent booking; event starts exactly at cancellation time; cancelled booking repeated once or concurrently; inventory add/booking races with cancellation; failed seat restoration must not leave status cancelled; only a confirmed booking returns seats; cancelled history remains visible per confirmed decision; order and pagination if added.

**Exit criteria:** Users only see their own bookings; cancellation is allowed only before start, changes status once, and restores seats exactly once.

### 7. Frontend authentication and protected navigation

**Requirements:** UI-01, API-01–03, UI-08 role-aware presentation.

**Likely modules:** `frontend/src/features/auth/`, auth API functions, token/session state, route guards, shared form/feedback components.

**Red-Green-Refactor order:**

1. Component tests for registration/login validation, pending/error/success states, and role-aware navigation.
2. API-client tests for auth header attachment and 401 behavior.
3. Implement forms/session handling and refactor duplicated form state.

**Important edge cases:** repeated submit; validation errors from API; duplicate account; incorrect credentials; token absent/expired; logout or expired session while on protected page; direct URL navigation; ordinary user must not see admin controls; server remains the authority even if client role state is manipulated; avoid exposing token in URL/logs.

**Exit criteria:** User can register/login and access protected SPA routes with agreed token lifecycle; unauthenticated/expired sessions receive usable feedback.

### 8. Frontend event discovery and search

**Requirements:** UI-02–03, UI-05; API-05–06.

**Likely modules:** event API functions, event list/search page, event cards, loading/error/empty states.

**Red-Green-Refactor order:**

1. Component tests for event cards, filters, sold-out and started states, loading/error/empty results.
2. API-client/query tests for filter serialization and server error handling.
3. Implement the page and refactor reusable components where actual reuse exists.

**Important edge cases:** no events; slow/failing API; stale search response overwrites newer filters; clear filters; date range boundaries/timezones; min greater than max; event becomes sold out or starts while page remains open; long names/venues; narrow screen; keyboard operation and visible focus; error retry.

**Exit criteria:** Upcoming events render from the API, filters round-trip through the agreed contract, and unavailable events cannot be booked through the UI.

### 9. Frontend booking flow

**Requirements:** UI-04–05, API-09, BUS-01–05.

**Likely modules:** booking quantity control/dialog, booking API function, result/error feedback.

**Red-Green-Refactor order:**

1. Component tests for valid/invalid quantity, disabled state, confirmation, and submission feedback.
2. API tests for request payload and handling of validation/conflict responses.
3. Implement and refactor the flow.

**Important edge cases:** minimum one; maximum available; noninteger quantity; sold out; event starts after render but before click/response; stale availability; concurrent user takes final seats; auth expires; network retry must not silently double book; show server-confirmed total and quantity, not a guessed result.

**Exit criteria:** The frontend sends a valid request, shows the authoritative booking result, and explains server rejection without suggesting that seats were reserved.

### 10. Frontend My Bookings and cancellation

**Requirements:** UI-06–07, API-11–12, BUS-06–10.

**Likely modules:** bookings page/cards, cancellation confirmation/feedback, booking API functions.

**Red-Green-Refactor order:**

1. Component tests for confirmed/cancelled rows, ownership-scoped response, eligibility display, and cancel confirmation.
2. API tests for error cases and refresh behavior after cancellation.
3. Implement and refactor shared booking presentation.

**Important edge cases:** no bookings; mixed statuses; event starts while page is open; cancellation races with start time; server rejects a stale eligible state; repeated click; cancellation request timeout with unknown outcome; refresh list from server after success; responsive long event details.

**Exit criteria:** Only cancellable bookings display an actionable control, and UI reflects server-confirmed status/inventory outcome.

### 11. Admin event-management UI

**Requirements:** UI-08 and API-04, API-07–08, API-10.

**Likely modules:** admin route/layout, event create/edit form, deletion confirmation, add-seats form.

**Red-Green-Refactor order:**

1. Component tests for admin-only navigation and event form validation/errors.
2. API tests for payload and authorization responses.
3. Implement create/update/delete/add-seat flows and refactor form components only where they share real behavior.

**Important edge cases:** non-admin direct route; duplicate event code; invalid date/category/price/capacity; editing event with bookings; deletion conflict; accidental destructive delete; add-seats repeated submission; server authorization despite hidden controls; API failure retains user input.

**Exit criteria:** Admins can perform all specified event operations through the SPA; ordinary users cannot access the operations even by direct navigation or crafted API request.

### 12. Security, operational hardening, and full regression

**Requirements:** SYS-03, API-03, DEV-02; security and reliable behavior supporting all required endpoints.

**Work:** Verify production env validation, secret handling, safe error output, security headers, CORS/reverse-proxy policy, request-size limits, auth abuse controls, migration workflow, startup/shutdown behavior, database connection behavior, and logs. Add only controls justified by deployment/exposure decisions; never return stack traces or secrets to clients.

**Tests:** Production-mode env tests; malformed JSON and unknown-route contracts; expired/invalid token; CORS allow/deny behavior; error responses do not leak internals; migration from empty database; complete backend/frontend suites; repeat concurrent inventory tests.

**Important edge cases:** missing production secret/database URL; malformed JSON; unexpected errors; unhandled promise; DB unavailable at startup/request; preflight from allowed and disallowed origins; oversized request; graceful shutdown with in-flight request; migration failure.

### 13. Assessment deliverables and submission

**Requirements:** DEV-03–07, DEL-01–08, SUB-01.

**Work:** Complete README setup instructions, `My AI Usage`, screenshots, and test report. Verify `prompts/` contains every raw/exported AI session or permitted public link without summaries/conversions; redact only allowed sensitive information. Review commit dates, freshness, descriptive history, and AI co-author trailers. Choose public GitHub or bundle; if bundle, create and verify it using the exact assessment commands. Deployment is optional.

**Final checks:** fresh clone setup; migrations and application start; full tests/build/typecheck/lint; screenshot accuracy; README commands; prompts completeness; repository contains no secrets; public link or verified bundle works.

## Dependency map

```text
Auth + user/role persistence
  └─ Event administration and protected event queries
       └─ Booking + inventory transaction
            └─ My Bookings + cancellation

Frontend auth ──> event discovery ──> booking UX ──> My Bookings/cancel
       └────────────────────────────> admin event-management UI

All features ──> hardening/regression ──> README, screenshots, test report,
                                           prompts archive, submission
```

Keep each vertical slice small enough that its failing tests, passing implementation, and refactor are visible before starting the next slice. Do not implement booking, events, or authentication as a single broad batch.
