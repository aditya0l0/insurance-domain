# Phase 1 Implementation Plan — Core Authentication, Stateless JWT & RBAC Shells

> **Phase:** 1 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-1-core-auth-jwt-rbac`
> **Requirements:** [requirements.md](./requirements.md)
> **Validation:** [validation.md](./validation.md)

---

## Task Group 1 — Flyway `V2` Auth Schema, Configuration & JPA Entities

**Goal:** Provision the `security_question`, `user_login`, and `role_master` tables with deterministic dev seed data, externalize JWT configuration, and map validated JPA entities and repositories.

1.1. Update root `.env.example` and `backend/src/main/resources/application.yml` to add `app.jwt.secret` (`APP_JWT_SECRET`, 256-bit+ local dev default) and `app.jwt.expiration-ms` (`APP_JWT_EXPIRATION_MS`, default `86400000` / 24h), plus a dedicated test secret in `backend/src/test/resources/application-test.yml`.
1.2. Create `backend/src/main/resources/db/migration/V2__core_auth_tables.sql` creating:
   - `security_question` (`quest_id`, `question`)
   - `user_login` (`user_id`, `username`, `password_hash`, nullable `reg_number`, `quest_id` FK, `answer_hash`, `active`, `created_at`, `updated_at`)
   - `role_master` (`role_id`, `user_id` FK, nullable `reg_number`, `role_name`, `assign_date`, `created_by`, `UNIQUE(user_id, role_name)`)
   - Seed inserts for 5 security questions (`Q001`–`Q005`) and 3 active local dev accounts (`admin` / `ROLE_ADMIN`, `agent001` / `ROLE_AGENT`, `user001` / `ROLE_USER`) with valid BCrypt-hashed passwords and BCrypt-hashed normalized recovery answers.
1.3. Create JPA entities in `com.reallife.insurance.entity`: `SecurityQuestion`, `UserLogin`, and `RoleMaster` (matching column types, nullability, and FK constraints cleanly for `spring.jpa.hibernate.ddl-auto=validate`).
1.4. Create Spring Data JPA repositories in `com.reallife.insurance.repository`: `SecurityQuestionRepository`, `UserLoginRepository` (with `findByUsername` / `findByUsernameWithRoles`), and `RoleMasterRepository`.

---

## Task Group 2 — Spring Security 6, Stateless JWT Filter Chain & Error Handling

**Goal:** Configure stateless JWT authentication, BCrypt password encoding, method-level RBAC, and standardized RFC-7807 `ProblemDetail` security error responses.

2.1. Add `spring-boot-starter-security`, `spring-security-test` (test scope), and JJWT (`jjwt-api`, `jjwt-impl`, `jjwt-jackson`) to `backend/pom.xml`.
2.2. Implement `com.reallife.insurance.security`:
   - `JwtProperties` (`@ConfigurationProperties(prefix = "app.jwt")`) validating non-blank secret and positive expiration.
   - `JwtTokenService` generating and validating HS256 JWTs (`sub`, `uid`, `roles`, `iat`, `exp`) using `Keys.hmacShaKeyFor(...)`.
   - `AuthenticatedUser` (custom `UserDetails` carrying `userId`, `username`, `passwordHash`, `active`, and `GrantedAuthority` roles).
   - `CustomUserDetailsService` loading `UserLogin` and associated `RoleMaster` entries from MySQL and flagging `active = false` accounts as disabled.
   - `JwtAuthenticationFilter` (`OncePerRequestFilter`) extracting `Bearer <token>`, validating JWT signature/expiration, confirming the account is still active via `CustomUserDetailsService`, and setting `SecurityContextHolder`.
2.3. Implement RFC-7807 `ProblemDetail` security handlers (`RestAuthenticationEntryPoint` for `401 Unauthorized` and `RestAccessDeniedHandler` for `403 Forbidden`) and extend `GlobalExceptionHandler` to handle domain auth exceptions (`InvalidCredentialsException`, `AccountInactiveException`, `InvalidRecoveryAnswerException`, `InvalidPasswordException`, and `AccessDeniedException` / `AuthorizationDeniedException` for `@PreAuthorize`).
2.4. Implement `SecurityConfig` (`@EnableWebSecurity`, `@EnableMethodSecurity`) enforcing `SessionCreationPolicy.STATELESS`, `BCryptPasswordEncoder` bean, CORS integration via `CorsConfigurationSource`, public endpoints (`GET /api/health`, `POST /api/auth/login`, `POST /api/auth/recover-password`, `GET /api/auth/security-questions`), role-scoped path rules (`/api/admin/**`, `/api/agent/**`, `/api/user/**`), and authenticated default for all other `/api/**` routes.

---

## Task Group 3 — Authentication REST API & Role-Guarded Overview Endpoints

**Goal:** Deliver typed DTO contracts, transactional auth services, and role-protected probe endpoints so every RBAC path can be exercised by both automated tests and the React UI.

3.1. Create Java 21 `record` DTOs in `com.reallife.insurance.dto` with Jakarta Bean Validation (`@NotBlank`, `@Size`) annotations:
   - `LoginRequest`, `LoginResponse`, `UserSummaryResponse`
   - `ChangePasswordRequest`, `RecoverPasswordRequest`, `MessageResponse`
   - `SecurityQuestionResponse`
   - `PortalOverviewResponse`
3.2. Implement `AuthService` (`com.reallife.insurance.service`):
   - `login(LoginRequest)`: verifies user exists, `active == true`, and BCrypt password matches; issues signed JWT and returns `LoginResponse`.
   - `getCurrentUser(String username)`: returns live `UserSummaryResponse` for `/api/auth/me`.
   - `changePassword(String username, ChangePasswordRequest)` (`@Transactional`): verifies current password against `password_hash`, rejects identical or invalid passwords, persists updated BCrypt hash.
   - `recoverPassword(RecoverPasswordRequest)` (`@Transactional`): verifies active account, matching `quest_id`, and BCrypt `answer_hash` (trimmed & lowercased), then updates `password_hash`; returns non-leaking `401`/`400` on mismatch.
   - `listSecurityQuestions()`: returns ordered `SecurityQuestionResponse` list.
3.3. Implement `AuthController` (`/api/auth`) exposing `GET /security-questions`, `POST /login`, `GET /me`, `POST /change-password`, and `POST /recover-password`.
3.4. Implement `PortalOverviewController` exposing role-guarded shell endpoints (`GET /api/admin/overview`, `GET /api/agent/overview`, `GET /api/user/overview`) annotated with `@PreAuthorize` (`hasRole('ADMIN')`, `hasRole('AGENT')`, `hasRole('USER')`) returning `PortalOverviewResponse`.

---

## Task Group 4 — Frontend `AuthContext`, Axios JWT/401 Interceptors & Auth UI Flows

**Goal:** Wire JWT persistence, automatic Bearer header injection, `401` handling, and dual-validated Login, Password Recovery, and Change Password screens in React 18 (JavaScript).

4.1. Extend `frontend/src/api/client.js` with:
   - Token getter/setter helper (`localStorage` key `insurance_auth_token`) and an injectable `onUnauthorized` handler.
   - Request interceptor attaching `Authorization: Bearer <token>` whenever a token is present.
   - Response interceptor preserving RFC-7807 `fieldErrors` in `normalizeApiError` and triggering session expiry logout on `401` responses from authenticated endpoints (while letting `/auth/login` and `/auth/recover-password` surface inline `401` errors without force-redirecting).
4.2. Create `frontend/src/api/authApi.js` (`login`, `fetchCurrentUser`, `fetchSecurityQuestions`, `changePassword`, `recoverPassword`) and `frontend/src/api/portalApi.js` (`fetchPortalOverview(rolePath)`).
4.3. Implement `frontend/src/context/AuthContext.jsx` (and export via `src/context/index.js`):
   - Loads persisted token from `localStorage` on startup and rehydrates user info via `GET /api/auth/me` (clearing stale/invalid tokens cleanly).
   - Provides `login`, `logout`, `hasRole`, `defaultRouteForRole`, `user`, `token`, `isAuthenticated`, and `isLoading`.
4.4. Implement Auth UI screens with Tailwind CSS and client-side validation:
   - `frontend/src/pages/LoginPage.jsx` (`/login`): blocks empty username/password submission with clear validation messages; on `401`, clears the password field and renders an error alert; on success, redirects to `/admin`, `/agent`, or `/user` (or safe `from` location).
   - `frontend/src/pages/RecoverPasswordPage.jsx` (`/recover-password`): loads security questions from `/api/auth/security-questions`, validates all fields & password confirmation (min 8 chars), submits recovery, and guides the user back to `/login`.
   - `frontend/src/pages/ChangePasswordPage.jsx` (mounted inside `/admin/change-password`, `/agent/change-password`, `/user/change-password`): validates current password, new password (min 8 chars), and confirm password; displays clear success/error feedback.

---

## Task Group 5 — Protected Routing, `403` View & Role-Branded Portal Shells

**Goal:** Enforce role-based SPA route protection and build clean, consistent Admin, Agent, and Policyholder layout shells while preserving the public `/` Health Status entry point.

5.1. Implement `frontend/src/routes/ProtectedRoute.jsx` checking `AuthContext` hydration state, redirecting unauthenticated users to `/login` (with `state.from`), and redirecting authenticated users lacking the required role to `/unauthorized`.
5.2. Implement `frontend/src/pages/UnauthorizedPage.jsx` (`/unauthorized`) showing a clear `403 Access Denied` screen with a button returning the user to their authorized portal home (or `/login`).
5.3. Create reusable `frontend/src/layouts/PortalShellLayout.jsx` (responsive Tailwind sidebar + top bar showing portal title, role badge, username, Change Password link, Logout button, and placeholder module links for upcoming phases) and thin role wrappers:
   - `AdminLayout.jsx` (`ROLE_ADMIN` — Admin Panel / MLM Blaster)
   - `AgentLayout.jsx` (`ROLE_AGENT` — Agent / IBO Portal)
   - `UserLayout.jsx` (`ROLE_USER` — Policyholder Portal)
5.4. Implement role landing dashboard pages (`AdminDashboardPage.jsx`, `AgentDashboardPage.jsx`, `UserDashboardPage.jsx`) that call their respective protected `/api/{role}/overview` endpoints and display authenticated session info and upcoming module cards.
5.5. Update `frontend/src/pages/HealthStatusPage.jsx` (keeping `/` publicly accessible) to include a clear navigation button to `/login` (or "Go to Portal" when already authenticated) and wire all routes cleanly in `frontend/src/routes/AppRouter.jsx` wrapped by `AuthProvider` in `frontend/src/App.jsx`.

---

## Task Group 6 — Automated Backend & Frontend Tests and Linting

**Goal:** Achieve comprehensive, fast automated coverage for JWT generation/validation, password security, RBAC enforcement, and React auth/guard flows.

6.1. Update existing `HealthControllerTest` for Spring Security compatibility (verifying `GET /api/health` remains publicly accessible without a JWT).
6.2. Write backend unit tests:
   - `JwtTokenServiceTest`: token generation, claim extraction, signature tampering rejection, and expired token rejection.
   - `AuthServiceTest`: login happy path, bad password rejection, inactive account rejection, password change verification & hashing, and security-question recovery (valid answer vs wrong answer/question/inactive user).
6.3. Write backend `MockMvc` security & RBAC matrix tests (`AuthAndRbacIntegrationTest` / `AuthControllerTest` & `PortalOverviewControllerTest`):
   - `POST /api/auth/login` (`200` with JWT, `400` validation error with `fieldErrors`, `401` invalid password, `401` deactivated account).
   - `GET /api/auth/me` (`200` with valid JWT, `401` missing/invalid/expired JWT).
   - `POST /api/auth/change-password` and `POST /api/auth/recover-password` (`200`, `400`, `401`).
   - Full RBAC matrix across `/api/admin/overview`, `/api/agent/overview`, `/api/user/overview`: unauthenticated -> `401`; matching role -> `200`; cross-role (e.g., Agent hitting `/api/admin/overview`, User hitting `/api/agent/overview`) -> `403` RFC-7807 `ProblemDetail`.
6.4. Write Vitest + React Testing Library tests:
   - `LoginPage.test.jsx`: empty submit blocked client-side, `401` clears password input and displays error alert, successful login routes to role dashboard.
   - `RecoverPasswordPage.test.jsx`: security questions loaded, password mismatch validation, successful recovery state.
   - `ProtectedRoute.test.jsx` / `AuthContext.test.jsx`: unauthenticated redirect to `/login`, cross-role redirect to `/unauthorized`, allowed role renders shell, session rehydration via `/api/auth/me` and logout cleanup.
6.5. Run backend test suite (`.\mvnw.cmd test`) and frontend checks (`npm run lint`, `npm test -- --run`, `npm run build`), fixing any warnings or failures.

---

## Task Group 7 — End-to-End Docker MySQL & Multi-Role Live Smoke Verification

**Goal:** Verify all 4 Roadmap Global Definition of Done gates live against a clean MySQL 8 instance across all three seeded roles before merging.

7.1. Reset and start Docker MySQL (`docker compose down -v` && `docker compose up -d mysql`) and confirm `healthy` status.
7.2. Boot Spring Boot against fresh MySQL; verify Flyway applies `V1__init.sql` and `V2__core_auth_tables.sql` cleanly and Hibernate `ddl-auto=validate` succeeds with zero schema warnings.
7.3. Run live API smoke checks (`Invoke-RestMethod` / `curl`) verifying:
   - `GET /api/health` (`200` unauthenticated) and `GET /api/auth/security-questions` (`200` unauthenticated).
   - `POST /api/auth/login` for `admin`, `agent001`, and `user001` returning valid JWTs, and wrong password returning `401` `ProblemDetail`.
   - Cross-role RBAC checks (`admin` JWT -> `/api/admin/overview` `200`, `/api/agent/overview` `403`; `agent001` JWT -> `/api/agent/overview` `200`, `/api/admin/overview` `403`; `user001` JWT -> `/api/user/overview` `200`, `/api/admin/overview` `403`).
7.4. Start the Vite dev server (`npm run dev`) and perform live browser walkthroughs on `http://localhost:5173`:
   - Public `/` Health Status page -> click Login -> empty submit blocked -> bad password returns `401` and clears password input.
   - Sign in as `admin`, `agent001`, and `user001` in turn -> verify role-branded shell loads live `/api/{role}/overview` data, browser refresh preserves session via `/api/auth/me`, navigating to another role's path renders `/unauthorized` (`403`), and Logout clears session.
   - Verify Change Password and Recover Password end-to-end on a seeded account (and verify login succeeds with the updated password).
7.5. Update `README.md` with Phase 1 dev seed credentials (clearly marked dev-only) and auth endpoints summary, then confirm clean `git status` ready for review and merge.
