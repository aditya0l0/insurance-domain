# Phase 2 Requirements — Organization Master Data & Company Branding

> **Phase:** 2 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-2-org-master-company-branding`
> **Constitutional References:** [mission.md](../mission.md) | [tech-stack.md](../tech-stack.md) | [insurance-domain.md](../../insurance-domain.md)
> **Date:** 2026-12-15

---

## 1. Context & Objective

Phase 2 builds on the Phase 0 monorepo scaffold and Phase 1 stateless JWT / RBAC foundation to introduce **core organizational master data and database-driven corporate branding** — the prerequisite foundation for Insurance Plans (Phase 3), Admin User/Branch mapping (Phase 4), Member/Agent Registration (Phase 5), MLM Downlink Trees (Phase 8), and Commission/TDS Payouts (Phase 9).

This vertical slice delivers:
- **Database (`V3__org_master_and_company_info.sql`):** `branch_master`, `wing_master` (with surrogate `wing_id` PK and `UNIQUE (branch_code, wing)`), `tds_master` (exact `DECIMAL` threshold/rate columns), and singleton `company_info`, populated with deterministic local development seed data anchored by **Real Life Creators India Limited** branding.
- **Backend API:** Admin-guarded CRUD REST APIs (`/api/admin/branches`, `/api/admin/wings`, `/api/admin/tds`, `PUT /api/admin/company`) with Jakarta Bean Validation (`@Valid`), `BigDecimal` (`RoundingMode.HALF_UP`, scale `2`) financial precision, FK-safe `409 Conflict` delete guards, and a public `GET /api/company` endpoint returning active company branding metadata.
- **Frontend UI:** App-wide `CompanyContext` dynamically powering `PublicLayout`, `PortalShellLayout` (Admin, Agent, and Policyholder headers/footers), and browser `document.title` (refreshing immediately after `PUT /api/admin/company`), plus dedicated Admin sidebar Master Data screens (`/admin/branches`, `/admin/wings`, `/admin/tds`, `/admin/company`) with dual-layer validation and error handling.

---

## 2. In-Scope Deliverables

### 2.1 Database Migration (`backend/src/main/resources/db/migration/V3__org_master_and_company_info.sql`)
All tables use `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` and must pass `spring.jpa.hibernate.ddl-auto=validate`:

1. **`branch_master`** — Organizational branch offices
   - `branch_code` `VARCHAR(10)` **PK** *(normalized uppercase identifier, e.g., `HO001`, `BR001`)*
   - `branch_name` `VARCHAR(60)` NOT NULL *(widened from baseline `25` for realistic regional branch names)*
   - `enter_date` `DATE` NOT NULL
   - `address` `VARCHAR(150)` NOT NULL *(widened from baseline `50` for full office addresses)*
   - `city` `VARCHAR(40)` NOT NULL *(widened from baseline `20`)*
   - `contact` `VARCHAR(15)` NOT NULL
   - `created_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP
   - `updated_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

2. **`wing_master`** — MLM business wing definitions per branch
   - `wing_id` `BIGINT` **PK** `AUTO_INCREMENT` *(surrogate PK resolving the baseline schema gap per `tech-stack.md` Section 3.2)*
   - `wing` `VARCHAR(4)` NOT NULL *(normalized uppercase wing code, e.g., `A`, `B`)*
   - `branch_code` `VARCHAR(10)` NOT NULL **FK** -> `branch_master(branch_code)` (`ON DELETE RESTRICT`)
   - `created_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP
   - `updated_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
   - `CONSTRAINT uk_wing_master_branch_wing UNIQUE (branch_code, wing)` allowing multiple branches to share wing codes (`A`, `B`, etc.) while preventing duplicates within the same branch.

3. **`tds_master`** — Tax Deducted at Source (TDS) slabs and thresholds
   - `tds_id` `VARCHAR(15)` **PK** *(normalized uppercase code, e.g., `TDS001`, `TDS002`)*
   - `tds_limit` `DECIMAL(10,2)` NOT NULL *(threshold amount in INR; non-negative)*
   - `tds_percent` `DECIMAL(4,2)` NOT NULL *(percentage rate; `0.00` to `99.99`)*
   - `trans_date` `DATE` NOT NULL *(effective / transaction date)*
   - `description` `VARCHAR(100)` NOT NULL *(widened from baseline `50`)*
   - `created_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP
   - `updated_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

4. **`company_info`** — Configurable corporate identity (singleton row)
   - `company_id` `TINYINT` **PK** NOT NULL DEFAULT `1` *(with `CHECK (company_id = 1)` enforcing singleton configuration)*
   - `company_name` `VARCHAR(100)` NOT NULL
   - `short_name` `VARCHAR(10)` NOT NULL *(brand monogram/badge rendered in header & sidebar)*
   - `tagline` `VARCHAR(150)` NOT NULL
   - `head_office_address` `VARCHAR(200)` NOT NULL
   - `city` `VARCHAR(50)` NOT NULL
   - `state` `VARCHAR(50)` NOT NULL
   - `pincode` `VARCHAR(6)` NOT NULL
   - `contact_phone` `VARCHAR(20)` NOT NULL
   - `contact_email` `VARCHAR(80)` NOT NULL
   - `website_url` `VARCHAR(120)` NULL
   - `cin_number` `VARCHAR(30)` NULL *(Corporate Identity / Registration Number)*
   - `pan_number` `VARCHAR(15)` NULL *(Corporate PAN)*
   - `footer_text` `VARCHAR(150)` NOT NULL
   - `updated_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

