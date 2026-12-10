# Engineering guidelines

- Keep strict TypeScript enabled, including unchecked-index and exact-optional checks.
- Keep modules near the feature that owns them; put only cross-feature concerns in `backend/src/lib`.
- Validate external input at the API boundary with Zod.
- Keep HTTP concerns in controllers and application work in services.
- Centralize API errors; do not expose internal exception details to clients.
- Keep frontend routes thin and reusable UI in `components/`.
- Add dependencies only when a concrete requirement needs them.
- Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` before submitting changes.
