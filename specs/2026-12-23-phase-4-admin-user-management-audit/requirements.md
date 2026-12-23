# Phase 4 Requirements — Admin User Management & Audit Foundation

> **Phase:** 4 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-4-admin-user-management-audit`
> **Constitutional References:** [mission.md](../mission.md) | [tech-stack.md](../tech-stack.md) | [insurance-domain.md](../../insurance-domain.md)
> **Backlog Reference:** [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md)
> **Date:** 2026-12-23

---

## 1. Context & Objective

Phase 4 builds on the Phase 0–3 foundation (monorepo, stateless JWT/RBAC, Branches, Wings, TDS Slabs, dynamic Company Branding, and Insurance Plans) to deliver the **Admin User Management & Audit Foundation** vertical slice—the access governance and auditability prerequisite for Member/Agent Registration (Phase 5), KYC Documents (Phase 6), Collections (Phase 7), Payout Confirm/Undo (Phase 9), and the Management Reporting Suite (Phase 12 `/admin/reports/entries`).

In parallel, Phase 4 executes all **Phase 4 target hardening & architectural foundation items** from [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md) (`H2`, `M5`, `M6`, `L3`, `L9`, `A2`, `A3`) so real MySQL 8 Testcontainers persistence coverage, optimistic locking, standardized `DATETIME(6)` JPA auditing, standard pagination (`PageResponse<T>`), React `ErrorBoundary`/`React.lazy` splitting, and Hibernate-safe entity identity are locked in before Phase 5 introduces the 27-field registration and policy-enrollment workflows.

This vertical slice delivers:
- **Database (`V5__admin_users_audit_and_hardening.sql`):** Structured `audit_logs` table, `user_login.branch_code` FK -> `branch_master(branch_code)` (`ON DELETE RESTRICT`), `@Version` columns on mutable master/financial/user entities, `DATETIME(6)` UTC audit timestamp standardization across Phase 0–2 tables, `CHECK` constraints on `tds_master` and `role_master`, widening `role_master.created_by` to `VARCHAR(30)`, and deterministic branch assignments for seeded dev accounts.
- **Backend API & Foundations:** Reusable transactional `AuditLogService`, standard `PageResponse<T>`, Admin User Management REST API (`/api/admin/users/**`) with self-deactivation and last-active-admin protection, paginated Admin Audit Log API (`/api/admin/audit-logs`), `@EnableJpaAuditing`, `@Version` optimistic locking (`409` on conflict) + `company_info` upsert, Hibernate-safe `equals`/`hashCode`, and Testcontainers MySQL 8 Flyway/JPA/constraint integration tests (`H2`).
- **Frontend UI & Foundations:** Root `ErrorBoundary`, `React.lazy` + `Suspense` portal code splitting, shared `PaginationBar` component, Admin User Directory & Audit Activity console (`/admin/users`), dedicated Create User screen (`/admin/users/create`), and `L9` housekeeping.

---

## 2. In-Scope Deliverables

### 2.1 Database Migration (`backend/src/main/resources/db/migration/V5__admin_users_audit_and_hardening.sql`)
All new and altered tables use `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` and must pass `spring.jpa.hibernate.ddl-auto=validate`:

1. **New Table — `audit_logs`** (Governance, user/access changes, and future daily entry tracking)
   - `audit_id` `BIGINT` **PK** AUTO_INCREMENT
   - `actor_user_id` `BIGINT` NULL **FK** -> `user_login(user_id)` (`ON DELETE SET NULL`) *(nullable to support system/seed events or safe fallback while preserving immutable audit history)*
   - `actor_username` `VARCHAR(30)` NOT NULL *(denormalized username snapshot at time of action)*
   - `action_type` `VARCHAR(50)` NOT NULL *(e.g., `USER_CREATED`, `USER_STATUS_CHANGED`, `USER_ROLES_UPDATED`, `USER_BRANCH_UPDATED`)*
   - `entity_type` `VARCHAR(40)` NOT NULL *(e.g., `USER_LOGIN`)*
   - `entity_id` `VARCHAR(64)` NOT NULL *(target entity primary key as string)*
   - `branch_code` `VARCHAR(10)` NULL **FK** -> `branch_master(branch_code)` (`ON DELETE SET NULL`) *(optional branch context for branch-scoped audit filtering)*
   - `summary` `VARCHAR(255)` NOT NULL *(human-readable description of the change)*
   - `details_json` `JSON` NULL *(structured before/after metadata, e.g., previous vs. new roles, branch, or active flag — never containing raw passwords or recovery answers)*
   - `created_at` `DATETIME(6)` NOT NULL DEFAULT CURRENT_TIMESTAMP(6) *(UTC)*
   - **Indexes:**
     - `idx_audit_logs_created_at (created_at)`
     - `idx_audit_logs_entity (entity_type, entity_id)`
     - `idx_audit_logs_action_created (action_type, created_at)`
     - `idx_audit_logs_actor_created (actor_username, created_at)`
     - `idx_audit_logs_branch_created (branch_code, created_at)`

2. **Alter `user_login`**
   - Add `branch_code VARCHAR(10) NULL` with `CONSTRAINT fk_user_login_branch FOREIGN KEY (branch_code) REFERENCES branch_master (branch_code) ON DELETE RESTRICT` and `INDEX idx_user_login_branch_code (branch_code)`.
   - Add `version BIGINT NOT NULL DEFAULT 0` (`@Version` optimistic locking — `M5`).
   - Standardize `created_at` and `updated_at` from `TIMESTAMP` to `DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)` and `DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)` (`M6`).
   - Deterministic dev seed update: assign `branch_code = 'HO001'` for `admin` and `agent001`, and `branch_code = 'BR001'` for `user001` (only when `branch_code IS NULL` and the target branch exists).

3. **Alter `role_master` (`L3` + alignment)**
   - Widen `created_by` from `VARCHAR(25)` to `VARCHAR(30)` so it aligns with `user_login.username VARCHAR(30)`.
   - Add `CONSTRAINT chk_role_master_role_name CHECK (role_name IN ('ROLE_ADMIN', 'ROLE_AGENT', 'ROLE_USER'))`.

4. **Alter Phase 0–3 Tables for `M5`, `M6`, and `L3`**
   - **`M5` (`@Version` optimistic locking):** Add `version BIGINT NOT NULL DEFAULT 0` to `branch_master`, `wing_master`, `tds_master`, `company_info`, and `plan_master`.
   - **`M6` (`DATETIME(6)` UTC timestamp standardization):** Convert `TIMESTAMP` audit columns on `app_metadata` (`updated_at`), `branch_master` (`created_at`, `updated_at`), `wing_master` (`created_at`, `updated_at`), `tds_master` (`created_at`, `updated_at`), and `company_info` (`updated_at`) to `DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)` (`ON UPDATE CURRENT_TIMESTAMP(6)` for `updated_at`).
   - **`L3` (`tds_master` DB `CHECK` constraints):** Add `CONSTRAINT chk_tds_master_limit CHECK (tds_limit >= 0.00)` and `CONSTRAINT chk_tds_master_percent CHECK (tds_percent >= 0.00 AND tds_percent <= 99.99)`.

### 2.2 Backend Admin User Management & Audit API (`backend/`)
All `/api/admin/**` endpoints remain strictly restricted to `ROLE_ADMIN` via both `SecurityConfig` and `@PreAuthorize("hasRole('ADMIN')")`.

1. **Standard Pagination Contract (`A2` — `PageResponse<T>`):**
   - Generic Java 21 record `PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages, boolean first, boolean last)` with helper factory `PageResponse.from(Page<T>)`.
   - Query pagination parameters `page` (default `0`, clamped `>= 0`) and `size` (default `20`, clamped `1`–`100`).

2. **Admin User Management API (`/api/admin/users`, `ROLE_ADMIN`):**
   - `GET /api/admin/users` -> `200 OK` `PageResponse<AdminUserResponse>` ordered deterministically (`userId ASC`), supporting optional filters:
     - `search` (matches `username` or `regNumber`, trimmed, max 60 chars, `%`/`_`/`\` wildcards escaped),
     - `role` (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`),
     - `branchCode` (normalized uppercase),
     - `active` (`true` / `false`),
     - `page`, `size`.
   - `GET /api/admin/users/{id}` -> `200 OK` `AdminUserResponse` or `404 Not Found`.
   - `POST /api/admin/users` -> Request `AdminUserCreateRequest` (trimmed compact constructor):
     - `username` (`@NotBlank`, 3–30 chars, `^[A-Za-z0-9._-]+$`),
     - `password` (`@NotBlank`, 8–72 chars),
     - `branchCode` (optional; if non-blank, normalized uppercase and verified against `branch_master`, else `404`),
     - `roles` (`@NotEmpty`, each element in `ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`),
     - `questId` (`@NotBlank`, verified against `security_question`, else `404`),
     - `securityAnswer` (`@NotBlank`, 2–200 chars; normalized lowercase + BCrypt-hashed via `AuthService.normalizeSecurityAnswer`),
     - `active` (optional `Boolean`, defaults to `true`).
     - Rejects duplicate `username` with `409 Conflict`. Persists `UserLogin`, `RoleMaster` entries (with `assignDate = LocalDate.now()`, `createdBy = actorUsername`), and writes a `USER_CREATED` `audit_logs` record inside one `@Transactional` boundary. Returns `201 Created` `AdminUserResponse`.
   - `PATCH /api/admin/users/{id}/status` -> Request `AdminUserStatusUpdateRequest` (`@NotNull Boolean active`, optional `Long version`):
     - Rejects missing user (`404`).
     - **Self-Deactivation Guard:** Rejects deactivating the currently authenticated admin's own account (`409 Conflict`).
     - **Last-Active-Admin Guard:** Rejects deactivating the last active `ROLE_ADMIN` user (`409 Conflict`).
     - Updates `active` inside `@Transactional`, writes a `USER_STATUS_CHANGED` `audit_logs` record with `{ previousActive, newActive }` in `detailsJson`, and returns `200 OK` `AdminUserResponse`.
     - Deactivated users are immediately blocked on `POST /api/auth/login` and on any authenticated request via `JwtAuthenticationFilter` (`401 Unauthorized`).
   - `PUT /api/admin/users/{id}/roles` -> Request `AdminUserRolesUpdateRequest` (`@NotEmpty Set<String> roles` allowlisted to `ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`, optional `Long version`):
     - Rejects missing user (`404`) and unknown/empty roles (`400`).
     - **Self-Admin-Removal Guard:** Rejects removing `ROLE_ADMIN` from the currently authenticated admin's own account (`409 Conflict`).
     - **Last-Active-Admin Guard:** Rejects removing `ROLE_ADMIN` from an active user if doing so leaves zero active `ROLE_ADMIN` accounts (`409 Conflict`).
     - Synchronizes `role_master` rows (removing unassigned roles, adding new roles with `assignDate` and `createdBy = actorUsername`) inside `@Transactional`, writes a `USER_ROLES_UPDATED` `audit_logs` record with `{ previousRoles, newRoles }` in `detailsJson`, and returns `200 OK` `AdminUserResponse`.
   - `PUT /api/admin/users/{id}/branch` -> Request `AdminUserBranchUpdateRequest` (`String branchCode` nullable/blank to unassign, optional `Long version`):
     - Validates user exists (`404`) and target `branchCode` exists when non-blank (`404`).
     - Updates `branch` inside `@Transactional`, writes a `USER_BRANCH_UPDATED` `audit_logs` record with `{ previousBranchCode, newBranchCode }` in `detailsJson`, and returns `200 OK` `AdminUserResponse`.
   - **DTO Contract (`AdminUserResponse`):** `userId`, `username`, `regNumber`, `branchCode`, `branchName`, `roles` (sorted list), `primaryRole`, `active`, `version`, `createdAt`, `updatedAt`. Never exposes `passwordHash` or `answerHash`.

3. **Admin Audit Log API (`/api/admin/audit-logs`, `ROLE_ADMIN`):**
   - `GET /api/admin/audit-logs` -> `200 OK` `PageResponse<AuditLogResponse>` ordered by `createdAt DESC, auditId DESC`, supporting optional filters:
     - `actionType`, `entityType`, `actorUsername`, `branchCode`, `search` (escaped LIKE on `summary`, `entityId`, `actorUsername`), `fromDate` (`LocalDate`), `toDate` (`LocalDate`), `page`, `size`.
   - `AuditLogService`: reusable `@Transactional` service (`recordEvent(...)`) serializing structured `detailsJson` safely via Jackson `ObjectMapper` and explicitly forbidding secret fields.

4. **Branch Deletion Referential Guard (`BranchService`):**
   - Update `BranchService.deleteBranch(String branchCode)` to also reject deletion with `409 Conflict` if `userLoginRepository.existsByBranchBranchCode(normalizedCode)` is true.

### 2.3 Phase 4 Deep Review Backlog Hardening (Folded into Phase 4)
All items targeted for **Phase 4** in [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md) are in scope:

- **`H2` — Real MySQL 8 Persistence, Flyway & Constraint Integration Tests:**
  - Add `org.testcontainers:mysql`, `org.testcontainers:junit-jupiter`, and `org.springframework.boot:spring-boot-testcontainers` (`test` scope) to `backend/pom.xml`.
  - Add a MySQL 8 Testcontainers integration test suite annotated with `@Testcontainers(disabledWithoutDocker = true)` verifying full Flyway `V1`–`V5` execution, Hibernate `ddl-auto=validate`, `ON DELETE RESTRICT` FK enforcement, DB `CHECK` constraints (`plan_master`, `tds_master`, `role_master`), `@Version` optimistic locking conflict, `audit_logs` persistence/querying, and `@Transactional` rollback behavior.
- **`M5` — `@Version` Optimistic Locking & `company_info` Upsert:**
  - Add `@Version` (`Long version`) to `UserLogin`, `BranchMaster`, `WingMaster`, `TdsMaster`, `PlanMaster`, and `CompanyInfo` (exposing `version` in responses where appropriate and checking optimistic conflicts).
  - Add `ObjectOptimisticLockingFailureException` / `OptimisticLockException` handler in `GlobalExceptionHandler` returning `409 Conflict` (`application/problem+json`).
  - Update `CompanyInfoService.updateCompanyInfo` to upsert singleton row `company_id = 1` if absent (implementing `Persistable<Short>` on `CompanyInfo` so initial insert issues `INSERT`).
- **`M6` — Standardized `DATETIME(6)` UTC Timestamps & Single JPA Auditing Strategy:**
  - Introduce dedicated `JpaAuditingConfig` (`@Configuration` + `@EnableJpaAuditing`) isolated from `@SpringBootApplication` so `@WebMvcTest` slices remain lightweight.
  - Standardize `createdAt`/`updatedAt` across `UserLogin`, `BranchMaster`, `WingMaster`, `TdsMaster`, `PlanMaster`, `CompanyInfo`, and `AuditLog` using JPA auditing (`@EntityListeners(AuditingEntityListener.class)`, `@CreatedDate`, `@LastModifiedDate`) backed by MySQL `DATETIME(6)`.
- **`L3` — DB-Level `CHECK` Constraints:**
  - Add `tds_master` and `role_master` `CHECK` constraints in `V5__admin_users_audit_and_hardening.sql`.
- **`L9` — Cleanup & Documentation Hygiene:**
  - Remove unused `AppMetadataRepository` (and unused `AppMetadata` entity if unreferenced; retain `RoleMasterRepository` which is now actively wired into `AdminUserService`).
  - Update `frontend/index.html` `<title>` from `"Insurance Domain Portal — System Status"` to `"Insurance Domain & MLM Portal"`.
  - Check off verified checklist items in Phase 0, Phase 1, and Phase 2 `validation.md` files (reflecting their completed status).
  - Document Phase 2–4 dev seeds and endpoints/routes in `README.md`.
- **`A2` — Standard Pagination, React `ErrorBoundary`, and `React.lazy` Portal Splitting:**
  - Backend `PageResponse<T>` + Frontend `PaginationBar` component.
  - React `ErrorBoundary` wrapping route rendering with user-friendly fallback and reload/home recovery actions.
  - `React.lazy` + `Suspense` route-level lazy loading for Admin, Agent, and User portal pages in `AppRouter.jsx`.
- **`A3` — Hibernate-Safe `equals`/`hashCode` & Actor Audit Foundation:**
  - Standardize Hibernate-safe `equals`/`hashCode` across JPA entities—especially `RoleMaster` (held in `Set<RoleMaster>` on `UserLogin`) and `UserLogin`, `BranchMaster`, `WingMaster`, `TdsMaster`, `PlanMaster`, `CompanyInfo`, `SecurityQuestion`, `AuditLog`—using proxy-safe class comparison (`Hibernate.getClass(...)` / `HibernateProxy`) and consistent non-null ID equality (returning `getClass().hashCode()` for transient-safe hashing where IDs are DB-generated).
  - Establish persistent actor audit trails via `audit_logs` (`actor_user_id`, `actor_username`).

### 2.4 Frontend Admin User Management & Audit UI (`frontend/`)
- **API Module (`frontend/src/api/adminUserApi.js`):** `listAdminUsers`, `getAdminUser`, `createAdminUser`, `updateAdminUserStatus`, `updateAdminUserRoles`, `updateAdminUserBranch`, `listAuditLogs`.
- **Shared Components:**
  - `frontend/src/components/ErrorBoundary.jsx`
  - `frontend/src/components/ui/PaginationBar.jsx`
- **Navigation & Routing (`AdminLayout.jsx`, `AppRouter.jsx`, `AdminDashboardPage.jsx`):**
  - Move **Users & Rights** out of `ADMIN_UPCOMING_SECTIONS` in `AdminLayout.jsx` into an active **Governance & Access** nav section with **Users & Rights** (`/admin/users`) and **Create User** (`/admin/users/create`).
  - Register `<Route path="users" element={<AdminUsersPage />} />` and `<Route path="users/create" element={<AdminCreateUserPage />} />` inside the `ROLE_ADMIN` `ProtectedRoute` in `AppRouter.jsx` (lazy-loaded via `React.lazy`).
  - Add a **Users & Rights** quick-link card on `AdminDashboardPage.jsx`.
- **Admin Users Directory & Audit Activity Page (`frontend/src/pages/admin/AdminUsersPage.jsx`):**
  - Tabbed workspace: **User Directory** (default) and **Audit Activity**.
  - **User Directory Tab:**
    - Header CTA button **Create User** linking to `/admin/users/create`.
    - Filter toolbar: search input (`appliedSearch`), Role filter (`All`, `ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`), Branch filter (loaded once on mount), and Status filter (`All`, `Active`, `Inactive`), protected by `AbortController`.
    - Responsive table displaying `username` (with `You` indicator for signed-in admin), `branch` (`branchCode` / `branchName` or `Unassigned`), `roles` pills, `status` pill (`Active` / `Inactive`), `createdAt`, and row actions:
      - **Activate / Deactivate** button opening accessible `ConfirmModal` (disabled for the currently signed-in admin with explanatory title/hint).
      - **Edit Roles & Branch** panel/modal allowing checkbox selection of roles (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`) and branch selector (`PUT /roles` and/or `PUT /branch`), displaying server `409 Conflict` / `fieldErrors` cleanly via `AlertBanner`.
    - Bottom `PaginationBar` controlling `page` and `size`.
  - **Audit Activity Tab:**
    - Filter toolbar: search input (`appliedSearch`), Action Type filter (`All`, `USER_CREATED`, `USER_STATUS_CHANGED`, `USER_ROLES_UPDATED`, `USER_BRANCH_UPDATED`), Branch filter, and Date Range (`fromDate` / `toDate`), protected by `AbortController`.
    - Paginated read-only table displaying UTC/local timestamp, `actorUsername`, `actionType` badge, `entityType` / `entityId`, `branchCode`, and `summary`, with `PaginationBar`.
- **Admin Create User Page (`frontend/src/pages/admin/AdminCreateUserPage.jsx` — `/admin/users/create`):**
  - Dedicated screen matching `insurance-domain.md` Section 8.2, built with `FormField` and `AlertBanner`.
  - Fields: `username`, `password`, `confirmPassword`, `branchCode` (optional dropdown loaded from `/api/admin/branches`), `roles` (checkbox group for `ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`, at least 1 required), `questId` (loaded from `GET /api/auth/security-questions`), `securityAnswer`, and `active` status checkbox (default `true`).
  - Dual-layer client-side validation + server `fieldErrors` / `409 Conflict` display, `if (saving) return;` re-entrancy guard, Cancel/Back link to `/admin/users`, and post-create redirect to `/admin/users` carrying a success notice.

---

## 3. Architectural Decisions (Locked for Phase 4)

| # | Decision Area | Agreed Choice | Rationale |
| :---: | :--- | :--- | :--- |
| **D1** | User-to-Branch Mapping & Admin Safety Guards | **Add nullable `branch_code` FK -> `branch_master(branch_code)` (`ON DELETE RESTRICT`) on `user_login`; enforce self-deactivation, self-admin-removal, and last-active-admin guards (`409 Conflict`); support `PUT /api/admin/users/{id}/branch` alongside `status` and `roles`** | Supports branch-mapped operators/agents cleanly without over-engineering multi-branch join tables, protects referential integrity on branch deletion, and guarantees an admin can never lock out the portal. |
| **D2** | `audit_logs` Schema & Write Coverage | **Structured `audit_logs` table (`actor_user_id`, `actor_username`, `action_type`, `entity_type`, `entity_id`, `branch_code`, `summary`, `details_json`, `DATETIME(6)` UTC) written via reusable `@Transactional` `AuditLogService` for all Phase 4 user/role/status/branch mutations, exposed via paginated `GET /api/admin/audit-logs`** | Establishes an extensible, queryable audit trail ready for Phase 5 Registrations, Phase 9 Payout Confirm/Undo, and Phase 12 `/admin/reports/entries` without bloating Phase 4 by retrofitting every prior service. |
| **D3** | Phase 4 Deep Review Backlog Integration | **Fold all Phase 4 target backlog items (`H2`, `M5`, `M6`, `L3`, `L9`, `A2`, `A3`) into `plan.md`** | Mirrors Phase 3's disciplined debt paydown—locking in Testcontainers MySQL 8 integration coverage, optimistic locking, unified JPA auditing, pagination, `ErrorBoundary`/`React.lazy`, and safe JPA equality before Phase 5's complex registration graph. |
| **D4** | Frontend UX Route Structure | **Dedicated `/admin/users` directory (with User Directory & Audit Activity tabs) + dedicated `/admin/users/create` route** | Matches `insurance-domain.md` Section 8.2 (`/admin/users/create`) directly while keeping the paginated directory, role/branch editor, and audit viewer clean and uncluttered. |
| **D5** | Testcontainers & Merge Verification Strategy | **All 4 Roadmap Global DoD gates + Testcontainers MySQL 8 integration suite inside `mvnw test` with `@Testcontainers(disabledWithoutDocker = true)`** | Executes real MySQL 8 Flyway/Hibernate/constraint/transaction verification automatically whenever Docker is available (local dev & CI) while keeping Docker-less runs non-blocking for unit/MockMvc suites. |
| **D6** | JPA Auditing Isolation | **Place `@EnableJpaAuditing` on dedicated `JpaAuditingConfig` rather than `@SpringBootApplication`** | Prevents `@WebMvcTest` controller slices (which exclude JPA auto-configuration) from failing on startup due to missing `jpaMappingContext`. |

---

## 4. Explicit Out-of-Scope (Deferred to Later Phases)

- **Member/Agent 27-field Registration, Nominees, auto-generated IBO codes, Policy Enrollment, and Installment Schedules** — scheduled for Phase 5.
- **Retrofitting `AuditLogService` writes onto existing Phase 1–3 master-data services (`BranchService`, `WingService`, `TdsService`, `PlanService`, `CompanyInfoService`)** — deferred so Phase 4 stays cleanly focused; Phase 5+ workflows will adopt `AuditLogService` directly.
- **Admin password reset of another user's password & JWT `token_version` revocation (`H4`)** — self-service password change/recovery already exist from Phase 1; token invalidation (`H4`), auth rate limiting (`H3`), multi-tab sync (`H11`), and profile-separated dev seeds (`C1`) remain scheduled for Phase 14 / pre-staging hardening.
- **Full `/admin/reports/entries` management report with Excel/PDF exports** — scheduled for Phase 12 (will query `audit_logs` established in Phase 4).

---

## 5. Constitutional Alignment Checklist

- **Rule 1 (Strict Financial Precision & Auditability):** Every user creation, role modification, branch reassignment, and account activation/deactivation executes atomically inside `@Transactional` alongside its persistent `audit_logs` entry; existing `BigDecimal`/`DECIMAL` fields gain DB `CHECK` constraints (`tds_master`) and `@Version` optimistic locking with zero floating-point drift.
- **Rule 2 (Data-Driven Business Rules):** Role allowlists are enforced consistently at both API and DB (`chk_role_master_role_name`), branch associations reference live `branch_master` rows, and security questions load dynamically from `security_question`.
- **Rule 3 (Admin-Initiated Onboarding, Strict KYC & RBAC):** No public user signup is added; all `/api/admin/users/**` and `/api/admin/audit-logs/**` endpoints enforce `ROLE_ADMIN` via Spring Security + `@PreAuthorize("hasRole('ADMIN')")` + frontend `ProtectedRoute`; deactivated accounts are immediately blocked at `/api/auth/login` and on existing JWT requests; dual client + `@Valid` server validation applies to every form.