5. **Deterministic Dev Seed Data (in `V3__org_master_and_company_info.sql`)**
   - **`company_info`:** 1 singleton row seeded with **Real Life Creators India Limited** defaults (`short_name = 'RL'`, tagline, head office address, contact phone/email, CIN/PAN placeholders, and footer copy).
   - **`branch_master`:** 2 seeded branches — `HO001` (*Head Office - Mumbai*) and `BR001` (*Pune Regional Branch*).
   - **`wing_master`:** 4 seeded wings — `(HO001, A)`, `(HO001, B)`, `(BR001, A)`, `(BR001, B)` proving multi-branch shared wing codes immediately.
   - **`tds_master`:** 2 seeded baseline TDS slabs — `TDS001` (`tds_limit = 15000.00`, `tds_percent = 5.00`, `"Standard Commission TDS (With PAN)"`) and `TDS002` (`tds_limit = 15000.00`, `tds_percent = 20.00`, `"Higher Commission TDS (Without PAN)"`).

### 2.2 Backend (`backend/`)
- **Security Configuration (`SecurityConfig`):**
  - Add `GET /api/company` to the public `permitAll()` allowlist so unauthenticated views (`/`, `/login`, `/recover-password`, `/unauthorized`) render dynamic branding without requiring a JWT.
  - Keep all `/api/admin/**` routes strictly restricted to `ROLE_ADMIN` (via both `SecurityFilterChain` path rules and `@PreAuthorize("hasRole('ADMIN')")` on every Admin controller).
- **Error Handling (`GlobalExceptionHandler` & Domain Exceptions):**
  - Add `ResourceNotFoundException` -> `404 Not Found` (`application/problem+json`).
  - Add `ResourceConflictException` -> `409 Conflict` (`application/problem+json`) for duplicate primary/unique keys (duplicate `branchCode`, duplicate `(branchCode, wing)`, duplicate `tdsId`) and FK-protected deletions (e.g., deleting a branch that still has wings or dependent records).
  - Add safe fallback mapping for `DataIntegrityViolationException` -> `409 Conflict` (`application/problem+json`) so database-level constraint violations never leak stack traces or raw SQL errors.
