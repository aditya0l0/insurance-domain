# Phase 2 Validation & Merge Criteria — Organization Master Data & Company Branding

> **Phase:** 2 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-2-org-master-company-branding`
> **Requirements:** [requirements.md](./requirements.md)
> **Plan:** [plan.md](./plan.md)

---

## 1. Merge Readiness Overview

Per the **Global Definition of Done** in [roadmap.md](../roadmap.md#L7-L13), `feat/phase-2-org-master-company-branding` may only be merged into `main` when **all 4 mandatory gates** plus the Security & Constitutional Hygiene checks below pass with zero failures.

---

## 2. Gate 1 — Flyway Migration & Schema Validation Gate

**Objective:** Confirm `V1__init.sql`, `V2__core_auth_tables.sql`, and `V3__org_master_and_company_info.sql` apply cleanly from scratch on a brand-new MySQL 8.x instance and pass Hibernate `spring.jpa.hibernate.ddl-auto=validate`.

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
- [ ] Spring Boot startup logs confirm Flyway applied `V1`, `V2`, and `V3__org_master_and_company_info.sql` cleanly with zero errors.
- [ ] Hibernate starts cleanly with `spring.jpa.hibernate.ddl-auto=validate` validating all entities including `BranchMaster`, `WingMaster`, `TdsMaster`, and `CompanyInfo`.
- [ ] Database inspection confirms:
  - `branch_master`, `wing_master`, `tds_master`, and `company_info` exist with `InnoDB` engine and `utf8mb4` collation.
  - `wing_master` uses surrogate `wing_id` PK, FK `branch_code -> branch_master(branch_code)` (`ON DELETE RESTRICT`), and `UNIQUE (branch_code, wing)`.
  - `tds_master` defines `tds_limit DECIMAL(10,2)` and `tds_percent DECIMAL(4,2)`.
  - `company_info` enforces singleton `company_id = 1` and is seeded with *Real Life Creators India Limited* defaults.
  - Dev seed rows exist: 2 branches (`HO001`, `BR001`), 4 wings (`HO001/A`, `HO001/B`, `BR001/A`, `BR001/B`), and 2 TDS slabs (`TDS001`, `TDS002`).

---

## 3. Gate 2 — Backend Automated Test Gate

**Objective:** Confirm all JUnit 5 unit tests and `MockMvc` CRUD, `BigDecimal`, validation, conflict, and RBAC tests pass cleanly.

### Verification Steps
```powershell
cd backend
.\mvnw.cmd test
```

### Pass Criteria
- [ ] Exit code `0` with all Phase 0, Phase 1, and Phase 2 JUnit 5 and `MockMvc` tests passing.
- [ ] **Service Unit Tests (`BranchServiceTest`, `WingServiceTest`, `TdsServiceTest`, `CompanyInfoServiceTest`):**
  - Branch CRUD: code normalization, duplicate `branchCode` throws `ResourceConflictException`, deleting a branch with existing wings throws `ResourceConflictException`, deleting an unreferenced branch succeeds, unknown `branchCode` throws `ResourceNotFoundException`.
  - Wing CRUD: rejects unknown `branchCode` with `ResourceNotFoundException`, enforces unique `(branchCode, wing)` with `ResourceConflictException`, allows identical wing code (`A`) under different branches (`HO001` and `BR001`).
  - TDS CRUD: enforces exact `BigDecimal` normalization (`RoundingMode.HALF_UP`, scale `2`), rejects duplicate `tdsId` with `ResourceConflictException`, handles missing `tdsId` with `ResourceNotFoundException`.
  - Company Info: reads and updates singleton row cleanly; throws `ResourceNotFoundException` if singleton row is missing.
- [ ] **MockMvc REST & RBAC Contract Tests:**
  - `GET /api/company` returns `200 OK` without a JWT.
  - `PUT /api/admin/company` and all `/api/admin/branches/**`, `/api/admin/wings/**`, `/api/admin/tds/**` endpoints:
    - Unauthenticated -> `401 Unauthorized` (`application/problem+json`).
    - `ROLE_AGENT` and `ROLE_USER` -> `403 Forbidden` (`application/problem+json`).
    - `ROLE_ADMIN` -> `200 OK` / `201 Created` / `204 No Content`.
  - Invalid payloads (blank fields, invalid pincode/email, negative `tdsLimit`, `tdsPercent >= 100`, >2 decimal places) return `400 Bad Request` RFC-7807 `ProblemDetail` with `fieldErrors`.
  - Duplicate key and FK-blocked delete responses return `409 Conflict` (`application/problem+json`).
  - Unknown resource lookups/updates/deletes return `404 Not Found` (`application/problem+json`).
- [ ] Zero JPA `@Entity` classes returned directly from controllers (Java 21 `record` DTOs only) and zero `float`/`double` monetary/tax types.

---

## 4. Gate 3 — Frontend Test, Lint & Build Gate

**Objective:** Confirm the React 18 (JavaScript) + Vite + Tailwind CSS SPA passes ESLint, Vitest + React Testing Library tests, and production build cleanly.

### Verification Steps
```powershell
cd frontend
npm ci
npm run lint
npm test -- --run
npm run build
```

### Pass Criteria
- [ ] `npm run lint` exits `0` with zero errors.
- [ ] `npm test -- --run` exits `0` and verifies:
  - All existing Phase 0 & Phase 1 tests remain green.
  - `CompanyContext`: loads `GET /api/company`, renders dynamic `companyName` / `shortName` / `footerText` across layouts, updates `document.title`, gracefully falls back on API error, and propagates live updates via `setCompany`.
  - `AdminBranchesPage`: lists branches, enforces client-side validation, executes create/edit, and renders clear inline error messaging on `409 Conflict` when deleting a branch with wings.
  - `AdminWingsPage` / `AdminTdsPage`: validates inputs (including TDS numeric/percentage bounds and 2-decimal display) and handles create/edit/delete cleanly.
  - `AdminCompanyPage`: validates pincode (6 digits) and email, submits `PUT /api/admin/company`, and immediately updates `CompanyContext` branding.
- [ ] `npm run build` succeeds cleanly and outputs `frontend/dist/index.html` + bundled assets with zero broken imports.
- [ ] Frontend codebase remains plain JavaScript (`.js`/`.jsx`) with zero TypeScript files (`.ts`/`.tsx`).

---

## 5. Gate 4 — End-to-End Docker MySQL, API & Multi-Role Browser Smoke Gate

**Objective:** Verify master data CRUD, FK conflict protection, RBAC isolation, and live dynamic branding end-to-end across Docker MySQL, Spring Boot (`:8080`), and React Vite (`:5173`).

### Verification Steps (API + Browser)
With Docker MySQL running, Spring Boot running on `:8080`, and Vite running on `:5173`:

1. **API Smoke Checks (`curl` / `Invoke-RestMethod`):**
   - `GET http://localhost:8080/api/company` (unauthenticated) -> `200 OK` returning *Real Life Creators India Limited* defaults.
   - `GET http://localhost:8080/api/admin/branches` (unauthenticated) -> `401 Unauthorized`; with `agent001` or `user001` JWT -> `403 Forbidden`; with `admin` JWT -> `200 OK` returning `HO001` and `BR001`.
   - As `admin`:
     - `POST /api/admin/branches` -> `201 Created` (`BR099`), `PUT /api/admin/branches/BR099` -> `200 OK`.
     - `DELETE /api/admin/branches/HO001` -> `409 Conflict` (wings exist on `HO001`).
     - `POST /api/admin/wings` with `{ branchCode: "HO001", wing: "A" }` -> `409 Conflict` (duplicate); `{ branchCode: "BR099", wing: "A" }` -> `201 Created` (same wing code on different branch succeeds); delete wing -> `204`, then `DELETE /api/admin/branches/BR099` -> `204 No Content`.
     - `POST /api/admin/tds` with decimal limit & percent -> `201 Created` returning exact 2-decimal precision, then `PUT` -> `200 OK`, `DELETE` -> `204 No Content`.
2. **Browser UI Walkthrough (`http://localhost:5173`):**
   - Visit `/` and `/login`: confirm header monogram (`RL`), company name (*Real Life Creators India Limited*), tagline, and footer load dynamically from `GET /api/company`.
   - Sign in as `admin`:
     - Confirm Admin sidebar displays active **Master Data** links (**Branches**, **Wings**, **TDS Slabs**, **Company Profile**).
     - Exercise `/admin/branches`: create a new branch, edit it, verify deleting `HO001` shows a clean `409` conflict alert, and delete the newly created unreferenced branch.
     - Exercise `/admin/wings`: filter by branch, create a new wing (e.g., `C` on `BR001`), verify duplicate wing shows conflict alert, and delete the test wing.
     - Exercise `/admin/tds`: create a new TDS slab (e.g., `TDS099`, `25000.00`, `10.00`), edit it, confirm exact 2-decimal display, and delete it.
     - Exercise `/admin/company`: update `tagline` or `companyName` and save -> verify header, sidebar/footer branding, and browser tab title update immediately without reloading; reload page to confirm MySQL persistence; revert to default branding if desired.
   - Sign in as `agent001` and `user001`:
     - Confirm both portals display the updated `company_info` branding in `PortalShellLayout`.
     - Confirm direct navigation to `/admin/branches` renders `/unauthorized` (`403 Access Denied`).

### Pass Criteria
- [ ] All API smoke checks return expected HTTP status codes and RFC-7807 `ProblemDetail` payloads on error.
- [ ] All 4 Admin Master Data pages complete create/edit/delete/validation flows cleanly with zero browser console or CORS errors.
- [ ] Dynamic branding updates propagate immediately via `CompanyContext` and persist across refreshes and across Public, Admin, Agent, and Policyholder portals.

---

## 6. Security & Constitutional Hygiene Checklist

- [ ] `tds_limit` and `tds_percent` use `BigDecimal` / `DECIMAL(p,s)` exclusively — zero `float` or `double` (`specs/mission.md` Rule 1).
- [ ] No hardcoded company branding remains in `PublicLayout` or `PortalShellLayout` outside the offline loading fallback (`specs/mission.md` Section 2).
- [ ] Every `/api/admin/**` write and master-data read endpoint enforces `ROLE_ADMIN` via both `SecurityConfig` and `@PreAuthorize("hasRole('ADMIN')")` (`specs/mission.md` Rule 3).
- [ ] `GET /api/company` exposes only intended corporate branding fields (zero internal credentials, secrets, or user metadata).
- [ ] `git status` contains only intended Phase 2 files (no `target/`, `node_modules/`, `dist/`, `.env`, or scratch files tracked).
- [ ] All commits live on `feat/phase-2-org-master-company-branding` branched cleanly from `main`, with no unintended edits to `specs/mission.md` or `specs/tech-stack.md`.
