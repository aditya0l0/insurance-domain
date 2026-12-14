# Phase 1 Requirements — Core Authentication, Stateless JWT & RBAC Shells

> **Phase:** 1 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-1-core-auth-jwt-rbac`
> **Constitutional References:** [mission.md](../mission.md) | [tech-stack.md](../tech-stack.md) | [insurance-domain.md](../../insurance-domain.md)
> **Date:** 2026-12-14

---

## 1. Context & Objective

Phase 1 builds on the Phase 0 monorepo scaffold (`GET /api/health`, Docker MySQL 8, Flyway `V1__init.sql`, Spring Boot 3.x + Java 21, React 18 JS + Vite + Tailwind CSS) to establish **centralized stateless JWT authentication and Role-Based Access Control (RBAC)** across both backend and frontend.

This vertical slice delivers:
- **Database (`V2__core_auth_tables.sql`):** `security_question`, `user_login` (with `active` flag), and `role_master` tables, seeded with predefined security questions and local development accounts for all three portal roles (`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`) using BCrypt hashes.
- **Backend API:** Spring Security 6 stateless JWT filter chain (`JJWT`, HS256), `BCryptPasswordEncoder`, authentication & password lifecycle endpoints (`/api/auth/*`), role-guarded shell overview endpoints (`/api/admin/overview`, `/api/agent/overview`, `/api/user/overview`), and standardized RFC-7807 `ProblemDetail` responses for `401` and `403` errors.
- **Frontend UI:** `AuthContext` (with `localStorage` JWT persistence and `/api/auth/me` session rehydration), Axios request/response interceptors (Bearer attachment + `401` handling), `/login`, `/recover-password`, in-portal Change Password UI, a `403 Unauthorized` view, and role-protected layout shells for `/admin/*`, `/agent/*`, and `/user/*` while preserving `/` as the public Health Status page with a Login / Portal CTA.

---

## 2. In-Scope Deliverables

### 2.1 Database Migration (`backend/src/main/resources/db/migration/V2__core_auth_tables.sql`)
All tables use InnoDB with `utf8mb4` / `utf8mb4_unicode_ci` and must pass `spring.jpa.hibernate.ddl-auto=validate`:

1. **`security_question`**
   - `quest_id` `VARCHAR(4)` **PK**
   - `question` `VARCHAR(100)` NOT NULL
   - Seeded with 5 predefined recovery questions (`Q001`–`Q005`).

2. **`user_login`**
   - `user_id` `BIGINT` **PK** `AUTO_INCREMENT`
   - `username` `VARCHAR(30)` NOT NULL UNIQUE *(login username or IBO / Associate code)*
   - `password_hash` `VARCHAR(255)` NOT NULL *(BCrypt hash)*
   - `reg_number` `VARCHAR(15)` NULL UNIQUE *(nullable until Phase 5 introduces `registration` and attaches the FK; internal admin accounts may remain `NULL`)*
   - `quest_id` `VARCHAR(4)` NOT NULL **FK** -> `security_question(quest_id)`
   - `answer_hash` `VARCHAR(255)` NOT NULL *(BCrypt hash of normalized recovery answer)*
   - `active` `BOOLEAN` NOT NULL DEFAULT `TRUE` *(supports Admin activate/deactivate enforcement)*
   - `created_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP
   - `updated_at` `TIMESTAMP` NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

3. **`role_master`**
   - `role_id` `INT` **PK** `AUTO_INCREMENT`
   - `user_id` `BIGINT` NOT NULL **FK** -> `user_login(user_id)`
   - `reg_number` `VARCHAR(15)` NULL *(populated and FK-linked in Phase 5 for registered members/agents)*
   - `role_name` `VARCHAR(25)` NOT NULL *(`ROLE_ADMIN`, `ROLE_AGENT`, `ROLE_USER`)*
   - `assign_date` `DATE` NOT NULL
   - `created_by` `VARCHAR(25)` NOT NULL
   - `UNIQUE (user_id, role_name)` constraint preventing duplicate role assignments per user.

4. **Deterministic Dev Seed Data (in `V2__core_auth_tables.sql`)**
   - Five predefined `security_question` rows (`Q001`–`Q005`).
   - Three active seeded dev accounts with BCrypt-hashed passwords and BCrypt-hashed security answers (clearly documented as local development defaults to be rotated/disabled in production):
     - `admin` -> `ROLE_ADMIN`
     - `agent001` -> `ROLE_AGENT`
     - `user001` -> `ROLE_USER`

### 2.2 Backend (`backend/`)
- **Dependencies (`pom.xml`):** Add `spring-boot-starter-security`, `spring-security-test` (test scope), and JJWT (`jjwt-api`, `jjwt-impl`, `jjwt-jackson`).
- **Configuration (`application.yml` & `.env.example`):**
  - `app.jwt.secret` (`${APP_JWT_SECRET:...}` — at least 256-bit HS256 dev default; production must supply via env var).
  - `app.jwt.expiration-ms` (`${APP_JWT_EXPIRATION_MS:86400000}` — 24h default).
- **Security Architecture (`com.reallife.insurance.security`):**
  - `SecurityConfig`: Spring Security 6 `SecurityFilterChain` with `SessionCreationPolicy.STATELESS`, CSRF disabled for stateless REST API, CORS integrated from existing `CorsConfig` / `app.cors.allowed-origins`, `@EnableMethodSecurity` enabled.
  - Public allowlist: `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/recover-password`, `GET /api/auth/security-questions`, CORS preflight `OPTIONS /**`.
  - Protected routes: `/api/auth/me` and `/api/auth/change-password` require authentication; `/api/admin/**` requires `ROLE_ADMIN`; `/api/agent/**` requires `ROLE_AGENT`; `/api/user/**` requires `ROLE_USER`; any other `/api/**` requires authentication by default.
  - `BCryptPasswordEncoder` bean used for both `password_hash` and `answer_hash`.
  - `CustomUserDetailsService` loading `user_login` + `role_master`, enforcing `active == true` (deactivated users cannot log in and existing JWTs for deactivated users are rejected on request validation).
  - `JwtTokenService` issuing and verifying HS256 JWTs with `sub` (`username`), `uid` (`userId`), `roles` (list of granted roles), `iat`, and `exp`.
  - `JwtAuthenticationFilter` (`OncePerRequestFilter`) parsing `Authorization: Bearer <token>`, verifying signature/expiry and active user status, and populating `SecurityContextHolder`.
  - Custom `AuthenticationEntryPoint` (`401 Unauthorized`) and `AccessDeniedHandler` (`403 Forbidden`) emitting standardized RFC-7807 `ProblemDetail` (`application/problem+json`) responses consistent with `GlobalExceptionHandler`.
- **REST API Contracts (Java 21 `record` DTOs + `@Valid` Bean Validation — no JPA entities exposed):**
  - `GET /api/auth/security-questions` *(Public)* -> `200 OK` list of `{ questId, question }`.
  - `POST /api/auth/login` *(Public)* -> Request `{ username, password }` -> `200 OK` `{ token, tokenType: "Bearer", expiresAt, user: { userId, username, roles, primaryRole } }` or `401 Unauthorized` on bad credentials / inactive account.
  - `GET /api/auth/me` *(Authenticated)* -> `200 OK` `{ userId, username, roles, primaryRole, active }`.
  - `POST /api/auth/change-password` *(Authenticated)* -> Request `{ currentPassword, newPassword }` (`@Size(min = 8, max = 72)`) -> verifies current password with BCrypt, persists new BCrypt hash inside `@Transactional`, returns `200 OK` `{ message }` (or `400`/`401` on mismatch/validation error).
  - `POST /api/auth/recover-password` *(Public)* -> Request `{ username, questId, securityAnswer, newPassword }` -> verifies active account + matching `questId` + BCrypt `answerHash` (normalized trim + lowercase comparison consistently hashed) inside `@Transactional`, updates `password_hash`, returns `200 OK` `{ message }` (or `400`/`401` with non-leaking generic error message on invalid recovery details).
  - Role-guarded shell probe endpoints proving RBAC end-to-end:
    - `GET /api/admin/overview` (`@PreAuthorize("hasRole('ADMIN')")`)
    - `GET /api/agent/overview` (`@PreAuthorize("hasRole('AGENT')")`)
    - `GET /api/user/overview` (`@PreAuthorize("hasRole('USER')")`)
    Each returns `{ portal, username, role, message, timestamp }`.

### 2.3 Frontend (`frontend/`)
- **HTTP Layer (`src/api/client.js`, `src/api/authApi.js`, `src/api/portalApi.js`):**
  - Axios request interceptor attaches `Authorization: Bearer <token>` from `localStorage` when present.
  - Axios response interceptor normalizes RFC-7807 `ProblemDetail` errors (including `fieldErrors`) and invokes an auth-expiry callback on `401` for authenticated requests (without clobbering inline error handling on `/api/auth/login` or `/api/auth/recover-password`).
- **Session Context (`src/context/AuthContext.jsx`):**
  - Stores JWT in `localStorage` (`insurance_auth_token`).
  - Rehydrates and verifies session on app load via `GET /api/auth/me`; clears invalid/expired tokens gracefully.
  - Exposes `{ token, user, isAuthenticated, isLoading, login, logout, hasRole, defaultRouteForRole }`.
- **Auth Pages (Dual-layer validation matching `insurance-domain.md` Section 7.3):**
  - `/login` (`LoginPage.jsx`): Blocks empty username or password client-side with clear field validation messages; on `401`, **clears the password input** and displays an authentication error alert; on `200`, redirects to role home (`/admin`, `/agent`, or `/user`). Includes link to `/recover-password` and back to `/`.
  - `/recover-password` (`RecoverPasswordPage.jsx`): Fetches security questions from `GET /api/auth/security-questions`, validates username, selected question, answer, new password (min 8 chars), and confirm password; submits `POST /api/auth/recover-password` and shows clear success/error feedback with a link to `/login`.
  - In-portal Change Password UI (`ChangePasswordPage.jsx` / component accessible at `/admin/change-password`, `/agent/change-password`, `/user/change-password`): Validates current password, new password (min 8 chars), and confirm password; calls `POST /api/auth/change-password`.
- **Protected Routing & Role-Branded Layout Shells (`src/routes/`, `src/layouts/`, `src/pages/`):**
  - `ProtectedRoute.jsx`: Waits for `AuthContext` hydration, redirects unauthenticated visitors to `/login` (preserving intended location), and renders `/unauthorized` (`403`) if authenticated without the required role.
  - Public `/` remains `HealthStatusPage` (from Phase 0), updated with a clean header/CTA linking to `/login` (or directly to the user's active portal if already logged in).
  - `/unauthorized` (`UnauthorizedPage.jsx`): Clear `403 Access Denied` screen with navigation back to the user's own role portal or `/login`.
  - Role-branded Tailwind layout shells (sidebar + top header with current username, role badge, Change Password link, and Logout button) with roadmap placeholder links:
    - **Admin Shell (`/admin/*` — MLM Blaster):** Dashboard calling `GET /api/admin/overview` + placeholder nav sections (Master Data, Plans, Users, Registration, Collections, Downlink Tree, Payouts, Reports).
    - **Agent / IBO Shell (`/agent/*`):** Dashboard calling `GET /api/agent/overview` + placeholder nav sections (Profile, Plans, My Networks, Payouts, Targets & Awards).
    - **Policyholder Shell (`/user/*`):** Dashboard calling `GET /api/user/overview` + placeholder nav sections (Profile, My Policies, Receipts, Certificates, Plans).

---

## 3. Architectural Decisions (Locked for Phase 1)

| # | Decision Area | Agreed Choice | Rationale |
| :---: | :--- | :--- | :--- |
| **D1** | `role_master` & `user_login` Schema Linkage | **`role_master` references `user_login(user_id)` with nullable `reg_number` on both tables until Phase 5** | `registration` is introduced in Phase 5, and internal Admin/Operator accounts do not require a policy registration row. Linking via `user_id` works immediately for Phases 1–4 while preserving `reg_number` for Phase 5 alignment. |
| **D2** | Dev Seed Accounts | **Seed `ROLE_ADMIN` (`admin`), `ROLE_AGENT` (`agent001`), and `ROLE_USER` (`user001`) + 5 security questions in Flyway `V2__core_auth_tables.sql`** | Enables immediate end-to-end RBAC smoke testing across all three protected shells (`/admin/*`, `/agent/*`, `/user/*`) on a fresh Docker MySQL database. |
| **D3** | JWT & Session Persistence | **Stateless HS256 JWT (24h configurable TTL) stored in `localStorage` + `GET /api/auth/me` session rehydration** | Matches `tech-stack.md` stateless JWT design cleanly without introducing refresh-token tables in Phase 1, while surviving browser refreshes and validating live `active` status on reload. |
| **D4** | Auth UI & Portal Shell Scope | **Full `/login`, `/recover-password`, in-portal Change Password UI + role-branded Admin/Agent/User layout shells + `403` view; keep `/` as public Health Status with Login CTA** | Delivers the complete Phase 1 auth user journey and preserves Phase 0's live health entry point until Phase 14 introduces the full Public Corporate Portal on `/`. |
| **D5** | Verification & Merge Strategy | **All 4 Roadmap Global DoD gates** (fresh Docker MySQL Flyway `V2` + `ddl-auto=validate`, JUnit/MockMvc RBAC matrix, Vitest/ESLint/Vite build, and live multi-role E2E smoke pass) | Guarantees authentication, deactivated-user blocking, and role isolation are proven both automatically and live before merging to `main`. |

---

## 4. Explicit Out-of-Scope (Deferred to Later Phases)

- **Public self-service user/IBO registration (`/register` or `/api/auth/register`)** — explicitly forbidden by `specs/mission.md` Rule 3; onboarding is admin-initiated (Phase 4 & Phase 5).
- **Admin User Management CRUD & `audit_logs` table** (`/api/admin/users`, activating/deactivating users via UI, role assignment UI) — deferred to Phase 4.
- **Organization Master Data & Dynamic `company_info` branding** (`branch_master`, `wing_master`, `tds_master`, `CompanyContext`) — deferred to Phase 2.
- **Refresh-token rotation, token revocation blocklists, OAuth2/SSO, and MFA/SMS OTP** — out of scope for v1.
- **Full Public Corporate Portal pages** (`/about`, `/business-plan`, `/products`, `/legal`, `/contact`, `/news`) — deferred to Phase 14.

---

## 5. Constitutional Alignment Checklist

- **Rule 1 (Auditability & Integrity):** Password changes and recoveries execute inside `@Transactional` boundaries; no plaintext passwords or recovery answers are ever persisted or logged.
- **Rule 2 (Data-Driven Rules):** Security questions live in `security_question` rather than hardcoded lists; JWT secret and TTL are externally configurable via environment variables.
- **Rule 3 (Admin-Initiated Onboarding, Dual Validation & RBAC):** No public signup endpoint exists; login, password change, and password recovery enforce both React client-side validation and Spring `@Valid` Bean Validation; every protected endpoint enforces Spring Security RBAC mirrored by frontend `ProtectedRoute` guards.