- **REST API Contracts (Java 21 `record` DTOs + `@Valid` Bean Validation — no JPA entities exposed):**
  1. **Branches (`/api/admin/branches`, `ROLE_ADMIN`):**
     - `GET /api/admin/branches` -> `200 OK` list of `BranchResponse` ordered by `branchCode` (optional `search` query param filtering by code, name, or city).
     - `GET /api/admin/branches/{branchCode}` -> `200 OK` `BranchResponse` or `404 Not Found`.
     - `POST /api/admin/branches` -> Request `BranchCreateRequest` (`branchCode` alphanumeric 2–10 chars, `branchName`, `enterDate`, `address`, `city`, `contact` 7–15 digits/phone chars) -> `201 Created` `BranchResponse` or `400` validation error / `409` duplicate `branchCode`.
     - `PUT /api/admin/branches/{branchCode}` -> Request `BranchUpdateRequest` (`branchName`, `enterDate`, `address`, `city`, `contact`) -> `200 OK` `BranchResponse` or `404` / `400`.
     - `DELETE /api/admin/branches/{branchCode}` -> `@Transactional` check rejecting deletion with `409 Conflict` if any wings (or future dependent records) reference `branchCode`; otherwise deletes and returns `204 No Content` (or `404` if absent).
  2. **Wings (`/api/admin/wings`, `ROLE_ADMIN`):**
     - `GET /api/admin/wings` -> `200 OK` list of `WingResponse` (`wingId`, `wing`, `branchCode`, `branchName`, `createdAt`, `updatedAt`) ordered by `branchCode`, `wing` (optional `branchCode` query filter).
     - `GET /api/admin/wings/{wingId}` -> `200 OK` `WingResponse` or `404 Not Found`.
     - `POST /api/admin/wings` -> Request `WingRequest` (`branchCode`, `wing` 1–4 alphanumeric chars) -> verifies branch exists (`404` if missing), enforces `UNIQUE(branch_code, wing)` (`409` if duplicate), returns `201 Created` `WingResponse`.
     - `PUT /api/admin/wings/{wingId}` -> Request `WingRequest` (`branchCode`, `wing`) -> verifies wing and target branch exist (`404`), enforces `UNIQUE(branch_code, wing)` excluding self (`409`), returns `200 OK` `WingResponse`.
     - `DELETE /api/admin/wings/{wingId}` -> deletes wing (`204 No Content`), returning `404` if missing or `409` if referenced by dependent records.
  3. **TDS Slabs (`/api/admin/tds`, `ROLE_ADMIN`):**
     - `GET /api/admin/tds` -> `200 OK` list of `TdsResponse` ordered by `tdsId` (with exact `BigDecimal` values serialized cleanly to scale `2`).
     - `GET /api/admin/tds/{tdsId}` -> `200 OK` `TdsResponse` or `404 Not Found`.
     - `POST /api/admin/tds` -> Request `TdsCreateRequest` (`tdsId` 2–15 alphanumeric chars, `tdsLimit` `BigDecimal` `@DecimalMin("0.00")` `@Digits(integer = 8, fraction = 2)`, `tdsPercent` `BigDecimal` `@DecimalMin("0.00")` `@DecimalMax("99.99")` `@Digits(integer = 2, fraction = 2)`, `transDate`, `description`) -> normalizes decimals with `setScale(2, RoundingMode.HALF_UP)`, returns `201 Created` `TdsResponse` or `400` / `409`.
     - `PUT /api/admin/tds/{tdsId}` -> Request `TdsUpdateRequest` (`tdsLimit`, `tdsPercent`, `transDate`, `description`) -> normalizes decimals with `RoundingMode.HALF_UP`, returns `200 OK` `TdsResponse` or `400` / `404`.
     - `DELETE /api/admin/tds/{tdsId}` -> deletes slab (`204 No Content`), returning `404` if missing or `409` if referenced.
  4. **Company Branding (`/api/company` & `/api/admin/company`):**
     - `GET /api/company` *(Public)* -> `200 OK` `CompanyInfoResponse` for the singleton row (`company_id = 1`).
     - `PUT /api/admin/company` *(`ROLE_ADMIN`)* -> Request `CompanyInfoUpdateRequest` (validating required `companyName`, `shortName`, `tagline`, `headOfficeAddress`, `city`, `state`, 6-digit `pincode`, `contactPhone`, valid `contactEmail`, optional `websiteUrl`, `cinNumber`, `panNumber`, and `footerText`) -> persists inside `@Transactional`, returns `200 OK` `CompanyInfoResponse`.

