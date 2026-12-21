# OpsFlow — gap analysis and feature research

*What exists, what is missing, and what to build next. Based on a full read of the codebase (50 PHP / 19 TS source files, 12 Pest feature tests, 7 Playwright tests) plus 2026 feature benchmarks from project-management and Laravel SaaS research.*

> **Status — P0 batch implemented:** pagination with a `{ data, meta }` envelope on every list endpoint (clamped `per_page` 1–200), SQL-based dashboard aggregates (no more loading all tasks into PHP), task deep links (`/tasks/:id`), comment edit/delete, invitation expiry filtering + resend, activity filters (`action`, `user_id`, `from`, `to`) and notification `unread-count`/delete, description-aware search with server-side global search, and CI (`.github/workflows/ci.yml`: Pest, `tsc`/Vite build, Playwright). The P1–P3 items below remain open.

---

## 1. Executive summary

OpsFlow is a **deliberate, well-built baseline**, not an unfinished prototype. The codebase has no `TODO`/`FIXME`/stub markers; `docs/architecture.md` explicitly scopes itself as "a complete baseline for the scoped workflows, not a claim of enterprise readiness," and names billing, SSO, email delivery, distributed queues, monitoring and production infrastructure as *out of scope*.

The gap therefore falls into four buckets:

| Bucket | Character of the gap |
|---|---|
| **A. Incomplete edges of shipped features** | Things the UI/API half-implement: no pagination anywhere, no task deep links, activity log capped at a fixed 100 rows, Settings is org-rename only, search matches titles only |
| **B. Missing product features** | Expected of any 2026 project/ops tool: attachments, subtasks, tags, calendar view, password reset, invitations by email, comment editing, notifications preferences |
| **C. Missing SaaS platform capabilities** | Billing (the `plan` column exists but is inert), SSO, outgoing webhooks, API-key management, GDPR export/deletion, platform admin |
| **D. Missing engineering practices** | No CI, no queue jobs, no scheduler, no observability, no backups story, thin test coverage on the edges |

The highest-leverage work is **A** (fix what exists) followed by a **thin vertical of B** (attachments + tags + calendar + password reset), because those are the features users judge the product by.

---

## 2. What is implemented today (verified inventory)

### Backend (Laravel 12 + Sanctum, SQLite/PostgreSQL)

- **Multi-tenancy**: organizations with `owner/admin/member/viewer` roles; global tenant scope on projects, tasks, approvals, comments, invitations, activity, notifications; non-members get 404 not 403; cross-tenant project/assignee references rejected in validation (`TaskController::validated`); invitation acceptance is the only scope-escape and is token+email+expiry guarded (`InvitationController::accept`).
- **Auth**: register (user + first workspace atomically), login with session regeneration, logout (revokes current token + invalidates session), Sanctum bearer tokens (`POST /auth/token`, 30-day expiry), demo login gated by `APP_DEMO`, rate limits: `auth` 10/min/IP, `demo` 60/min/IP, `api` 120/min/user.
- **Projects**: CRUD, search (name LIKE), status filter, owner + task counts; policy-gated (`manageProjects` → owner/admin).
- **Tasks**: CRUD, server-enforced state machine (`TaskWorkflow`: `todo→in_progress|blocked`, `in_progress→todo|in_review|blocked`, `in_review→in_progress|done|blocked`, `done→in_progress`, `blocked→todo|in_progress|in_review`), priority, due date, assignee (must be org member), filters by project/status/priority/assignee/`mine`, title search, `lockForUpdate` on status changes, comments (create + list), notifications on assignment.
- **Approvals**: request (notifies all other owner/admins), decide with separation of duties (no self-approval, no double decision, `lockForUpdate`), decision note, reviewer recorded.
- **Team**: member list, role update, member removal; invitations with SHA-256 hashed token (plaintext returned once to inviter), 7-day expiry, bound to invited email, `updateOrCreate` re-invite, revoke; acceptance creates membership.
- **Notifications**: in-app only, per-user scoping, read-all or read-one (`POST /notifications/read`), latest 50.
- **Activity log**: `AuditService` records actor/action/subject/metadata in the same transaction as the mutation; latest 100.
- **Dashboard**: database-derived stats, 7-day created/completed chart, projects with progress, upcoming unsorted tasks (top 6 by due date), pending approvals, recent activity.
- **CSV export** of tasks with spreadsheet-formula neutralization (`^[=+@-]` prefix quoting).
- **Health** endpoint `GET /api/health`, OpenAPI contract in `docs/openapi.yaml` (598 lines).

### Frontend (React 19 + TypeScript + Vite + TanStack Query + Tailwind)

