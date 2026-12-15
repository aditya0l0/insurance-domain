# Technology Stack & Architecture Constitution

> **Role of This Document:** This document locks in the concrete languages, frameworks, libraries, storage patterns, repository layout, and engineering standards for the Insurance Domain & MLM Web Portal. Do not introduce alternate frameworks or deviate from these decisions without updating this constitution first.

---

## 1. High-Level Architecture

A **decoupled 3-tier web architecture** housed in a single monorepo:
- **Client Tier:** React 18 SPA (JavaScript + Vite + Tailwind CSS) communicating exclusively over HTTPS/JSON REST APIs.
- **Application Tier:** Spring Boot 3.x (Java 21 LTS + Maven + embedded Tomcat `:8080`) organized in strict layers: `Controller -> Security Filter -> Service (@Transactional) -> Repository`.
- **Data Tier:** MySQL 8.x (InnoDB, `utf8mb4`, `:3306`) managed exclusively through versioned **Flyway** SQL migrations and HikariCP connection pooling.

```text
Browser (React 18 JS SPA)
   │  HTTPS / JSON + Authorization: Bearer <JWT>
   ▼
Reverse Proxy (Nginx in prod / Vite proxy in dev)
   │  /api/* -> :8080
   ▼
Spring Boot 3.x REST API (Java 21 LTS, Stateless JWT, OpenPDF, Apache POI)
   ├── JDBC (HikariCP) ──► MySQL 8.x (InnoDB, Flyway-managed schema)
   └── Local Filesystem ──► KYC Document Store (metadata & path in DB)
```

---

## 2. Locked Technology Matrix

### 2.1 Backend (`backend/`)
| Concern | Locked Choice | Notes / Rules |
| :--- | :--- | :--- |
| **Runtime** | **Java 21 LTS** | Modern language features (records for DTOs, pattern matching, sealed types where helpful). |
| **Framework** | **Spring Boot 3.x** | Embedded Tomcat on port `8080`. |
| **Build Tool** | **Apache Maven** | Standard `pom.xml` with Maven Wrapper (`mvnw` / `mvnw.cmd`). |
| **Web & Validation** | **Spring Web + Jakarta Bean Validation (`@Valid`)** | Explicit request/response DTOs; never expose JPA `@Entity` classes directly in controllers. |
| **Persistence** | **Spring Data JPA (Hibernate)** | `spring.jpa.hibernate.ddl-auto=validate` in all non-scratch profiles so Flyway is the single source of schema truth. Application-assigned PK entities (e.g., `BranchMaster`, `TdsMaster`, `PlanMaster`) should implement `Persistable<ID>` so creates issue `INSERT` instead of `merge()`. Prefer `DATETIME(6)` (UTC) for new audit timestamps. |
| **Database Migrations** | **Flyway** | Versioned SQL scripts in `backend/src/main/resources/db/migration/V{n}__{description}.sql`. Never edit an applied migration. |
| **Security & Auth** | **Spring Security 6 + Stateless JWT (JJWT) + BCrypt** | `SessionCreationPolicy.STATELESS`, `BCryptPasswordEncoder` for passwords and security recovery answers, `@EnableMethodSecurity` + `@PreAuthorize`. |
| **Financial Math** | **`java.math.BigDecimal`** | Standardized `RoundingMode.HALF_UP` and scale `2` for currency (`DECIMAL(12,2)` / `DECIMAL(10,2)`). Serialize monetary/rate `BigDecimal` DTO fields as JSON strings (`@JsonFormat(shape = JsonFormat.Shape.STRING)`) and avoid JS `Number()` coercion in React. |
| **PDF Generation** | **OpenPDF** | Server-side generation of payment receipts, policy certificates, income vouchers, commission cheques, and batch mailing address labels. |
| **Office Exports** | **Apache POI** | Server-side Excel (`.xlsx`) and Word (`.docx`) exports for cheque printing logs and management reports. |
| **Testing** | **JUnit 5 + Spring Boot Test + MockMvc + Mockito** | Unit tests for financial/MLM/TDS/promotion services; MockMvc tests for RBAC, validation, and REST contracts. |

