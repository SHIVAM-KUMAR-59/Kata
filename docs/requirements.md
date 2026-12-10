# Event Ticket Booking System Requirements

This document traces the Incubyte TDD Kata assessment into implementation requirements. The assessment text is authoritative. Statements marked **Assessment requirement** are direct requirements; **Proposed decision** records a recommended interpretation where the assessment is silent or ambiguous. Proposed decisions are not presented as assessment requirements and should be confirmed before the affected feature is implemented.

## Product scope and technology

| ID | Assessment requirement | Planned feature/module |
|---|---|---|
| SYS-01 | Build and test a full-stack Event Ticket Booking System. | All backend, frontend, and delivery work in this document. |
| SYS-02 | Use a permitted backend stack: Node.js/TypeScript with Express/NestJS, Python with Django/FastAPI, or Ruby with Rails. | Existing `backend/` Express + TypeScript application. |
| SYS-03 | Persist application data in a database; an in-memory database alone is insufficient. | `backend/prisma/` schema and migrations; PostgreSQL repository/data-access modules. |
| SYS-04 | Frontend is an SPA using HTML5, CSS3, Tailwind, and React. | `frontend/src/app/`, `components/`, `pages/`, `styles.css`. |

## Backend functional and API requirements

All routes below are under `/api`. **Protected** means authentication is required. **Admin only** means the authenticated user must also have the administrator role.

