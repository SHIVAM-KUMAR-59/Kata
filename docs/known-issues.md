# Known Issues

Issues identified during the final review. They are intentional scope limits for this assessment, not unnoticed bugs. Each one has a production fix. ISSUE-001 and ISSUE-002 are the product gaps found while building the admin UI. The rest are smaller limitations, listed so nothing is hidden.

## Summary

| ID | Title | Area | Severity | Status |
|---|---|---|---|---|
| ISSUE-001 | An event that has ever had a booking can never be deleted | Backend rules, admin UI | Medium | Open, fix planned for production |
| ISSUE-002 | The admin list shows only upcoming events | Backend API, admin UI | Medium | Open, fix planned for production |
| ISSUE-003 | Session token is stored in `localStorage` | Frontend security | Medium | Open |
| ISSUE-004 | Tokens cannot be revoked before they expire | Backend security | Medium | Open |
| ISSUE-005 | No rate limiting on login and registration | Backend security | Medium | Open |
| ISSUE-006 | Lists are not paginated | Backend API, frontend | Low | Open |
| ISSUE-007 | One allowed CORS origin | Backend config | Low | Open |
| ISSUE-008 | Admin accounts can only be created by a seed script | Operations | Low | Open |
| ISSUE-009 | No payments, no confirmation emails, no password reset | Product scope | Low | Out of scope |

---

## ISSUE-001: An event that has ever had a booking can never be deleted

**What happens.** `DELETE /api/events/:id` returns **409** (`Event has bookings and cannot be deleted`) for any event that has at least one booking row. The admin UI shows an "Event has bookings" screen.

**Why.** The `Booking.event` relation uses `onDelete: Restrict`, so the database refuses to orphan booking history. That is deliberate: silently deleting customers' bookings would be worse.

**Why it is a gap.** Cancelled bookings still count, and the brief only lets the booking's owner cancel it. An admin therefore has no way to remove an event that someone booked and later cancelled, or to call off an event that people have booked. Admins can only edit the event (for example rename it).

**Impact.** Events cannot be retired once they sell a ticket. Mistakenly created events can only be fixed if nobody has booked them yet.

**Fix for production.**

1. Add a lifecycle to events instead of hard deletes: `status` (`ACTIVE`, `CANCELLED`) or a nullable `deletedAt`. Reads filter out removed events.
2. Replace the delete action with **"Cancel event"**. In one transaction, mark the event cancelled, cancel every confirmed booking with a reason such as `EVENT_CANCELLED` (without needing the owner), and record that refunds are due.
3. Notify affected users (email or in-app) and show cancelled events in "My bookings" with a clear label.
4. Keep real deletion only for events with zero bookings, or as a scheduled data-retention job.
5. Tests first: an admin can cancel an event with bookings, every booking becomes cancelled exactly once, seats and totals stay consistent, and a cancelled event cannot be booked.

## ISSUE-002: The admin list shows only upcoming events

**What happens.** The admin page uses the same endpoint as the dashboard, `GET /api/events`, which returns only events that have not started. As soon as an event starts it disappears from "Manage events", so an admin cannot edit, review or add notes to it afterwards.

**Why.** The brief defines `GET /api/events` as the list of upcoming events, and the admin page reuses it rather than adding an endpoint the brief does not list.

**Impact.** Past events are invisible in the UI. They can still be reached through the API by ID, but nobody can browse history or confirm what happened.

**Fix for production.**

1. Add an admin-only listing, either `GET /api/admin/events` or `GET /api/events?scope=all|upcoming|past` that requires the admin role for anything other than `upcoming`.
2. Support `status`, date range and text filters, plus pagination (see ISSUE-006).
3. In the admin UI, add Upcoming and Past tabs (and an "All" option) with a clear label on started events.
4. Tests first: regular users get 403 for `scope=all`, admins see past events, and the public dashboard is unchanged.

---

## ISSUE-003: Session token is stored in `localStorage`

A cross-site scripting bug could read the token. **Fix:** issue the token in an `httpOnly`, `Secure`, `SameSite` cookie, add CSRF protection, and a strict Content-Security-Policy. The API client would stop handling tokens at all.

## ISSUE-004: Tokens cannot be revoked before they expire

The API loads the account on every request, so deleted users are refused and role changes apply immediately. A token that belongs to a still-valid account cannot be cancelled before it expires (default 1 hour), so a stolen token works until then. Fix: short-lived access tokens (about 15 minutes) with rotating refresh tokens stored server-side, and a per-user token version bumped on logout or password change.

## ISSUE-005: No rate limiting on login and registration

Passwords can be guessed at the speed the server answers. **Fix:** per-IP and per-account rate limits on `/api/auth/*` (for example `express-rate-limit` backed by Redis), temporary lockouts, and alerting. Behind a proxy, set `trust proxy` correctly.

## ISSUE-006: Lists are not paginated

`GET /events`, `GET /events/search` and `GET /bookings/me` return every matching row. **Fix:** cursor pagination (`limit` and `cursor`) with a sensible default and maximum, a total or "has more" flag, and "Load more" in the UI.

## ISSUE-007: One allowed CORS origin

`CORS_ORIGIN` accepts a single URL, which does not cover preview deployments. **Fix:** accept a comma-separated allow-list (or a pattern for preview URLs) and keep echoing only matching origins.

## ISSUE-008: Admin accounts can only be created by a seed script

This is intentional (no privilege escalation through registration) but awkward to operate. **Fix:** an admin-only "invite user" or "change role" endpoint with an audit log, and a first-run setup flow for the initial admin.

## ISSUE-009: Out of product scope

Payments and refunds, confirmation emails, password reset, email verification, and waiting lists for sold-out events are not part of the brief and are not implemented.
