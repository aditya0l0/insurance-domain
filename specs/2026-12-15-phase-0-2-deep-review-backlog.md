# Deep Review Findings & Remediation Backlog (Phases 0–2)

> **Inspection Date:** 2026-12-15
> **Reviewed Baseline:** Branch `main`, commits `e09b990`..`6f4975e` (Phases 0, 1, and 2)
> **Review Perspectives:** Backend & Security, Frontend & API Contracts, Spec Alignment / Tests / Operational Readiness
> **Purpose:** Persistent tracker of all verified findings from the post-Phase-2 deep review so they can be systematically fixed in upcoming phases or a dedicated hardening pass.

---

## Tracking Summary by Target Phase

| Target Window | Tracked Item IDs | Focus |
| :--- | :--- | :--- |
| **Phase 3 (or Pre-Phase 3 Cleanup)** | `H1`, `H5`, `H6`, `H7`, `H8`, `H9`, `H10`, `M2`, `M7`, `M8`, `M9`, `M11`, `M13`, `M15`, `L1`, `L2`, `L7`, `L8`, `A1` | Assigned-ID `Persistable`, `GlobalExceptionHandler` `400`/`405`/`415`, `BigDecimal` string wire format, `AdminCompanyPage` load/error/URL hardening, shared `ConfirmModal` & UI primitives, async race guards, Vite root `.env`, phase badge alignment |
| **Phase 4 (Admin Users & Audit)** | `H2`, `M5`, `M6`, `M15`, `L3`, `L9`, `A2`, `A3` | Testcontainers MySQL 8 persistence/Flyway test suite, `@Version` optimistic locking, timestamp standardization (`DATETIME(6)` + auditing), `PageResponse<T>` pagination, JPA `equals`/`hashCode`, actor audit columns (`created_by`/`updated_by`) |
| **Phase 9 (Commission & Payout Engine)** | `M1` | `tds_master` structured PAN/active discriminator migration, soft-deactivation instead of hard-delete, `wing_master` branch reassignment guard |
| **Phase 14 (Release Hardening — or earlier pre-staging)** | `C1`, `H3`, `H4`, `H11`, `M3`, `M4`, `M10`, `M12`, `M14`, `L4`, `L5`, `L6`, `L10`, `A4` | Profile separation (`dev` vs `prod` seeds/secrets), auth rate limiting + constant-time login/recovery, JWT `token_version` invalidation on password change, cross-tab auth sync / `HttpOnly` cookie evaluation, `.anyRequest().denyAll()`, BCrypt 72-byte UTF-8 guard, graceful shutdown & Actuator |

---

## Critical

