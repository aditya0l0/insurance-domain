# Phase 1 Validation & Merge Criteria — Core Authentication, Stateless JWT & RBAC Shells

> **Phase:** 1 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-1-core-auth-jwt-rbac`
> **Requirements:** [requirements.md](./requirements.md)
> **Plan:** [plan.md](./plan.md)

---

## 1. Merge Readiness Overview

Per the **Global Definition of Done** in [roadmap.md](../roadmap.md#L7-L13), `feat/phase-1-core-auth-jwt-rbac` may only be merged into `main` when **all 4 mandatory gates** plus the Security & Constitutional Hygiene checks below pass with zero failures.

---

## 2. Gate 1 — Flyway Migration & Schema Validation Gate

**Objective:** Confirm `V1__init.sql` and `V2__core_auth_tables.sql` apply cleanly from scratch on a brand-new MySQL 8.x instance and pass Hibernate `ddl-auto=validate`.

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
- [ ] Spring Boot startup logs confirm Flyway applied both `V1__init.sql` and `V2__core_auth_tables.sql` cleanly with zero errors.
- [ ] Hibernate starts cleanly with `spring.jpa.hibernate.ddl-auto=validate` validating `AppMetadata`, `SecurityQuestion`, `UserLogin`, and `RoleMaster`.
- [ ] Database inspection confirms:
  - `security_question`, `user_login`, and `role_master` exist with InnoDB engine and `utf8mb4` collation.
  - `user_login` includes `active` (`BOOLEAN NOT NULL DEFAULT TRUE`) and nullable `reg_number` (`UNIQUE`).
  - `role_master` enforces FK to `user_login(user_id)` and `UNIQUE(user_id, role_name)`.
  - 5 predefined security questions (`Q001`–`Q005`) and 3 active dev accounts (`admin` / `ROLE_ADMIN`, `agent001` / `ROLE_AGENT`, `user001` / `ROLE_USER`) are seeded with BCrypt `$2a$`/`$2b$` hashes (no plaintext passwords or answers).

---

## 3. Gate 2 — Backend Automated Test Gate

**Objective:** Confirm all JUnit 5 unit tests and `MockMvc` security/RBAC tests pass cleanly without external network access.

### Verification Steps
```powershell
cd backend
.\mvnw.cmd test
```

### Pass Criteria
- [ ] Exit code `0` with all JUnit 5 and `MockMvc` tests passing.
- [ ] **JWT Unit Tests (`JwtTokenServiceTest`):**
  - Issues valid signed HS256 token containing `sub` (`username`), `uid`, `roles`, `iat`, `exp`.
  - Rejects tampered signatures, malformed tokens, and expired tokens.
- [ ] **Auth Service Unit Tests (`AuthServiceTest`):**
  - Authenticates active user with matching BCrypt password.
  - Rejects unknown username, wrong password, and deactivated (`active = false`) user.
  - Verifies current password before updating BCrypt hash in `changePassword`.
  - Verifies matching `quest_id` and normalized BCrypt `answer_hash` before resetting password in `recoverPassword`; rejects mismatched question/answer or inactive user.
- [ ] **MockMvc Auth & RBAC Matrix Tests:**
  - `GET /api/health` and `GET /api/auth/security-questions` return `200 OK` without a JWT.
  - `POST /api/auth/login` returns `200 OK` + JWT for valid credentials, `400 Bad Request` (`ProblemDetail` with `fieldErrors`) for blank fields, `401 Unauthorized` (`ProblemDetail`) for invalid credentials, and `401 Unauthorized` for an inactive (`active = false`) account.
  - `GET /api/auth/me` returns `200 OK` for valid JWT and `401 Unauthorized` (`ProblemDetail`) for missing, malformed, or expired JWT.
  - `POST /api/auth/change-password` returns `200 OK` for valid authenticated request, `400`/`401` for wrong current password or weak/blank new password, and `401` when unauthenticated.
  - `POST /api/auth/recover-password` returns `200 OK` for valid recovery payload and `400`/`401` for invalid security answer or validation errors.
  - **RBAC Matrix on `/api/admin/overview`, `/api/agent/overview`, `/api/user/overview`:**
    - Unauthenticated -> `401 Unauthorized` (`application/problem+json`).
    - `ROLE_ADMIN` -> `200` on `/api/admin/overview`; `403 Forbidden` on `/api/agent/overview` and `/api/user/overview`.
    - `ROLE_AGENT` -> `200` on `/api/agent/overview`; `403 Forbidden` on `/api/admin/overview` and `/api/user/overview`.
    - `ROLE_USER` -> `200` on `/api/user/overview`; `403 Forbidden` on `/api/admin/overview` and `/api/agent/overview`.
- [ ] No JPA `@Entity` objects are returned directly by controllers (only Java 21 `record` DTOs).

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
  - `HealthStatusPage` tests continue passing (including Login/Portal link rendering).
  - `LoginPage`: blocks empty username/password submission client-side with clear validation messages; clears the password input and shows an error alert on `401`; redirects to role home on `200`.
  - `RecoverPasswordPage`: loads security questions, validates required fields and password confirmation, and handles success/error responses.
  - `ProtectedRoute` & `AuthContext`: redirects unauthenticated visitors to `/login`; renders `/unauthorized` (`403`) on role mismatch; allows matching role into the portal shell; rehydrates session via `GET /api/auth/me` and clears `localStorage` on logout or invalid token.
- [ ] `npm run build` succeeds cleanly and outputs `frontend/dist/index.html` + bundled assets with zero broken imports.
- [ ] Frontend codebase remains plain JavaScript (`.js`/`.jsx`) with zero TypeScript files (`.ts`/`.tsx`).

---

## 5. Gate 4 — End-to-End Multi-Role Local Smoke Gate

**Objective:** Verify the full authentication lifecycle and RBAC isolation live across Docker MySQL, Spring Boot (`:8080`), and React Vite (`:5173`) for all three seeded roles.

### Verification Steps (API + Browser)
With Docker MySQL running, Spring Boot running on `:8080`, and Vite running on `:5173`:

1. **API Smoke Checks (`curl` / `Invoke-RestMethod`):**
   - `GET http://localhost:8080/api/health` -> `200 OK` (no auth header).
   - `GET http://localhost:8080/api/auth/security-questions` -> `200 OK` (returns 5 questions).
   - `POST http://localhost:8080/api/auth/login` with wrong password -> `401 Unauthorized` (`ProblemDetail`).
   - `POST http://localhost:8080/api/auth/login` as `admin`, `agent001`, and `user001` -> each returns `200 OK` + JWT.
   - `GET http://localhost:8080/api/auth/me` with each JWT -> returns matching user & role.
   - Cross-role probe: `agent001` JWT calling `GET /api/admin/overview` -> `403 Forbidden`; `admin` JWT calling `GET /api/admin/overview` -> `200 OK`.