**Base Java Package Structure:**
`com.reallife.insurance.{config,security,controller,service,repository,entity,dto,exception,util}`

### 2.2 Frontend (`frontend/`)
| Concern | Locked Choice | Notes / Rules |
| :--- | :--- | :--- |
| **Framework & Language** | **React 18+ (JavaScript / ESM / JSX)** | Plain modern JavaScript (`.js`/`.jsx`)—no TypeScript overhead. |
| **Build & Dev Server** | **Vite** | Fast HMR + dev proxy forwarding `/api/*` to `http://localhost:8080`. |
| **Styling** | **Tailwind CSS** | Utility-first responsive styling with consistent design tokens for public pages and admin/agent/user portals. |
| **Routing** | **React Router v6+** | Public routes (`/`, `/about`, `/business-plan`, `/products`, `/legal`, `/contact`, `/news`, `/login`) + role-guarded `/admin/*`, `/agent/*`, `/user/*`. |
| **State Management** | **React Context API** | `AuthContext` for JWT/session/role state and `CompanyContext` for `company_info` branding. |
| **HTTP Client** | **Axios** | Centralized API client with request interceptor attaching `Authorization: Bearer <JWT>` and response interceptor handling `401`/`403` cleanly. |
| **MLM Tree Visualization** | **Lightweight React Tree/Graph Library** (e.g., `react-d3-tree` or custom Tailwind/SVG collapsible tree) | Supports interactive multi-level downlink genealogy inspection + tabular fallback view. |
| **Testing & Linting** | **Vitest + React Testing Library + ESLint** | Component/form validation tests, route guard tests, and `npm run build` verification. |

### 2.3 Database & Local Infrastructure
| Concern | Locked Choice | Notes / Rules |
| :--- | :--- | :--- |
| **RDBMS** | **MySQL 8.x (InnoDB, `utf8mb4`)** | Full ACID transactions, foreign keys, and MySQL 8 recursive CTEs (`WITH RECURSIVE`) for MLM downlink genealogy traversal. |
| **Local Orchestration** | **Docker Compose (`docker-compose.yml`)** | Provisions MySQL 8.x with persistent volume and healthcheck for reproducible local dev and smoke testing. |
| **Connection Pooling** | **HikariCP** | Spring Boot default pool, tuned via `application.yml`. |

---

## 3. Storage, Schema & Document Conventions

### 3.1 KYC Document Storage (Filesystem + DB Metadata)
- Uploaded KYC files are stored on the **local filesystem** under a configurable root directory (`app.storage.kyc-dir`, mounted as a persistent volume in Docker/production).
- `document_master` stores metadata (`doc_id`, `doc_name`, `mime_type`, `file_size`, `storage_path`, `user_id`, `remark`, `uploaded_at`) instead of raw binary `LONGBLOB` blobs.
- **Security Controls:** Enforce strict file-size limits, allowlisted MIME types (`application/pdf`, `image/jpeg`, `image/png`), server-generated UUID filenames (preventing path traversal), and RBAC-checked download endpoints (never serve KYC files directly as unauthenticated static assets).

