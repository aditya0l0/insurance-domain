# Phase 4 Validation & Merge Criteria — Admin User Management & Audit Foundation

> **Phase:** 4 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-4-admin-user-management-audit`
> **Requirements:** [requirements.md](./requirements.md)
> **Plan:** [plan.md](./plan.md)
> **Backlog Reference:** [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md)

---

## 1. Merge Readiness Overview

Per the **Global Definition of Done** in [roadmap.md](../roadmap.md#L7-L13), `feat/phase-4-admin-user-management-audit` may only be merged into `main` when **all 4 mandatory gates** (including the real MySQL 8 Testcontainers persistence suite) plus the Backlog, Security & Constitutional Hygiene checks below pass with zero failures.

---

## 2. Gate 1 — Flyway Migration & Schema Validation Gate

**Objective:** Confirm `V1__init.sql` through `V5__admin_users_audit_and_hardening.sql` apply cleanly from scratch on a brand-new MySQL 8.x instance and pass Hibernate `spring.jpa.hibernate.ddl-auto=validate`.

### Verification Steps (PowerShell)
```powershell
# 1. Start from a clean MySQL volume
docker compose down -v
docker compose up -d mysql

# 2. Confirm healthy container
docker compose ps

# 3. Boot Spring Boot against fresh MySQL
cd backend
.\mvnw.cmd spring-boot:run
```

### Pass Criteria
- [ ] `docker compose ps` shows `mysql` in `healthy` state on port `3306`.
- [ ] Spring Boot startup logs confirm Flyway applied `V1`, `V2`, `V3`, `V4`, and `V5__admin_users_audit_and_hardening.sql` cleanly with zero errors.
- [ ] Hibernate starts cleanly with `spring.jpa.hibernate.ddl-auto=validate` validating all entities including `AuditLog`, `UserLogin`, `RoleMaster`, `BranchMaster`, `WingMaster`, `TdsMaster`, `PlanMaster`, and `CompanyInfo`.
- [ ] Database inspection confirms:
  - `audit_logs` uses `InnoDB` engine and `utf8mb4` collation, with `DATETIME(6)` UTC `created_at`, nullable `details_json JSON`, FKs to `user_login` (`ON DELETE SET NULL`) and `branch_master` (`ON DELETE SET NULL`), and all 5 query indexes.
  - `user_login` defines nullable `branch_code VARCHAR(10)` FK -> `branch_master(branch_code)` (`ON DELETE RESTRICT`), `version BIGINT NOT NULL DEFAULT 0`, `DATETIME(6)` `created_at`/`updated_at`, and deterministic dev branch assignments (`admin`/`agent001` -> `HO001`, `user001` -> `BR001`).
  - `branch_master`, `wing_master`, `tds_master`, `company_info`, and `plan_master` define `version BIGINT NOT NULL DEFAULT 0` (`M5`) and `DATETIME(6)` audit timestamps (`M6`).
  - `tds_master` defines `chk_tds_master_limit` (`tds_limit >= 0.00`) and `chk_tds_master_percent` (`0.00..99.99`), and `role_master` defines `created_by VARCHAR(30)` + `chk_role_master_role_name` (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`) (`L3`).

---

## 3. Gate 2 — Backend Automated Test Gate (Unit, `MockMvc` & Testcontainers MySQL 8)

**Objective:** Confirm all JUnit 5 unit tests, `MockMvc` RBAC/validation/conflict contract tests, and real MySQL 8 Testcontainers Flyway/JPA/constraint integration tests pass cleanly.

### Verification Steps
```powershell
cd backend
.\mvnw.cmd test
```

### Pass Criteria
- [ ] Exit code `0` with all Phase 0, Phase 1, Phase 2, Phase 3, and Phase 4 tests passing.
- [ ] **Service Unit Tests (`AdminUserServiceTest`, `AuditLogServiceTest`, updated `BranchServiceTest`, `CompanyInfoServiceTest`):**
  - `AdminUserServiceTest`: creating a user hashes password & normalized security answer with BCrypt, saves `RoleMaster` entries, and writes a `USER_CREATED` audit event; duplicate username throws `ResourceConflictException` (`409`); unknown branch/security question throws `ResourceNotFoundException` (`404`).
  - Status toggle writes `USER_STATUS_CHANGED` audit event; self-deactivation and last-active-admin deactivation throw `ResourceConflictException` (`409`).
  - Role update synchronizes `role_master` rows and writes `USER_ROLES_UPDATED` audit event; self-`ROLE_ADMIN`-removal and last-active-admin role removal throw `ResourceConflictException` (`409`).
  - Branch update validates target branch (or allows unassigning to `null`) and writes `USER_BRANCH_UPDATED` audit event; optimistic `version` mismatch throws `ResourceConflictException` (`409`).
  - `BranchServiceTest`: rejects deleting a branch when `userLoginRepository.existsByBranchBranchCode(...)` is true (`409`).
  - `CompanyInfoServiceTest`: verifies `PUT /api/admin/company` upserts singleton row `1` when absent (`M5`).
