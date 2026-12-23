# Implementation Roadmap — Micro-Phase Delivery Plan

> **Role of This Document:** This roadmap sequences the entire Insurance Domain & MLM Web Portal into **15 small, thin vertical slices (Phases 0–14)**. Each phase delivers a cohesive, testable increment spanning database migration, Spring Boot API, React UI, and verification—building from Foundation & Auth through Master Data, Registration, Collections, MLM Tree, Payouts, Reports, Role Portals, and the Public Corporate Site.

---

## Global Definition of Done (Required for Every Phase)

No phase is marked complete until **all 4 gates pass**:
1. **Flyway Migration Gate:** New/updated `V{n}__*.sql` migrations apply cleanly from scratch on a fresh MySQL 8.x instance (plus deterministic dev seed data where relevant) with `spring.jpa.hibernate.ddl-auto=validate`.
2. **Backend Test Gate:** `mvn test` passes — covering unit tests for domain/financial logic and `MockMvc` API tests for validation, happy paths, and RBAC guards (`401`/`403`).
3. **Frontend Test & Build Gate:** `npm test` (Vitest + React Testing Library) and `npm run build` succeed cleanly with zero broken imports or lint errors.
4. **End-to-End Smoke Gate:** Verified locally against Docker Compose MySQL using seeded credentials across the affected user role(s).

---

## Phase Overview Map

| Phase | Slice Name | Core Capability Delivered | Status |
| :---: | :--- | :--- | :---: |
| **0** | Monorepo Scaffold & Local Infrastructure | Docker MySQL 8, Spring Boot 3 + Java 21, React 18 JS + Vite + Tailwind, health check | Complete |
| **1** | Core Auth, Stateless JWT & RBAC Shells | Login, BCrypt, JWT filter, password change/recovery, role-guarded SPA shells | Complete |
| **2** | Organization Master Data & Company Branding | Branches, Wings, TDS slabs, and configurable `company_info` (seeded) | Complete |
| **3** | Insurance & Investment Plan Management | `plan_master` CRUD, Active/Inactive lifecycle, Admin plan console | Complete |
| **4** | Admin User Management & Audit Foundation | `audit_logs`, Admin user creation, branch/role mapping, activate/deactivate | Pending |
| **5** | Member & Agent Registration, Nominees & Enrollment | 27-field validated registration, auto IBO codes, nominees, policy/installment schedule, Helpdesk lookup | Pending |
| **6** | KYC Document Storage & Policy Certificates | Filesystem KYC upload/download (`document_master`) + OpenPDF Policy Certificates | Pending |
| **7** | Collections Ledger, Receipts & Delayed Payments | Premium collections, Temp Receipts (reprint/NIL), OpenPDF payment receipts, overdue interest tracking | Pending |
| **8** | MLM Downlink Genealogy Tree | `agent_tree`, MySQL 8 recursive CTE queries, upline placement, interactive tree & tabular views | Pending |
| **9** | Commission & Payout Engine (Confirm / Undo) | Group/Spill commissions, TDS deduction, `DRAFT`/`CONFIRMED`/`UNDONE` workflow, agent payout gating | Pending |
| **10** | Vouchers, Cheques, Mailing Labels & Exports | `cheque_details`, Payout Analysis, OpenPDF vouchers/cheques/labels, Apache POI Excel/Word exports | Pending |
| **11** | Data-Driven Ranks, Promotions & C.M.D. Awards | `rank_master`, `cmd_reward_master`, 60% RD promotion rule engine, C.M.D. eligibility dashboard | Pending |
| **12** | Management Reporting Suite (16+ Reports) | Central Reports Dashboard: Agent/Branch/Wing/Plan/Date collections, Top Ten, Entry Audit Logs + exports | Pending |
| **13** | Agent & Policyholder Self-Service Portals | Complete `/agent/*` and `/user/*` dashboards, self-service profile/PAN/mobile edits, personal docs & statements | Pending |
| **14** | Public Corporate Portal, News CMS & Release Hardening | `news_events` CMS, public marketing site (`/`, `/about`, `/business-plan`, `/products`, `/legal`, `/contact`, `/news`), Nginx & final regression | Pending |

---

## Detailed Micro-Phases

### Phase 0 — Monorepo Scaffold & Local Infrastructure ✅ Complete
- **Status:** Complete (2026-12-14) — All 4 Global Definition of Done gates verified ([specs/2026-12-14-phase-0-monorepo-scaffold/](2026-12-14-phase-0-monorepo-scaffold/)).
- **Scope:** Bootstrap the monorepo (`backend/`, `frontend/`, `docker-compose.yml`), configure MySQL 8.x container, Spring Boot 3.x + Java 21 + Maven + Flyway (`V1__init.sql` baseline), React 18 (JS) + Vite + Tailwind CSS + Axios proxy.
- **Vertical Output:** `GET /api/health` returning DB connectivity status, rendered on a minimal frontend status page.
- **Verification:** `docker compose up -d mysql`, `mvn test`, `npm run build`, and live `/api/health` smoke check.

