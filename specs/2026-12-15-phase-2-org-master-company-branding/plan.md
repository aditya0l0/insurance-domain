# Phase 2 Implementation Plan — Organization Master Data & Company Branding

> **Phase:** 2 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-2-org-master-company-branding`
> **Requirements:** [requirements.md](./requirements.md)
> **Validation:** [validation.md](./validation.md)

---

## Task Group 1 — Flyway `V3` Schema Migration, Dev Seeds, JPA Entities & Repositories

**Goal:** Provision `branch_master`, `wing_master`, `tds_master`, and singleton `company_info` with deterministic local development seed data, and map validated JPA entities and Spring Data repositories.

1.1. Create `backend/src/main/resources/db/migration/V3__org_master_and_company_info.sql` defining:
   - `branch_master` (`branch_code` PK, `branch_name`, `enter_date`, `address`, `city`, `contact`, `created_at`, `updated_at`).
   - `wing_master` (`wing_id` BIGINT AUTO_INCREMENT PK, `wing`, `branch_code` FK -> `branch_master(branch_code)` `ON DELETE RESTRICT`, `UNIQUE(branch_code, wing)`, timestamps).
   - `tds_master` (`tds_id` PK, `tds_limit DECIMAL(10,2)`, `tds_percent DECIMAL(4,2)`, `trans_date`, `description`, timestamps).
   - `company_info` (`company_id TINYINT` PK with `CHECK (company_id = 1)`, `company_name`, `short_name`, `tagline`, `head_office_address`, `city`, `state`, `pincode`, `contact_phone`, `contact_email`, `website_url`, `cin_number`, `pan_number`, `footer_text`, `updated_at`).
   - Deterministic dev seed rows: *Real Life Creators India Limited* `company_info`, 2 branches (`HO001`, `BR001`), 4 wings (`A` & `B` for each branch), and 2 TDS slabs (`TDS001` 5.00%, `TDS002` 20.00%).
1.2. Create JPA entities in `com.reallife.insurance.entity`: `BranchMaster`, `WingMaster` (with `@ManyToOne(fetch = FetchType.LAZY)` to `BranchMaster`), `TdsMaster` (using `java.math.BigDecimal` with exact `precision`/`scale`), and `CompanyInfo` — strictly aligned with MySQL column types for `spring.jpa.hibernate.ddl-auto=validate`.
1.3. Create Spring Data JPA repositories in `com.reallife.insurance.repository`:
   - `BranchMasterRepository` (ordered listing + search helper).
   - `WingMasterRepository` (`findAllByOrderByBranchBranchCodeAscWingAsc`, `findByBranchBranchCodeOrderByWingAsc`, `existsByBranchBranchCode`, `existsByBranchBranchCodeAndWingIgnoreCase`, `existsByBranchBranchCodeAndWingIgnoreCaseAndWingIdNot`).
   - `TdsMasterRepository` (`findAllByOrderByTdsIdAsc`).
   - `CompanyInfoRepository`.

---

## Task Group 2 — Domain Exceptions, RFC-7807 `404`/`409` Handling & Security Configuration

**Goal:** Extend standardized RFC-7807 `ProblemDetail` error handling for resource-not-found and conflict/FK-guard scenarios, and open public read access for `GET /api/company`.

2.1. Create domain exceptions in `com.reallife.insurance.exception`:
   - `ResourceNotFoundException` (maps to `404 Not Found`).
   - `ResourceConflictException` (maps to `409 Conflict`).
2.2. Extend `GlobalExceptionHandler` to handle:
   - `ResourceNotFoundException` -> `404 Not Found` (`application/problem+json`).
   - `ResourceConflictException` -> `409 Conflict` (`application/problem+json`).
   - `DataIntegrityViolationException` -> safe `409 Conflict` (`application/problem+json`) preventing raw SQL/constraint leaks while preserving FK-safety guarantees.
   - `HttpMessageNotReadableException` -> `400 Bad Request` (`application/problem+json`) for malformed dates/decimals.
2.3. Update `SecurityConfig` to permit `HttpMethod.GET` on `/api/company` while keeping `/api/admin/**` (including `PUT /api/admin/company` and all branch/wing/TDS endpoints) locked to `ROLE_ADMIN`.

---

## Task Group 3 — Master Data & Company Branding DTOs, Services & REST Controllers

**Goal:** Deliver typed Java 21 `record` DTOs with Jakarta Bean Validation, transactional business services with `BigDecimal` normalization and FK-safe delete guards, and Admin/Public REST controllers.

3.1. Create Java 21 `record` DTOs in `com.reallife.insurance.dto` with `@Valid` annotations (`@NotBlank`, `@NotNull`, `@Size`, `@Pattern`, `@Email`, `@DecimalMin`, `@DecimalMax`, `@Digits`):
   - `BranchCreateRequest`, `BranchUpdateRequest`, `BranchResponse`
   - `WingRequest`, `WingResponse`
   - `TdsCreateRequest`, `TdsUpdateRequest`, `TdsResponse`
   - `CompanyInfoUpdateRequest`, `CompanyInfoResponse`
3.2. Implement transactional services in `com.reallife.insurance.service`:
   - `BranchService`: list (with optional search), get by code, create (uppercased code normalization + duplicate `409` check), update, delete (explicitly rejects with `409 Conflict` if `wingMasterRepository.existsByBranchBranchCode(code)` is true).
   - `WingService`: list (all or filtered by `branchCode`), get by `wingId`, create/update (verifies target branch exists -> `404`, normalizes `wing` uppercase, enforces unique `(branchCode, wing)` -> `409`), delete.
   - `TdsService`: list, get by `tdsId`, create/update (normalizes `tdsId` uppercase and `tdsLimit`/`tdsPercent` to `BigDecimal` scale `2` with `RoundingMode.HALF_UP`; duplicate `tdsId` -> `409`), delete.
   - `CompanyInfoService`: `getCompanyInfo()` (loads singleton row `id = 1`, `404` if missing) and `updateCompanyInfo(CompanyInfoUpdateRequest)` (`@Transactional`).
3.3. Implement REST controllers in `com.reallife.insurance.controller`:
   - `AdminBranchController` (`/api/admin/branches`, `@PreAuthorize("hasRole('ADMIN')")`)
   - `AdminWingController` (`/api/admin/wings`, `@PreAuthorize("hasRole('ADMIN')")`)
   - `AdminTdsController` (`/api/admin/tds`, `@PreAuthorize("hasRole('ADMIN')")`)
   - `CompanyInfoController` (`GET /api/company` public + `PUT /api/admin/company` `@PreAuthorize("hasRole('ADMIN')")`)

---

## Task Group 4 — Frontend API Modules & App-Wide `CompanyContext` Branding Integration

**Goal:** Wire frontend HTTP modules for master data and company profile, mount `CompanyContext` app-wide, and replace hardcoded branding across public and authenticated portal layouts.

4.1. Create `frontend/src/api/companyApi.js` (`fetchCompanyInfo`, `updateCompanyInfo`) and `frontend/src/api/masterDataApi.js` (Branch, Wing, and TDS CRUD helpers).
4.2. Implement `frontend/src/context/CompanyContext.jsx` and export it from `frontend/src/context/index.js`:
   - Loads `GET /api/company` on mount with safe *Real Life Creators India Limited* fallback defaults while loading or if unreachable.
   - Syncs `document.title` with `company.companyName`.
   - Exposes `company`, `isLoading`, `error`, `refreshCompany`, and `setCompany` so Admin updates propagate immediately across the SPA.
4.3. Wrap the router with `CompanyProvider` in `frontend/src/App.jsx`.
4.4. Update layout components to consume `useCompany()`:
   - `PublicLayout.jsx`: render dynamic `company.shortName` badge, `company.companyName`, `company.tagline`, and `company.footerText` (plus city/contact metadata).
   - `PortalShellLayout.jsx`: render dynamic `company.shortName` badge, `company.companyName` brand label, and portal footer strip across `AdminLayout`, `AgentLayout`, and `UserLayout`.

---

## Task Group 5 — Admin Sidebar Navigation & Dedicated Master Data CRUD Screens

**Goal:** Promote Master Data into active Admin sidebar navigation and deliver four focused, dual-validated Tailwind CRUD pages for Branches, Wings, TDS Slabs, and Company Profile.

5.1. Enhance `PortalShellLayout.jsx` to accept grouped active navigation sections (`navSections`) alongside `upcomingSections`, and update `AdminLayout.jsx` to move **Master Data** out of Upcoming Modules into active links:
   - **Branches** (`/admin/branches`)
   - **Wings** (`/admin/wings`)
   - **TDS Slabs** (`/admin/tds`)
   - **Company Profile** (`/admin/company`)
5.2. Implement `frontend/src/pages/admin/AdminBranchesPage.jsx`:
   - Searchable branch table (`branchCode`, `branchName`, `city`, `contact`, `enterDate`, `address`) + Add/Edit form with client-side validation + server `fieldErrors` / `409 Conflict` inline error handling + FK-safe delete confirmation dialog.
5.3. Implement `frontend/src/pages/admin/AdminWingsPage.jsx`:
   - Wing list filterable by branch dropdown + Add/Edit form selecting target branch and 1–4 char wing code + duplicate `(branchCode, wing)` `409` feedback + delete confirmation.
5.4. Implement `frontend/src/pages/admin/AdminTdsPage.jsx`:
   - TDS slab table formatting `tdsLimit` and `tdsPercent` cleanly to 2 decimal places + Add/Edit form validating non-negative limits, `0.00`–`99.99%` range, max 2 decimal places, date, and description + delete confirmation.
5.5. Implement `frontend/src/pages/admin/AdminCompanyPage.jsx`:
   - Company Profile form preloaded from `CompanyContext` / `GET /api/company` with client-side validation (required name/short name/tagline/address/city/state, 6-digit pincode, valid email, phone, footer text); on save (`PUT /api/admin/company`), calls `setCompany(updated)` so header, footer, and `document.title` update live with a clear success banner.
5.6. Register `/admin/branches`, `/admin/wings`, `/admin/tds`, and `/admin/company` inside the `ROLE_ADMIN` `ProtectedRoute` in `frontend/src/routes/AppRouter.jsx`, and update `AdminDashboardPage.jsx` quick links so admins can jump straight into Master Data management.

---

## Task Group 6 — Automated Backend & Frontend Tests and Linting

**Goal:** Deliver fast, thorough automated tests covering CRUD contracts, `BigDecimal` precision, FK-safe `409` guards, RBAC isolation, `CompanyContext` dynamic branding, and Admin form validations.

6.1. Write backend unit tests:
   - `BranchServiceTest`: create/update/search happy paths, duplicate `branchCode` -> `ResourceConflictException`, delete blocked when wings exist -> `ResourceConflictException`, delete succeeds when unreferenced, missing branch -> `ResourceNotFoundException`.
   - `WingServiceTest`: create/update happy paths, missing branch -> `ResourceNotFoundException`, duplicate `(branchCode, wing)` -> `ResourceConflictException`, same wing code allowed on a different branch.
   - `TdsServiceTest`: `BigDecimal` scale normalization (`RoundingMode.HALF_UP`), duplicate `tdsId` -> `ResourceConflictException`, update/delete happy and not-found paths.
   - `CompanyInfoServiceTest`: singleton read/update happy paths and missing-row `ResourceNotFoundException`.
6.2. Write backend `MockMvc` controller & RBAC tests (`MasterDataAndCompanyControllerTest` or per-controller tests):
   - `GET /api/company` returns `200 OK` without a JWT.
   - `PUT /api/admin/company` and all `/api/admin/{branches,wings,tds}` endpoints return `401` when unauthenticated, `403` for `ROLE_AGENT` / `ROLE_USER`, and `200`/`201`/`204` for `ROLE_ADMIN`.
   - Bean Validation (`400` with `fieldErrors`), missing resource (`404`), and duplicate/FK conflict (`409`) emit RFC-7807 `ProblemDetail` (`application/problem+json`).
6.3. Write frontend Vitest + React Testing Library tests:
   - `CompanyContext.test.jsx`: fetches `GET /api/company`, updates `document.title` and layout branding, falls back cleanly on error, and propagates `setCompany` updates live.
   - `AdminBranchesPage.test.jsx`: renders seeded branches, blocks invalid form submission client-side, submits create/edit, and displays `409 Conflict` message when deleting a branch with wings.
   - `AdminTdsPage.test.jsx`: validates numeric/decimal range constraints and formats 2-decimal `tdsLimit`/`tdsPercent` accurately.
   - `AdminCompanyPage.test.jsx`: validates 6-digit pincode/email, calls `PUT /api/admin/company`, and verifies live `CompanyContext` update.
   - Ensure all existing Phase 0 & Phase 1 tests (`HealthStatusPage`, `LoginPage`, `RecoverPasswordPage`, `ProtectedRouteAndAuthContext`) remain green after `CompanyProvider` integration.
6.4. Run `.\mvnw.cmd test` in `backend/` and `npm run lint`, `npm test -- --run`, `npm run build` in `frontend/`; fix any warnings or failures.

---

## Task Group 7 — End-to-End Docker MySQL, API & Multi-Role Browser Smoke Verification

**Goal:** Prove all 4 Roadmap Global Definition of Done gates live against a clean MySQL 8 container before merging to `main`.

7.1. Reset and start Docker MySQL (`docker compose down -v` and `docker compose up -d mysql`) and verify `healthy` status.
7.2. Boot Spring Boot against fresh MySQL; confirm Flyway applies `V1`, `V2`, and `V3__org_master_and_company_info.sql` cleanly and Hibernate `ddl-auto=validate` succeeds with zero schema warnings.
7.3. Execute live API smoke checks against `http://localhost:8080`:
   - `GET /api/company` (`200` unauthenticated) returns seeded *Real Life Creators India Limited* metadata.
   - `ROLE_AGENT` / `ROLE_USER` hitting `/api/admin/branches` or `PUT /api/admin/company` -> `403 Forbidden`.
   - `ROLE_ADMIN` creating/updating/deleting a branch, wing, and TDS slab, confirming `409 Conflict` when attempting to delete `HO001` (which owns wings `A` and `B`) or creating duplicate `(HO001, A)`.
7.4. Start Vite dev server (`npm run dev`) and perform a live browser walkthrough on `http://localhost:5173`:
   - Verify `/` and `/login` render dynamic *Real Life Creators India Limited* branding from `GET /api/company`.
   - Sign in as `admin`: exercise `/admin/branches` (create, edit, try deleting a branch with wings -> observe `409` alert, delete newly created unreferenced branch), `/admin/wings` (filter by branch, add & delete wing), `/admin/tds` (add, edit, delete slab with exact 2-decimal display), and `/admin/company` (update tagline/company name -> observe live header/footer/title update immediately across Admin, then verify updated branding persists on `/` and inside `agent001` & `user001` portals after reload).
7.5. Update `specs/roadmap.md` Phase 2 status upon completion (and `README.md` if needed for new Phase 2 endpoints/routes), and confirm clean `git status` ready for review and merge.