Routes: `/` dashboard, `/projects` (+`/:id`), `/tasks`, `/approvals`, `/team`, `/activity`, `/settings`, `/notifications`, `/invite`, wildcard. Kanban drag-and-drop (permission-gated) + list view, task detail modal with seeded comments, global `Ctrl/⌘+K` search (projects and tasks), responsive layout with mobile nav, accessible modals, toasts, empty/error/loading states.

### Tests

12 Pest feature tests (tenant isolation ×3, role matrix, workflow transitions, self-approval, invitations, notification scoping, CSV export) and 7 Playwright tests (dashboard, project creation, search, task creation, task detail, team/approvals, mobile nav).

---

## 3. Gap analysis

### A. Incomplete edges of shipped features (fix first — these are defects in disguise)

| # | Gap | Evidence |
|---|---|---|
| A1 | **No pagination anywhere in the API.** Every list is `->get()`; dashboard loads *all* tasks and projects into memory to compute stats/chart in PHP. Degrades linearly with data volume. | `grep -rn paginate backend/app` → 0 hits; `DashboardController::show` |
| A2 | **No deep link to a task.** `/tasks/:id` route does not exist; task detail is a modal only — no shareable URL, no back-button behavior, breaks Playwright deep scenarios. | `App.tsx` routes: `/tasks` only |
| A3 | **Search is title-only and unindexed.** `LOWER(title) LIKE '%…%'` cannot use an index; descriptions, comments, members and activity are unsearchable; global search UI promises only "projects and tasks". | `TaskController::index`, `ProjectController::index` |
| A4 | **Activity log is a fixed tail.** `latest()->limit(100)`, no filters (action/user/date), no pagination; old entries are unreachable through the API. | `ActivityController` (15 lines) |
| A5 | **Settings page only renames the org.** Slug and plan are disabled inputs. No profile (name/email/avatar), no password change, no session/token management, no org deletion, no notification preferences. | `Settings.tsx` (78 lines, single form) |
| A6 | **Notifications are read-only.** No delete, no per-type filter, no unread count endpoint (UI must fetch all 50 to badge), no preferences. | `NotificationController` (25 lines) |
| A7 | **Comments cannot be edited or deleted** — not even by their author or an admin; routes expose only GET/POST. | `routes/api.php` |
| A8 | **Expired invitations still render as pending.** `index` filters only `whereNull('accepted_at')`, never `expires_at`. | `InvitationController::index` |
| A9 | **CSV export covers tasks only**, no filters (exports whole org), no projects/members/activity export, no import path at all. | `DashboardController::export` |
| A10 | **Approvals attach to projects, not tasks** — a task-level "request review on this task" flow doesn't exist; approval types/recurring approval templates don't exist. | `approvals.project_id` nullable FK; no `task_id` |
| A11 | **Project "status" is a free string with no lifecycle.** Default `active`; there is no archive→read-only semantics (archived projects still accept task writes), no UI to archive. | `projects.status`, no enforcement in `TaskController` |
| A12 | **OpenAPI contract drift risk.** The spec exists but nothing validates responses against it in CI; several endpoints (health, export, notifications/read) need manual audit for coverage. | `docs/openapi.yaml`, no CI |

### B. Missing product features (what users will ask for next)

Benchmarked against 2026 checklists for project/ops tools [1][2][3][4][5]:

**Task depth**
- **B1. Attachments/files on tasks and comments** — table stakes; research lists file management tied to tasks as a top-15 must-have [5]. Storage config exists (`config/filesystems.php`) but zero upload code.
- **B2. Subtasks / checklists** — "break work into manageable pieces" is the #1 workflow in every checklist [1][2][3].
- **B3. Tags/labels** — currently only status + priority; no way to mark "backend", "client", "bug".
- **B4. Task dependencies** — finish-to-start blocking is a top-3 differentiator [3][5]; would extend `TaskWorkflow` (blocked-by logic).
- **B5. Time tracking / estimates** — estimates vs actuals, billable hours; the most common paid-tier feature [3][5].
- **B6. Recurring tasks** — explicitly called out as a checklist item [2]; needs the scheduler (D1).
- **B7. Bulk operations** — multi-select move/assign/delete; currently one-at-a-time.
- **B8. Comment edit/delete + @mentions** — mentions are how "notify a teammate" works in every competitor [1]; would route through `AuditService::notify`.
- **B9. Task duplication, templates** — common QoL feature.

**Views and planning**
- **B10. Calendar view** — minimum viable view set in 2026 is *four* views: Kanban, list, calendar, Gantt/timeline [5]. OpsFlow has two.
- **B11. Timeline/Gantt with milestones** — top-2 planning feature in every roundup [2][3][4].
- **B12. Workload/resource view** — "who is overloaded" heatmap; typically paid-tier [3][5].
- **B13. Dashboard customization** — saved filters, choose widgets; dashboards are judged on this [1].