### Phase 1 — Core Authentication, Stateless JWT & RBAC Shells ✅ Complete
- **Status:** Complete (2026-12-14) — All 4 Global Definition of Done gates verified ([specs/2026-12-14-phase-1-core-auth-jwt-rbac/](2026-12-14-phase-1-core-auth-jwt-rbac/)).
- **DB Migration:** `security_question`, `user_login` (with `active` flag), `role_master`, plus seeded security questions and initial `ROLE_ADMIN` bootstrap account.
- **Backend API:** Spring Security 6 stateless JWT filter chain, `BCryptPasswordEncoder`, `POST /api/auth/login`, `POST /api/auth/change-password`, `POST /api/auth/recover-password`, global error handler.
- **Frontend UI:** `AuthContext`, Axios JWT/401 interceptor, `/login` screen (blocking empty submit, clearing password on `401`), and role-protected layout shells for `/admin/*`, `/agent/*`, `/user/*`.
- **Verification:** Auth/JWT unit & MockMvc RBAC tests (`401`/`403`/`200`), login form Vitest tests, manual login smoke test.

### Phase 2 — Organization Master Data & Company Branding ✅ Complete
- **Status:** Complete (2026-12-15) — All 4 Global Definition of Done gates verified ([specs/2026-12-15-phase-2-org-master-company-branding/](2026-12-15-phase-2-org-master-company-branding/)).
- **DB Migration:** `branch_master`, `wing_master` (surrogate `wing_id` + `UNIQUE(branch_code, wing)`), `tds_master`, `company_info` (seeded with *Real Life Creators India Limited* defaults).
- **Backend API:** Admin CRUD endpoints for `/api/admin/branches`, `/api/admin/wings`, `/api/admin/tds`, and `GET /api/company` + `PUT /api/admin/company`.
- **Frontend UI:** `CompanyContext` powering dynamic header/footer branding + Admin screens to manage branches, wings, TDS slabs, and company profile.
- **Verification:** CRUD + validation tests, Tailwind layout render check, seeded branch/wing/TDS verification.

### Phase 3 — Insurance & Investment Plan Management ✅ Complete
- **Status:** Complete (2026-12-23) — All 4 Global Definition of Done gates verified ([specs/2026-12-23-phase-3-insurance-plan-management/](2026-12-23-phase-3-insurance-plan-management/)).
- **DB Migration:** `plan_master` (`DECIMAL` rates/amounts, `policy_period`, `status` `Active`/`Inactive`, `branch_code` FK) + sample seed plans.
- **Backend API:** `GET /api/plans` (public active plans & admin all plans), `POST/PUT /api/plans`, `PATCH /api/plans/{planCode}/status` with `BigDecimal` validation (`Persistable<String>` for assigned `plan_code` PK, string-serialized `BigDecimal` DTOs).
- **Frontend UI:** Admin Plan Management table, create/edit modal/form, and Active/Inactive toggle (recommended to extract shared `FormField` / `AlertBanner` / accessible `ConfirmModal` primitives — see [Phase 0–2 Deep Review Backlog](2026-12-15-phase-0-2-deep-review-backlog.md)).
- **Verification:** Precision & status transition tests, UI form validation tests, smoke test creating and toggling a plan.

### Phase 4 — Admin User Management & Audit Foundation
- **DB Migration:** `audit_logs` table for governance and daily entry tracking (standardize new audit columns on `DATETIME(6)` UTC; see [Phase 0–2 Deep Review Backlog](2026-12-15-phase-0-2-deep-review-backlog.md) for `@Version` optimistic locking, pagination, and Testcontainers MySQL 8 persistence test upgrades).
- **Backend API:** `POST /api/admin/users`, `GET /api/admin/users`, `PATCH /api/admin/users/{id}/status`, `PUT /api/admin/users/{id}/roles` (branch mapping, role rights, activate/deactivate, audit logging).
- **Frontend UI:** `/admin/users/create` and Admin User Directory with search/filter and active/inactive switch.
- **Verification:** RBAC enforcement tests (non-admin rejected with `403`), deactivated user blocked at `/api/auth/login`.

