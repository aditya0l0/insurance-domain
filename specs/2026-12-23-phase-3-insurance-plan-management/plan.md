# Phase 3 Implementation Plan — Insurance & Investment Plan Management

> **Phase:** 3 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-3-insurance-plan-management`
> **Requirements:** [requirements.md](./requirements.md)
> **Validation:** [validation.md](./validation.md)
> **Backlog Reference:** [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md)

---

## Task Group 1 — Backend Foundation Hardening (Phase 0–2 Deep Review Items)

**Goal:** Lock in Phase 3 backend standards (`Persistable<String>`, `400`/`405`/`415` RFC-7807 error handling, string-serialized `BigDecimal`, DTO trimming, hardened phone/URL/PAN/CIN/email validation, repository query hygiene, and dynamic/neutral portal copy) before introducing `plan_master`.

1.1. **`H1` — Implement `Persistable<String>` on assigned-ID entities:**
   - Update `BranchMaster` (`getId() -> branchCode`) and `TdsMaster` (`getId() -> tdsId`) to implement `org.springframework.data.domain.Persistable<String>` with `@Transient private boolean isNew = true;` and `@PostLoad` / `@PostPersist` setting `isNew = false`, ensuring `POST` creates issue direct `INSERT`s rather than `EntityManager.merge()`.
1.2. **`H5` — Extend `GlobalExceptionHandler` for Spring MVC client errors:**
   - Add explicit RFC-7807 `ProblemDetail` (`application/problem+json`) handlers for:
     - `MethodArgumentTypeMismatchException` -> `400 Bad Request`
     - `MissingServletRequestParameterException` -> `400 Bad Request`
     - `HttpRequestMethodNotSupportedException` -> `405 Method Not Allowed`
     - `HttpMediaTypeNotSupportedException` -> `415 Unsupported Media Type`
1.3. **`H6` — Enforce string-serialized `BigDecimal` wire contract on `TdsResponse`:**
   - Annotate `tdsLimit` and `tdsPercent` in `TdsResponse` with `@JsonFormat(shape = JsonFormat.Shape.STRING)` so Jackson always emits exact scale-2 strings (e.g., `"15000.00"`, `"5.00"`).
1.4. **`L1`, `M2`, `H8` — Tighten DTO input trimming & Bean Validation:**
   - Normalize (trim) string components in compact constructors of `BranchCreateRequest`, `BranchUpdateRequest`, `WingRequest`, `TdsCreateRequest`, `TdsUpdateRequest`, and `CompanyInfoUpdateRequest` so Bean Validation inspects the exact persisted values.
   - Tighten phone/contact regex (`M2`) on Branch & Company DTOs to require at least 7 digits and disallow digitless or leading/trailing-space bypasses.
   - Tighten `CompanyInfoUpdateRequest` (`H8`): validate `websiteUrl` (when non-blank) strictly against `https?://` scheme, validate `contactEmail` to require a valid domain with TLD, and enforce Indian PAN (`^[A-Z]{5}[0-9]{4}[A-Z]$`) and CIN (`^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$`) formats (case-normalized uppercase when present).
