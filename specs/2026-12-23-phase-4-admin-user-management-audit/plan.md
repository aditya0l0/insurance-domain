# Phase 4 Implementation Plan — Admin User Management & Audit Foundation

> **Phase:** 4 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-4-admin-user-management-audit`
> **Requirements:** [requirements.md](./requirements.md)
> **Validation:** [validation.md](./validation.md)
> **Backlog Reference:** [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md)

---

## Task Group 1 — Flyway `V5` Migration, JPA Auditing (`M6`), Optimistic Locking (`M5`), `CHECK` Constraints (`L3`) & Safe Entity Identity (`A3`)

**Goal:** Deliver `V5__admin_users_audit_and_hardening.sql` and upgrade existing JPA entities/configuration for `DATETIME(6)` UTC auditing, `@Version` optimistic locking, `company_info` upsert, Hibernate-safe `equals`/`hashCode`, and `L9` unused-repository cleanup.

1.1. Create `backend/src/main/resources/db/migration/V5__admin_users_audit_and_hardening.sql`:
   - Create `audit_logs` (`audit_id` BIGINT PK AUTO_INCREMENT, `actor_user_id` BIGINT NULL FK -> `user_login(user_id)` `ON DELETE SET NULL`, `actor_username` `VARCHAR(30)` NOT NULL, `action_type` `VARCHAR(50)` NOT NULL, `entity_type` `VARCHAR(40)` NOT NULL, `entity_id` `VARCHAR(64)` NOT NULL, `branch_code` `VARCHAR(10)` NULL FK -> `branch_master(branch_code)` `ON DELETE SET NULL`, `summary` `VARCHAR(255)` NOT NULL, `details_json` `JSON` NULL, `created_at` `DATETIME(6)` NOT NULL DEFAULT `CURRENT_TIMESTAMP(6)`) with indexes (`idx_audit_logs_created_at`, `idx_audit_logs_entity`, `idx_audit_logs_action_created`, `idx_audit_logs_actor_created`, `idx_audit_logs_branch_created`).
   - Alter `user_login`: add `branch_code VARCHAR(10) NULL` + FK `fk_user_login_branch` -> `branch_master(branch_code)` (`ON DELETE RESTRICT`) + `idx_user_login_branch_code`; add `version BIGINT NOT NULL DEFAULT 0`; convert `created_at` and `updated_at` to `DATETIME(6)`.
   - Seed deterministic branch assignments for local dev accounts (`admin` -> `HO001`, `agent001` -> `HO001`, `user001` -> `BR001`) guarded by `branch_code IS NULL` and `EXISTS` checks.
   - Alter `role_master`: widen `created_by` to `VARCHAR(30)` and add `CONSTRAINT chk_role_master_role_name CHECK (role_name IN ('ROLE_ADMIN', 'ROLE_AGENT', 'ROLE_USER'))` (`L3`).
   - Alter `tds_master`: add `CONSTRAINT chk_tds_master_limit CHECK (tds_limit >= 0.00)` and `CONSTRAINT chk_tds_master_percent CHECK (tds_percent >= 0.00 AND tds_percent <= 99.99)` (`L3`).
   - Alter `branch_master`, `wing_master`, `tds_master`, `company_info`, `plan_master`: add `version BIGINT NOT NULL DEFAULT 0` (`M5`).
   - Convert `TIMESTAMP` audit columns to `DATETIME(6)` on `app_metadata`, `branch_master`, `wing_master`, `tds_master`, and `company_info` (`M6`).
1.2. Configure unified JPA auditing (`M6`):
   - Create `com.reallife.insurance.config.JpaAuditingConfig` annotated with `@Configuration` and `@EnableJpaAuditing` (kept separate from `InsuranceDomainApplication` so `@WebMvcTest` slices do not fail).
   - Update `UserLogin`, `BranchMaster`, `WingMaster`, `TdsMaster`, `PlanMaster`, and `CompanyInfo` to use `@EntityListeners(AuditingEntityListener.class)` with `@CreatedDate` / `@LastModifiedDate` (replacing manual `@PrePersist`/`@PreUpdate` timestamp boilerplate and `insertable=false, updatable=false` drift on `UserLogin`).
1.3. Add `@Version` optimistic locking (`M5`) and `company_info` upsert:
   - Add `@Version @Column(name = "version", nullable = false) private Long version;` to `UserLogin`, `BranchMaster`, `WingMaster`, `TdsMaster`, `PlanMaster`, and `CompanyInfo`.
   - Update `GlobalExceptionHandler` to handle `ObjectOptimisticLockingFailureException` and `jakarta.persistence.OptimisticLockException` with `409 Conflict` (`application/problem+json`).
   - Update `CompanyInfo` (implementing `Persistable<Short>`) and `CompanyInfoService.updateCompanyInfo` so `PUT /api/admin/company` cleanly upserts singleton row `company_id = 1` if missing instead of returning `404`.
1.4. Standardize Hibernate-safe `equals`/`hashCode` (`A3`) & clean up unused repository (`L9`):
   - Implement proxy-safe `equals`/`hashCode` (`Hibernate.getClass(this)`) across `UserLogin`, `RoleMaster` (critical for `Set<RoleMaster>`), `BranchMaster`, `WingMaster`, `TdsMaster`, `PlanMaster`, `CompanyInfo`, and `SecurityQuestion`.
   - Update `UserLogin` with `@ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "branch_code") private BranchMaster branch;` and clean getter/setter.
   - Remove unused `AppMetadataRepository` (and unused `AppMetadata` entity if unreferenced anywhere in production/test code).

---

## Task Group 2 — Audit Log Domain, `PageResponse<T>` (`A2`) & Reusable `AuditLogService`

**Goal:** Establish the reusable pagination contract and transactional audit logging service + paginated admin audit-log query endpoint.

2.1. Create `com.reallife.insurance.dto.PageResponse<T>` (`A2`):
   - Java 21 record `(List<T> content, int page, int size, long totalElements, int totalPages, boolean first, boolean last)` with static factory `from(Page<T>)` and shared pagination clamping utility (`page >= 0`, `size` in `1..100`, default `20`).
2.2. Create `AuditLog` entity, `AuditActionType` enum (or well-defined constants: `USER_CREATED`, `USER_STATUS_CHANGED`, `USER_ROLES_UPDATED`, `USER_BRANCH_UPDATED`), and `AuditLogRepository`:
   - `AuditLog` maps `audit_logs` (`DATETIME(6)` `@CreatedDate`, proxy-safe `equals`/`hashCode`, `details_json` stored as `columnDefinition = "json"` or String JSON column validated under `ddl-auto=validate`).
   - `AuditLogRepository` extends `JpaRepository<AuditLog, Long>` with filtered `Page<AuditLog>` query supporting optional `actionType`, `entityType`, `actorUsername`, `branchCode`, escaped `search` (`summary`, `entityId`, `actorUsername`), `fromTimestamp`, and `toTimestamp` ordered by `createdAt DESC, auditId DESC`.
2.3. Create `AuditLogResponse` DTO and `AuditLogService`:
   - `recordEvent(Long actorUserId, String actorUsername, String actionType, String entityType, String entityId, String branchCode, String summary, Map<String, Object> details)` executing inside the caller's `@Transactional` boundary (serializing `details` cleanly to JSON via Jackson `ObjectMapper`).
   - `listAuditLogs(actionType, entityType, actorUsername, branchCode, search, fromDate, toDate, page, size)` returning `PageResponse<AuditLogResponse>`.
2.4. Create `AdminAuditLogController` (`@RequestMapping("/api/admin/audit-logs")`, `@PreAuthorize("hasRole('ADMIN')")`) exposing `GET /api/admin/audit-logs`.

---

## Task Group 3 — Admin User Management DTOs, Service, Safety Guards & REST Controller

**Goal:** Deliver full Admin User Management (`/api/admin/users/**`) with branch mapping, role rights, active/inactive toggle, self/last-admin safeguards, branch-deletion referential guard, and mandatory audit logging.

3.1. Create Java 21 `record` DTOs in `com.reallife.insurance.dto` (with compact-constructor trimming):
   - `AdminUserCreateRequest`: `username` (`@NotBlank`, 3–30 chars, `^[A-Za-z0-9._-]+$`), `password` (`@NotBlank`, 8–72 chars), `branchCode` (optional, max 10), `roles` (`@NotEmpty`, validated against allowlist `ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`), `questId` (`@NotBlank`, max 4), `securityAnswer` (`@NotBlank`, 2–200 chars), `active` (optional `Boolean`, default `true`).
   - `AdminUserStatusUpdateRequest`: `@NotNull Boolean active`, optional `Long version`.
   - `AdminUserRolesUpdateRequest`: `@NotEmpty Set<String> roles` (allowlisted roles), optional `Long version`.
   - `AdminUserBranchUpdateRequest`: `String branchCode` (nullable/blank to unassign, max 10), optional `Long version`.
   - `AdminUserResponse`: `userId`, `username`, `regNumber`, `branchCode`, `branchName`, `roles` (sorted `List<String>`), `primaryRole`, `active`, `version`, `createdAt`, `updatedAt`.
3.2. Extend `UserLoginRepository` and `RoleMasterRepository`:
   - `UserLoginRepository`:
     - Paginated filtered ID/user query supporting optional `search` (escaped LIKE on `username` / `regNumber`), `role`, `branchCode`, `active` without in-memory Hibernate collection pagination warnings (e.g., query paginated user IDs then fetch with `LEFT JOIN FETCH u.roles` and `LEFT JOIN FETCH u.branch`, or `@EntityGraph` with clean `countQuery`).
     - `findByIdWithRolesAndBranch(Long userId)`, `existsByUsernameIgnoreCase(String username)`, `existsByBranchBranchCode(String branchCode)`, and `countActiveUsersByRole(String roleName)` for the last-active-admin guard.
   - `RoleMasterRepository`: `findByUserUserId(Long userId)` / `deleteByUserUserIdAndRoleNameIn(...)` as needed for atomic role synchronization.
3.3. Update `BranchService.deleteBranch(String branchCode)`:
   - Reject branch deletion with `ResourceConflictException` (`409 Conflict`) if `userLoginRepository.existsByBranchBranchCode(normalizedCode)` is true (alongside existing wing and plan guards).
3.4. Implement `AdminUserService` in `com.reallife.insurance.service`:
   - `listUsers(search, role, branchCode, active, page, size)` -> `PageResponse<AdminUserResponse>`.
   - `getUser(Long userId)` -> `AdminUserResponse` or `404`.
   - `createUser(AdminUserCreateRequest, AuthenticatedUser actor)` (`@Transactional`): validates unique username (`409`), validates branch if provided (`404`), validates security question (`404`), encodes password and normalized security answer via `PasswordEncoder`, saves `UserLogin` + `RoleMaster` entries, records `USER_CREATED` in `audit_logs`, returns `AdminUserResponse`.
   - `updateUserStatus(Long userId, AdminUserStatusUpdateRequest, AuthenticatedUser actor)` (`@Transactional`): validates existence (`404`), checks optional optimistic `version` (`409` on mismatch), enforces self-deactivation guard (`409`) and last-active-admin guard (`409`), persists `active`, records `USER_STATUS_CHANGED` in `audit_logs`, returns `AdminUserResponse`.
   - `updateUserRoles(Long userId, AdminUserRolesUpdateRequest, AuthenticatedUser actor)` (`@Transactional`): validates existence (`404`), validates allowlisted roles (`400`), checks optional `version` (`409`), enforces self-`ROLE_ADMIN`-removal guard (`409`) and last-active-admin guard (`409`), updates `role_master` rows cleanly (respecting unique constraint `(user_id, role_name)`), records `USER_ROLES_UPDATED` in `audit_logs`, returns `AdminUserResponse`.
   - `updateUserBranch(Long userId, AdminUserBranchUpdateRequest, AuthenticatedUser actor)` (`@Transactional`): validates existence (`404`), validates target branch if non-blank (`404`), checks optional `version` (`409`), updates `branch`, records `USER_BRANCH_UPDATED` in `audit_logs`, returns `AdminUserResponse`.
3.5. Implement `AdminUserController` (`@RequestMapping("/api/admin/users")`, `@PreAuthorize("hasRole('ADMIN')")`):
   - `GET /api/admin/users`, `GET /api/admin/users/{id}`, `POST /api/admin/users` (`201`), `PATCH /api/admin/users/{id}/status` (`200`), `PUT /api/admin/users/{id}/roles` (`200`), `PUT /api/admin/users/{id}/branch` (`200`).
   - Extract `AuthenticatedUser` from `@AuthenticationPrincipal` for actor attribution and self-lockout checks.

---

## Task Group 4 — Frontend Resilience (`A2`), Shared Pagination, Navigation & Admin Users / Audit UI

**Goal:** Introduce root `ErrorBoundary`, `React.lazy` portal splitting, shared `PaginationBar`, `frontend/index.html` title fix (`L9`), and the complete `/admin/users` & `/admin/users/create` consoles.

4.1. **Frontend Architectural Foundations (`A2`, `L9`):**
   - Update `frontend/index.html` `<title>` to `"Insurance Domain & MLM Portal"`.
   - Create `frontend/src/components/ErrorBoundary.jsx`: catches unexpected render errors and renders an accessible fallback card with **Reload Page** and **Go to Dashboard/Home** actions.
   - Create `frontend/src/components/ui/PaginationBar.jsx`: reusable pagination bar displaying total item range (`Showing X–Y of Z`), page-size selector (`10`, `20`, `50`), Previous/Next controls, and disabled/accessible states.
   - Refactor `frontend/src/routes/AppRouter.jsx` to wrap routes with `<ErrorBoundary>` and lazy-load portal pages (`React.lazy` + `<Suspense>` loading shell) while registering `/admin/users` and `/admin/users/create`.
4.2. **API Client & Navigation:**
   - Create `frontend/src/api/adminUserApi.js` implementing `listAdminUsers`, `getAdminUser`, `createAdminUser`, `updateAdminUserStatus`, `updateAdminUserRoles`, `updateAdminUserBranch`, and `listAuditLogs`.
   - Update `frontend/src/layouts/AdminLayout.jsx`: promote **Users & Rights** out of `ADMIN_UPCOMING_SECTIONS` into an active **Governance & Access** nav section (`/admin/users` and `/admin/users/create`).
   - Update `frontend/src/pages/AdminDashboardPage.jsx`: add a **Users & Rights** quick-action card linking to `/admin/users` and `/admin/users/create`.
4.3. **Admin Users Directory & Audit Activity Page (`frontend/src/pages/admin/AdminUsersPage.jsx`):**
   - Tab navigation: **User Directory** & **Audit Activity** (`role="tablist"` / `role="tab"`).
   - **User Directory Tab:**
     - Search (`appliedSearch`) + Role + Branch (loaded once on mount) + Status filters with `AbortController` race guards and reset-to-page-0 on filter change.
     - Table displaying `username` (with `Current User` badge when matching `auth.user.username`), `branch`, `roles` badges, `status` pill (`Active`/`Inactive`), `createdAt`, and row actions:
       - **Activate / Deactivate** triggering accessible `ConfirmModal` (disabled for self with tooltip/hint).
       - **Edit Access** opening an inline/panel editor for Role checkboxes (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`) and Branch dropdown, submitting `PUT /roles` and/or `PUT /branch`, passing optimistic `version`, and displaying `409 Conflict` or `fieldErrors` cleanly via `AlertBanner`.
     - Bottom `PaginationBar`.
   - **Audit Activity Tab:**
     - Filter toolbar (Search, Action Type, Branch, From/To Date) with `AbortController` guard.
     - Paginated read-only table showing timestamp, actor, action badge, entity (`entityType #entityId`), branch, and summary, with `PaginationBar`.
4.4. **Admin Create User Page (`frontend/src/pages/admin/AdminCreateUserPage.jsx` — `/admin/users/create`):**
   - Form built on `FormField` and `AlertBanner` capturing `username`, `password`, `confirmPassword`, `branchCode` (loaded from `listBranches`), `roles` checkboxes (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`), `questId` (loaded from `getSecurityQuestions`), `securityAnswer`, and initial `active` status.
   - Dual-layer client validation (username pattern/length, password >= 8 chars, password confirmation match, >= 1 role selected, security question + answer required), re-entrancy guard (`if (saving) return;`), server `fieldErrors` & `409 Conflict` rendering, and post-create redirect to `/admin/users` with success flash message.

---

## Task Group 5 — Backend Unit, `MockMvc` & Real MySQL 8 Testcontainers (`H2`) Tests

**Goal:** Deliver comprehensive unit, `MockMvc` RBAC/contract, and real MySQL 8 Testcontainers persistence/Flyway/constraint tests.

5.1. Add Testcontainers test dependencies to `backend/pom.xml`:
   - `org.testcontainers:mysql`, `org.testcontainers:junit-jupiter`, and `org.springframework.boot:spring-boot-testcontainers` (`<scope>test</scope>`).
5.2. Write backend unit tests:
   - `AdminUserServiceTest`: user creation with BCrypt hashing + role rows + `USER_CREATED` audit event; duplicate username -> `409`; invalid branch/security question -> `404`; activate/deactivate happy path + `USER_STATUS_CHANGED` audit; self-deactivation blocked (`409`); last-active-admin deactivation blocked (`409`); role update happy path + `USER_ROLES_UPDATED` audit; self-admin-removal blocked (`409`); last-active-admin role removal blocked (`409`); branch assignment/unassignment + `USER_BRANCH_UPDATED` audit; optimistic `version` mismatch -> `409`.
   - `AuditLogServiceTest`: event serialization to JSON, pagination clamping, wildcard escaping, and date-range filtering.
   - Update `BranchServiceTest` (reject branch deletion when users are assigned -> `409`) and `CompanyInfoServiceTest` (verify upsert when singleton row `1` is missing).
5.3. Write backend `MockMvc` contract & RBAC tests (`AdminUserAndAuditControllerTest`):
   - Every `/api/admin/users/**` (`GET`, `POST`, `PATCH /status`, `PUT /roles`, `PUT /branch`) and `/api/admin/audit-logs` endpoint returns `401` unauthenticated, `403` for `ROLE_AGENT` and `ROLE_USER`, and `200`/`201` for `ROLE_ADMIN`.
   - Validation failures (short username/password, empty roles, unknown role name, missing `active`) return `400` RFC-7807 `ProblemDetail` with `fieldErrors`.
   - Self-deactivation, last-active-admin, duplicate username, and `ObjectOptimisticLockingFailureException` return `409 Conflict` (`application/problem+json`).
   - Verify `AdminUserResponse` never serializes `passwordHash` or `answerHash` and returns `PageResponse<T>` metadata cleanly.
5.4. Write real MySQL 8 Testcontainers integration test suite (`MysqlPersistenceIntegrationTest`, `@Testcontainers(disabledWithoutDocker = true)`):
   - Boots `MySQLContainer<>("mysql:8.4")` with `@ServiceConnection` and `spring.jpa.hibernate.ddl-auto=validate` + Flyway enabled (`V1`–`V5`).
   - Verifies clean Flyway `V1`–`V5` migration & Hibernate schema validation against real MySQL 8.
   - Verifies seeded accounts, branches, wings, TDS slabs, plans, and `user_login.branch_code` backfill.
   - Verifies real DB constraints: `ON DELETE RESTRICT` preventing branch deletion when referenced by users/plans/wings, `tds_master` and `role_master` `CHECK` constraints (`L3`), unique `username` & `(user_id, role_name)`, `@Version` optimistic locking throwing `ObjectOptimisticLockingFailureException` (`M5`), `@CreatedDate`/`@LastModifiedDate` `DATETIME(6)` auditing (`M6`), `AuditLog` persistence + filtered pagination, and `@Transactional` rollback atomicity.
   - Verifies full end-to-end auth flow against real MySQL: admin creates a user -> new user logs in (`200`) -> admin deactivates user (`PATCH /status`) -> deactivated user's `POST /api/auth/login` is rejected with `401 Unauthorized` and previously issued JWT is rejected with `401`.

---

## Task Group 6 — Frontend Vitest Tests, Build Verification & `L9` Documentation Cleanup

**Goal:** Achieve thorough Vitest + React Testing Library coverage for Phase 4 pages/primitives and close remaining `L9` documentation items.

6.1. Write frontend unit & component tests:
   - `ErrorBoundary.test.jsx`: verifies render error interception and recovery controls.
   - `PaginationBar.test.jsx`: verifies range display, disabled bounds, page navigation, and page-size change callbacks.
   - `AdminUsersPage.test.jsx`: renders paginated users, filters by search/role/branch/status, triggers `ConfirmModal` to activate/deactivate (and verifies self-deactivation button is disabled), edits user roles & branch, displays `409 Conflict` errors, switches to **Audit Activity** tab and renders paginated audit logs.
   - `AdminCreateUserPage.test.jsx`: loads branches & security questions, blocks invalid inputs client-side (mismatched passwords, missing role, short username), submits valid payload, surfaces `409` duplicate username / `fieldErrors`, and redirects to `/admin/users` on success.
   - Update route guard / layout tests if affected by `React.lazy` (`Suspense`) or new `/admin/users` nav items.
6.2. Run `.\mvnw.cmd test` in `backend/` and `npm run lint`, `npm test`, `npm run build` in `frontend/`; fix every warning or failure until all commands exit `0`.
6.3. Complete `L9` documentation hygiene:
   - Check off verified checklist items in Phase 0, Phase 1, and Phase 2 `validation.md` files.
   - Update `README.md` with Phase 2–4 dev seed details, `/api/admin/users/**`, `/api/admin/audit-logs`, `/admin/users`, and `/admin/users/create`.

---

## Task Group 7 — End-to-End Docker MySQL, API & Multi-Role Browser Smoke Verification & Docs Sync

**Goal:** Prove all 4 Roadmap Global Definition of Done gates live against a clean MySQL 8 container and synchronize roadmap/backlog tracking before merging to `main`.

7.1. Reset Docker MySQL (`docker compose down -v` && `docker compose up -d mysql`) and confirm `healthy` status.
7.2. Boot Spring Boot against fresh MySQL; confirm Flyway cleanly applies `V1` through `V5__admin_users_audit_and_hardening.sql` and Hibernate `ddl-auto=validate` succeeds with zero schema warnings.
7.3. Execute live API smoke checks against `http://localhost:8080`:
   - `ROLE_AGENT` / `ROLE_USER` hitting `/api/admin/users` or `/api/admin/audit-logs` -> `403 Forbidden`.
   - `ROLE_ADMIN` listing paginated users (`GET /api/admin/users`), creating a new operator/agent user (`POST /api/admin/users` -> `201`), signing in as the newly created user (`POST /api/auth/login` -> `200`).
   - `ROLE_ADMIN` updating the new user's branch (`PUT /branch` -> `200`) and roles (`PUT /roles` -> `200`), then deactivating the user (`PATCH /status` -> `200`).
   - Verify the deactivated user is rejected at `POST /api/auth/login` (`401`) and with its prior JWT on `GET /api/auth/me` (`401`).
   - Verify `ROLE_ADMIN` attempting to deactivate itself returns `409 Conflict`.
   - Verify `GET /api/admin/audit-logs` returns `USER_CREATED`, `USER_BRANCH_UPDATED`, `USER_ROLES_UPDATED`, and `USER_STATUS_CHANGED` entries in reverse chronological order.
7.4. Run Vite dev server (`npm run dev`) and perform a live multi-role browser walkthrough on `http://localhost:5173`:
   - Confirm browser tab title shows `Insurance Domain & MLM Portal`.
   - Sign in as `admin`: navigate to **Users & Rights** (`/admin/users`), test filters & pagination, click **Create User** (`/admin/users/create`) to create a user, edit its roles & branch, deactivate it via `ConfirmModal`, and inspect the recorded events in the **Audit Activity** tab.
   - Attempt login as the deactivated user on `/login` -> confirm clean authentication error alert.
   - Sign in as `agent001` and `user001`: confirm direct navigation to `/admin/users` and `/admin/users/create` renders `/unauthorized` (`403 Access Denied`).
7.5. Update [specs/roadmap.md](../roadmap.md) (mark Phase 4 Complete), check off all resolved Phase 4 items (`H2`, `M5`, `M6`, `L3`, `L9`, `A2`, `A3`) in [specs/2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md), and verify clean `git status` ready for review and merge.