### Phase 5 — Member & Agent (IBO) Registration, Nominees & Policy Enrollment
- **DB Migration:** `registration` (including `person_type`, `city`, `state`, `pincode`, `occupation`), `nominee_details`, `policy_enrollment`, and `installment_schedule`.
- **Backend API:** `POST /api/registrations` (transactional creation of registration, nominee, `user_login`, `role_master`, policy enrollment, installment schedule, and auto-generated unique `associates_code`), `GET/PUT /api/registrations` (with edit audit logging), directory filters (city, branch, date, status), and 360-degree Admin Helpdesk lookup.
- **Frontend UI:** Full 27-field Registration Form with dual-layer client validation (names, 10-digit mobile, 6-digit pincode, age 18–99, email, numeric payment fields, amount in words), Member/Agent Directory, and Admin Helpdesk view.
- **Verification:** Exhaustive field-validation tests (backend + frontend), IBO code uniqueness tests, Helpdesk lookup smoke check.

### Phase 6 — KYC Document Storage & Policy Certificates
- **DB Migration:** `document_master` (filesystem `storage_path`, `mime_type`, `file_size`, `user_id`, `remark`) and `certificate_details`.
- **Backend API:** Secure multipart KYC upload/list/download/delete (`/api/documents`) with MIME/size validation and RBAC checks; certificate issuance (`POST /api/certificates`) + OpenPDF Policy Certificate download (`GET /api/certificates/{certNo}/pdf`).
- **Frontend UI:** Admin KYC document manager on member profiles + Policy Certificate issuance & PDF preview/download view.
- **Verification:** Path-traversal & MIME/size rejection tests, RBAC download isolation test, generated PDF non-empty validation.

### Phase 7 — Collections Ledger, Temporary Receipts & Delayed Payments
- **DB Migration:** `collection_details` (referencing `wing_id BIGINT FK -> wing_master(wing_id)` with date/plan/`wing_id` indexes) and `temp_receipts`.
- **Backend API:** Record premium/business collections (`POST /api/collections`), policy renewals, temporary receipts (`POST /api/receipts/temp`, reprint, NIL report), OpenPDF single & batch payment receipts, and overdue installment + interest calculation (`GET /api/reports/delayed-payments`).
- **Frontend UI:** Admin Collection Entry screen, `/admin/temp-receipts`, receipt print/batch-print triggers, and `/admin/reports/delayed-payments`.
- **Verification:** `BigDecimal` installment/overdue-interest calculation tests, NIL report edge-case tests, receipt PDF check.

### Phase 8 — MLM Downlink Genealogy Tree
- **DB Migration:** `agent_tree` (referencing `wing_id BIGINT FK -> wing_master(wing_id)`, indexed on `parent_code` and `wing_id`).
- **Backend API:** Upline sponsor (`parent_code`) placement validation on IBO registration, MySQL 8 `WITH RECURSIVE` downlink traversal endpoints (`GET /api/tree/{associatesCode}`), wing/rank filtering, and tabular downlink export data.
- **Frontend UI:** Interactive visual downlink tree component + filterable tabular genealogy view for Admin (organization-wide / per-agent lookup) and reusable for Agent **My Networks**.
- **Verification:** Multi-level recursive query tests (cycle prevention, wing filtering, root vs. leaf nodes) and interactive tree render test.

### Phase 9 — Commission & Payout Engine (Group/Spill, TDS & Confirm/Undo)
- **DB Migration:** `payout_details` (referencing `wing_id BIGINT FK -> wing_master(wing_id)`, extended with `gross_amount`, `tds_amount`, `payout_cycle`, `commission_type`, `status` `DRAFT`/`CONFIRMED`/`UNDONE`, and `(user_id, c_date, status)` index) + extend `tds_master` with structured applicability fields (e.g., `pan_required`/`has_pan` and `active` flag) so TDS slab selection is data-driven without hardcoding `tds_id` values.
- **Backend API:** `@Transactional` payout batch generator (`POST /api/payouts/calculate`) supporting Daily/Weekly/Monthly Group & Spill commissions and `tds_master` slab deductions; `POST /api/payouts/{batchOrId}/confirm` and `POST /api/payouts/{batchOrId}/undo`; strict filter ensuring agents only read `CONFIRMED` payouts.
- **Frontend UI:** Admin Payout Generation workbench with preview table, TDS breakdown, and **Confirm Payout / Undo Payout** actions with confirmation guards.
- **Verification:** Deterministic `BigDecimal` commission & TDS slab tests, transactional Confirm/Undo rollback & visibility tests.

### Phase 10 — Income Vouchers, Cheques, Mailing Labels & Office Exports
- **DB Migration:** `cheque_details`.
- **Backend API:** Income Vouchers & Summaries, Payout Analysis (collections vs. distributed payouts), Cheque Printing/Edit/Reprint (`GET/POST/PUT /api/payouts/cheques`), OpenPDF endpoints for Income Vouchers, Commission Cheques, and Batch Mailing Address Labels, plus Apache POI Excel (`.xlsx`) & Word (`.docx`) export endpoints.
- **Frontend UI:** `/admin/payouts/cheques`, Payout Analysis dashboard, voucher/cheque/label print actions, and Excel/Word download buttons.
- **Verification:** OpenPDF & Apache POI output structure tests (valid PDF/XLSX/DOCX headers & row counts), cheque reprint audit check.