### 2.3 Frontend (`frontend/`)
- **API Layer (`src/api/`):**
  - `companyApi.js`: `fetchCompanyInfo()`, `updateCompanyInfo(payload)`.
  - `masterDataApi.js`: `listBranches`, `createBranch`, `updateBranch`, `deleteBranch`, `listWings`, `createWing`, `updateWing`, `deleteWing`, `listTdsSlabs`, `createTdsSlab`, `updateTdsSlab`, `deleteTdsSlab`.
- **App-Wide Branding Context (`src/context/CompanyContext.jsx`):**
  - Mounted in `App.jsx` alongside `AuthProvider`; fetches `GET /api/company` on initial app load with sensible default fallback (*Real Life Creators India Limited* / `RL`) so layouts never flash blank while loading or if offline.
  - Exposes `{ company, isLoading, error, refreshCompany, setCompany }`.
  - Updates `document.title` dynamically using `company.companyName` whenever company data loads or is saved via `PUT /api/admin/company`.
  - Wired into:
    - `PublicLayout.jsx`: header brand monogram (`shortName`), company name (`companyName`), tagline (`tagline`), and footer text (`footerText` + city/contact summary).
    - `PortalShellLayout.jsx`: sidebar monogram (`shortName`) and company subtitle/brand strip plus footer branding across **Admin**, **Agent**, and **Policyholder** shells.
- **Admin Sidebar & Dedicated Master Data Routes (`src/layouts/AdminLayout.jsx`, `src/routes/AppRouter.jsx`, `src/pages/admin/`):**
  - Upgrade `PortalShellLayout.jsx` to support active navigation groups (so `AdminLayout` promotes **Master Data** out of "Upcoming Modules" into live links: **Branches**, **Wings**, **TDS Slabs**, **Company Profile**).
  - Implement 4 dedicated Admin pages under `/admin/*` (guarded by `ROLE_ADMIN`):
    1. `/admin/branches` (`AdminBranchesPage.jsx`): Searchable branch table + create/edit modal or inline drawer form + FK-safe delete confirmation showing clear `409 Conflict` feedback when a branch still has wings.
    2. `/admin/wings` (`AdminWingsPage.jsx`): Wing table filterable by branch dropdown + create/edit form selecting `branchCode` from live branches + delete action handling `409` duplicate `(branchCode, wing)` errors cleanly.
    3. `/admin/tds` (`AdminTdsPage.jsx`): TDS slab table displaying exact 2-decimal currency limits & percentages (`BigDecimal`-safe formatting) + create/edit form with client-side decimal/range validation + delete action.
    4. `/admin/company` (`AdminCompanyPage.jsx`): Company Profile editor pre-populated from `GET /api/company`, validating pincode (6 digits), email, phone, and required fields; saving calls `PUT /api/admin/company` and immediately updates `CompanyContext` so headers, footers, and `document.title` reflect the change live without a page reload.

---

## 3. Architectural Decisions (Locked for Phase 2)

