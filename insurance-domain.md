# Insurance Domain & Multi-Level Marketing (MLM) Web Portal — Project Specification

> **Purpose of This Document:** This file is a comprehensive project specification and architectural reference distilled from the *Insurance Domain Project Report (React, Spring Boot & MySQL)*. It is intended to onboard developers and AI coding agents so they understand **what** system they are building, **why** it exists, **how** it is architected, and **what** domain rules, data models, APIs, and constraints govern it.

---

## 1. Project Overview & Core Intent

The **Insurance Domain & Multi-Level Marketing (MLM) Web Portal** (modeled after the *Real Life Creators India Limited* portal) is an integrated full-stack web application that unifies two tightly coupled business domains:

1. **Insurance & Investment Policy Administration:** Managing branches, insurance/investment plans (with maturity periods, interest rates, and expected returns), policyholder onboarding, KYC documents, nominees, premium collections, delayed-payment tracking, temporary receipts, and policy certificate issuance.
2. **Multi-Level Marketing (MLM) Agent / IBO Network Management:** Managing Independent Business Owners (IBOs / Agents) organized into hierarchical multi-level downlink trees and business wings, calculating group/spill commissions and Tax Deducted at Source (TDS) payouts, tracking collection targets, evaluating rank promotions, and administering C.M.D. (Chairman & Managing Director) awards/prizes.

---

## 2. Why This Project Exists (Problem Statement & Origin)

This project was conceived to solve **two layers of problems**: eliminating error-prone manual operations in regional insurance/MLM organizations, and modernizing a legacy monolithic web architecture.

### 2.1 Operational Pain Points (Manual / Clerical Legacy Workflow)
Prior to this system, core insurance and agent-management operations relied heavily on physical ledgers, branch registers, and manual calculations:
- **Manual Core Processes:** Agent/policyholder registration, policy tracking, and commission calculations were performed clerically.
- **High Financial Error Rates:** Manual arithmetic for interest, maturity amounts, TDS deductions, and multi-level agent payouts frequently introduced calculation mistakes.
- **Paperwork & Audit Friction:** Excessive physical documentation made filing, auditing, searching, and retrieving historical policyholder or agent records slow and cumbersome.
- **Data Redundancy:** Branch registers and physical ledgers duplicated customer and transaction records across offices.
- **Slow Management Reporting:** Compiling agent-wise, branch-wise, wing-wise, plan-wise, date-wise, and delayed-payment reports required significant manual effort and manpower.
- **Weak Security & Access Control:** Lack of centralized authentication and role-based permissions made operational data vulnerable and difficult to govern.

### 2.2 Technical Modernization Context
The reference report also represents a **re-architecture from a legacy stack** (server-rendered `.jsp` pages, `web.xml`, JavaBeans, Flash UI elements, and direct JDBC-ODBC connections to Oracle/MS Access) to a **modern decoupled three-tier web stack** (`React.js` + `Spring Boot` + `MySQL`), resolving legacy maintainability, performance, and security bottlenecks.

### 2.3 Core System Objectives
- Centralize policyholder, agent (IBO), branch, wing, plan, collection, and payout records in a single ACID-compliant relational database.
- Automate complex financial calculations (interest, maturity, commissions, TDS) to eliminate human calculation errors.
- Provide instant lookup, dynamic filtering, interactive MLM downlink genealogy visualization, and real-time operational/financial reports.
- Enforce centralized authentication and granular Role-Based Access Control (RBAC) across Administrators, Agents, and Policyholders.
- Reduce clerical workload, operational turnaround time, and paper dependency while retaining printable outputs (receipts, certificates, income vouchers, commission cheques, mailing labels).

---

## 3. Major Architectural Decisions & Rationale