### Phase 11 — Data-Driven Ranks, Promotions & C.M.D. Awards
- **DB Migration:** `rank_master` (10-level promotion quota ladder) and `cmd_reward_master` (10-level C.M.D. target & prize slabs), seeded from `insurance-domain.md` Sections 7.1–7.2.
- **Backend API:** Promotion eligibility evaluator (`GET /api/promotions/status`) enforcing the **minimum 60% Recurring Deposit (RD) collection rule** + business target; C.M.D. Awards eligibility tracker (`GET /api/rewards/cmd`); Admin CRUD to manage rank/reward rules without code deploys.
- **Frontend UI:** `/admin/promotions` and `/admin/cmd-rewards` dashboards plus Admin configuration editors for rank quotas and prize slabs.
- **Verification:** Unit tests verifying 59.9% RD fails promotion while 60.0% RD + target passes; C.M.D. slab boundary tests.

### Phase 12 — Management Reporting Suite (16+ Reports)
- **DB Migration:** Any additional composite reporting indexes required after query plan review (`EXPLAIN`).
- **Backend API:** Central Reports API (`/api/reports/summary`, `/api/reports/collections/agent`, `/api/reports/collections/branch`, `/api/reports/collections/wing`, `/api/reports/collections/plan`, `/api/reports/collections/date`, `/api/reports/top-ten`, `/api/reports/entries`) with date/branch/wing/rank/plan filters and Apache POI Excel / OpenPDF export options.
- **Frontend UI:** `/admin/reports`, `/admin/reports/branch-collection`, `/admin/reports/wing-collection`, `/admin/reports/top-ten`, `/admin/reports/entries`, and remaining operational reports with shared filter bar & export actions.
- **Verification:** Aggregation accuracy tests against seeded multi-branch/multi-wing dataset; cross-check report totals against ledger sums.

### Phase 13 — Agent & Policyholder Self-Service Portals
- **DB Migration:** None expected (reuses normalized schema; any minor UX preference columns if needed).
- **Backend API:** Self-scoped endpoints (`/api/agent/dashboard`, `/api/agent/profile`, `/api/user/dashboard`, `/api/user/profile`, `/api/user/policies`) enforcing strict ownership checks (`principal == resource owner`) for PAN/mobile updates, personal policy maturity/payment views, receipts, certificates, confirmed payouts, targets, and **My Networks**.
- **Frontend UI:** Polished `/agent/*` portal (dashboard, profile edit, active plans, My Networks tree, confirmed payout/TDS statements, targets/ranks/C.M.D. awards) and `/user/*` portal (dashboard, profile edit, plan catalog, personal policy maturity & installments, receipts, certificate downloads).
- **Verification:** Horizontal privilege-escalation tests (Agent A cannot view Agent B's payouts; User A cannot download User B's certificate) + end-to-end UI smoke pass for both roles.

### Phase 14 — Public Corporate Portal, News/Events CMS & Release Hardening
- **DB Migration:** `news_events` table + seed announcements.
- **Backend API:** Public read endpoints (`GET /api/public/news`, `GET /api/plans`, `GET /api/company`) and Admin News & Events CRUD (`/api/admin/news`).
- **Frontend UI:** Complete public corporate portal (`/`, `/about`, `/business-plan` with visual income/rank diagrams, `/products` live from `/api/plans`, `/legal`, `/contact`, `/news`) dynamically branded from `company_info`, plus Admin News & Events CMS.
- **Hardening & Release Readiness:** Production Nginx reverse-proxy template, environment variable audit (no hardcoded prod secrets), close all remaining security/operational items in [Phase 0–2 Deep Review Backlog](2026-12-15-phase-0-2-deep-review-backlog.md) (profile-separated dev seeds & JWT secret, auth rate limiting/constant-time recovery/JWT invalidation, `.anyRequest().denyAll()`, graceful shutdown), full Maven + Vitest + build suite, and complete end-to-end walkthrough across Public, Admin, Agent, and Policyholder journeys.

---

## Tracked Technical Debt & Review Backlogs

- **2026-12-15 — [Phase 0–2 Deep Review Backlog](2026-12-15-phase-0-2-deep-review-backlog.md):** Consolidates all verified findings from the 3-perspective review (Backend & Security, Frontend & API Contracts, Specs/Tests/Ops) mapped to Phases 3, 4, 9, and 14 so nothing is lost between vertical slices.