- [ ] **MockMvc REST, Error Handling & RBAC Contract Tests (`AdminUserAndAuditControllerTest`):**
  - All `/api/admin/users/**` (`GET`, `POST`, `PATCH /status`, `PUT /roles`, `PUT /branch`) and `/api/admin/audit-logs` endpoints:
    - Unauthenticated -> `401 Unauthorized` (`application/problem+json`).
    - `ROLE_AGENT` / `ROLE_USER` -> `403 Forbidden` (`application/problem+json`).
    - `ROLE_ADMIN` -> `200 OK` / `201 Created` returning `PageResponse<T>` or `AdminUserResponse`.
  - `AdminUserResponse` never leaks `passwordHash` or `answerHash`.
  - Bean Validation failures return `400 Bad Request` RFC-7807 `ProblemDetail` with `fieldErrors`.
  - `ObjectOptimisticLockingFailureException` returns `409 Conflict` (`application/problem+json`).
- [ ] **Real MySQL 8 Testcontainers Integration Suite (`MysqlPersistenceIntegrationTest`, `H2`):**
  - Runs automatically inside `.\mvnw.cmd test` when Docker is available (and skips cleanly via `@Testcontainers(disabledWithoutDocker = true)` only in Docker-less environments; **must execute and pass — not skip — before merge**).
  - Verifies Flyway `V1`–`V5` + Hibernate `ddl-auto=validate` on real MySQL 8.
  - Verifies `ON DELETE RESTRICT` FKs, `CHECK` constraints (`tds_master`, `role_master`, `plan_master`), `@Version` optimistic locking failure (`M5`), `DATETIME(6)` JPA auditing (`M6`), `AuditLog` persistence + paginated filtering, and `@Transactional` rollback atomicity.
  - Verifies end-to-end deactivation enforcement: admin creates user -> user authenticates (`200`) -> admin deactivates user -> deactivated user is blocked at `POST /api/auth/login` (`401`) and previously issued JWT is rejected (`401`).
- [ ] Zero JPA `@Entity` classes returned directly from controllers.

---

## 4. Gate 3 — Frontend Test, Lint & Build Gate

**Objective:** Confirm the React 18 (JavaScript) + Vite + Tailwind CSS SPA passes ESLint, non-watch Vitest + React Testing Library tests, and production build cleanly (including lazy-loaded chunks).

### Verification Steps
```powershell
cd frontend
npm ci
npm run lint
npm test
npm run build
```

### Pass Criteria
- [ ] `npm run lint` exits `0` with zero errors.
- [ ] `npm test` runs non-interactively (`vitest run`) and exits `0`, verifying:
  - All Phase 0–3 test suites remain green.
  - `ErrorBoundary.test.jsx`: intercepts thrown render errors and exposes recovery controls.
  - `PaginationBar.test.jsx`: renders range/page indicators, disables boundary controls, and invokes page/size callbacks.
  - `AdminUsersPage.test.jsx`: renders paginated users, filters by search/role/branch/status, blocks self-deactivation, activates/deactivates via `ConfirmModal`, updates roles & branch, displays `409 Conflict` / server errors, and loads paginated **Audit Activity** logs.
  - `AdminCreateUserPage.test.jsx`: loads branches & security questions, enforces client-side validation (username, password length & confirmation match, >= 1 role, security question/answer), handles `409` duplicate username / `fieldErrors`, and redirects on success.
- [ ] `npm run build` succeeds cleanly, outputs `frontend/dist/index.html` plus lazy-loaded JS chunks (`React.lazy` splitting verified in Vite build output), with zero broken imports.
- [ ] `frontend/index.html` `<title>` is updated to `"Insurance Domain & MLM Portal"` (`L9`).
- [ ] Frontend codebase remains plain JavaScript (`.js`/`.jsx`) with zero TypeScript files (`.ts`/`.tsx`).

---

## 5. Gate 4 — End-to-End Docker MySQL, API & Multi-Role Browser Smoke Gate

**Objective:** Verify Admin User Management, branch/role mapping, account deactivation login blocking, audit trail capture, and RBAC isolation end-to-end across Docker MySQL, Spring Boot (`:8080`), and React Vite (`:5173`).

### Verification Steps (API + Browser)
With Docker MySQL running, Spring Boot running on `:8080`, and Vite running on `:5173`:

1. **API Smoke Checks (`curl` / `Invoke-RestMethod`):**
   - `GET http://localhost:8080/api/admin/users` and `/api/admin/audit-logs`:
     - Unauthenticated -> `401 Unauthorized`;
     - With `agent001` or `user001` JWT -> `403 Forbidden`;
     - With `admin` JWT -> `200 OK` paginated `PageResponse`.
   - As `admin`:
     - `POST /api/admin/users` creating `operator01` (`branchCode: "BR001"`, `roles: ["ROLE_AGENT"]`, `questId: "Q002"`) -> `201 Created`.
     - `POST /api/auth/login` as `operator01` -> `200 OK` (save JWT).
     - `PUT /api/admin/users/{id}/branch` updating branch to `"HO001"` -> `200 OK`.
     - `PUT /api/admin/users/{id}/roles` updating roles to `["ROLE_AGENT", "ROLE_USER"]` -> `200 OK`.
     - `PATCH /api/admin/users/{id}/status` with `{ "active": false }` -> `200 OK`.
     - Verify `POST /api/auth/login` as `operator01` -> `401 Unauthorized` (`Account is deactivated...`).
     - Verify `GET /api/auth/me` with `operator01`'s previously issued JWT -> `401 Unauthorized`.
     - Verify `PATCH /api/admin/users/{adminId}/status` with `{ "active": false }` (self-deactivation) -> `409 Conflict`.
     - Verify `GET /api/admin/audit-logs?search=operator01` -> `200 OK` containing `USER_CREATED`, `USER_BRANCH_UPDATED`, `USER_ROLES_UPDATED`, and `USER_STATUS_CHANGED` events attributed to `admin`.
2. **Browser UI Walkthrough (`http://localhost:5173`):**
   - Confirm document `<title>` displays `Insurance Domain & MLM Portal`.
   - Sign in as `admin`:
     - Confirm Admin sidebar displays **Users & Rights** (`/admin/users`) and **Create User** (`/admin/users/create`) as active links under **Governance & Access**.
     - Navigate to `/admin/users`: verify seeded accounts (`admin`, `agent001`, `user001`) render with branch assignments, role pills, active badges, and pagination bar; verify self-deactivate action for `admin` is disabled.
     - Open `/admin/users/create`, create a new user, verify redirect & success notice on `/admin/users`, edit its roles & branch, deactivate it via the fixed-overlay `ConfirmModal`, and inspect the resulting entries in the **Audit Activity** tab.
   - Sign out and attempt to log in as the deactivated user on `/login`: confirm authentication is rejected with a clear alert and password field is cleared.
   - Sign in as `agent001` and `user001`: confirm direct navigation to `/admin/users` and `/admin/users/create` renders `/unauthorized` (`403 Access Denied`).

### Pass Criteria
- [ ] All API smoke checks return expected HTTP status codes, `PageResponse<T>` envelopes, and RFC-7807 `ProblemDetail` payloads on errors.
- [ ] Deactivated users are completely blocked at `/api/auth/login` and on existing JWTs, and self-deactivation / last-active-admin removal is blocked with `409 Conflict`.
- [ ] `/admin/users` (User Directory + Audit Activity) and `/admin/users/create` complete all flows cleanly with zero browser console or CORS errors.
- [ ] Non-admin roles cannot access `/admin/users`, `/admin/users/create`, `/api/admin/users/**`, or `/api/admin/audit-logs/**`.

---

## 6. Backlog, Security & Constitutional Hygiene Checklist

- [ ] Every user/role/branch/status mutation executes atomically inside `@Transactional` alongside its `audit_logs` entry, and `audit_logs.details_json` never stores raw passwords, password hashes, or recovery answers (`specs/mission.md` Rule 1).
- [ ] Role allowlists, branch associations, and security questions are validated against database master tables / DB `CHECK` constraints (`specs/mission.md` Rule 2).
- [ ] Every `/api/admin/users/**` and `/api/admin/audit-logs/**` endpoint enforces `ROLE_ADMIN` via both `SecurityConfig` and `@PreAuthorize("hasRole('ADMIN')")`, and no public user registration endpoint is exposed (`specs/mission.md` Rule 3).
- [ ] All Phase 4 target backlog items (`H2`, `M5`, `M6`, `L3`, `L9`, `A2`, `A3`) are implemented, verified (including Testcontainers MySQL 8 execution), and checked off in [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md).
- [ ] Phase 0–2 `validation.md` verified checkboxes (`L9`), [specs/roadmap.md](../roadmap.md) Phase 4 status, and [README.md](../../README.md) Phase 2–4 seed/endpoint/route docs are updated.
- [ ] `git status` contains only intended Phase 4 files (no `target/`, `node_modules/`, `dist/`, `.env`, or scratch files tracked) on branch `feat/phase-4-admin-user-management-audit`.