**Collaboration**
- **B14. Real email delivery** — invitations currently return a token for manual sharing; "email delivery is intentionally not configured" (`architecture.md`). Password reset (B15) and due-date reminders depend on this too. One SMTP/Mail provider config + queued mail unlocks three features at once.
- **B15. Password reset + email verification** — basic auth completeness; absent entirely (verified: no routes, no controllers).
- **B16. Invitation UX for non-users** — today the invitee must register with *exactly* the invited email first, then paste a 64-char token; standard flow is a signed link that carries them through signup → accept.
- **B17. @mention autocomplete, inline rich text** for comments/descriptions (currently plain textarea).

**Approvals & governance**
- **B18. Approval escalation/delegation** (pending too long → remind; reviewer on leave → delegate), approval history filters, task-linked requests (A10).
- **B19. Immutable audit trail at DB level** + retention policy; audit exists but is ordinary updatable rows [4].

### C. Missing SaaS platform capabilities

The architecture doc names these itself; external Laravel-SaaS checklists confirm they are the standard next tier [6][7][8][9]:

- **C1. Billing/subscriptions** — `organizations.plan` defaults to `'Pro'` but **nothing reads it**: no limits, no Stripe/Cashier, no invoices. Either implement plan limits (seats/projects/export gated by plan) or delete the column — an inert plan field is misleading.
- **C2. SSO (SAML/OIDC) + SCIM provisioning** — standard enterprise gate [4][8].
- **C2b. 2FA (TOTP)** — called out in multiple SaaS launch checklists [6][8].
- **C3. Outgoing webhooks** — signed HMAC endpoints with retries + SSRF protection, so external systems (Slack, Zapier, CI) can react to `task.status_changed` etc. [6][7].
- **C4. API key management UI** — tokens are mintable via `POST /auth/token` but there is no list/revoke/scope UI; no rate-limit headers on responses.
- **C5. GDPR tooling** — data export (JSON download), account/org deletion with grace period, anonymization [6][7].
- **C6. Platform admin panel** — cross-tenant user/org/subscription view with impersonation (audited) [9].
- **C7. Feature flags** — plan-gate or experiment-gate features without deploys [7].
- **C8. Integration surface** — Slack notifications, Google Calendar sync, GitHub/GitLab issue linking; "native integrations" rank in every top-15 list [5].

### D. Missing engineering & operational practices

- **D1. No scheduler at all** — `routes/console.php` doesn't exist. Needed for: invitation expiry cleanup, notification pruning, audit retention, due-date reminder digests, recurring task creation (B6).
- **D2. No queue jobs** — `app/Jobs` absent; `QUEUE_CONNECTION=database` is configured but nothing dispatches. Mail, exports (large orgs), webhook delivery (C3) should be queued; `retry_after`/failed-job alerts need a worker story [8].
- **D3. No CI** — `.github/` doesn't exist. Minimum: `composer test` + `npm run build` + Playwright on PR; ideally an OpenAPI contract check (A12) and `composer audit`.
- **D4. No observability** — no Sentry/error tracking, no structured logging beyond Laravel defaults, `/api/health` is the only signal; no queue-failure alerting [7][8].
- **D5. Test-coverage edges** — untested: invitation expiry path, dashboard math, activity recording, notification read semantics, rate limiters, auth flows (login/register/logout), project update/delete policies. 12 tests cover the security core well but not the breadth.
- **D6. Performance indexes** — no index on `tasks.due_date`, `tasks.assignee_id`, `comments.task_id` (FK indexes exist via `constrained()` in Laravel… verify), `activity_logs.action`; title search needs `pg_trgm`/fulltext for PostgreSQL.
- **D7. Backup/restore & staging story** — named in README production notes, not implemented.
- **D8. i18n** — hardcoded English strings throughout; `toLocaleDateString` is the only localization hook.
- **D9. PWA/offline + dark mode** — no `prefers-color-scheme` handling, no service worker; both are cheap wins for an ops tool used all day.
- **D10. Idempotency keys on state-changing endpoints** — recommended for any API with retries/queues [4].

---

## 4. Recommended roadmap