- [ ] **C1 — Separate dev seed credentials & fallback JWT secret from production defaults** *(Origin: Phases 0–2 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `backend/src/main/resources/db/migration/V2__core_auth_tables.sql:42-61`, `V3__org_master_and_company_info.sql:55-100`, `backend/src/main/resources/application.yml:11-14,39-41`, `README.md:62-66`
  - **Issue:** Unconditional Flyway `V2` seeds active `ROLE_ADMIN`/`ROLE_AGENT`/`ROLE_USER` accounts whose passwords and recovery answers are committed in `README.md`; `V3` bundles placeholder master data; base `application.yml` falls back silently to a committed HS256 `APP_JWT_SECRET`, dev DB creds, and `useSSL=false&allowPublicKeyRetrieval=true`.
  - **Fix:** Move dev seeds to a `dev`-only Flyway location (`classpath:db/dev-seed`), move dev secret/DB/SSL defaults into `application-dev.yml`, add `application-prod.yml` with TLS JDBC, and fail fast if `APP_JWT_SECRET` is missing outside `dev`.

---

## High

- [x] **H1 — Implement `Persistable<String>` on assigned-ID entities (`BranchMaster`, `TdsMaster`, and future `PlanMaster`)** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `backend/src/main/java/com/reallife/insurance/entity/BranchMaster.java:15-19`, `TdsMaster.java:16-20`, `BranchService.java:46-62`, `TdsService.java:44-59`
  - **Issue:** Without `Persistable`, Spring Data's `save()` calls `EntityManager.merge()` instead of `persist()` (3 SQL queries per `POST` and risk of concurrent `POST` silently overwriting an existing row with `201` instead of `409`).
  - **Fix:** Implement `Persistable<String>` using `@Transient private boolean isNew = true;` toggled to `false` in `@PostLoad` and `@PostPersist`.

- [ ] **H2 — Add real MySQL 8 persistence, Flyway & constraint integration tests** *(Origin: Phases 0–2 | Target: Phase 4)*
  - **Locations:** `backend/src/test/resources/application-test.yml:1-11`, `backend/pom.xml:25-82`
  - **Issue:** `application-test.yml` disables Flyway and excludes `DataSourceAutoConfiguration`, `HibernateJpaAutoConfiguration`, and `FlywayAutoConfiguration`. `mvn test` never executes Flyway `V1`–`V3`, Hibernate `ddl-auto: validate`, custom JPQL, `@EntityGraph`, `ON DELETE RESTRICT` -> `409`, or `@Transactional` rollbacks.
  - **Fix:** Add Testcontainers (`org.testcontainers:mysql` + `spring-boot-testcontainers`) with `@DataJpaTest`/`@SpringBootTest` tests (auto-skipped if Docker unavailable, or dedicated profile).

- [ ] **H3 — Harden login & password-recovery against brute-force, username enumeration & `questId` timing oracle** *(Origin: Phase 1 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `backend/src/main/java/com/reallife/insurance/service/AuthService.java:50-73,110-130`, `AuthController.java:37-57`
  - **Issue:** No rate limiting or lockout on `/api/auth/login` or `/api/auth/recover-password`. `login` checks `!user.isActive()` before BCrypt (leaking deactivated status without valid password). `recoverPassword` short-circuits `!user.isActive()` and `!questId.equals(...)` before BCrypt, allowing timing probes against the 5 public security questions (`Q001`–`Q005`) to identify valid accounts and their registered question, followed by unlimited dictionary attacks.
  - **Fix:** Add rate limiting/lockout; execute a dummy BCrypt check on all failure paths; verify password before revealing inactive status (or use a uniform error); disallow self-service security-question reset for `ROLE_ADMIN`.

- [ ] **H4 — Invalidate existing JWTs upon password change or recovery** *(Origin: Phase 1 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `backend/src/main/java/com/reallife/insurance/service/AuthService.java:87-130`, `JwtAuthenticationFilter.java:59-76`, `JwtTokenService.java:54-95`
  - **Issue:** Although `JwtAuthenticationFilter` loads `UserLogin` from MySQL on every authenticated request, changing or recovering a password does not revoke previously issued tokens (they remain valid for up to 24h).
  - **Fix:** Add `token_version INT NOT NULL DEFAULT 0` (or `password_changed_at`) to `user_login`, increment on password change/recovery, embed `tv` in JWT claims, and validate in `JwtAuthenticationFilter`.

- [x] **H5 — Handle Spring MVC client errors (`400`/`405`/`415`) in `GlobalExceptionHandler`** *(Origin: Phase 0, surfaced in Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `backend/src/main/java/com/reallife/insurance/exception/GlobalExceptionHandler.java:140-201`, `AdminWingController.java:39-60`
  - **Issue:** `MethodArgumentTypeMismatchException` (e.g., `GET /api/admin/wings/abc`), `MissingServletRequestParameterException`, `HttpRequestMethodNotSupportedException`, and `HttpMediaTypeNotSupportedException` fall through to `handleGenericException` and return `500 Internal Server Error`.
  - **Fix:** Add explicit RFC-7807 `ProblemDetail` handlers returning `400`, `405`, and `415`, with MockMvc coverage.

- [x] **H6 — Enforce string-serialized `BigDecimal` wire contract & eliminate JS `Number().toFixed(2)` coercion on TDS amounts/rates** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `backend/src/main/java/com/reallife/insurance/dto/TdsResponse.java:7-16`, `frontend/src/pages/admin/AdminTdsPage.jsx:19-33,165-168`
  - **Issue:** `TdsResponse` serializes `BigDecimal` as JSON numbers (parsed as IEEE-754 floats in JS, dropping trailing scale-2 digits); `AdminTdsPage` submits `Number(form.tdsLimit).toFixed(2)` / `Number(form.tdsPercent).toFixed(2)`, introducing binary floating-point rounding drift contrary to Constitutional Rule 1.
  - **Fix:** Annotate financial/rate `BigDecimal` DTO fields with `@JsonFormat(shape = JsonFormat.Shape.STRING)` and normalize/format decimal strings purely via string helpers in React.

- [x] **H7 — Prevent live data overwrite in `AdminCompanyPage` after initial load failure** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `frontend/src/pages/admin/AdminCompanyPage.jsx:64-97,189-194`
  - **Issue:** If `fetchCompanyInfo()` fails (503/timeout), the form remains enabled and submittable with hardcoded `DEFAULT_COMPANY_INFO` values and no Retry button, allowing an accidental Save to overwrite live DB data.
  - **Fix:** Track `loadFailed`; hide/disable the form when true and display an error state with a Retry button.

- [x] **H8 — Render `fieldErrors` on optional company fields & enforce safe `http(s)` URL + PAN/CIN validation** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `frontend/src/pages/admin/AdminCompanyPage.jsx:23-61,345-385`, `backend/src/main/java/com/reallife/insurance/dto/CompanyInfoUpdateRequest.java:42-55`
  - **Issue:** `websiteUrl`, `cinNumber`, and `panNumber` inputs do not render `{fieldErrors.<field>}`. `websiteUrl` has no protocol validation on either frontend (`noValidate`) or backend, allowing `javascript:`/`data:` URIs to be saved and served on public `GET /api/company` (latent stored XSS). `panNumber`, `cinNumber`, and `contactEmail` (domainless `@Email`) also need tighter validation.
  - **Fix:** Render `fieldErrors` under all 3 fields; enforce `http://` or `https://` scheme on `websiteUrl` (client + server) and add PAN/CIN/strict-email validation plus a `safeExternalUrl()` guard before rendering links.

- [x] **H9 — Replace inline `role="dialog" aria-modal="true"` delete confirmations with an accessible overlay `ConfirmModal`** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `frontend/src/pages/admin/AdminBranchesPage.jsx:421-457`, `AdminWingsPage.jsx:307-343`, `AdminTdsPage.jsx:385-421`
  - **Issue:** Inline `<section role="dialog" aria-modal="true">` panels above the table have no backdrop, focus trap, `Escape` handler, or focus restoration, and render off-screen above the viewport when triggered from scrolled-down rows.
  - **Fix:** Extract a shared fixed-overlay accessible `ConfirmModal` component (backdrop, focus-on-open, Tab trap, `Escape` dismissal, focus restore) and scroll/focus inline forms on open.

- [x] **H10 — Fix async race conditions in `AuthContext` hydration and master-data search/filter loaders** *(Origin: Phases 1–2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `frontend/src/context/AuthContext.jsx:65-109`, `LoginPage.jsx:17-19`, `AdminBranchesPage.jsx:72-97`, `AdminWingsPage.jsx:42-61`
  - **Issue:** (1) Submitting `/login` while stale `/api/auth/me` hydration is in flight allows the delayed `401` to wipe the newly issued JWT; (2) uncancelled overlapping requests in `AdminBranchesPage` search and `AdminWingsPage` branch filter can display stale results (and `AdminWingsPage` redundantly re-fetches all branches on every filter change).
  - **Fix:** Use `AbortController` + generation/request-ID refs in `AuthContext` (and show loading state on `LoginPage` during hydration) and in master-data fetchers; load branches once on mount in `AdminWingsPage`.

- [ ] **H11 — Add multi-tab JWT synchronization (and evaluate `HttpOnly` cookie migration before prod)** *(Origin: Phase 1 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `frontend/src/api/client.js:3-31`, `frontend/src/context/AuthContext.jsx:47-109`
  - **Issue:** `localStorage` JWTs have no `window.addEventListener('storage', ...)` sync across tabs (logout/account switch in Tab A desyncs Tab B) and remain exposed to XSS.
  - **Fix:** Add a `storage` listener in `AuthContext` for `AUTH_TOKEN_STORAGE_KEY`; evaluate `HttpOnly; Secure; SameSite=Lax` cookie transport (+ CSRF) for production hardening.

---

## Medium

- [x] **M1 (Spec Part) — Reconcile `wing_id` FK & Phase 9 `tds_master` extension in `specs/roadmap.md` and `specs/tech-stack.md`** *(Completed 2026-12-15)*
- [ ] **M1 (Code/Migration Part) — Extend `tds_master` for structured slab selection, soft-deactivate instead of hard-delete, and restrict wing branch reassignment** *(Origin: Phase 2 | Target: Phase 9)*
  - **Locations:** `backend/src/main/resources/db/migration/V3__org_master_and_company_info.sql:13-33`, `TdsService.java:61-82`, `WingService.java:62-91`
  - **Issue:** `tds_master` distinguishes `TDS001` (5% with PAN) vs `TDS002` (20% without PAN) only via free-text `description` and permits hard-deletion/overwriting that destroys financial audit history. `PUT /api/admin/wings/{id}` permits moving a wing to another branch, risking future MLM/collection report corruption.
  - **Fix:** Add structured PAN-status and `active` columns to `tds_master` in Phase 9, prefer soft-deactivation over hard-delete for slabs in effect, and prevent moving wings across branches when dependent records exist.

- [x] **M2 — Tighten phone/contact validation regex to block digitless and whitespace-padded bypasses** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `BranchCreateRequest.java:31-34`, `BranchUpdateRequest.java:26-29`, `CompanyInfoUpdateRequest.java:37-40`
  - **Issue:** `^[0-9+\-()\s]{7,15}$` accepts `"-------"` (zero digits) and `"   1   "` (trimmed and saved as `"1"`).
  - **Fix:** Require at least 7 digits and disallow leading/trailing spaces (or trim before validation).

- [ ] **M3 — Change `SecurityConfig` catch-all to `.anyRequest().denyAll()` and deduplicate `CorsConfig`** *(Origin: Phases 0–1 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `SecurityConfig.java:43-52`, `CorsConfig.java:15-53`
  - **Issue:** `.anyRequest().permitAll()` fails open for any non-`/api/**` path (e.g., future Actuator/Swagger); `CorsConfig` registers CORS twice (`addCorsMappings` + `CorsConfigurationSource`) with unnecessary `allowCredentials(true)` for Bearer-header auth.
  - **Fix:** Switch catch-all to `.anyRequest().denyAll()`, remove `WebMvcConfigurer.addCorsMappings`, set `allowCredentials(false)` with explicit allowed headers.

- [ ] **M4 — Enforce 72-byte UTF-8 ceiling on BCrypt-hashed passwords and security answers** *(Origin: Phase 1 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `ChangePasswordRequest.java:7-13`, `RecoverPasswordRequest.java:15-21`, `LoginRequest.java:11-13`
  - **Issue:** `@Size(max=72)` counts UTF-16 chars, not UTF-8 bytes — multi-byte non-ASCII passwords > 72 UTF-8 bytes throw `IllegalArgumentException` (`500`) in Spring Security 6 `BCryptPasswordEncoder`. `securityAnswer` allows up to 200 chars despite BCrypt's 72-byte ceiling.
  - **Fix:** Add a custom UTF-8 byte-length validator (<= 72 bytes) or pre-hash with SHA-256 before BCrypt.

- [ ] **M5 — Add `@Version` optimistic locking on mutable master/financial/singleton entities & upsert support for `company_info`** *(Origin: Phase 2 | Target: Phase 4)*
  - **Locations:** `CompanyInfo.java`, `TdsMaster.java`, `BranchMaster.java`, `WingMaster.java`, `CompanyInfoService.java:29-49`
  - **Issue:** Concurrent admin edits perform silent last-write-wins overwrites; `PUT /api/admin/company` returns `404` if singleton row `1` is missing (blocking unseeded DB bootstrap once `C1` is resolved).
  - **Fix:** Add `@Version` (`409` via `ObjectOptimisticLockingFailureException` handler) and allow `PUT /api/admin/company` to upsert row `1`.

- [ ] **M6 — Standardize audit timestamps to `DATETIME(6)` (UTC) with a single JPA auditing strategy** *(Origin: Phases 0–2 | Target: Phase 4)*
  - **Locations:** `V1__init.sql:4`, `V2__core_auth_tables.sql:15-16`, `V3__org_master_and_company_info.sql:8-50`, `UserLogin.java:53-57`, `BranchMaster.java:60-72`
  - **Issue:** MySQL `TIMESTAMP` hits Y2038 and rounds Phase 2's nanosecond `Instant.now()` to whole seconds (write response vs subsequent GET drift); Phase 0/1 uses DB-managed timestamps while Phase 2 uses `@PrePersist`/`@PreUpdate`.
  - **Fix:** Use `DATETIME(6)` (UTC) in new migrations (and migrate existing audit columns when practical) with `@EnableJpaAuditing` consistently.

- [x] **M7 — Point Vite `loadEnv` / `envDir` at the repository root `.env`** *(Origin: Phase 0 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `frontend/vite.config.js:4-6`, `.env.example:23`, `README.md:17-21`
  - **Issue:** `loadEnv(mode, process.cwd(), '')` reads `frontend/.env`, ignoring `VITE_API_PROXY_TARGET` in the repo root `.env` documented in `README.md`.
  - **Fix:** Configure `envDir: '..'` and `loadEnv(mode, path.resolve(__dirname, '..'), '')`.

- [x] **M8 — Replace module-level UTC `EMPTY_FORM` date constants with local-date factory functions** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `AdminBranchesPage.jsx:9-16`, `AdminTdsPage.jsx:9-15`
  - **Issue:** `new Date().toISOString().slice(0, 10)` evaluated once at module load yields yesterday's date in IST (`UTC+5:30`) between 00:00 and 05:29 and goes stale across midnight.
  - **Fix:** Use a `createEmptyForm()` factory computing local `YYYY-MM-DD`.

- [x] **M9 — Fix admin CRUD form/table state edge cases** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `AdminBranchesPage.jsx:99-195,277-283,402-408`, `AdminWingsPage.jsx:63-144`, `AdminTdsPage.jsx:110-193`
  - **Issue:** (1) Unsubmitted `#branch-search` input leaks into post-mutation reloads; (2) Edit form and Delete confirmation can stay open simultaneously; (3) Cancel stays active during in-flight save and submit handlers lack `if (saving) return;` guards.
  - **Fix:** Track `appliedSearch` separately, mutually dismiss Edit/Delete states, disable Cancel while `saving`, and add re-entrancy guards to all submit handlers.

- [ ] **M10 — Preserve valid JWT on transient hydration failures & show session-expired banner on `401`** *(Origin: Phase 1 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `frontend/src/context/AuthContext.jsx:59-88`, `client.js:99-109`, `LoginPage.jsx:6-89`
  - **Issue:** `hydrateSession()` wipes valid tokens on `503`/network errors instead of only `401`/`403`; mid-session `401` redirects to `/login` silently without explaining why.
  - **Fix:** Only clear stored tokens on `401`/`403` (offer Retry on transient errors) and pass/display a dismissible `"Session expired"` notice on `/login`.

- [x] **M11 — Deduplicate `GET /api/company`, prevent branding flash, and surface `CompanyContext` errors** *(Origin: Phase 2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `frontend/src/context/CompanyContext.jsx:5-95`, `AdminCompanyPage.jsx:72-97`
  - **Issue:** Direct load of `/admin/company` issues two concurrent `GET /api/company` calls without sequence protection against `setCompany`; initializing state with `DEFAULT_COMPANY_INFO` flashes hardcoded branding before fetch resolves; `CompanyContext.error` is unused.
  - **Fix:** Add sequence guard in `CompanyContext`, reuse `refreshCompany()` in `AdminCompanyPage`, and avoid flashing seed branding prior to initial resolution.

- [ ] **M12 — Align auth form client/server validation & fix dead Axios fallback error message** *(Origin: Phases 0–1 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `ChangePasswordPage.jsx:13-35`, `RecoverPasswordPage.jsx:39-85`, `LoginPage.jsx:21-30`, `frontend/src/api/client.js:75-82`
  - **Issue:** Client auth validators accept whitespace-only passwords that backend `@NotBlank` rejects, omit `maxLength` caps (30/72/200), and send `securityAnswer` untrimmed. In `client.js`, `AxiosError.message` is always truthy, making the friendly connectivity fallback dead code.
  - **Fix:** Align client/server validation rules and explicitly map `ERR_NETWORK`/`ECONNABORTED` in `normalizeApiError`.

- [x] **M13 — Remove hardcoded `"Real Life"` copy from `PortalOverviewController` & align portal phase badges to `specs/roadmap.md`** *(Origin: Phases 1–2 | Target: Phase 3 — Completed 2026-12-23)*
  - **Locations:** `PortalOverviewController.java:24-48`, `AdminLayout.jsx:22`, `AgentLayout.jsx:4-8`, `UserLayout.jsx:4-5`, `AdminDashboardPage.jsx:50`, `AgentDashboardPage.jsx:16-21`, `UserDashboardPage.jsx:6-16`
  - **Issue:** `PortalOverviewController` hardcodes `"Welcome to the Real Life ..."` regardless of `company_info`; sidebar/dashboard badges show `P13` for Reports (roadmap: P12), `P10` for Targets (P11), and `P11`/`P12` for Agent/User Profile & Policies (P13).
  - **Fix:** Pull company name dynamically (or use neutral wording) in `PortalOverviewController` and align all phase badges with `specs/roadmap.md`.

- [ ] **M14 — Fix mobile sidebar DOM/focus order in `PortalShellLayout`** *(Origin: Phases 1–2 | Target: Phase 14 / Pre-Staging)*
  - **Locations:** `frontend/src/layouts/PortalShellLayout.jsx:51-57,141-154`
  - **Issue:** `<aside>` precedes `<header>` in DOM, so opening the mobile menu pushes `<header>` downward and places nav links *before* the Menu button in Tab order, with no `aria-controls` or `Escape` dismissal.
  - **Fix:** Render mobile drawer below `<header>` (or as an overlay with `aria-controls` and `Escape` handler).

- [x] **M15 — Close unit/slice test coverage gaps across backend controllers & frontend API/pages** *(Origin: Phases 1–2 | Target: Phases 3–4 — Completed 2026-12-23)*
  - **Locations:** `MasterDataAndCompanyControllerTest.java:156-364`, `CompanyContext.test.jsx:12-32`, `AdminTdsPage.test.jsx`, `AdminWingsPage.test.jsx`, `AdminBranchesPage.test.jsx`, `AdminCompanyPage.test.jsx`, `frontend/src/api/client.js`, `frontend/src/pages/ChangePasswordPage.jsx`
  - **Issue:** Backend: `POST`/`PUT`/`DELETE` RBAC untested for branches/wings/tds; `branchService.updateBranch` stubbed on L213 but never invoked; missing MockMvc tests for `PUT /branches/{code}`, `GET/PUT/DELETE /wings/**`, `GET/PUT/DELETE /tds/**`, malformed JSON `400`, and `DataIntegrityViolation` `409`. Frontend: zero tests for `client.js` and `ChangePasswordPage.jsx`; `CompanyContext.test.jsx` never tests `PortalShellLayout`; admin page tests omit edit/delete/search/error flows.
  - **Fix:** Add targeted MockMvc and Vitest tests for each missing path.

---

## Low

- [x] **L1 — Normalize (trim) DTO strings before Bean Validation** (`BranchCreateRequest`, `WingRequest`, `TdsCreateRequest`, `CompanyInfoUpdateRequest`) so service-level trimming matches controller validation. *(Target: Phase 3 — Completed 2026-12-23)*
- [x] **L2 — Escape `%`/`_`/`\` in `BranchMasterRepository.searchByCodeNameOrCity`, bound `search` length, and remove unnecessary `IgnoreCase` in `WingMasterRepository`** (`UPPER()` defeats index on CI-collated, already-uppercased `wing`). *(Target: Phase 3 — Completed 2026-12-23)*
- [ ] **L3 — Add DB-level `CHECK` constraints** on `tds_master` (`tds_limit >= 0`, `tds_percent BETWEEN 0 AND 99.99`) and `role_master.role_name`. *(Target: Phase 4)*
- [ ] **L4 — Minor JWT/Auth hygiene:** Cross-check `uid` vs `AuthenticatedUser.getUserId()` in `JwtAuthenticationFilter`; drop unused `LEFT JOIN FETCH u.securityQuestion` from per-request auth query; reject zero-role login; uppercase `questId` in `recoverPassword`; add `@PreAuthorize("isAuthenticated()")` on `/api/auth/me` and `/change-password`. *(Target: Phase 14)*
- [ ] **L5 — Guard `URI.create(request.getRequestURI())` & sort `FieldError`s deterministically** in `GlobalExceptionHandler`, `RestAuthenticationEntryPoint`, and `RestAccessDeniedHandler`. *(Target: Phase 14)*
- [ ] **L6 — Bind dev MySQL to loopback in `docker-compose.yml`** (`127.0.0.1:${MYSQL_PORT:-3306}:3306`). *(Target: Phase 14)*
- [x] **L7 — Change `frontend/package.json` `"test"` script from `"vitest"` (watch mode) to `"vitest run"`** (add `"test:watch": "vitest"`) to match Roadmap DoD gate 3. *(Target: Phase 3 — Completed 2026-12-23)*
- [x] **L8 — Frontend a11y & UI polish:** Add `aria-invalid`, `aria-describedby`, `scope="col"`, `role="status"` on loaders, and record-specific Edit/Delete `aria-label`s; guard `null`/`undefined` in `formatCurrencyInr`; remove dead `portalSubtitle` prop in `PortalShellLayout`; add `whitespace-nowrap` to monogram badge; navigate to `/login` on `UnauthorizedPage` Sign Out; tighten segment checks in `isPathAllowedForUser`. *(Target: Phase 3 — Completed 2026-12-23)*
- [ ] **L9 — Remove unused repositories & tidy docs:** Remove unused `AppMetadataRepository` / `RoleMasterRepository` (or wire when needed); update `frontend/index.html` title from `"System Status"`; check off verified items in Phase 0–2 `validation.md` files; list Phase 2 dev seeds in `README.md`. *(Target: Phase 4)*
- [ ] **L10 — Add `AbortController`/cancellation guards to Phase 0/1 async loaders** (`PortalOverviewPanel`, `HealthStatusPage`, `RecoverPasswordPage`, `AdminTdsPage`). *(Target: Phase 14)*

---

## Architectural & Cross-Cutting Recommendations

- [x] **A1 — Extract shared Admin UI primitives before Phase 3–5 multiplies duplication** *(Target: Phase 3 — Completed 2026-12-23)*
  - The 4 Phase 2 admin pages total 1,862 LOC repeating field wrappers, banners, inline confirmations, and CRUD form state. Extract `FormField`, `AlertBanner`, accessible `ConfirmModal`, and `useFormState` before Phase 3 (Plans) and Phase 5 (27-field Registration).
- [ ] **A2 — Establish standard `PageResponse<T>` pagination, React `ErrorBoundary`, and `React.lazy` portal splitting** *(Target: Phase 4)*
- [ ] **A3 — Standardize Hibernate-safe `equals`/`hashCode` on JPA entities (especially `RoleMaster` in `Set<>`) and actor audit columns (`created_by`/`updated_by` or `audit_logs`)** *(Target: Phase 4)*
- [ ] **A4 — Production operational readiness:** `server.shutdown: graceful`, JDBC `connectTimeout`/`socketTimeout`, explicit logging levels, and restricted `spring-boot-starter-actuator` health probes. *(Target: Phase 14)*