1.5. **`L2` & `M13` — Repository query hygiene & neutral portal overview copy:**
   - Escape `%`, `_`, and `\` LIKE wildcards and enforce a max search length (e.g., 60 chars) in `BranchService` / `BranchMasterRepository.searchByCodeNameOrCity` (`ESCAPE '\\'`).
   - Replace `IgnoreCase` methods on `WingMasterRepository` with direct case-matched methods (`existsByBranchBranchCodeAndWing`, `existsByBranchBranchCodeAndWingAndWingIdNot`) since `wing` is already normalized uppercase and the column uses `utf8mb4_unicode_ci`.
   - Update `PortalOverviewController` (`M13`) to read the active company name from `CompanyInfoService` (falling back to neutral wording if unavailable) instead of hardcoding `"Real Life"`.

---

## Task Group 2 — Flyway `V4` Schema Migration, Dev Seeds, `PlanMaster` Entity & Repository

**Goal:** Provision `plan_master` with structured `plan_type`, exact `DECIMAL` columns, `DATETIME(6)` UTC audit timestamps, DB `CHECK` constraints, `branch_code` FK, and 4 deterministic dev seed plans, then map the validated JPA entity and repository.

2.1. Create `backend/src/main/resources/db/migration/V4__plan_master.sql` defining:
   - `plan_master` (`plan_code VARCHAR(12)` PK, `plan_name VARCHAR(60)`, `plan_type VARCHAR(15)`, `policy_period INT`, `interest_rate DECIMAL(4,2)`, `total_amt DECIMAL(12,2)`, `return_amt DECIMAL(12,2)`, `created_by VARCHAR(30)`, `created_date DATE`, `details VARCHAR(250)`, `status VARCHAR(10)` DEFAULT `'Active'`, `branch_code VARCHAR(10)` FK -> `branch_master(branch_code)` `ON DELETE RESTRICT`, `created_at DATETIME(6)`, `updated_at DATETIME(6)`).
   - Table `CHECK` constraints (`plan_type IN ('RD','FD','MIS','ENDOWMENT')`, `status IN ('Active','Inactive')`, `policy_period BETWEEN 1 AND 50`, `interest_rate BETWEEN 0.00 AND 99.99`, `total_amt > 0.00 AND return_amt >= total_amt`) and indexes (`idx_plan_master_status_branch_type`, `idx_plan_master_branch_code`).
   - Deterministic dev seed rows: `RD001` (`HO001`), `FD001` (`HO001`), `MIS001` (`BR001`), and `END001` (`BR001`).
2.2. Create domain enums and JPA entity in `com.reallife.insurance.entity`:
   - `PlanType` (`RD`, `FD`, `MIS`, `ENDOWMENT`).
   - `PlanStatus` (`Active`, `Inactive`) — exact enum names matching DB `CHECK` values and API contract.
   - `PlanMaster` implementing `Persistable<String>` (`@Transient boolean isNew = true`, `@PostLoad`/`@PostPersist`), with `@ManyToOne(fetch = FetchType.LAZY)` to `BranchMaster`, `BigDecimal` fields with exact `precision`/`scale`, `@Enumerated(EnumType.STRING)` for `planType` and `status`, and `Instant` `createdAt`/`updatedAt` matching `DATETIME(6)` under `ddl-auto=validate`.
2.3. Create `PlanMasterRepository` in `com.reallife.insurance.repository`:
   - Filtered listing query (`@EntityGraph(attributePaths = "branch")`) supporting optional `branchCode`, `planType`, `status`, and escaped `search` ordered by `planCode ASC`.
   - `findWithBranchByPlanCode(String planCode)` and `findWithBranchByPlanCodeAndStatus(String planCode, PlanStatus status)`.
   - `existsByBranchBranchCode(String branchCode)` for branch-deletion FK protection.
2.4. Update `BranchService.deleteBranch(String branchCode)` to check `planMasterRepository.existsByBranchBranchCode(normalizedCode)` alongside `wingMasterRepository.existsByBranchBranchCode(normalizedCode)` and throw `ResourceConflictException` (`409`) if any plans reference the branch.

---

## Task Group 3 — Plan Management DTOs, Service, REST Controllers & Security Rules

**Goal:** Deliver typed Java 21 `record` DTOs with string-serialized `BigDecimal` fields and cross-field validation, a transactional `PlanService`, public and admin REST controllers, and Spring Security path rules.

3.1. Create Java 21 `record` DTOs in `com.reallife.insurance.dto` (with compact-constructor trimming):
   - `PlanCreateRequest` (`planCode`, `planName`, `planType`, `policyPeriod`, `interestRate`, `totalAmt`, `returnAmt`, `createdDate`, `details`, `branchCode`, optional `status` defaulting to `Active`; `@AssertTrue` validating `returnAmt >= totalAmt` when both non-null).
   - `PlanUpdateRequest` (`planName`, `planType`, `policyPeriod`, `interestRate`, `totalAmt`, `returnAmt`, `createdDate`, `details`, `branchCode`, `status`; `@AssertTrue` validating `returnAmt >= totalAmt`).
   - `PlanStatusUpdateRequest` (`@NotNull PlanStatus status`).
   - `PlanResponse` (`planCode`, `planName`, `planType`, `policyPeriod`, `@JsonFormat(shape = STRING) BigDecimal interestRate`, `@JsonFormat(shape = STRING) BigDecimal totalAmt`, `@JsonFormat(shape = STRING) BigDecimal returnAmt`, `createdBy`, `createdDate`, `details`, `status`, `branchCode`, `branchName`, `createdAt`, `updatedAt`).
3.2. Implement `PlanService` in `com.reallife.insurance.service`:
   - `listPublicActivePlans(branchCode, planType, search)`: enforces `PlanStatus.Active`, trims/escapes/caps `search`, returns ordered `List<PlanResponse>`.
   - `getPublicActivePlan(planCode)`: normalizes uppercase, returns `PlanResponse` only if `Active`, else `ResourceNotFoundException` (`404`).
   - `listAdminPlans(branchCode, planType, status, search)`: returns all matching plans across `Active` and `Inactive`.
   - `getAdminPlan(planCode)`: returns any plan or `404`.
   - `createPlan(PlanCreateRequest, String createdBy)`: normalizes `planCode`/`branchCode` uppercase, checks duplicate `planCode` (`409`), verifies branch exists (`404`), normalizes `interestRate`/`totalAmt`/`returnAmt` with `setScale(2, RoundingMode.HALF_UP)`, saves inside `@Transactional`.
   - `updatePlan(String planCode, PlanUpdateRequest)`: verifies plan and target branch exist (`404`), updates mutable fields (preserving `planCode` and `createdBy`), normalizes decimals (`HALF_UP`, scale `2`).
   - `updatePlanStatus(String planCode, PlanStatusUpdateRequest)`: updates `status` (`Active`/`Inactive`), returns updated `PlanResponse` or `404`.
   - `deletePlan(String planCode)`: verifies existence (`404`), deletes and flushes inside `@Transactional` (triggering `409 Conflict` via `DataIntegrityViolationException` if referenced).
3.3. Implement REST controllers in `com.reallife.insurance.controller`:
   - `PlanController` (`@RequestMapping("/api/plans")`): public `GET /api/plans` and `GET /api/plans/{planCode}`.
   - `AdminPlanController` (`@RequestMapping("/api/admin/plans")`, `@PreAuthorize("hasRole('ADMIN')")`): `GET`, `GET /{planCode}`, `POST`, `PUT /{planCode}`, `PATCH /{planCode}/status`, `DELETE /{planCode}`.
3.4. Update `SecurityConfig` to add `/api/plans` and `/api/plans/*` to the `HttpMethod.GET` `permitAll()` allowlist while keeping `/api/admin/**` restricted to `ROLE_ADMIN`.

---

## Task Group 4 — Frontend Tooling, Shared UI Primitives & Phase 0–2 Hardening

**Goal:** Fix Vite root `.env` and `npm test` watch-mode config, extract reusable accessible Admin UI primitives (`FormField`, `AlertBanner`, `ConfirmModal`) and string-safe decimal/date/URL helpers, and resolve all Phase 3 frontend items from the deep review backlog.

4.1. **Tooling Fixes (`M7`, `L7`):**
   - Update `frontend/vite.config.js` to set `envDir: '..'` and load `.env` from the repository root (`path.resolve(__dirname, '..')`).
   - Update `frontend/package.json` so `"test": "vitest run"` and `"test:watch": "vitest"`.
4.2. **Shared Utilities (`H6`, `H8`, `M8`, `L8`):**
   - Create `frontend/src/utils/decimal.js`: pure string-based decimal parser/validator (`isValidDecimal`, `normalizeDecimalString`, `compareDecimalStrings`, `formatCurrencyInr` with null/undefined guard, `formatPercentString`) with zero `Number()` float coercion.
   - Create `frontend/src/utils/localDate.js`: `getLocalIsoDate()` returning local `YYYY-MM-DD` (avoiding IST midnight UTC drift).
   - Create `frontend/src/utils/url.js`: `isValidHttpUrl()` and `safeExternalUrl()` rejecting `javascript:`/`data:` schemes.
4.3. **Shared Accessible UI Primitives (`A1`, `H9`, `L8`):**
   - Create `frontend/src/components/ui/FormField.jsx`: consistent label, required indicator, `aria-invalid`, `aria-describedby` wiring, helper text, and inline error message.
   - Create `frontend/src/components/ui/AlertBanner.jsx`: standardized success/error/warning/info alerts with proper `role="alert"` / `role="status"` and optional dismiss/retry action.
   - Create `frontend/src/components/ui/ConfirmModal.jsx`: fixed-overlay accessible modal dialog with dimmed backdrop, focus-on-open, keyboard `Tab` focus trap, `Escape` dismissal, focus restoration to trigger element, and disabled state while confirming.
4.4. **Auth, CompanyContext & Shell Hardening (`H10`, `M11`, `M13`, `L8`):**
   - `AuthContext.jsx` & `LoginPage.jsx`: guard `hydrateSession()` with request-generation ref & `AbortController` so an in-flight stale `/api/auth/me` `401` cannot wipe a freshly completed login; show hydration loading state on `LoginPage`.
   - `CompanyContext.jsx`: add sequence guard against overlapping updates, expose clean `hasLoaded` state to prevent flashing fallback branding prior to initial resolution, and allow `AdminCompanyPage` to reuse `refreshCompany()` without duplicate `GET /api/company` calls.
   - `PortalShellLayout.jsx`, `AdminLayout.jsx`, `AgentLayout.jsx`, `UserLayout.jsx`, `AdminDashboardPage.jsx`, `AgentDashboardPage.jsx`, `UserDashboardPage.jsx`: align all phase badges to `specs/roadmap.md` (`Reports -> P12`, `Targets -> P11`, `Profile/Policies -> P13`), remove dead `portalSubtitle` prop, add `whitespace-nowrap` to monogram badge, and ensure `UnauthorizedPage` Sign Out navigates cleanly to `/login`; tighten segment matching in `isPathAllowedForUser`.
4.5. **Refactor Phase 2 Admin Pages onto Shared Primitives (`H6`–`H10`, `M8`, `M9`, `M11`, `L8`):**
   - `AdminBranchesPage.jsx`: adopt `FormField`, `AlertBanner`, `ConfirmModal`; track `appliedSearch` separately; add `AbortController` search guard; use local-date `createEmptyForm()`; mutually dismiss Edit/Delete; disable Cancel while saving + `if (saving) return;`; add `scope="col"`, `role="status"`, and record-specific Edit/Delete `aria-label`s.
   - `AdminWingsPage.jsx`: load branches once on mount; add `AbortController` filter guard; adopt `FormField`, `AlertBanner`, `ConfirmModal`; apply `M9` & `L8` guards.
   - `AdminTdsPage.jsx`: adopt `FormField`, `AlertBanner`, `ConfirmModal`, `decimal.js` (eliminating `Number().toFixed(2)` coercion), local-date factory, `M9` & `L8` guards.
   - `AdminCompanyPage.jsx`: track `loadFailed` state (disable/hide form + show Retry button on initial load failure so defaults cannot overwrite live DB data), render `fieldErrors` on `websiteUrl`, `cinNumber`, and `panNumber`, enforce `http(s)` URL validation, reuse `CompanyContext` cleanly, and adopt `FormField`/`AlertBanner`.

---

## Task Group 5 — Frontend Plan Management API, Navigation & Admin Console (`/admin/plans`)

**Goal:** Deliver the complete Admin Insurance & Investment Plan Management console with multi-criteria filtering, exact 2-decimal presentation, quick Active/Inactive toggling, and dual-validated CRUD forms.

5.1. Create `frontend/src/api/planApi.js` implementing `listPublicPlans`, `getPublicPlan`, `listAdminPlans`, `getAdminPlan`, `createPlan`, `updatePlan`, `updatePlanStatus`, and `deletePlan`.
5.2. Update navigation and routing:
   - `frontend/src/layouts/AdminLayout.jsx`: promote **Plans** from `ADMIN_UPCOMING_SECTIONS` into `ADMIN_NAV_SECTIONS` under **Master Data** (`/admin/plans`).
   - `frontend/src/routes/AppRouter.jsx`: register `<Route path="plans" element={<AdminPlansPage />} />` under the `ROLE_ADMIN` `ProtectedRoute`.
   - `frontend/src/pages/AdminDashboardPage.jsx`: add a quick-link card for **Insurance Plans** (`/admin/plans`).
5.3. Implement `frontend/src/pages/admin/AdminPlansPage.jsx`:
   - Filter toolbar with `appliedSearch` input + Search/Clear controls, Branch dropdown (loaded once on mount), Plan Type filter (`All`, `RD`, `FD`, `MIS`, `ENDOWMENT`), and Status filter (`All`, `Active`, `Inactive`), protected by `AbortController` against overlapping filter requests.
   - Responsive Tailwind table (`scope="col"`, `role="status"` loading indicator) displaying `planCode`, `planName`, `planType` pill, branch label, `policyPeriod` (yrs), `interestRate` (`%`), `totalAmt` & `returnAmt` (formatted via `decimal.js` `formatCurrencyInr`), `status` pill (`Active` emerald / `Inactive` slate), and record-specific `aria-label` actions: **Activate / Deactivate** quick toggle (`PATCH`), **Edit**, and **Delete** (opening `ConfirmModal`).
   - Create / Edit panel using `FormField` and `AlertBanner` with client-side dual validation (`planCode`, `planName`, `planType`, `branchCode`, `policyPeriod` 1–50, `interestRate` `0.00`–`99.99`, `totalAmt > 0`, `returnAmt >= totalAmt` using `compareDecimalStrings`, `createdDate` local date default, `details`, `status`), re-entrancy guard (`if (saving) return;`), disabled Cancel while saving, and full server `fieldErrors` / `409 Conflict` display.

---

## Task Group 6 — Automated Backend & Frontend Tests and Coverage Gap Closure (`M15`)

**Goal:** Achieve thorough unit, `MockMvc`, and Vitest coverage for Phase 3 Plan Management plus all Phase 0–2 test gaps flagged in `M15`.

6.1. Write backend unit tests:
   - `PlanServiceTest`: public active-only listing/get (inactive returns `ResourceNotFoundException`), admin filtered listing, create with `BigDecimal` `HALF_UP` scale-2 normalization & `createdBy` capture, duplicate `planCode` -> `ResourceConflictException`, missing `branchCode` -> `ResourceNotFoundException`, update preserving `createdBy`, `Active <-> Inactive` status toggle, delete happy/not-found paths.
   - Update `BranchServiceTest`: verify deleting a branch with assigned plans throws `ResourceConflictException` (`409`); verify LIKE wildcard escaping in search.
   - Update `TdsServiceTest` & `CompanyInfoServiceTest`: cover updated normalization and validation expectations.
6.2. Write backend `MockMvc` contract & RBAC tests:
   - `PlanControllerTest`:
     - `GET /api/plans` and `GET /api/plans/{planCode}` return `200 OK` publicly for Active plans and `404` for Inactive plans; verify `interestRate`, `totalAmt`, `returnAmt` serialize as exact JSON strings (e.g., `"8.50"`, `"60000.00"`).
     - All `/api/admin/plans/**` endpoints (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) return `401` unauthenticated, `403` for `ROLE_AGENT` / `ROLE_USER`, and `200`/`201`/`204` for `ROLE_ADMIN`.
     - Invalid payloads (negative rate, `returnAmt < totalAmt`, invalid `planType`/`status`, blank fields, >2 decimals) return `400` RFC-7807 `ProblemDetail` with `fieldErrors`; duplicate `planCode` / FK delete conflict return `409`.
   - `MasterDataAndCompanyControllerTest` (gap closure `M15` & `H5`):
     - Cover `POST`/`PUT`/`DELETE` RBAC across branches, wings, and TDS; exercise `PUT /api/admin/branches/{code}`, `GET/PUT/DELETE /api/admin/wings/**`, `GET/PUT/DELETE /api/admin/tds/**`.
     - Verify `TdsResponse` serializes `tdsLimit` and `tdsPercent` as JSON strings.
     - Verify `GlobalExceptionHandler` returns `400` on type mismatch (e.g., `GET /api/admin/wings/abc`) and malformed JSON, `405` on unsupported HTTP method, `415` on unsupported media type, and `409` on `DataIntegrityViolationException`.
     - Verify `CompanyInfoUpdateRequest` rejects `javascript:` URLs, invalid PAN/CIN, and digitless phones with `400` `fieldErrors`.
6.3. Write frontend Vitest + React Testing Library tests:
   - `decimal.test.js`: unit tests for string decimal validation, normalization, comparison (`returnAmt >= totalAmt`), and INR currency formatting (including `null`/`undefined`).
   - `ConfirmModal.test.jsx`: verifies backdrop/dialog semantics, `Escape` close, confirm/cancel callbacks, and disabled-while-busy state.
   - `AdminPlansPage.test.jsx`: renders seeded plans, filters by branch/type/status/search, blocks invalid inputs client-side (including `returnAmt < totalAmt` and >2 decimal places), creates/edits a plan, toggles `Active`/`Inactive` status, deletes via `ConfirmModal`, and renders `409 Conflict` / server `fieldErrors`.
   - Coverage gap closure (`M15`): add `client.test.js` (JWT attachment, `401` handling, error normalization), `ChangePasswordPage.test.jsx`, `CompanyContext` + `PortalShellLayout` integration assertions, `AdminCompanyPage` `loadFailed` + Retry + `websiteUrl`/`cinNumber`/`panNumber` `fieldErrors`, and edit/delete/search/error flows in `AdminBranchesPage.test.jsx`, `AdminWingsPage.test.jsx`, and `AdminTdsPage.test.jsx`.
6.4. Run `.\mvnw.cmd test` in `backend/` and `npm run lint`, `npm test`, `npm run build` in `frontend/`; fix every warning or failure until all checks exit `0`.

---

## Task Group 7 — End-to-End Docker MySQL, API & Multi-Role Browser Smoke Verification & Docs Sync

**Goal:** Prove all 4 Roadmap Global Definition of Done gates live against a clean MySQL 8 container and synchronize project docs before merging to `main`.

7.1. Reset Docker MySQL (`docker compose down -v` && `docker compose up -d mysql`) and confirm `healthy` status.
7.2. Boot Spring Boot against fresh MySQL; confirm Flyway cleanly applies `V1` through `V4__plan_master.sql` and Hibernate `ddl-auto=validate` succeeds with zero schema warnings.
7.3. Execute live API smoke checks against `http://localhost:8080`:
   - `GET /api/plans` (unauthenticated) returns 4 seeded Active plans (`RD001`, `FD001`, `MIS001`, `END001`) with string-serialized scale-2 decimals.
   - `ROLE_AGENT` / `ROLE_USER` hitting `/api/admin/plans` -> `403 Forbidden`.
   - `ROLE_ADMIN` creating a new plan (`201`), editing it (`200`), toggling it `Inactive` (`PATCH -> 200`), verifying `GET /api/plans` no longer lists it and `GET /api/plans/{code}` returns `404`, toggling back `Active`, verifying `DELETE /api/admin/branches/HO001` returns `409 Conflict`, and deleting the newly created test plan (`204`).
   - Verify `GET /api/admin/wings/abc` returns `400 Bad Request` (`application/problem+json`) instead of `500`.
7.4. Run Vite dev server (`npm run dev`) and perform a live multi-role browser walkthrough on `http://localhost:5173`:
   - Sign in as `admin`: navigate via active **Plans** link (`/admin/plans`), test filters (branch, plan type, status, search), create a new plan, edit it, toggle `Active`/`Inactive`, delete it via the new overlay `ConfirmModal` (including testing `Escape` close), and spot-check refactored `/admin/branches`, `/admin/wings`, `/admin/tds`, and `/admin/company`.
   - Sign in as `agent001` and `user001`: verify direct navigation to `/admin/plans` renders `/unauthorized` (`403 Access Denied`), and verify aligned phase badges on dashboards/sidebars.
7.5. Update [specs/roadmap.md](../roadmap.md) (mark Phase 3 Complete), check off all resolved Phase 3 items in [specs/2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md), update [README.md](../../README.md) with Phase 3 endpoints/routes, and verify clean `git status` ready for review and merge.