### P0 — Make what exists trustworthy (small, high value)
1. **Pagination + cursor or page params on every list endpoint** (A1) — also move dashboard aggregates into SQL (`COUNT`, `SUM`, `GROUP BY date`) instead of loading all rows.
2. **Task deep links** `/tasks/:id` (A2) + comment edit/delete for authors/admins (A7).
3. **Fix invitation expiry display** (A8) and add resend (part of B16).
4. **Search upgrade** (A3): include description, add PostgreSQL full-text/`pg_trgm`, show result counts.
5. **Activity & notifications APIs**: filters + pagination (A4), unread count + delete (A6).
6. **CI** (D3): Pest + `tsc`/Vite build + Playwright smoke on every PR — protects everything else on this list.

### P1 — The feature vertical users will feel
7. **Profile & account settings** (A5): name/email, change password, list & revoke Sanctum tokens, notification preferences.
8. **Password reset + email verification + real mail** (B14, B15) — one mail-provider config unlocks invitations-by-email too.
9. **Attachments on tasks/comments** (B1) — private storage, signed URLs, size/type validation, tenant-prefixed paths.
10. **Tags/labels** (B3) + filter UI; **subtasks** (B2).
11. **Calendar view** (B10) — completes the "Kanban + list + calendar" minimum.
12. **Project archive semantics** (A11): archived ⇒ read-only tasks, visible in lists, restorable.

### P2 — Differentiators
13. Task **dependencies** (B4) and **estimates/time tracking** (B5).
14. **Recurring tasks** (B6) — requires scheduler (D1) first.
15. **Outgoing webhooks** (C3) + **API key management UI** (C4).
16. **@mentions** (B8) wired to `AuditService::notify`.
17. **2FA** (C2b) and **GDPR export/delete** (C5).
18. **Observability** (D4): Sentry + failed-job alerts + real health checks (DB ping).

### P3 — Business & enterprise tier
19. **Billing** (C1) with plan-gated limits — or remove the `plan` column; decision needed.
20. **SSO/SCIM** (C2), **platform admin** (C6), **feature flags** (C7).
21. **Gantt/timeline + workload views** (B11, B12).
22. **Integrations** (C8): Slack, calendar, git providers.

### Cross-cutting
- Audit retention/immutability (B19), i18n (D8), PWA/dark mode (D9), idempotency keys (D10), OpenAPI contract testing (A12).

---

## 5. Research basis

External research (Dec 2026):

1. [10 Key Project Management Software Features for 2026 — The Digital Project Manager](https://thedigitalprojectmanager.com/project-management/common-features-project-management-software/) — planning, subtasks, collaboration, dashboards, integrations.
2. [A Checklist to Buy Project Management Software in 2026 — weDevs](https://wedevs.com/blog/300242/buying-project-management-software-checklist/) — dependencies, recurring tasks, milestones, import.
3. [Project Management Tracker Tools: Which Features Matter Most — ONES](https://ones.com/blog/project-management-tracker-tools-which-features-matter-most/) — work breakdown, schedule logic, automation, administration (SSO/SCIM/audit), evaluation criteria.
4. [28 Best Project Management Software in 2026 — iTechGuides](https://www.itechguides.com/28-best-project-management-software-in-2026-compared-by-team-and-use-case/) — platform feature taxonomy including intake, visibility, administration.
5. [15 Must-Have Project Management Tool Features in 2026 — DailyGenius](https://dailygenius.com/business/best-business-project-management-tools-features-2026/) — the four-view minimum, dependencies, automation, time tracking, integrations, audit trail.
6. [laravel-saas-boilerplate — GitHub](https://github.com/onurkacmaz/laravel-saas-boilerplate) — Laravel 12 reference: 2FA, password reset, billing, outgoing webhooks with SSRF protection, audit redaction, GDPR tooling.
7. [saas-starter-laravel — GitHub](https://github.com/kevinmakwana/saas-starter-laravel) — plan limits, feature flags, webhook idempotency/retry, housekeeping scheduler, observability backlog.
8. [laravel-saas-launch-checklist — GitHub](https://github.com/aruntyagi-laravel/laravel-saas-launch-checklist) — tenancy/billing/queues/security launch checklist (rate limits, 2FA, queued mail, failed-job alerts).
9. [SaaS Subscription Management Platform — GitHub](https://github.com/alotlikar1010/SaaS-Subscription-Management-Platform) — subscription state machine, platform admin dashboard, reporting API.
10. [Security & quality checklist before launching a SaaS — DEV](https://dev.to/mamareza/the-security-and-quality-checklist-i-use-before-launching-a-saas-multi-tenant-isolation-25b2) — tenant isolation in the data layer, append-only audit, idempotency keys, signed webhooks.

In-repo sources: `README.md`, `docs/architecture.md`, `docs/openapi.yaml`, `backend/routes/api.php`, all controllers/models/services, `frontend/src/**`, `backend/tests/**`, `frontend/tests/**`.
