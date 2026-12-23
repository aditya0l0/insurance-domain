# Phase 3 Requirements — Insurance & Investment Plan Management

> **Phase:** 3 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-3-insurance-plan-management`
> **Constitutional References:** [mission.md](../mission.md) | [tech-stack.md](../tech-stack.md) | [insurance-domain.md](../../insurance-domain.md)
> **Backlog Reference:** [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md)
> **Date:** 2026-12-23

---

## 1. Context & Objective

Phase 3 builds on the Phase 0–2 foundation (monorepo, stateless JWT/RBAC, Branches, Wings, TDS Slabs, and dynamic Company Branding) to deliver the **Insurance & Investment Plan Management (`plan_master`)** vertical slice—the core product catalog prerequisite for Member/Agent Policy Enrollment (Phase 5), Collections Ledger (Phase 7), MLM Genealogy (Phase 8), Payouts (Phase 9), Rank Promotion 60% RD Eligibility (Phase 11), and the Public `/products` Catalog (Phase 14).

In parallel, Phase 3 executes the **Phase 3 target hardening items** from [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md) so shared architectural standards (`Persistable<String>`, string-serialized `BigDecimal` DTOs, `400`/`405`/`415` global error handling, and reusable accessible React UI primitives) are locked in before Phases 4 and 5 expand surface area.

This vertical slice delivers:
- **Database (`V4__plan_master.sql`):** `plan_master` with structured `plan_type` (`RD`, `FD`, `MIS`, `ENDOWMENT`), exact `DECIMAL` rate/amount columns, `Active`/`Inactive` status lifecycle, `branch_code` foreign key (`ON DELETE RESTRICT`), `DATETIME(6)` UTC audit timestamps, `CHECK` constraints, and 4 deterministic dev seed plans across `HO001` and `BR001`.
- **Backend API:** Public active-plan read API (`GET /api/plans`, `GET /api/plans/{planCode}`) plus Admin-guarded CRUD, Active/Inactive status toggle, and FK-safe delete API (`/api/admin/plans/**`), alongside Phase 0–2 backend hardening (`H1`, `H5`, `H6`, `H8`, `M2`, `M13`, `M15`, `L1`, `L2`).
- **Frontend UI:** Shared accessible Admin UI primitives (`FormField`, `AlertBanner`, fixed-overlay `ConfirmModal`) and string-safe decimal utilities, Admin Plan Management console (`/admin/plans`), and Phase 0–2 frontend hardening (`A1`, `H6`–`H10`, `M7`–`M9`, `M11`, `M13`, `M15`, `L7`, `L8`).

---

## 2. In-Scope Deliverables

### 2.1 Database Migration (`backend/src/main/resources/db/migration/V4__plan_master.sql`)
Table uses `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` and must pass `spring.jpa.hibernate.ddl-auto=validate`:

1. **`plan_master`** — Insurance & investment plan definitions
   - `plan_code` `VARCHAR(12)` **PK** *(normalized uppercase alphanumeric identifier, e.g., `RD001`, `FD001`, `MIS001`, `END001`)*
   - `plan_name` `VARCHAR(60)` NOT NULL *(widened from baseline `30` for realistic product names)*
   - `plan_type` `VARCHAR(15)` NOT NULL *(structured category: `RD`, `FD`, `MIS`, `ENDOWMENT` — data-driven support for Phase 11's mandatory 60% Recurring Deposit collection rule)*
   - `policy_period` `INT` NOT NULL *(duration in years; `1`–`50`)*
   - `interest_rate` `DECIMAL(4,2)` NOT NULL *(annual/plan rate %; `0.00`–`99.99`)*
   - `total_amt` `DECIMAL(12,2)` NOT NULL *(total policy/investment amount in INR; `> 0.00`)*
   - `return_amt` `DECIMAL(12,2)` NOT NULL *(expected maturity/return amount in INR; `>= total_amt`)*
   - `created_by` `VARCHAR(30)` NOT NULL *(creator username from authenticated admin session, aligned with `user_login.username`)*
   - `created_date` `DATE` NOT NULL *(plan launch / creation date)*
   - `details` `VARCHAR(250)` NOT NULL *(widened from baseline `100` for clear plan description and terms)*
   - `status` `VARCHAR(10)` NOT NULL DEFAULT `'Active'` *(`Active` or `Inactive`)*
   - `branch_code` `VARCHAR(10)` NOT NULL **FK** -> `branch_master(branch_code)` (`ON DELETE RESTRICT`)
   - `created_at` `DATETIME(6)` NOT NULL DEFAULT CURRENT_TIMESTAMP(6) *(UTC)*
   - `updated_at` `DATETIME(6)` NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6) *(UTC)*
   - **Constraints & Indexes:**
     - `CONSTRAINT fk_plan_master_branch FOREIGN KEY (branch_code) REFERENCES branch_master (branch_code) ON DELETE RESTRICT`
     - `CONSTRAINT chk_plan_master_type CHECK (plan_type IN ('RD', 'FD', 'MIS', 'ENDOWMENT'))`
     - `CONSTRAINT chk_plan_master_status CHECK (status IN ('Active', 'Inactive'))`
     - `CONSTRAINT chk_plan_master_period CHECK (policy_period BETWEEN 1 AND 50)`
     - `CONSTRAINT chk_plan_master_interest CHECK (interest_rate >= 0.00 AND interest_rate <= 99.99)`
     - `CONSTRAINT chk_plan_master_amounts CHECK (total_amt > 0.00 AND return_amt >= total_amt)`
     - `INDEX idx_plan_master_status_branch_type (status, branch_code, plan_type)`
     - `INDEX idx_plan_master_branch_code (branch_code)`

2. **Deterministic Local Dev Seed Data (in `V4__plan_master.sql`)**
   Four sample plans spanning all four `plan_type` categories and both seeded branches (`HO001` and `BR001`):
   - `RD001` — *Secure Future Recurring Deposit* (`RD`, `5` yrs, `8.50%`, `total_amt = 60000.00`, `return_amt = 74500.00`, `Active`, `HO001`, `created_by = 'admin'`)
   - `FD001` — *Wealth Shield Fixed Deposit* (`FD`, `3` yrs, `7.75%`, `total_amt = 100000.00`, `return_amt = 125090.00`, `Active`, `HO001`, `created_by = 'admin'`)
   - `MIS001` — *Monthly Income Advantage Plan* (`MIS`, `5` yrs, `8.00%`, `total_amt = 200000.00`, `return_amt = 280000.00`, `Active`, `BR001`, `created_by = 'admin'`)
   - `END001` — *Family Protection Endowment* (`ENDOWMENT`, `10` yrs, `6.50%`, `total_amt = 250000.00`, `return_amt = 415000.00`, `Active`, `BR001`, `created_by = 'admin'`)

### 2.2 Backend Plan Management API (`backend/`)
- **Security Configuration (`SecurityConfig`):**
  - Permit unauthenticated `HttpMethod.GET` on `/api/plans` and `/api/plans/*` (public active plans catalog).
  - Keep `/api/admin/**` (including `/api/admin/plans/**`) strictly restricted to `ROLE_ADMIN` via `SecurityFilterChain` and `@PreAuthorize("hasRole('ADMIN')")`.
- **REST API Contracts (Java 21 `record` DTOs, `@Valid`, string-serialized `BigDecimal` fields via `@JsonFormat(shape = JsonFormat.Shape.STRING)`):**
  1. **Public Plans Read API (`/api/plans`, Public):**
     - `GET /api/plans` -> `200 OK` list of **Active-only** `PlanResponse` ordered by `planCode`, supporting optional query filters `branchCode`, `planType`, and `search` (matching `planCode`, `planName`, or `details` with escaped LIKE wildcards and bounded search length).
     - `GET /api/plans/{planCode}` -> `200 OK` `PlanResponse` only if the plan exists **and** has status `Active`; otherwise returns `404 Not Found` (`application/problem+json`) so inactive plans are never exposed publicly.
  2. **Admin Plan Management API (`/api/admin/plans`, `ROLE_ADMIN`):**
     - `GET /api/admin/plans` -> `200 OK` list of all `PlanResponse` (both `Active` and `Inactive`) ordered by `planCode`, supporting optional query filters `branchCode`, `planType`, `status`, and `search`.
     - `GET /api/admin/plans/{planCode}` -> `200 OK` `PlanResponse` or `404 Not Found`.
     - `POST /api/admin/plans` -> Request `PlanCreateRequest` (`planCode` 2–12 alphanumeric, `planName` 2–60, `planType` `RD|FD|MIS|ENDOWMENT`, `policyPeriod` 1–50, `interestRate` `0.00`–`99.99` scale 2, `totalAmt` `> 0.00` scale 2 max 10 integer digits, `returnAmt` `>= totalAmt` scale 2 max 10 integer digits, `createdDate`, `details` 5–250, `branchCode`, optional `status` defaulting to `Active`) -> sets `createdBy` from authenticated admin principal, validates target `branchCode` exists (`404`), checks duplicate `planCode` (`409`), normalizes decimals with `RoundingMode.HALF_UP` scale `2`, returns `201 Created` `PlanResponse`.
     - `PUT /api/admin/plans/{planCode}` -> Request `PlanUpdateRequest` (all mutable fields; `planCode` and `createdBy` remain immutable) -> validates plan and target `branchCode` exist (`404`), enforces `returnAmt >= totalAmt` (`400`), normalizes decimals, returns `200 OK` `PlanResponse`.
     - `PATCH /api/admin/plans/{planCode}/status` -> Request `PlanStatusUpdateRequest` (`status`: `Active` or `Inactive`) -> updates status inside `@Transactional`, returns `200 OK` `PlanResponse` or `404`/`400`.
     - `DELETE /api/admin/plans/{planCode}` -> `@Transactional` FK-safe delete returning `204 No Content` if unreferenced (`404` if missing; `409 Conflict` via FK constraint / `DataIntegrityViolationException` when referenced by downstream enrollments/collections).
- **Branch Deletion Referential Guard (`BranchService`):**
  - Update `BranchService.deleteBranch(String branchCode)` to also reject deletion with `409 Conflict` if `planMasterRepository.existsByBranchBranchCode(normalizedCode)` is true (with a clear message indicating assigned plans must be removed or reassigned first).

### 2.3 Phase 0–2 Deep Review Backlog Hardening (Folded into Phase 3)
All items targeted for **Phase 3** in [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md) are in scope:

- **Backend Hardening:**
  - **`H1` — `Persistable<String>`:** Implement `Persistable<String>` (`@Transient boolean isNew = true`, `@PostLoad`/`@PostPersist`) on `BranchMaster`, `TdsMaster`, and new `PlanMaster` so creates execute `INSERT` instead of `EntityManager.merge()`.
  - **`H5` — Spring MVC Client Error Handlers:** Add explicit RFC-7807 `ProblemDetail` handlers in `GlobalExceptionHandler` for `MethodArgumentTypeMismatchException` (`400`), `MissingServletRequestParameterException` (`400`), `HttpRequestMethodNotSupportedException` (`405`), and `HttpMediaTypeNotSupportedException` (`415`).
  - **`H6` — String-Serialized `BigDecimal` Wire Format:** Annotate `BigDecimal` fields in `TdsResponse` and `PlanResponse` with `@JsonFormat(shape = JsonFormat.Shape.STRING)` so exact scale-2 decimal strings cross the API boundary without IEEE-754 float coercion.
  - **`H8` (Backend) — Strict Company URL/PAN/CIN/Email Validation:** Enforce `http://` or `https://` scheme on `CompanyInfoUpdateRequest.websiteUrl`, validate PAN/CIN formats when present, and enforce domain-bearing email validation on `contactEmail`.
  - **`M2` — Phone Validation Hardening:** Tighten phone/contact regex across `BranchCreateRequest`, `BranchUpdateRequest`, and `CompanyInfoUpdateRequest` to require at least 7 digits and reject digitless or whitespace-padded inputs.
  - **`M13` (Backend) — Dynamic/Neutral Portal Copy:** Replace hardcoded `"Real Life"` strings in `PortalOverviewController` with neutral or `company_info`-derived wording.
  - **`L1` — Trim DTO Inputs Before Validation:** Normalize (trim) string fields in master-data & plan request DTOs before Bean Validation so controller validation and service persistence agree.
  - **`L2` — Repository Search & Index Hygiene:** Escape `%`, `_`, `\` wildcards and bound search query length in `BranchMasterRepository` (and new `PlanMasterRepository`); drop unnecessary `IgnoreCase` in `WingMasterRepository` where `wing` is already normalized uppercase on a CI-collated column.
  - **`M15` (Backend) — Test Coverage Closure:** Close missing MockMvc RBAC (`POST`/`PUT`/`DELETE`), `PUT /branches/{code}`, `GET/PUT/DELETE /wings/**`, `GET/PUT/DELETE /tds/**`, malformed JSON `400`, `405`/`415`, and `DataIntegrityViolation` `409` test gaps.

- **Frontend Tooling, Shared UI Primitives & Hardening:**
  - **`A1` & `H9` — Shared Admin UI Primitives & Accessible `ConfirmModal`:** Extract `FormField`, `AlertBanner`, and fixed-overlay `ConfirmModal` (backdrop, focus-on-open, Tab focus trap, `Escape` dismissal, focus restoration) under `frontend/src/components/ui/` and adopt them across `AdminPlansPage` and all 4 Phase 2 Admin pages.
  - **`H6` (Frontend) — Zero Float Coercion:** Replace `Number(val).toFixed(2)` in `AdminTdsPage` with pure string-based decimal normalization/formatting/comparison utilities (`frontend/src/utils/decimal.js`) shared with `AdminPlansPage`.
  - **`H7`, `H8` (Frontend) & `M11` — `AdminCompanyPage` & `CompanyContext` Hardening:** Track `loadFailed` in `AdminCompanyPage` (disable/hide form with Retry button on initial load failure so live DB data cannot be overwritten by defaults); render `{fieldErrors.websiteUrl}`, `{fieldErrors.cinNumber}`, and `{fieldErrors.panNumber}`; enforce `http(s)` validation + `safeExternalUrl()`; add request-sequence guard and deduplicate `GET /api/company` in `CompanyContext` without flashing hardcoded fallback text before initial resolution.
  - **`H10` — Async Race Guards:** Add `AbortController` / request-generation guards in `AuthContext` hydration (plus hydration loading state on `LoginPage`), `AdminBranchesPage`, `AdminWingsPage` (load branches once on mount), and `AdminPlansPage`.
  - **`M7` — Vite Root `.env`:** Configure `envDir: '..'` and root `loadEnv` in `frontend/vite.config.js` so `VITE_API_PROXY_TARGET` in the repo-root `.env` works as documented in `README.md`.
  - **`M8` — Local Date Factories:** Replace module-level UTC `new Date().toISOString().slice(0, 10)` constants with local-date `createEmptyForm()` factories (`frontend/src/utils/localDate.js`).
  - **`M9` — Admin CRUD State Edge Cases:** Track `appliedSearch` separately from live input, mutually dismiss Edit and Delete states, disable Cancel while `saving`, and guard submit handlers with `if (saving) return;`.
  - **`M13` (Frontend) — Phase Badge Alignment:** Align all sidebar and dashboard phase badges (`Reports -> P12`, `Targets/Promotions -> P11`, `Agent/User Profile & Policies -> P13`, `Plans` promoted to active in `AdminLayout`).
  - **`L7` — Non-Watch `npm test` Script:** Set `"test": "vitest run"` and `"test:watch": "vitest"` in `frontend/package.json` to match Roadmap DoD Gate 3.
  - **`L8` — Accessibility & UI Polish:** Add `aria-invalid`, `aria-describedby`, `scope="col"`, `role="status"` on loaders, record-specific Edit/Delete `aria-label`s, null-safe `formatCurrencyInr`, remove unused `portalSubtitle` prop in `PortalShellLayout`, `whitespace-nowrap` on monogram badge, navigate to `/login` on `UnauthorizedPage` Sign Out, and tighten segment checks in `isPathAllowedForUser`.
  - **`M15` (Frontend) — Frontend Test Coverage Closure:** Add tests for `frontend/src/api/client.js`, `ChangePasswordPage.jsx`, `CompanyContext` + `PortalShellLayout`, and edit/delete/search/error flows across Admin Master Data pages.

### 2.4 Frontend Plan Management Console (`frontend/`)
- **API Module (`frontend/src/api/planApi.js`):** `listPublicPlans`, `getPublicPlan`, `listAdminPlans`, `getAdminPlan`, `createPlan`, `updatePlan`, `updatePlanStatus`, `deletePlan`.
- **Navigation & Routing:**
  - Move **Plans** out of `ADMIN_UPCOMING_SECTIONS` in `AdminLayout.jsx` into `ADMIN_NAV_SECTIONS` under **Master Data** (`/admin/plans`).
  - Register `<Route path="plans" element={<AdminPlansPage />} />` inside the `ROLE_ADMIN` `ProtectedRoute` in `AppRouter.jsx`.
  - Add a **Plans** quick-action card/link on `AdminDashboardPage.jsx`.
- **Admin Plans Page (`frontend/src/pages/admin/AdminPlansPage.jsx`):**
  - Filter toolbar: search input (`appliedSearch`), Branch selector (loaded once on mount), Plan Type filter (`All`, `RD`, `FD`, `MIS`, `ENDOWMENT`), and Status filter (`All`, `Active`, `Inactive`).
  - Plan table showing `planCode`, `planName`, `planType` badge, branch (`branchCode` / `branchName`), `policyPeriod` (years), `interestRate` (`8.50%`), `totalAmt` & `returnAmt` (exact 2-decimal INR formatted from strings), `status` badge (`Active` / `Inactive`), and row actions: **Activate / Deactivate** quick toggle (`PATCH /api/admin/plans/{planCode}/status`), **Edit**, and **Delete** (via accessible `ConfirmModal`).
  - Create / Edit form built on `FormField` and `AlertBanner` enforcing dual-layer validation (`planCode`, `planName`, `planType`, `branchCode`, `policyPeriod` 1–50, `interestRate` `0.00`–`99.99`, `totalAmt > 0`, `returnAmt >= totalAmt` compared via string-decimal helper, `createdDate`, `details`, `status`), displaying inline server `fieldErrors` and `409 Conflict` notices cleanly.

---

## 3. Architectural Decisions (Locked for Phase 3)

| # | Decision Area | Agreed Choice | Rationale |
| :---: | :--- | :--- | :--- |
| **D1** | `plan_master` Schema & Plan Types | **Add `plan_type` (`RD`/`FD`/`MIS`/`ENDOWMENT`), widen `plan_name` (`60`) and `details` (`250`), use `DATETIME(6)` UTC audit columns, add DB `CHECK` constraints, and seed 4 sample plans across `HO001`/`BR001`** | Satisfies `mission.md` Rule 2 by making Phase 11's 60% RD promotion check fully data-driven without hardcoding plan-code prefixes, avoids Y2038/sub-second drift on timestamps, and gives realistic multi-branch seed data immediately. |
| **D2** | Plan Lifecycle & Deletion | **Primary `Active`/`Inactive` status toggle (`PATCH /api/admin/plans/{planCode}/status`) plus FK-safe `DELETE` only for unreferenced plans (`409` if referenced)** | Allows retiring plans without breaking historical enrollments/collections while still letting admins remove mistaken/unused draft plans cleanly. |
| **D3** | REST Endpoint & UI Scope | **Public `GET /api/plans` & `GET /api/plans/{planCode}` (Active-only) + Admin `/api/admin/plans/**` (all plans, CRUD, status toggle, delete); Admin UI at `/admin/plans` only** | Mirrors Phase 2's clean `/api/company` vs `/api/admin/company` separation, prevents accidental public exposure of inactive plans, and keeps `/products` (Phase 14) and Agent/User catalog screens (Phase 13) neatly scoped. |
| **D4** | Phase 0–2 Review Backlog Integration | **Fold all Phase 3 target backlog items (`H1`, `H5`–`H10`, `A1`, `M2`, `M7`–`M9`, `M11`, `M13`, `M15`, `L1`, `L2`, `L7`, `L8`) into Phase 3** | Pays down structural debt once—especially shared UI primitives (`A1`/`H9`), `Persistable` (`H1`), and string `BigDecimal` serialization (`H6`)—before Phase 4 (Users/Audit) and Phase 5 (27-field Registration) multiply code volume. |
| **D5** | Financial Precision Wire Contract | **String-serialized `BigDecimal` (`@JsonFormat(shape = JsonFormat.Shape.STRING)`) on backend DTOs + string-based decimal validation/formatting/comparison in React (zero `Number()` float coercion)** | Enforces `mission.md` Rule 1 and `tech-stack.md` Section 2.1 end-to-end across MySQL, Spring Boot, JSON wire format, and React UI. |
| **D6** | Verification & Merge Gate | **All 4 Roadmap Global DoD gates** (fresh Docker MySQL Flyway `V1`–`V4` + `ddl-auto=validate`, `mvnw test`, `npm run lint` + `npm test` + `npm run build`, and live API + multi-role browser smoke walkthrough) | Preserves the exact release-quality bar established in Phases 0–2 before merging to `main`. |

---

## 4. Explicit Out-of-Scope (Deferred to Later Phases)

- **Admin User Management, `audit_logs` table, Testcontainers MySQL 8 integration suite (`H2`), `@Version` optimistic locking (`M5`), `PageResponse<T>` (`A2`), and JPA `equals`/`hashCode` (`A3`)** — scheduled for Phase 4.
- **Policy Enrollment & Installment Schedules referencing `plan_master`** — scheduled for Phase 5.
- **Structured `tds_master` PAN/active discriminator (`M1`) & Commission/Payout Engine** — scheduled for Phase 9.
- **Agent & Policyholder self-service Plan Catalog pages** — scheduled for Phase 13 (they will consume Phase 3's `GET /api/plans`).
- **Public Corporate `/products` marketing page & pre-staging security hardening (`C1`, `H3`, `H4`, `H11`, `M3`, `M4`, `M10`, `M12`, `M14`, `A4`)** — scheduled for Phase 14.

---

## 5. Constitutional Alignment Checklist

- **Rule 1 (Strict Financial Precision & Auditability):** `interest_rate`, `total_amt`, and `return_amt` use `DECIMAL(4,2)` / `DECIMAL(12,2)` + `BigDecimal` (`RoundingMode.HALF_UP`, scale `2`) serialized as JSON strings and validated/formatted as decimal strings in React—zero `float`, `double`, or JS `Number()` rounding drift; all mutations run inside `@Transactional`.
- **Rule 2 (Data-Driven Business Rules):** Plan definitions, types (`RD`/`FD`/`MIS`/`ENDOWMENT`), terms, rates, expected returns, and Active/Inactive availability live in `plan_master` rather than hardcoded constants.
- **Rule 3 (Admin Governance, Dual Validation & RBAC):** All plan mutations and inactive-plan visibility are restricted to `ROLE_ADMIN` (`SecurityFilterChain` + `@PreAuthorize` + frontend `ProtectedRoute`); every form enforces dual client-side + `@Valid` server-side validation; public `GET /api/plans` exposes only `Active` plans.
