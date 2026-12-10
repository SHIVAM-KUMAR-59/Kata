# Architecture

## Workspace

The repository is a pnpm workspace with independently runnable `backend` and `frontend` packages. Root tooling owns formatting, linting, and aggregate scripts; each package owns its build, typecheck, and test configuration.

## Backend

The Express API is organized by feature. A feature owns its route, controller, service, and validation schema. Routes connect HTTP paths to controllers; controllers translate HTTP input/output; services hold application operations; validation schemas define data contracts. Shared environment parsing and error middleware live under `src/config` and `src/lib`.

The initial API exposes `GET /api/health`. Async handlers forward rejected promises to centralized Express error middleware. Prisma schema and configuration target PostgreSQL. Database access should be introduced when a real feature needs it.

## Frontend

The React app uses React Router with a shared `AppShell`, page components, and shared components organized by purpose. `src/api/client.ts` centralizes the API base URL and JSON request handling. Tailwind CSS is integrated through its Vite plugin.

## Data flow

```text
Browser → React page/component → API client → Express route → controller → service
                                                        → Prisma client → PostgreSQL (when needed)
```

No booking or event domain behavior is included in this foundation.
