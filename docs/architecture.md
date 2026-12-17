# Architecture and code-review decisions

## Role and stack

**Role:** full-stack engineer and technical lead. The deliverable includes product scoping, data modeling, API design, UI implementation, security controls, tests, and runnable documentation.

- **API:** PHP 8.3+, Laravel 12, Sanctum, Eloquent, validation, policies and database transactions.
- **Data:** SQLite locally and in tests; PostgreSQL-ready production configuration; database-backed sessions, cache and queue tables. Redis is optional and not required to run this project.
- **Frontend:** React 19, TypeScript, Vite, TanStack Query, React Router, Tailwind plus custom CSS, Lucide, Recharts 3.
- **Testing:** Pest/PHPUnit for API behavior and Playwright for browser workflows.

## Decision I would defend

**Keep business rules in application use cases, not controllers.** The application currently keeps tenant, task-state and audit rules in explicit support/service classes (`TenantContext`, `TaskWorkflow`, `AuditService`); controllers own HTTP validation and authorization and orchestrate transactions. The same business rules can be reused from future jobs or CLI commands without duplicating logic. I would avoid an abstract repository layer until there is an actual second persistence implementation or a demonstrated need for it. The trade-off is a modest amount of explicit orchestration in controllers; it is preferable to hiding behavior in model events or generic repositories.

## Boundaries

- `backend/app/Http/Controllers`: HTTP concerns, request validation and response envelopes.
- `backend/app/Http/Middleware`: membership verification and tenant context.
- `backend/app/Policies`: owner/admin/member/viewer capabilities.
- `backend/app/Models`: persistence and relationships; tenant-owned models use a global tenant scope.
- `backend/app/Services`: audit and workflow rules. Mutations and their audit/notification effects occur in database transactions.
- `frontend/src/pages`: route-level UI; `forms.tsx`: mutation forms; `api.ts`: fetch and CSRF handling; `ui.tsx`: shared accessible components.

## Multi-tenancy and authorization

Organization routes resolve and verify membership before implicit Eloquent model binding. The global tenant scope is applied to projects, tasks, approvals, comments, invitations, activity and notifications. Foreign keys and explicit tenant checks protect project and assignee references. Notifications are additionally scoped to the current user. Non-members receive 404, not 403, to avoid revealing organization existence. Invitation acceptance explicitly removes the tenant scope because it is a global endpoint; it validates the hashed token, expiry and invited email.

Role matrix:

| Capability | Owner | Admin | Member | Viewer |
|---|---|---|---|---|
| Read workspace data | Yes | Yes | Yes | Yes |
| Create/edit projects and settings | Yes | Yes | No | No |
| Create/edit tasks and comments | Yes | Yes | Yes | No |
| Request approvals | Yes | Yes | Yes | No |
| Decide approvals | Yes | Yes | No | No |
| Manage members/invitations | Yes | Yes | No | No |
| Change owner role/remove owner | No | No | No | No |

Owners and admins cannot decide their own approval requests; a second authorized reviewer is required. Owners cannot be demoted or removed through this API. Task transitions are server-side: `todo → in_progress/blocked`; `in_progress → todo/in_review/blocked`; `in_review → in_progress/done/blocked`; `done → in_progress`; `blocked → todo/in_progress/in_review`.

## Security and operational trade-offs

- SPA uses same-origin session cookies and Laravel Sanctum CSRF; API clients can use bearer tokens. No bearer token is stored in browser local storage.
- The demo is a deliberately public, seeded workspace enabled only by `APP_DEMO=true`; disable it for production.
- Invitations store only a SHA-256 token hash. The plaintext token is returned once to the inviter to share; email delivery is intentionally not configured.
- CSV export neutralizes leading formula characters. API auth endpoints are rate-limited.
- Dashboard figures come from the database; there are no fabricated growth percentages. The activity chart shows task creation by creation date and currently completed tasks by update date.
- This is a complete baseline for the scoped workflows, not a claim of enterprise readiness: billing, SSO, email delivery, distributed queues, monitoring and production infrastructure remain explicit integration work.