| # | Decision Area | Agreed Choice | Rationale |
| :---: | :--- | :--- | :--- |
| **D1** | Schema Widths & Keying | **Surrogate `wing_id` PK + `UNIQUE(branch_code, wing)` on `wing_master`; singleton `company_info` (`company_id = 1`); practically widened `VARCHAR` columns (`branch_name`, `address`, `city`, `tds.description`)** | Resolves the documented `wing_master` multi-branch keying gap from `tech-stack.md`, preserves every baseline column name, and avoids artificial truncation of real Indian addresses and slab descriptions. |
| **D2** | Delete Semantics & FK Safety | **Full CRUD (`GET`/`POST`/`PUT`/`DELETE`) with explicit FK-safe `409 Conflict` guards** | Enables admins to cleanly remove unused master records while guaranteeing referential integrity (e.g., blocking deletion of a branch that owns wings with a clear RFC-7807 `409` message). |
| **D3** | Dev Seed Scope | **Seed 2 branches (`HO001`, `BR001`), 4 wings (`A` & `B` per branch), 2 baseline TDS slabs (`TDS001`, `TDS002`), and *Real Life Creators India Limited* `company_info` in `V3__org_master_and_company_info.sql`** | Immediately exercises multi-branch wing uniqueness, populates dropdowns/tables on fresh boot, and primes Phase 3 (Plans) and Phase 9 (Payouts) without manual bootstrapping. |
| **D4** | Frontend Navigation & Branding Scope | **Dedicated Admin sidebar routes (`/admin/branches`, `/admin/wings`, `/admin/tds`, `/admin/company`) + app-wide `CompanyContext` powering `PublicLayout`, `PortalShellLayout` (all 3 role portals), and `document.title`** | Keeps each master-data workflow clean, bookmarkable, and testable while proving database-driven corporate branding end-to-end across public and authenticated views. |
| **D5** | Financial Precision Standard | **Strict `BigDecimal` (`DECIMAL(10,2)` / `DECIMAL(4,2)`, `RoundingMode.HALF_UP`, scale `2`) across entities, DTOs, services, and UI formatting** | Complies with `specs/mission.md` Rule 1 (zero floating-point money or tax percentages). |
| **D6** | Verification & Merge Strategy | **All 4 Roadmap Global DoD gates** (fresh Docker MySQL Flyway `V3` + `ddl-auto=validate`, JUnit/MockMvc CRUD/`BigDecimal`/RBAC tests, Vitest/ESLint/Vite build, and live API + multi-role browser E2E smoke pass) | Maintains the same engineering bar established in Phases 0 and 1 before merging to `main`. |

---

## 4. Explicit Out-of-Scope (Deferred to Later Phases)

- **Insurance & Investment Plan Management (`plan_master` CRUD)** — deferred to Phase 3.
- **Audit Log Persistence (`audit_logs` table) & Admin User-to-Branch mapping** — deferred to Phase 4.
- **Commission / Payout calculation using `tds_master` slabs** — deferred to Phase 9 (Phase 2 delivers the data-driven `tds_master` CRUD & validation foundation).
- **Public Corporate Portal marketing pages (`/about`, `/contact`, `/legal`, `/news`)** — deferred to Phase 14 (`GET /api/company` and `CompanyContext` built in Phase 2 will directly feed those pages without rework).
- **Binary company logo image uploads** — out of scope for Phase 2 (text monogram `short_name` and structured metadata are used; filesystem uploads are introduced in Phase 6).

---

## 5. Constitutional Alignment Checklist

- **Rule 1 (Strict Financial Precision & Auditability):** `tds_limit` and `tds_percent` use `BigDecimal` + `DECIMAL(p,s)` with `RoundingMode.HALF_UP` and scale `2` — zero `float`/`double`; all write operations execute inside `@Transactional` boundaries.
- **Rule 2 (Data-Driven Business Rules):** TDS thresholds/percentages (`tds_master`), organizational branches (`branch_master`), wings (`wing_master`), and corporate branding (`company_info`) live in MySQL configuration tables rather than hardcoded constants.
- **Rule 3 (Admin Governance, Dual Validation & RBAC):** All master data and branding mutations are strictly restricted to `ROLE_ADMIN` (`SecurityFilterChain` + `@PreAuthorize` + frontend `ProtectedRoute`); every form enforces React client-side validation mirrored by Spring Boot `@Valid` Bean Validation; `GET /api/company` exposes only public corporate metadata.
