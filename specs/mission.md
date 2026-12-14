# Project Mission & Constitution — Insurance Domain & MLM Web Portal

> **Role of This Document:** This is the product constitution for the Insurance Domain & Multi-Level Marketing (MLM) Web Portal. It defines *what* we are building, *why* it exists, *who* it serves, and the **hard constitutional rules** that every implementation decision must uphold. All technical architecture and delivery phases derive from this document and [insurance-domain.md](../insurance-domain.md).

---

## 1. Mission Statement

Build a unified, audit-grade full-stack web portal that modernizes regional **Insurance & Investment Policy Administration** and **Multi-Level Marketing (MLM) Agent / IBO Network Management**—replacing error-prone manual ledgers and legacy web tooling with a centralized, automated, role-secured system that guarantees financial accuracy, transparent agent payouts, and real-time operational reporting.

---

## 2. Product Scope & Brand Identity

- **Full-Spec Commitment:** This project commits to delivering the complete portal specified in `insurance-domain.md`:
  1. **Public Corporate Portal:** Responsive marketing and information site (`Home`, `About Us`, `Business Plan`, live `Products` catalog, `Legal`, `Contact Us`, `News & Events`, and unified `Login`).
  2. **Administrator / Entry Operator Portal (`ROLE_ADMIN` — MLM Blaster):** Complete governance over branches, wings, insurance plans, user accounts/rights, member & agent registration, KYC documents, policy certificates, collections, temporary receipts, MLM downlink genealogy, commission/TDS payouts (Confirm/Undo), cheques, mailing labels, rank promotions, C.M.D. awards, and 16+ management reports.
  3. **Agent / IBO Portal (`ROLE_AGENT`):** Self-service profile/PAN/mobile updates, active plan lookup, interactive **My Networks** downlink genealogy visualization, confirmed payout & TDS statements, collection targets, rank promotion progress, and C.M.D. awards tracking.
  4. **Policyholder Portal (`ROLE_USER`):** Self-service profile/PAN/phone updates, plan browsing, personal policy maturity & installment status, receipts, downloadable/printable policy certificates, and company announcements.
- **Configurable Brand Identity:** Corporate identity (company name, head office/branch addresses, legal metadata, contact details) is **database-driven via `company_info`** rather than hardcoded in templates, seeded by default with **Real Life Creators India Limited** from the reference specification.

---

## 3. Core Problems Solved

1. **Eliminate Financial Calculation Errors:** Automate interest, maturity return calculations, multi-level Group/Spill commissions, and TDS slab deductions to remove clerical arithmetic mistakes.
2. **Centralize & Normalize Records:** Replace duplicated regional branch registers and paper ledgers with a single ACID-compliant relational source of truth.
3. **Accelerate Management Visibility:** Turn slow manual reporting into instant, filterable multi-dimensional dashboards (Agent-wise, Branch-wise, Wing-wise, Plan-wise, Date-wise collections, Delayed Payments, Top Ten, Entry Audit Logs, and Payout Analysis).
4. **Enforce Access Governance:** Replace ad-hoc access with centralized stateless JWT authentication and strict Role-Based Access Control (RBAC).
5. **Retain Operational Print & Export Readiness:** Reduce paper dependency while producing authoritative, printable PDFs (receipts, policy certificates, income vouchers, commission cheques, mailing labels) and Excel/Word exports where operations require them.

---

## 4. Constitutional Rules (Hard Non-Negotiables)

Every feature, schema migration, API endpoint, and UI workflow **must** comply with these three non-negotiable pillars:

### Rule 1 — Strict Financial Precision & Auditability
- **Zero Floating-Point Money:** Every monetary amount, interest rate, commission percentage, and TDS value must use exact decimal types (`BigDecimal` in Java, `DECIMAL(p,s)` in MySQL)—never `float` or `double`.
- **Atomic Financial Workflows:** All multi-step state mutations (registrations with initial collections, commission/payout generation, Confirm/Undo payout batches, receipt issuance) must execute inside `@Transactional` boundaries.
- **Confirm / Undo Payout Safeguard:** Payout calculations must follow a gated lifecycle (`DRAFT` -> `CONFIRMED` or `UNDONE`). Administrators must verify and confirm a payout batch before earnings become visible to Agents (`ROLE_AGENT`).
- **Mandatory Audit Trails:** Profile edits, daily registrations/entries, payout state transitions, and user role/status changes must be recorded in persistent audit logs.

### Rule 2 — Data-Driven Business Rules
- **No Hardcoded Ladders or Tax Slabs:** Commission rules, TDS thresholds/percentages (`tds_master`), rank promotion quotas (`rank_master`), and C.M.D. award prize slabs (`cmd_reward_master`) must live in database configuration tables—never hardcoded in Java/JS conditionals.
- **Explicit Reconciliation of Rank Ladders:** Because the reference specification contains slightly different rank labels between the Promotion Quota ladder and the C.M.D. Awards ladder, both ladders are modeled as explicit, database-driven configuration tables with clean level mapping.
- **Mandatory 60% RD Qualification Rule:** Rank promotion eligibility must programmatically enforce a **minimum of 60% Recurring Deposit (RD) Payment Plan Collection** alongside the rank's total business target.

### Rule 3 — Admin-Initiated Onboarding, Strict KYC & RBAC
- **No Public Self-Service IBO/Member Signup:** All Agent (IBO) and Policyholder registrations are initiated exclusively by authenticated Administrators/Entry Operators to preserve KYC integrity, branch/wing assignment, and upline sponsor (`parent_code`) placement. Unique IBO/Associate codes are generated automatically by the backend.
- **Dual-Layer Input Validation:** All 27 registration fields and login/transactional forms must enforce client-side validation in React for instant UX feedback *and* strict server-side Bean Validation (`@Valid`) at the Spring Boot API boundary.
- **Role-Scoped Enforcement at Every Boundary:** Every protected REST endpoint must enforce role authorization (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`) on the backend via Spring Security, mirrored by route guards in the frontend. Agents and Policyholders may only access records scoped to their own identity or authorized downlink tree.

---

## 5. Explicit v1 Scope Boundaries (Out of Scope)

Per `insurance-domain.md` Section 9, the following are explicitly excluded from the v1 release (while keeping the architecture clean to add them later):
1. **No Public Self-Service IBO Registration:** Onboarding remains strictly admin-controlled.
2. **No Automated SMS Gateway Integration:** Policyholder/agent SMS alerts are deferred.
3. **Regional Multi-Branch Scale:** Designed for regional multi-branch operations rather than global multi-currency / multi-tenant deployments.
4. **Single-Language UI:** English-only UI; multi-language (`i18n`) localization is deferred.
5. **Text & Image Product Catalog:** No embedded video streaming/walkthroughs in product overviews.

---

## 6. Success Criteria

The v1 portal is mission-complete when:
- All 6 core functional modules (Registration, User & Role Rights, Plan Management, Collection Management, Downlink Tree Management, Payouts) and the Public Corporate Portal operate end-to-end against MySQL 8.
- Financial workflows pass automated precision, TDS, 60% RD promotion, and Confirm/Undo transactional tests with zero rounding drift.
- All 16+ documented management reports, interactive MLM downlink trees, printable PDFs (receipts, certificates, vouchers, cheques, mailing labels), and Excel/Word exports work with seeded data.
