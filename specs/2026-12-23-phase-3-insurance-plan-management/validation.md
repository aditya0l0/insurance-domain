# Phase 3 Validation & Merge Criteria — Insurance & Investment Plan Management

> **Phase:** 3 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-3-insurance-plan-management`
> **Requirements:** [requirements.md](./requirements.md)
> **Plan:** [plan.md](./plan.md)
> **Backlog Reference:** [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md)

---

## 1. Merge Readiness Overview

Per the **Global Definition of Done** in [roadmap.md](../roadmap.md#L7-L13), `feat/phase-3-insurance-plan-management` may only be merged into `main` when **all 4 mandatory gates** plus the Backlog, Security & Constitutional Hygiene checks below pass with zero failures.

---

## 2. Gate 1 — Flyway Migration & Schema Validation Gate

**Objective:** Confirm `V1__init.sql` through `V4__plan_master.sql` apply cleanly from scratch on a brand-new MySQL 8.x instance and pass Hibernate `spring.jpa.hibernate.ddl-auto=validate`.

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
- [ ] Spring Boot startup logs confirm Flyway applied `V1`, `V2`, `V3`, and `V4__plan_master.sql` cleanly with zero errors.
- [ ] Hibernate starts cleanly with `spring.jpa.hibernate.ddl-auto=validate` validating all entities including `PlanMaster`, `BranchMaster`, `WingMaster`, `TdsMaster`, and `CompanyInfo`.
- [ ] Database inspection confirms:
  - `plan_master` uses `InnoDB` engine and `utf8mb4` collation.
  - `plan_master` defines `plan_code VARCHAR(12)` PK, `plan_type VARCHAR(15)` with `CHECK (plan_type IN ('RD','FD','MIS','ENDOWMENT'))`, `interest_rate DECIMAL(4,2)`, `total_amt DECIMAL(12,2)`, `return_amt DECIMAL(12,2)`, `status VARCHAR(10)` with `CHECK (status IN ('Active','Inactive'))`, `branch_code VARCHAR(10)` FK -> `branch_master(branch_code)` (`ON DELETE RESTRICT`), and `DATETIME(6)` UTC `created_at`/`updated_at`.
  - Composite index `idx_plan_master_status_branch_type` and FK index `idx_plan_master_branch_code` exist.
  - All 4 deterministic dev seed plans exist: `RD001` (`HO001`), `FD001` (`HO001`), `MIS001` (`BR001`), and `END001` (`BR001`).

---

## 3. Gate 2 — Backend Automated Test Gate

**Objective:** Confirm all JUnit 5 unit tests and `MockMvc` CRUD, `BigDecimal` precision/string-wire, status-transition, validation, error-handling, and RBAC tests pass cleanly.

### Verification Steps
```powershell
cd backend
.\mvnw.cmd test
```

### Pass Criteria
- [ ] Exit code `0` with all Phase 0, Phase 1, Phase 2, and Phase 3 JUnit 5 and `MockMvc` tests passing.
- [ ] **Service Unit Tests (`PlanServiceTest`, updated `BranchServiceTest`, `TdsServiceTest`, `CompanyInfoServiceTest`):**
  - `PlanServiceTest`: public active-only reads hide `Inactive` plans (`ResourceNotFoundException` on single get); admin filtered queries support branch/type/status/search; create normalizes `planCode`/`branchCode` uppercase, sets `createdBy`, normalizes `interestRate`/`totalAmt`/`returnAmt` with `RoundingMode.HALF_UP` scale `2`, rejects duplicate `planCode` (`ResourceConflictException`) and missing `branchCode` (`ResourceNotFoundException`); update preserves `createdBy`; `Active <-> Inactive` status toggle works; delete handles happy and missing-plan paths.
  - `BranchServiceTest`: rejects deleting a branch when `planMasterRepository.existsByBranchBranchCode(...)` is true (`ResourceConflictException`); escapes LIKE wildcards in search queries.
  - Assigned-ID entities (`BranchMaster`, `TdsMaster`, `PlanMaster`) implement `Persistable<String>` with `isNew` lifecycle.
- [ ] **MockMvc REST, Error Handling & RBAC Contract Tests (`PlanControllerTest`, `MasterDataAndCompanyControllerTest`):**
  - `GET /api/plans` and `GET /api/plans/{planCode}` return `200 OK` without a JWT for Active plans and `404 Not Found` for Inactive plans.
  - `PlanResponse` and `TdsResponse` serialize all `BigDecimal` fields (`interestRate`, `totalAmt`, `returnAmt`, `tdsLimit`, `tdsPercent`) as exact scale-2 JSON **strings** (not JSON numbers).
  - All `/api/admin/plans/**` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) and `/api/admin/{branches,wings,tds}/**` endpoints:
    - Unauthenticated -> `401 Unauthorized` (`application/problem+json`).
    - `ROLE_AGENT` / `ROLE_USER` -> `403 Forbidden` (`application/problem+json`).
    - `ROLE_ADMIN` -> `200 OK` / `201 Created` / `204 No Content`.
  - Bean Validation failures (`returnAmt < totalAmt`, invalid `planType`/`status`, negative rate/amount, >2 decimal places, `javascript:` website URL, digitless phone, invalid PAN/CIN) return `400 Bad Request` RFC-7807 `ProblemDetail` with `fieldErrors`.
  - `GlobalExceptionHandler` returns `400` on `MethodArgumentTypeMismatchException` / `MissingServletRequestParameterException` / malformed JSON, `405` on unsupported HTTP method, `415` on unsupported media type, and `409` on duplicate/FK `DataIntegrityViolationException`.
- [ ] Zero JPA `@Entity` classes returned directly from controllers and zero `float`/`double` monetary or rate fields.

---

## 4. Gate 3 — Frontend Test, Lint & Build Gate

**Objective:** Confirm the React 18 (JavaScript) + Vite + Tailwind CSS SPA passes ESLint, non-watch Vitest + React Testing Library tests, and production build cleanly.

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
  - All Phase 0, Phase 1, and Phase 2 test suites remain green.
  - `decimal.test.js`: validates decimal string parsing, normalization, comparison (`returnAmt >= totalAmt`), and null-safe INR formatting without JS float drift.
  - `ConfirmModal.test.jsx`: verifies fixed-overlay modal semantics, `Escape` dismissal, confirm/cancel actions, and disabled state while confirming.
  - `AdminPlansPage.test.jsx`: renders seeded plans, applies branch/type/status/search filters, blocks invalid form inputs client-side (including `returnAmt < totalAmt` and >2 decimal places), creates/edits a plan, toggles `Active`/`Inactive` status, deletes via `ConfirmModal`, and renders server `fieldErrors` / `409 Conflict` errors.
  - Backlog coverage closure (`M15`): `client.test.js`, `ChangePasswordPage.test.jsx`, `CompanyContext` + `PortalShellLayout`, `AdminCompanyPage` (`loadFailed` + Retry + `websiteUrl`/`cinNumber`/`panNumber` `fieldErrors`), and edit/delete/search/error flows on Branches, Wings, and TDS pages all pass.
- [ ] `npm run build` succeeds cleanly and outputs `frontend/dist/index.html` + bundled assets with zero broken imports.
- [ ] Frontend codebase remains plain JavaScript (`.js`/`.jsx`) with zero TypeScript files (`.ts`/`.tsx`).

---

## 5. Gate 4 — End-to-End Docker MySQL, API & Multi-Role Browser Smoke Gate

**Objective:** Verify Plan Management CRUD, Active/Inactive visibility gating, string-decimal wire precision, backlog fixes, and RBAC isolation end-to-end across Docker MySQL, Spring Boot (`:8080`), and React Vite (`:5173`).

### Verification Steps (API + Browser)
With Docker MySQL running, Spring Boot running on `:8080`, and Vite running on `:5173`:

1. **API Smoke Checks (`curl` / `Invoke-RestMethod`):**
   - `GET http://localhost:8080/api/plans` (unauthenticated) -> `200 OK` returning `RD001`, `FD001`, `MIS001`, `END001` with string-serialized scale-2 `interestRate`, `totalAmt`, and `returnAmt`.
   - `GET http://localhost:8080/api/admin/plans` (unauthenticated) -> `401 Unauthorized`; with `agent001` or `user001` JWT -> `403 Forbidden`; with `admin` JWT -> `200 OK`.
   - `GET http://localhost:8080/api/admin/wings/abc` with `admin` JWT -> `400 Bad Request` (`application/problem+json`, not `500`).
   - As `admin`:
     - `POST /api/admin/plans` creating `RD099` (`HO001`, `RD`, `5` yrs, `8.25%`, `totalAmt: "50000.00"`, `returnAmt: "62000.00"`) -> `201 Created` with `createdBy: "admin"`.
     - `PUT /api/admin/plans/RD099` updating `details` & `returnAmt` -> `200 OK`.
     - `PATCH /api/admin/plans/RD099/status` with `{ "status": "Inactive" }` -> `200 OK`.
     - Verify `GET /api/plans` (public) excludes `RD099` and `GET /api/plans/RD099` returns `404 Not Found`, while `GET /api/admin/plans/RD099` still returns `200 OK` with `status: "Inactive"`.
     - `PATCH /api/admin/plans/RD099/status` back to `"Active"` -> `200 OK` and verify `GET /api/plans/RD099` returns `200 OK`.
     - `DELETE /api/admin/plans/RD099` -> `204 No Content`.
     - Verify `DELETE /api/admin/branches/HO001` -> `409 Conflict`.
2. **Browser UI Walkthrough (`http://localhost:5173`):**
   - Sign in as `admin`:
     - Confirm Admin sidebar displays **Plans** as an active link under **Master Data** (`/admin/plans`) and `Reports` badge reads `P12` (not `P13`).
     - Open `/admin/plans`: verify all 4 seeded plans load with exact 2-decimal values; filter by Branch (`HO001` / `BR001`), Plan Type (`RD`), Status (`Active`/`Inactive`), and Search; create a plan, edit it, toggle it `Inactive` and back to `Active`, and delete it via the fixed-overlay `ConfirmModal` (also verify `Escape` dismisses the modal).
     - Spot-check `/admin/branches`, `/admin/wings`, `/admin/tds`, and `/admin/company` to verify shared primitives, overlay `ConfirmModal`, exact 2-decimal TDS strings, and `websiteUrl`/`cinNumber`/`panNumber` validation.
   - Sign in as `agent001` and `user001`:
     - Confirm portal overview greeting no longer hardcodes `"Real Life"` if company branding is customized, and sidebar/dashboard phase badges match `specs/roadmap.md`.
     - Confirm direct navigation to `/admin/plans` renders `/unauthorized` (`403 Access Denied`) and Sign Out navigates cleanly to `/login`.

### Pass Criteria
- [ ] All API smoke checks return expected HTTP status codes, string-serialized decimals, and RFC-7807 `ProblemDetail` payloads on error.
- [ ] `/admin/plans` and refactored Master Data pages complete create/edit/toggle/filter/delete flows cleanly with zero browser console or CORS errors.
- [ ] Public `GET /api/plans` strictly excludes `Inactive` plans, and non-admin roles cannot access `/admin/plans` or `/api/admin/plans/**`.

---

## 6. Backlog, Security & Constitutional Hygiene Checklist

- [ ] `interest_rate`, `total_amt`, `return_amt`, `tds_limit`, and `tds_percent` use `BigDecimal` / `DECIMAL(p,s)` serialized as JSON strings with zero `float`/`double` and zero JS `Number()` rounding drift (`specs/mission.md` Rule 1).
- [ ] `plan_type` (`RD`, `FD`, `MIS`, `ENDOWMENT`) is stored as a validated DB column so future 60% RD promotion rules remain data-driven (`specs/mission.md` Rule 2).
- [ ] Every `/api/admin/plans/**` endpoint enforces `ROLE_ADMIN` via both `SecurityConfig` and `@PreAuthorize("hasRole('ADMIN')")`, and public `/api/plans` never leaks `Inactive` plans (`specs/mission.md` Rule 3).
- [ ] All Phase 3 target backlog items (`H1`, `H5`–`H10`, `A1`, `M2`, `M7`–`M9`, `M11`, `M13`, `M15`, `L1`, `L2`, `L7`, `L8`) are implemented, verified, and checked off in [2026-12-15-phase-0-2-deep-review-backlog.md](../2026-12-15-phase-0-2-deep-review-backlog.md).
- [ ] [specs/roadmap.md](../roadmap.md) Phase 3 status and [README.md](../../README.md) Phase 3 endpoint/route docs are updated.
- [ ] `git status` contains only intended Phase 3 files (no `target/`, `node_modules/`, `dist/`, `.env`, or scratch files tracked) on branch `feat/phase-3-insurance-plan-management`.