| ID | Assessment requirement | Planned feature/module |
|---|---|---|
| API-01 | `POST /api/auth/register`: register a user. | `backend/src/features/auth/` route, controller, service, validation, repository. |
| API-02 | `POST /api/auth/login`: authenticate a user. | `backend/src/features/auth/` and token service. |
| API-03 | Implement token-based authentication, with JWT given as an example, and use it to secure protected routes. | `backend/src/features/auth/` token issuing/verification and `backend/src/middleware/` authentication guard. |
| API-04 | `POST /api/events` (Protected, Admin only): add a new event. | `backend/src/features/events/` event administration. |
| API-05 | `GET /api/events` (under the assessment's “Events (Protected)” heading): list all upcoming events. | `backend/src/features/events/` event query/list operation. |
| API-06 | `GET /api/events/search` (under “Events (Protected)”): search by name, venue, category, date range, or price range. | `backend/src/features/events/` search query/validation. |
| API-07 | `PUT /api/events/:id` (Protected, Admin only): update event details. | `backend/src/features/events/` event administration. |
| API-08 | `DELETE /api/events/:id` (Protected, Admin only): delete an event. | `backend/src/features/events/` event administration and booking-integrity policy. |
| API-09 | `POST /api/events/:id/book` (Protected): book the requested number of tickets, e.g. `{ "tickets": 2 }`, and decrease available seats by that number. | `backend/src/features/bookings/` booking command; shared event inventory transaction. |
| API-10 | `POST /api/events/:id/add-seats` (Protected, Admin only): add a number of seats, e.g. `{ "seats": 50 }`. | `backend/src/features/events/` inventory administration. |
| API-11 | `GET /api/bookings/me` (Protected): list the logged-in user's bookings. | `backend/src/features/bookings/` current-user query. |
| API-12 | `POST /api/bookings/:id/cancel` (Protected): cancel only a booking made by the logged-in user. | `backend/src/features/bookings/` cancellation command and inventory transaction. |

### Event data

| ID | Assessment requirement | Planned feature/module |
|---|---|---|
| EVT-01 | Every event has a unique ID and a unique event code. | Prisma event model with primary key and unique event-code constraint; event validation. |
| EVT-02 | Every event has a name, venue, category, date and time, ticket price, and available seat count. | Prisma event model and `events` request/response schemas. |
| EVT-03 | Categories include examples such as concert, conference, sports, and theatre. | Event category validation and frontend category control. |
| EVT-04 | No two events can share an event code. Creating or updating an event to a duplicate code must be rejected with a clear error. | Database unique constraint plus service conflict mapping and API tests. |

### Business rules and validation

| ID | Assessment requirement | Planned feature/module |
|---|---|---|
| BUS-01 | Ticket count is a whole number of at least one. | Booking request schema and booking service. |
| BUS-02 | Ticket count cannot exceed available seats. Invalid booking requests return a clear error and leave available seats unchanged. | Atomic booking transaction/conditional inventory update and tests. |
| BUS-03 | An event whose date and time have passed cannot be booked. | Booking service validates event start time using an injected/current clock. |
| BUS-04 | Every successful booking stores its user, event, ticket count, total price, booking date/time, and status. | Prisma booking model and booking service. |
| BUS-05 | Total price is the event ticket price at booking time multiplied by ticket count. | Booking price snapshot in the booking transaction; money representation in schema. |
| BUS-06 | Booking status is `confirmed` or `cancelled`. | Prisma enum/status validation and booking/cancellation services. |
| BUS-07 | Only the booking's user may cancel it. | Authentication guard plus ownership check in cancellation service (never trust client-supplied user ID). |
| BUS-08 | Cancellation is allowed only before the event starts. | Cancellation service compares event start with current time. |
| BUS-09 | Cancellation marks the booking cancelled and returns its tickets to available seats. | Atomic cancellation/inventory transaction. |
| BUS-10 | A booking cannot be cancelled twice. | State transition guard and transaction; second cancellation must fail without returning seats again. |

### Frontend functional requirements

| ID | Assessment requirement | Planned feature/module |
|---|---|---|
| UI-01 | Provide registration and login forms. | `frontend/src/features/auth/` forms, API integration, and auth state. |
| UI-02 | Provide a homepage/dashboard displaying all upcoming events. | Event list page and event cards. |
| UI-03 | Let users search and filter events. | Event search/filter controls connected to `GET /api/events/search`. |
| UI-04 | Each event has a Book action that lets a user choose ticket quantity. | Event card/detail booking control connected to `POST /api/events/:id/book`. |
| UI-05 | Disable booking when the event is sold out or has already started. | Event card booking-state calculation; backend remains authoritative. |
| UI-06 | Provide a My Bookings page listing the logged-in user's bookings. | Booking page connected to `GET /api/bookings/me`. |
| UI-07 | Show a Cancel action only for bookings that can still be cancelled. | Booking row/card and cancellation eligibility presentation; backend remains authoritative. |
| UI-08 | Admin users can add, update, and delete events and add seats. | Admin event-management pages/forms connected to admin-only API routes. |
| UI-09 | Design should be visually appealing, responsive, and provide a good user experience. | Shared responsive layout, accessible forms/states, and final UI polish. |

### Delivery, process, and engineering requirements

| ID | Assessment requirement | Planned feature/module |
|---|---|---|
| DEV-01 | Use TDD: write tests before implementation and show a clear Red-Green-Refactor pattern, especially for backend logic. Aim for high coverage with meaningful cases. | Every roadmap feature begins with failing tests; test report records suite results. Commit history should make cycles visible. |
| DEV-02 | Keep code clean, readable, maintainable, well documented, and use meaningful comments/names and SOLID practices. | All feature work and final engineering review; add comments when they clarify non-obvious rules. |
| DEV-03 | Use Git, commit frequently, and use clear descriptive messages. | Incremental feature commits. Do not collapse the work into one final commit. |
| DEV-04 | Every AI-assisted commit includes an AI co-author trailer after two blank lines. | Commit process. Trailer format is `Co-authored-by: AI Tool Name <AI@users.noreply.github.com>` using the actual tool identity selected for submission. |
| DEV-05 | README contains a detailed section titled exactly `My AI Usage`: tools used, how they were used, and reflection on workflow impact. | Root `README.md`, final documentation milestone. |
| DEV-06 | Be prepared to discuss AI usage during the interview. | Maintain accurate session/tool usage records and be able to explain decisions and verification. |
| DEL-01 | Submit a public Git repository link or a Git bundle. | Final submission. |
| DEL-02 | README explains the project and gives detailed local setup/run instructions for backend and frontend. | Root `README.md`. |
| DEL-03 | README includes screenshots of the completed application. | README screenshots captured after the full UI is implemented. |
| DEL-04 | README includes a test report with test-suite results. | `README.md` or linked report generated from final test run. |
| DEL-05 | Keep AI chat history for every assessment session in root `prompts/`, as tool-exported/saved files or public share links. Do not summarize, edit, or convert; credentials, personal information, and local file paths may be redacted. If a tool cannot export/store history, paste a complete copy and name the tool. | `prompts/` archive and final completeness check. Preserve raw exports; do not substitute this requirements document for chat history. |
| DEL-06 | Repository must be fresh for this kata, and its first commit must be dated after receiving this assessment. Reused/adapted prior Incubyte assessment repositories are rejected. | Repository history and provenance. Keep the first commit after assessment receipt. |
| DEL-07 | Do not plagiarize; AI assistance is allowed but must be transparent. | Original implementation, attribution, prompts archive, and `My AI Usage`. |
| DEL-08 | Optional: provide a deployed live-application link. | Optional deployment milestone after core requirements and tests are complete. |
| SUB-01 | For bundle submission: commit all work, create a bundle with `git bundle create <your-full-name>.bundle --all`, verify it with `git bundle verify <your-full-name>.bundle`, then upload it at the assessment's upload link. | Final submission checklist; use public GitHub link instead if choosing that option. |

## Proposed interpretations and open questions

These decisions should be resolved before implementing the affected feature. The suggestions are defaults for planning, not requirements stated by the assessment.

| Topic | What the assessment says / leaves open | Proposed decision to confirm |
|---|---|---|
| Public or protected event browsing | `GET /api/events` and `/api/events/search` sit under the heading “Events (Protected),” while the frontend presents a general homepage and event discovery. | Follow the explicit heading initially: require a valid token for list/search. Confirm with the assessor/product owner before making event discovery public. |
| Event category values | Four examples are given, but the list is not declared exhaustive. | Use a documented fixed enum of the four named values unless additional categories are approved. Normalize category casing at input. |
| Event code uniqueness | Uniqueness is explicit; case sensitivity/whitespace treatment is not. | Trim codes and compare case-insensitively; enforce the same canonical form and uniqueness in the database. Confirm if codes are case-sensitive. |
| Date/time and timezone | Event date and time are required, but timezone and boundary semantics are absent. | Store a UTC instant (`startsAt`) and accept/return ISO-8601 timestamps with offsets. Treat an event as bookable/cancellable only when `now < startsAt`; at equality it has started. Display in the user's/browser's locale. |
| Upcoming and search range semantics | “Upcoming” and date/price ranges are named without boundaries or matching behavior. | Upcoming means `startsAt > now`. Search date and price endpoints are inclusive; name and venue use case-insensitive partial matching; combine supplied filters with AND. Confirm these UX/search semantics. |
| Money and currency | Ticket price and total price are required; currency, precision, and rounding are not specified. | Use one explicitly configured currency and integer minor units (or exact database Decimal with explicit scale); snapshot the unit price and total on each booking. Never use binary floating-point arithmetic for totals. Select the currency before UI/API contracts are fixed. |
| User fields and validation | Registration/login fields, email policy, password policy, and duplicate-user response are unspecified. | Register with normalized email and password; enforce unique email in the database and a documented minimum password policy. Never allow registration to assign an admin role. Confirm exact fields/policy. |
| Admin provisioning | Admin-only operations are required, but no way to create the first admin is specified. | Provision the first admin through a controlled seed/CLI process, not public self-registration. Keep authorization checks on the server. Confirm expected assessment/demo setup. |
| JWT lifecycle and transport | JWT is an example; expiry, refresh, revocation, storage, and response shape are unspecified. | Use short-lived signed access tokens in `Authorization: Bearer`; define secret sourcing, expiry, and rotation before auth tests. Avoid putting tokens in URLs. Decide whether the SPA needs refresh/session persistence. |
| API payloads and error contract | Success/error JSON shapes and HTTP status codes are not specified. | Use a consistent JSON error envelope; conventional status codes: 201 create, 200 read/update, 204 delete if bodyless, 400 validation, 401 unauthenticated, 403 unauthorized role/ownership, 404 missing resource, 409 uniqueness/inventory/state conflict. Confirm if the assessor has a contract. |
| Add-seats input | Example shows `seats: 50`; positivity and integer constraints are not explicitly stated. | Require a positive integer and atomically add it to availability. Confirm whether total event capacity is tracked separately from remaining seats. |
| Event deletion/update after bookings | CRUD is required, but behavior with existing bookings is not defined. | Do not hard-delete an event with confirmed bookings; initially reject deletion with a clear conflict (or use an explicitly agreed archive/cancel flow). Decide whether changing date, code, or price affects existing bookings; booked price must remain unchanged. |
| Inventory consistency | Seat availability must decrement/increment correctly, but concurrency strategy is unspecified. | Make booking/cancellation and inventory changes one database transaction. Use a conditional atomic decrement/row lock plus a database invariant so concurrent requests cannot oversell or double-return seats. Test with concurrent operations. |
| Cancellation visibility | A cancelled booking must retain its status, but whether it remains in `/bookings/me` is not explicit. | Return both confirmed and cancelled records, clearly labelled, unless a product decision requests filtering. |
| Search query syntax and pagination | Search criteria are explicit but parameter names, pagination, sorting, and empty-result behavior are not. | Use named query parameters (`name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`), stable ordering, and bounded pagination. Empty results return an empty collection. Confirm contract before frontend integration. |
| AI co-author name and export capability | A sample trailer is shown; actual tool identity/export workflow is left to the candidate. | Use the actual AI product/tool name and its correct no-reply identity, and preserve every raw export/share link. If export is unavailable, retain complete conversations in the requested format as the assessment permits. |
| Test report format | A report is required; exact format/location is unspecified. | Include timestamped commands, pass/fail totals, and any skipped/environment-dependent tests in the README or a linked `docs/test-report.md`. |

## Explicitly out of scope until separately requested

The assessment does not require payment processing, seat maps/reserved-seat selection, email notifications, event image upload, social login, refresh-token rotation, deployment, or a particular cloud provider. Do not introduce these while implementing the listed requirements unless a later product decision adds them.