| Decision Area | Chosen Architecture / Approach | Rationale |
| :--- | :--- | :--- |
| **System Topology** | **Decoupled 3-Tier Architecture** (React SPA + Spring Boot REST API + MySQL 8.x) | Separates presentation, business logic, and persistence; enables independent scaling, cleaner testing, and responsive UX without full-page server reloads. |
| **Frontend Stack** | **React.js 18+** (Vite/npm, React Router, Context API, Axios, CSS3/Tailwind) | Component reusability across dashboards, registration forms, filterable report tables, and interactive downlink tree visualizers; Virtual DOM performance; replaces legacy JSP & Flash UI. |
| **Backend Stack** | **Java 17 / 21 LTS + Spring Boot 3.x** (Spring Web, Spring Data JPA/Hibernate, Spring Security, Jakarta Bean Validation, embedded Tomcat) | Enterprise-grade layered backend (`Controller -> Security Filter -> Service -> Repository`); eliminates boilerplate JDBC/SQL; enforces `@Transactional` integrity for financial workflows. |
| **Database Engine** | **MySQL 8.x (InnoDB)** with HikariCP connection pooling | Full ACID compliance, foreign-key referential integrity, indexing for multi-dimensional aggregation reports, and native SQL types replacing legacy Oracle/MS Access types. |
| **Authentication & Authorization** | **Stateless JWT + Spring Security + BCrypt + RBAC** (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`) | Secures every REST endpoint without server-side session affinity; BCrypt hashes passwords and security recovery answers; Axios interceptors attach JWT Bearer tokens; React Router guards `/admin/*`, `/agent/*`, and `/user/*`. |
| **Input Validation** | **Dual-Layer Validation** (React client-side regex/state checks + Spring Boot `@Valid` / `jakarta.validation`) | Delivers instant user feedback in the UI while guaranteeing strict data integrity at the API boundary. |
| **Financial Precision & Safeguards** | **`BigDecimal` / `DECIMAL(p,s)` + `@Transactional` + Confirm/Undo Payout workflow** | Prevents floating-point rounding errors in interest, commissions, and TDS; allows administrators to calculate, verify, confirm, or undo payout batches before exposing earnings to agents. |
| **Onboarding Governance** | **Admin-Initiated Registration (No Public IBO Self-Signup)** | Preserves strict KYC verification and branch/wing/upline placement control; backend automatically generates unique IBO/Associate codes upon registration. |
| **Deployment Model** | **Nginx/CDN serving React bundle + Reverse Proxy (`/api/*`) -> Spring Boot (`:8080`) -> MySQL (`:3306` over JDBC/SSL)** | Standard production topology supporting HTTPS termination, internal-only DB networking, and automated daily database backups. |

### 3.1 High-Level Component Architecture

```mermaid
flowchart TB
    subgraph Client["Client Tier — React.js 18+ SPA (Browser)"]
        UI["React UI Components\n(Admin/Agent/User Dashboards, Forms, Reports, Downlink Tree)"]
        Router["React Router & Context API\n(Protected Routes: /admin/*, /agent/*, /user/*, Auth State)"]
        Axios["API Service Layer\n(Axios HTTP Client + JWT Bearer Interceptor)"]
    end

    subgraph Server["Application Tier — Spring Boot 3.x (Embedded Tomcat :8080)"]
        Controllers["REST Controllers\n(/api/auth, /api/registrations, /api/plans, /api/payouts, /api/reports)"]
        Security["Spring Security\n(Stateless JWT Filter Chain, BCrypt, RBAC)"]
        Services["Service Layer (@Transactional)\n(Registration, Commission/Payout, TDS, Downlink Tree, Reports)"]
        JPA["Spring Data JPA / Hibernate ORM"]
    end

    subgraph Data["Data Tier — MySQL 8.x (InnoDB :3306)"]
        Tables["14 Normalized Core Tables\n(branch_master, plan_master, registration, user_login, agent_tree, payout_details, etc.)"]
        Agg["Indexes, Foreign Key Constraints & Reporting Aggregations"]
    end

    UI --> Router --> Axios
    Axios -- "HTTPS / JSON (REST + Bearer JWT)" --> Security
    Security --> Controllers --> Services --> JPA
    JPA -- "JDBC / SSL (HikariCP)" --> Tables
    Tables --- Agg
```

### 3.2 Request Lifecycle (Authentication & Transactional Operations)

```mermaid
sequenceDiagram
    actor User as User / Agent / Admin
    participant React as React SPA
    participant API as Spring Boot REST API
    participant DB as MySQL 8.x

    User->>React: Enter credentials & submit Login
    React->>API: POST /api/auth/login (JSON)
    API->>DB: SELECT user_login & role_master (JPA)
    DB-->>API: User record + BCrypt password_hash + role
    API-->>React: 200 OK + JWT Token & Role (or 401 Unauthorized)
    React-->>User: Store JWT & route to role dashboard

    User->>React: Submit transactional action (e.g., Registration / Payout)
    React->>API: POST /api/payouts (Authorization: Bearer <JWT>)
    API->>DB: Validate, calculate (@Transactional), INSERT/COMMIT
    DB-->>API: Saved Entity + Generated ID
    API-->>React: 201 Created (JSON Response)
```

---

## 4. User Roles & Capabilities (RBAC)

The system serves three distinct user roles, all authenticating through a unified JWT login portal and redirected to role-scoped dashboards:

### 4.1 Administrator / Entry Operator (`ROLE_ADMIN`)
Full operational and governance authority via the **Admin Panel (MLM Blaster)**:
- **User & Access Management:** Create internal/external users, assign branch and granular role rights, activate/deactivate accounts, rotate admin passwords.
- **Organization & Product Setup:** Create/manage organizational branches (`branch_master`), configure business wings (`wing_master`), create/update/activate/deactivate insurance plans (`plan_master`), manage TDS rules (`tds_master`), update global company info and news/events.
- **Member & Policy Administration:** Register Agents (IBOs) and Policyholders (with auto-generated unique IBO/Associate codes), edit member profiles with audit logging, filter/search member directories (by city, branch, date, status), manage KYC documents, issue and print policy certificates, handle policy renewals, and run 360-degree Helpdesk lookups.
- **Collections & Receipts:** Record premium/business collections, manage temporary receipt entries (reprint & NIL reports), print single or batch payment receipts.
- **MLM & Payout Operations:** Inspect organization-wide or agent-specific downlink genealogy trees, calculate daily/weekly/monthly Group and Spill commissions, apply TDS deductions, execute **Confirm Payout / Undo Payout** workflows, generate Income Vouchers & Income Summaries, run Payout Analysis (collections vs. distributed payouts), print/edit/reprint commission cheques (with Excel/Word export), and batch-print mailing address labels.
- **Targets, Promotions & Reporting:** Manage rank promotions, track C.M.D. Awards eligibility/prizes, and run 16+ management reports (Agent-wise, Branch-wise, Wing-wise, Plan-wise, Date-wise collections, Delayed Payments, Top Ten List, Entry Details audit logs).

### 4.2 Agent / Independent Business Owner — IBO (`ROLE_AGENT`)
Field sales and network-building user:
- Authenticate securely via auto-generated **IBO / Associate Code** and password; change password.
- View and edit personal profile, including PAN card and mobile number updates.
- View active insurance plans and relevant reports.
- Inspect **My Networks** (interactive multi-level downlink genealogy tree by wing and rank).
- View confirmed payout/commission statements and TDS deductions.
- Track collection targets, rank promotion progress, and earned C.M.D. prizes/awards.

### 4.3 User / Policy Holder (`ROLE_USER`)
End-customer investing in company insurance/investment plans:
- Authenticate securely using system-issued credentials; change password.
- View and edit profile details (phone number and PAN card number).
- Browse available insurance/investment plans and view personal policy plan details.
- Check policy maturity dates, investment details, and premium payment status; pay premiums / view receipts.
- Receive and download/print issued policy certificates.
- View company news, announcements, and legal/contact information.

---

## 5. Functional Modules & Portal Structure

### 5.1 Six Core Functional Modules
1. **Registration Module:** Admin/operator registration of Agents (IBOs) and Policyholders, automatic generation of unique IBO/Associate codes, nominee capture, bank/KYC capture, shared JWT login, security-question recovery, and password change.
2. **User Creation & Role-Wise Rights Module:** Account creation, branch mapping, role assignment (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`), and account activation/deactivation.
3. **Plan Management Module:** CRUD and Active/Inactive status management for insurance/investment plans (duration/policy period, interest rate, total policy amount, expected return amount, associated branch).
4. **Collection Management Module:** Tracking of premium and business monetary collections across branches, agents, wings, and plans. Supports five core collection reports (**Agent-wise, Branch-wise, Wing-wise, Plan-wise, Date-wise**), plus **Delayed Payments** (overdue installments & interest) and **Temporary Receipts** (entry, reprint, NIL report).
5. **Down Link Tree Management Module:** Hierarchical MLM genealogy tracking (`parent_code` -> `associates_code`, `wing`, `rank_name`, `plan_code`) powering both interactive tree visualizations and tabular reports.
6. **Payout Module:** Automated commission engine supporting daily, weekly, or monthly cycles (Group & Spill commissions), automatic TDS slab application from `tds_master`, **Confirm Payout** / **Undo Payout** transactional safeguards, Income Vouchers, Payout Analysis (collections vs. payouts), and Cheque Printing logs with export support.

### 5.2 Public & Shared Web Portal Pages
In addition to authenticated role dashboards, the React SPA includes a public corporate/marketing portal:
- **Home Page:** Responsive landing page with modern CSS animations and quick navigation.
- **About Us:** Company profile, mission, and leadership information.
- **Business Plan:** Visual diagrams explaining income plans, rank promotion quotas, and commission structures.
- **Products:** Dynamic catalog of active insurance/investment plans fetched from `GET /api/plans`.
- **Legal:** Corporate compliance documents (Certificate of Incorporation, PAN Card, compliance certificates).
- **Contact Us:** Head office and regional branch addresses, phone numbers, and inquiry details.
- **News & Events:** Company announcements feed backed by an Admin CRUD interface.
- **Login Page:** Unified JWT authentication entry point routing users by role.

---

## 6. Database Schema & Domain Model (MySQL 8.x InnoDB)

The report specifies **14 normalized relational tables** mapped to Spring Data JPA `@Entity` classes.

### 6.1 Entity Relationship Overview

```mermaid
erDiagram
    branch_master ||--o{ plan_master : "offers"
    branch_master ||--o{ wing_master : "configures"
    plan_master ||--o{ registration : "selected_in"
    security_question ||--o{ registration : "referenced_by"
    security_question ||--o{ user_login : "secures"
    registration ||--o{ nominee_details : "has"
    registration ||--o{ role_master : "assigned"
    registration ||--|| user_login : "authenticates_via"
    user_login ||--o| agent_tree : "genealogy_node"
    wing_master ||--o{ agent_tree : "places"
    plan_master ||--o{ agent_tree : "linked_plan"
    user_login ||--o{ document_master : "owns_kyc"
    user_login ||--o{ certificate_details : "issued"
    user_login ||--o{ payout_details : "earns"
    plan_master ||--o{ payout_details : "for_plan"
    user_login ||--o{ collection_details : "transacts"
    plan_master ||--o{ collection_details : "for_plan"
```

### 6.2 Table Specifications (14 Baseline Tables)

1. **`branch_master`** — Organizational branch offices
   - `branch_code` `VARCHAR(10)` **PK**
   - `branch_name` `VARCHAR(25)` NOT NULL
   - `enter_date` `DATE` NOT NULL
   - `address` `VARCHAR(50)` NOT NULL
   - `city` `VARCHAR(20)` NOT NULL
   - `contact` `VARCHAR(15)` NOT NULL

2. **`plan_master`** — Insurance & investment plan definitions
   - `plan_code` `VARCHAR(12)` **PK**
   - `plan_name` `VARCHAR(30)` NOT NULL
   - `policy_period` `INT` NOT NULL *(duration in years)*
   - `interest_rate` `DECIMAL(4,2)` NOT NULL *(rate %)*
   - `return_amt` `DECIMAL(12,2)` NOT NULL *(expected returns)*
   - `total_amt` `DECIMAL(12,2)` NOT NULL *(total policy amount)*
   - `created_by` `VARCHAR(25)` NOT NULL
   - `created_date` `DATE` NOT NULL
   - `details` `VARCHAR(100)` NOT NULL
   - `status` `VARCHAR(10)` NOT NULL *(`Active` / `Inactive`)*
   - `branch_code` `VARCHAR(10)` **FK** -> `branch_master(branch_code)`

3. **`registration`** — Core registration profile for Policyholders and Agents (IBOs)
   - `reg_number` `VARCHAR(15)` **PK**
   - `associates_code` `VARCHAR(15)` UNIQUE *(referral / IBO code)*
   - `plan_code` `VARCHAR(12)` **FK** -> `plan_master(plan_code)`
   - `first_name` `VARCHAR(25)` NOT NULL, `middle_name` `VARCHAR(25)` NULL, `last_name` `VARCHAR(25)` NOT NULL
   - `dob` `DATE` NOT NULL, `age` `INT` NOT NULL *(18–99)*, `gender` `VARCHAR(10)` NOT NULL
   - `address` `VARCHAR(100)` NOT NULL
   - `aadhaar_no` `VARCHAR(12)` NULL, `pan_no` `VARCHAR(15)` NULL
   - `email` `VARCHAR(50)` NOT NULL UNIQUE, `mobile` `VARCHAR(10)` NOT NULL
   - `quest_id` `VARCHAR(4)` **FK** -> `security_question(quest_id)`
   - `bank_name` `VARCHAR(35)` NOT NULL, `acc_number` `VARCHAR(20)` NOT NULL, `ifsc_code` `VARCHAR(15)` NOT NULL

4. **`nominee_details`** — Nominees linked to registered members
   - `nominee_id` `VARCHAR(15)` **PK**
   - `reg_number` `VARCHAR(15)` **FK** -> `registration(reg_number)`
   - `name` `VARCHAR(40)` NOT NULL, `dob` `DATE` NOT NULL, `age` `INT` NOT NULL, `gender` `VARCHAR(10)` NOT NULL
   - `address` `VARCHAR(100)` NOT NULL, `city` `VARCHAR(25)` NOT NULL
   - `email` `VARCHAR(50)` NOT NULL, `mobile` `VARCHAR(10)` NOT NULL

5. **`role_master`** — Role assignments for Admins, Agents, and Policyholders
   - `role_id` `INT` **PK** AUTO_INCREMENT
   - `reg_number` `VARCHAR(15)` **FK** -> `registration(reg_number)`
   - `role_name` `VARCHAR(25)` NOT NULL *(`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`)*
   - `assign_date` `DATE` NOT NULL, `created_by` `VARCHAR(25)` NOT NULL

6. **`user_login`** — BCrypt-hashed credentials & recovery answers
   - `user_id` `BIGINT` **PK** AUTO_INCREMENT
   - `username` `VARCHAR(30)` NOT NULL UNIQUE *(login username or IBO code)*
   - `password_hash` `VARCHAR(255)` NOT NULL *(BCrypt hash)*
   - `reg_number` `VARCHAR(15)` UNIQUE **FK** -> `registration(reg_number)`
   - `quest_id` `VARCHAR(4)` **FK** -> `security_question(quest_id)`
   - `answer_hash` `VARCHAR(255)` NOT NULL *(hashed recovery answer)*

7. **`security_question`** — Predefined password-recovery questions
   - `quest_id` `VARCHAR(4)` **PK**
   - `question` `VARCHAR(100)` NOT NULL

8. **`wing_master`** — MLM business wing definitions (e.g., Wing A, Wing B)
   - `wing` `VARCHAR(4)` **PK**
   - `branch_code` `VARCHAR(10)` **FK** -> `branch_master(branch_code)`

9. **`document_master`** — Uploaded KYC and policy documents
   - `doc_id` `VARCHAR(10)` **PK**
   - `doc_name` `VARCHAR(40)` NOT NULL
   - `doc_content` `LONGBLOB` NOT NULL *(binary content or storage path)*
   - `user_id` `BIGINT` **FK** -> `user_login(user_id)`
   - `remark` `VARCHAR(50)` NOT NULL

10. **`tds_master`** — Tax Deducted at Source (TDS) slabs and thresholds
    - `tds_id` `VARCHAR(15)` **PK**
    - `tds_limit` `DECIMAL(10,2)` NOT NULL *(threshold amount)*
    - `tds_percent` `DECIMAL(4,2)` NOT NULL *(percentage rate)*
    - `trans_date` `DATE` NOT NULL *(effective/transaction date)*
    - `description` `VARCHAR(50)` NOT NULL

11. **`certificate_details`** — Issued policy certificate metadata
    - `cert_no` `VARCHAR(15)` **PK**
    - `user_id` `BIGINT` **FK** -> `user_login(user_id)`
    - `print_date` `DATE` NOT NULL
    - `name` `VARCHAR(40)` NOT NULL
    - `remark` `VARCHAR(50)` NOT NULL

12. **`agent_tree`** — Hierarchical MLM genealogy and rank tracking
    - `user_id` `BIGINT` **PK**, **FK** -> `user_login(user_id)`
    - `associates_code` `VARCHAR(15)` UNIQUE NOT NULL *(agent IBO referral code)*
    - `parent_code` `VARCHAR(15)` NULL *(upline sponsor IBO code; NULL for root)*
    - `plan_code` `VARCHAR(12)` **FK** -> `plan_master(plan_code)`
    - `rank_name` `VARCHAR(25)` NOT NULL *(e.g., Promoter, Field Officer)*
    - `wing` `VARCHAR(4)` **FK** -> `wing_master(wing)`
    - `c_date` `DATE` NOT NULL *(enrollment/creation date)*

13. **`payout_details`** — Calculated agent commission and payout records
    - `pay_id` `VARCHAR(15)` **PK**
    - `user_id` `BIGINT` **FK** -> `user_login(user_id)`
    - `plan_code` `VARCHAR(12)` **FK** -> `plan_master(plan_code)`
    - `commission` `DECIMAL(5,2)` NOT NULL *(commission % or rate)*
    - `rank_name` `VARCHAR(25)` NOT NULL *(agent rank at payout time)*
    - `wing` `VARCHAR(4)` NOT NULL
    - `c_date` `DATE` NOT NULL *(payout issue date)*
    - `amount` `DECIMAL(10,2)` NOT NULL *(net payout amount)*
    - `remark` `VARCHAR(50)` NOT NULL

14. **`collection_details`** — Premium and business collection ledger
    - `transaction_id` `VARCHAR(15)` **PK**
    - `user_id` `BIGINT` **FK** -> `user_login(user_id)`
    - `plan_code` `VARCHAR(12)` **FK** -> `plan_master(plan_code)`
    - `c_date` `DATE` NOT NULL *(collection date)*
    - `amount` `DECIMAL(10,2)` NOT NULL *(collected amount)*
    - `remark` `VARCHAR(50)` NOT NULL
    - `wing` `VARCHAR(4)` NOT NULL

---

## 7. Domain Business Rules & Validation Specifications

### 7.1 Rank Promotion Quotas
> **Mandatory Qualification Rule:** To qualify for promotion to the next rank, a **minimum of 60% of Recurring Deposit (RD) Payment Plan Collection** is required alongside the business target.

| Level | Rank | Promotion Target (INR) |
| :---: | :--- | ---: |
| 1 | Promoter | 25,000 |
| 2 | Marketing Promoter | 1,00,000 |
| 3 | Field Officer | 3,00,000 |
| 4 | Marketing Officer | 5,00,000 |
| 5 | Development Officer | 10,00,000 |
| 6 | Senior Development Officer | 15,00,000 |
| 7 | Zonal Officer | 25,00,000 |
| 8 | Senior Zonal Officer | 50,00,000 |
| 9 | Development Executive | 80,00,000 |
| 10 | Senior Development Executive | 1,20,00,000 |

### 7.2 C.M.D. Awards & Prize Slabs
Agents achieving target collection slabs (in INR Lacs) at their rank qualify for tiered physical prizes:

| Level | Rank | Target Slabs (INR Lacs) | Corresponding Prizes |
| :---: | :--- | :--- | :--- |
| 1 | Promoter | 0.25 / 0.50 / 1.00 | Mobile / DVD / T.V. |
| 2 | Field Officer | 1.00 / 2.50 / 4.00 | T.V. / Fridge / Laptop |
| 3 | Organiser | 3.00 / 6.00 / 8.00 | Fridge / Laptop / Bike |
| 4 | Senior Organiser | 5.00 / 10.00 / 15.00 | Laptop / Bike / Pulsar |
| 5 | Inspector | 10.00 / 15.00 / 20.00 | Pulsar / Karizma / Nano |
| 6 | Senior Inspector | 15.00 / 20.00 / 30.00 | Pulsar / Nano / Alto |
| 7 | Manager | 25.00 / 30.00 / 40.00 | Nano / Alto / Indica |
| 8 | Zonal Manager | 50.00 / 100.00 / 150.00 | Alto / Swift / Indigo |
| 9 | Development Officer | 100.00 / 150.00 / 250.00 | Indigo / Skoda Fabia / Tata Safari |
| 10 | Development Manager | 200.00 / 250.00 / 350.00 | Skoda / Innova / Skoda Rapid |

*(Note for implementers: Notice the slight rank-naming divergence between the Promotion Quota ladder and the C.M.D. Awards ladder in the reference report. Model ranks, promotion quotas, and reward slabs as database-driven configuration tables rather than hardcoding them.)*

### 7.3 Form Validation Rules (Dual React + Spring Boot Enforcement)
The report specifies 27 validated fields on the full Registration Form and 3 core Login behaviors:
- **Policy / Enrollment Fields:** `Plan Obtained` (non-empty alphanumeric), `Person Type` (`Member` or `Agent`), `Date of Commence` (valid `DD-MM-YYYY`), `Term of Plan` (digits only), `Mode of Installment` (alphabetic, e.g., `Single`, `Monthly`), `No. of Installments` (digits only).
- **Personal & Contact Fields:** `First Name`, `Middle Name` (optional in DB, alphabetic if provided), `Last Name`, `City`, `Bank Name`, `Nominee Name` (alphabetic characters only); `State` & `Occupation` (valid dropdown selections); `Pincode` (exact 6 digits); `Mobile No.` (exact 10 digits starting with `1-9`); `Email ID` (valid email with `@` and domain); `Date of Birth` (valid date); `Age` (numeric range `18-99`).
- **Banking & Payment Fields:** `Account No.`, `Mode of Installment Amt`, `DD / P.O. / Cheque No.`, `Cheque / DD Amount`, `Cash Amount`, `Amount of Installment`, `Total` (numeric digits only); `Amount in Words` (alphabetic characters only).
- **Login Behavior:** Submitting empty username or password is blocked client-side with a clear validation message; invalid credentials return `HTTP 401`, clear the password input, and display an authentication error alert.

---

## 8. Frontend Routes & REST API Contract

### 8.1 Core API Families & Frontend Namespaces
- **Frontend Route Namespaces:** Public (`/`, `/about`, `/business-plan`, `/products`, `/legal`, `/contact`, `/news`, `/login`), Admin (`/admin/*`), Agent (`/agent/*`), Policyholder (`/user/*`).
- **Backend REST Families:** `/api/auth`, `/api/registrations`, `/api/plans`, `/api/payouts`, `/api/reports`, `/api/admin/users`, `/api/promotions`, `/api/rewards`, `/api/receipts`.
- **Reference Java Package Structure:** `com.reallife.insurance.{controller,service,repository,entity,dto,security}` *(rename base package as appropriate for the new repository)*.

### 8.2 Documented Screen-to-Endpoint Mapping

| React SPA Route | Spring Boot REST Endpoint | Functional Purpose |
| :--- | :--- | :--- |
| `/admin/promotions` | `GET /api/promotions/status` | Promotion rewards & rank target tracking |
| `/admin/reports` | `GET /api/reports/summary` | Central Reports Dashboard (16+ reports) |
| `/admin/cmd-rewards` | `GET /api/rewards/cmd` | C.M.D. Awards eligibility & prize tracking |
| `/admin/temp-receipts` | `POST /api/receipts/temp` | Temporary receipt entry, reprint & NIL report |
| `/admin/users/create` | `POST /api/admin/users` | Create user, assign branch/role, activate/deactivate |
| `/admin/reports/top-ten` | `GET /api/reports/top-ten` | Top Ten List filterable by Wing, Branch, Rank, Date |
| `/admin/payouts/cheques` | `GET /api/payouts/cheques` | Payout details for cheque printing & Excel/Word export |
| `/admin/reports/branch-collection` | `GET /api/reports/collections/branch` | Branch-wise collection matrix across plans |
| `/admin/reports/wing-collection` | `GET /api/reports/collections/wing` | Wing-wise collection breakdown across plans |
| `/admin/reports/delayed-payments` | `GET /api/reports/delayed-payments` | Overdue installment & interest tracking |
| `/admin/reports/entries` | `GET /api/reports/entries` | Audit log of daily registration & policy entries |
| `/products` (public) & dashboards | `GET /api/plans` | Dynamic listing of active insurance & investment plans |
| `/login` | `POST /api/auth/login` | Unified JWT authentication returning token & role |
| Registration views | `POST /api/registrations` | Member / Agent registration & IBO code generation |

---

## 9. Known Scope Limitations (Initial Release Boundaries)

Per the project report, the following capabilities are explicitly **out of scope for the initial baseline** (though the architecture allows adding them in later phases):
1. **No Public Self-Service IBO Registration:** Agent onboarding remains strictly admin-initiated for KYC control.
2. **No Automated SMS Gateway Integration:** SMS alerts/notifications to policyholders are deferred to a future phase.
3. **Regional Branch Scale:** Initially designed and configured for a regional multi-branch network.
4. **Single-Language UI:** Multi-language (`i18n`) localization is not included in the initial release.
5. **Text/Image Product Catalog:** Product overviews do not include embedded video walkthroughs.

---

## 10. Implementation Notes & Gaps for AI Coding Agents

When scaffolding and implementing a fresh project based on this specification, downstream agents should explicitly account for the following technical details discovered while analyzing the report:

1. **Implement Full Stateless JWT Security (Do Not Copy Sample Code Verbatim):** The report's Annexure 2 `AuthController` sample snippet returns a simple `{ authenticated: true }` map as a minimal illustration. The actual architecture requires a complete Spring Security 6 filter chain issuing and validating signed **JWT access tokens** containing user identity and authorities (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`), paired with BCrypt `PasswordEncoder` and `@PreAuthorize` guards.
2. **Reconcile Schema Gaps Beyond the 14 Baseline Tables:** Several documented features require additional columns or supporting tables that should be added cleanly via Flyway/Liquibase migrations:
   - **`payout_details`:** Add `tds_amount` (shown in the Class Diagram but missing from the SQL table spec), `gross_amount`, `payout_cycle` (`DAILY`/`WEEKLY`/`MONTHLY`), `commission_type` (`GROUP`/`SPILL`), and `status` (`DRAFT`/`CONFIRMED`/`UNDONE`) to support the **Confirm/Undo Payout** workflow.
   - **Policy Enrollment & Installments:** The 27-field registration form includes policy-level fields (`date_of_commence`, `term_of_plan`, `mode_of_installment`, `no_of_installments`, payment mode/cheque/DD/cash details, `state`, `city`, `pincode`, `occupation`) that are not all columns on `registration`. Consider modeling a `policy_enrollment` / `installment_schedule` entity (needed for maturity dates and Delayed Payment reports) and adding address/profile columns (`state`, `city`, `pincode`, `occupation`, `person_type`) to `registration`.
   - **Operational & CMS Tables:** Add tables for `news_events` (News & Events CRUD), `company_info` (global company metadata), `temp_receipts` (Temporary Receipt entry/NIL reports), `cheque_details` (Cheque Printing & reprint archive), `audit_logs` (profile edit & daily entry audit trail), and `rank_master` / `cmd_reward_master` (data-driven promotion & prize slabs).
   - **`wing_master` Keying:** In the report, `wing` (`VARCHAR(4)`) is the sole primary key while also referencing `branch_code`. If multiple branches share wing codes (e.g., Wing `A` and `B` per branch), use a surrogate primary key (`wing_id`) with a unique constraint on `(branch_code, wing)`.
   - **User Account Status:** Add an `active` boolean column on `user_login` to support Admin activate/deactivate user workflows.
3. **Tree & Reporting Performance:** Index `agent_tree(parent_code)`, `agent_tree(wing)`, `collection_details(c_date, plan_code, wing)`, and `payout_details(user_id, c_date)` to ensure fast recursive CTE / genealogy queries and branch/wing/date collection aggregations in MySQL 8.x.
4. **Document Storage:** `document_master.doc_content` is specified as `LONGBLOB` *(or storage path)*; prefer storing files on disk/object storage with metadata + path in MySQL (or bounded `LONGBLOB` with strict file-size and MIME-type validation).
5. **Recommended Technology Baseline:**
   - **Frontend:** React 18+, Vite, React Router v6+, Axios, Tailwind CSS (or CSS Modules), charting/tree library for the MLM downlink genealogy visualizer.
   - **Backend:** Java 17 or 21 LTS, Spring Boot 3.x, Maven/Gradle, Spring Web, Spring Data JPA, Spring Security + JJWT (or Spring OAuth2 Resource Server), Flyway/Liquibase, OpenPDF/JasperReports (for printable certificates, vouchers, receipts, cheques), Apache POI (for Excel/Word exports).
   - **Database:** MySQL 8.x (InnoDB, `utf8mb4`).