### 3.2 Reconciled Schema Strategy (14 Baseline Tables + Extensions)
Flyway migrations will implement the 14 baseline tables from `insurance-domain.md` and cleanly resolve all documented schema gaps:
- **Baseline 14:** `branch_master`, `plan_master`, `registration`, `nominee_details`, `role_master`, `user_login`, `security_question`, `wing_master`, `document_master`, `tds_master`, `certificate_details`, `agent_tree`, `payout_details`, `collection_details`.
- **Mandatory Schema Additions & Refinements:**
  - `user_login`: add `active` (`BOOLEAN NOT NULL DEFAULT TRUE`) for Admin activate/deactivate workflows.
  - `wing_master`: use surrogate PK `wing_id` (`BIGINT`) with `UNIQUE (branch_code, wing)` so multiple branches can share wing codes (`A`, `B`, etc.); downstream tables (`agent_tree`, `collection_details`, `payout_details`) reference `wing_id BIGINT FK -> wing_master(wing_id)` instead of the non-unique `wing VARCHAR(4)` column.
  - `registration`: add `person_type` (`MEMBER`/`AGENT`), `city`, `state`, `pincode`, `occupation` to capture the full 27-field registration form.
  - `policy_enrollment` & `installment_schedule`: track `date_of_commence`, `term_of_plan`, `mode_of_installment`, `no_of_installments`, payment instrument details (Cash/Cheque/DD), maturity dates, and overdue installments for Delayed Payments reports.
  - `payout_details`: reference `wing_id BIGINT FK -> wing_master(wing_id)` and add `gross_amount`, `tds_amount`, `payout_cycle` (`DAILY`/`WEEKLY`/`MONTHLY`), `commission_type` (`GROUP`/`SPILL`), and `status` (`DRAFT`/`CONFIRMED`/`UNDONE`).
  - `tds_master` (Phase 9 extension): add structured applicability columns (e.g., PAN-status discriminator and `active` flag) so the payout engine selects slabs dynamically without hardcoding `tds_id` or parsing free-text `description`.
  - **Operational & Configuration Tables:** `company_info`, `news_events`, `temp_receipts`, `cheque_details`, `audit_logs`, `rank_master`, `cmd_reward_master`.
- **Required Performance Indexes:**
  - `agent_tree(parent_code)`, `agent_tree(wing_id)`
  - `collection_details(c_date, plan_code, wing_id)` and `collection_details(user_id, c_date)`
  - `payout_details(user_id, c_date, status)`

---

## 4. Monorepo Directory Layout

```text
insurance-domain/
├── insurance-domain.md        # Source project specification
├── docker-compose.yml         # MySQL 8.x local dev & optional full-stack orchestration
├── specs/                     # Project constitution & phase specifications
│   ├── mission.md
│   ├── tech-stack.md
│   └── roadmap.md
├── backend/                   # Spring Boot 3.x + Java 21 + Maven
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/reallife/insurance/...
│       ├── main/resources/
│       │   ├── application.yml
│       │   └── db/migration/  # Flyway V1__*.sql ...
│       └── test/java/com/reallife/insurance/...
└── frontend/                  # React 18 (JS) + Vite + Tailwind CSS
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── api/               # Axios client & domain API modules
        ├── context/           # AuthContext, CompanyContext
        ├── components/        # Reusable UI, forms, tree visualizer, tables
        ├── layouts/           # Public, Admin, Agent, User shells
        ├── pages/             # Public, Admin, Agent, User views
        └── routes/            # ProtectedRoute & router configuration
```

---

## 5. API & Error Handling Standards

- **REST Prefix:** All API routes live under `/api/**` (e.g., `/api/auth`, `/api/plans`, `/api/registrations`, `/api/collections`, `/api/receipts`, `/api/tree`, `/api/payouts`, `/api/promotions`, `/api/rewards`, `/api/reports`, `/api/admin/users`).
- **Standardized Error Responses:** Use a global `@RestControllerAdvice` returning RFC-7807 `ProblemDetail` (or consistent `{ timestamp, status, error, message, fieldErrors }` JSON) for `400` validation/type-mismatch/malformed-body errors, `401` auth failures, `403` forbidden, `404` not found, `405` method not allowed, `409` conflicts, and `415` unsupported media type.
- **CORS & Security:** Explicit CORS origin allowlist for the Vite dev server (`http://localhost:5173`) and configured production origin; fail-closed fallback (`.anyRequest().denyAll()`) in `SecurityConfig`; secrets (JWT signing key, DB password) loaded via environment variables with profile-separated dev defaults (`application-dev.yml`) and fail-fast prod checks.

---

## 6. Deployment Topology (Production Target)

- **Frontend:** Static production bundle (`frontend/dist`) served by Nginx or CDN with SPA fallback (`try_files $uri /index.html`).
- **API Proxy:** Nginx reverse-proxies `/api/*` to Spring Boot (`:8080`) with HTTPS TLS termination.
- **Database & Backups:** MySQL 8.x (`:3306`) bound to internal network only, connected over JDBC/SSL, with automated daily logical backups (`mysqldump`) and persistent storage backup for the KYC document directory.