2. **Browser UI Walkthrough (`http://localhost:5173`):**
   - Visit `/` -> Health Status renders `UP` with a Login button.
   - Click Login -> `/login`: submit empty form (blocked client-side); submit wrong password (`401` error shown and password input cleared).
   - Sign in as `admin` -> redirected to `/admin` (Admin MLM Blaster shell loads live `/api/admin/overview`); reload page -> session persists via `/api/auth/me`; visit `/agent` -> shows `403 Access Denied` (`/unauthorized`); click Logout -> returned to `/login` with `localStorage` token cleared.
   - Sign in as `agent001` -> redirected to `/agent` (Agent / IBO shell loads live `/api/agent/overview`); visit `/admin` -> `403 Access Denied`; Logout.
   - Sign in as `user001` -> redirected to `/user` (Policyholder shell loads live `/api/user/overview`); open Change Password -> update password -> Logout -> sign in with new password (`200 OK`).
   - Visit `/recover-password` -> reset `user001` password using its seeded security question & answer -> sign in with recovered password (`200 OK`).

### Pass Criteria
- [ ] All API smoke checks return expected HTTP status codes and JSON contracts.
- [ ] All three role portals (`admin`, `agent001`, `user001`) authenticate, hydrate on reload, enforce cross-role `403`, and log out cleanly with zero browser console or CORS errors.
- [ ] Change Password and Security-Question Password Recovery both succeed live against MySQL and persist updated BCrypt hashes.

---

## 6. Security & Constitutional Hygiene Checklist

- [ ] No public self-registration endpoint (`/register` or `/api/auth/register`) exists (`specs/mission.md` Rule 3).
- [ ] Zero plaintext passwords or plaintext security recovery answers stored in migrations, logs, or responses.
- [ ] No hardcoded production JWT secret; `APP_JWT_SECRET` and `APP_JWT_EXPIRATION_MS` are documented in `.env.example` with clearly labeled local dev defaults.
- [ ] `git status` shows only intended Phase 1 files (no `target/`, `node_modules/`, `dist/`, `.env`, or scratch files tracked).
- [ ] All commits are on `feat/phase-1-core-auth-jwt-rbac` branched cleanly from `main`, with no unintended edits to `specs/mission.md` or `specs/tech-stack.md`.
