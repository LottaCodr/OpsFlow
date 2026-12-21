# OpsFlow — operations, in flow.

[![CI](https://github.com/LottaCodr/OpsFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/LottaCodr/OpsFlow/actions/workflows/ci.yml)

A runnable **Laravel 12 API + React/TypeScript frontend** for a multi-tenant operations workspace. It includes a seeded demo, project and task management, approvals, team invitations and roles, activity history, notifications, a dashboard, and CSV export.

## Start locally

Prerequisites: PHP 8.3+ with SQLite, mbstring, XML, curl and ZIP extensions; Composer 2; Node 20.19+ and npm. PostgreSQL is supported and recommended for production.

```bash
cd backend
composer install
cp .env.example .env
mkdir -p database storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
touch database/database.sqlite
php artisan key:generate
php artisan migrate --seed
php artisan serve --host=0.0.0.0 --port=8000
```

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The Vite server proxies `/api` and `/sanctum` to Laravel; the browser never calls `localhost:8000` directly. The demo opens automatically in a fresh browser when `APP_DEMO=true`. Demo credentials: **alex@opsflow.demo / demo-password**. Use **Sign out** to see the sign-in and registration screens. The demo also includes a separate Northstar Labs workspace to demonstrate tenant switching and isolation.

Alternatively, copy the environment template (`cp .env.example .env`, set `POSTGRES_PASSWORD`) and run `docker compose up --build` from the project root for a PostgreSQL-backed development stack. The Compose setup is provided but was not executed in this workspace because Docker is not installed here.

## Features

- Multiple workspaces, organization switching, registration, session-based login, logout, and Sanctum API tokens.
- Role-based access: `owner`, `admin`, `member`, `viewer`.
- Projects: create, edit, delete, search, filter, detail, progress and due dates.
- Tasks: create, edit, delete, assignees, priorities, due dates, project filters, search, Kanban drag-and-drop, list view, and comments. State transitions are enforced on the server.
- Approvals: submit, approve, reject, optional decision note, and separation of duties (no self-approval or duplicate decisions).
- Team: members, invitations with expiring hashed tokens, acceptance by invited email, role updates, and removal.
- Dashboard: real database-derived metrics, seven-day task activity, project status, upcoming tasks, and recent activity.
- Activity log, in-app notifications, notification read state, workspace settings, and CSV export with spreadsheet-formula protection.
- Responsive layout, keyboard-accessible dialogs, global search (`Ctrl/⌘ + K`), toasts and empty/error/loading states.

## Tests and verification

```bash
# API feature tests (SQLite in-memory)
cd backend
php artisan test

# Frontend typecheck and production build
cd ../frontend
npm run build

# Browser tests (start both servers first)
npx playwright install chromium
npm test
```

The browser project-creation test adds a project to the demo database. Run `php artisan migrate:fresh --seed` to reset demo data when needed.

CI (`.github/workflows/ci.yml`) runs all three suites on every push and pull request: Pest feature tests, the `tsc`/Vite production build, and Playwright against a freshly seeded SQLite database. Playwright starts the backend and frontend automatically via `webServer` when they are not already running.

## API

The API uses `/api/v1` and JSON envelopes (`{ "data": ... }`). The OpenAPI contract is in [`docs/openapi.yaml`](docs/openapi.yaml). `GET /api/health` is public. SPA authentication uses Laravel sessions and CSRF-protected cookies; request `/sanctum/csrf-cookie` before mutations. For non-browser API clients, exchange credentials at `POST /api/v1/auth/token` and send `Authorization: Bearer <token>` without an `Origin` header. The token endpoint is rate-limited, and tokens can be revoked by logging out with that token.

## Production notes

- Set `APP_DEMO=false`, `APP_DEBUG=false`, a strong `APP_KEY`, and `SESSION_SECURE_COOKIE=true` behind HTTPS. The demo endpoint is disabled when `APP_DEMO=false`.
- Set `DB_CONNECTION=pgsql` and PostgreSQL connection variables. SQLite is a convenience for local development and tests; migrations support PostgreSQL.
- Configure `APP_URL`, `SANCTUM_STATEFUL_DOMAINS`, `CORS_ALLOWED_ORIGINS` and `TRUSTED_PROXIES` for your real frontend origin and proxy IPs; never use wildcard trust in production. The development preview permits `*.e2b.app`. Sanctum API tokens expire after 30 days by default (`SANCTUM_TOKEN_EXPIRATION`).
- Configure a real mail provider and delivery job if you want invitation emails. This implementation generates a shareable invitation link and in-app notifications; it does not claim to send email.
- Configure backups, TLS, monitoring, a queue worker if adding asynchronous jobs, and a proper deployment pipeline before exposing it publicly. No payment or external service integration is implied.

See [`docs/architecture.md`](docs/architecture.md) for the code-review decision, boundaries, security model, and trade-offs.
