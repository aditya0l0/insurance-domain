# Phase 0 Implementation Plan — Monorepo Scaffold & Local Infrastructure

> **Phase:** 0 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-0-monorepo-scaffold`
> **Requirements:** [requirements.md](./requirements.md)
> **Validation:** [validation.md](./validation.md)

---

## Task Group 1 — Repository Hygiene & Docker MySQL 8 Infrastructure

**Goal:** Establish repository-level ignore rules, environment configuration templates, local KYC storage placeholder conventions, and a reproducible MySQL 8.x Docker Compose service.

1.1. Create root `.gitignore` excluding Java/Maven outputs (`backend/target/`, `*.log`), Node artifacts (`frontend/node_modules/`, `frontend/dist/`), local environment files (`.env`, `.env.local`), IDE metadata (`.idea/`, `.vscode/`), and local runtime storage (`storage/`).
1.2. Create root `.env.example` defining default local variables for MySQL (`MYSQL_DATABASE=insurance_domain`, `MYSQL_USER=insurance_user`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `MYSQL_PORT=3306`), Spring Boot (`SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `APP_CORS_ALLOWED_ORIGINS=http://localhost:5173`, `APP_STORAGE_KYC_DIR=./storage/kyc`), and Vite (`VITE_API_PROXY_TARGET=http://localhost:8080`).
1.3. Create root `docker-compose.yml` defining the `mysql` (`mysql:8.0`) service with InnoDB / `utf8mb4` command flags, named volume `mysql_data`, port `${MYSQL_PORT:-3306}:3306`, env defaults matching `.env.example`, and a `mysqladmin ping` healthcheck.
1.4. Verify `docker compose config` parses cleanly and document quickstart commands in a concise root `README.md` (prerequisites including Java 21 JDK / `JAVA_HOME`, Node.js, Docker).

---

## Task Group 2 — Spring Boot 3.x Backend, Flyway Baseline & `/api/health`

**Goal:** Scaffold the Java 21 + Spring Boot 3.x Maven project with Flyway (`V1__init.sql`), JPA validation (`ddl-auto=validate`), CORS config, RFC-7807 `ProblemDetail` handling, and the live-DB `GET /api/health` endpoint.

2.1. Initialize `backend/pom.xml` (Spring Boot 3.x parent, Java 21 compiler target, `spring-boot-starter-web`, `spring-boot-starter-data-jpa`, `spring-boot-starter-validation`, `flyway-core`, `flyway-mysql`, `mysql-connector-j`, `spring-boot-starter-test`) and add Maven Wrapper files (`mvnw`, `mvnw.cmd`, `.mvn/wrapper/`).
2.2. Create the main application class `com.reallife.insurance.InsuranceDomainApplication` and scaffold package directories (`config`, `controller`, `service`, `repository`, `entity`, `dto`, `exception`, `util`).
2.3. Create `backend/src/main/resources/application.yml` configuring server port `8080`, HikariCP MySQL datasource (env-driven with dev defaults), `spring.jpa.hibernate.ddl-auto=validate`, `spring.jpa.open-in-view=false`, Flyway migration path, `app.cors.allowed-origins`, and `app.storage.kyc-dir`.
2.4. Create `backend/src/main/resources/db/migration/V1__init.sql` creating the `app_metadata` table (InnoDB, `utf8mb4`) and seeding baseline metadata rows (`app_name`, `schema_baseline`), plus corresponding JPA entity `AppMetadata` and `AppMetadataRepository` so Hibernate validates the Flyway schema on startup.
2.5. Implement `HealthResponse` (Java 21 `record` DTO), `HealthService` (executes live DB connectivity probe and returns structured health status), and `HealthController` exposing `GET /api/health` (`200 OK` when DB is reachable, `503 Service Unavailable` when DB probe fails).
2.6. Implement `CorsConfig` (explicit origin allowlist for `/api/**` from `app.cors.allowed-origins`) and `GlobalExceptionHandler` (`@RestControllerAdvice` returning RFC-7807 `ProblemDetail` for `MethodArgumentNotValidException` `400`, `NoResourceFoundException` `404`, and generic `Exception` `500`).

---

## Task Group 3 — React 18 (JS) + Vite + Tailwind CSS + Axios Status UI

**Goal:** Scaffold the React 18 JavaScript SPA with Vite dev proxy, Tailwind CSS, React Router, Axios API client, and a responsive System Health Status page consuming `GET /api/health`.

3.1. Initialize `frontend/package.json` with React 18+, React DOM, React Router v6+, Axios, Vite, Tailwind CSS + PostCSS + Autoprefixer, ESLint (with React/hooks rules), Vitest, `@testing-library/react`, `@testing-library/jest-dom`, and `jsdom`.
3.2. Configure `frontend/vite.config.js` (React plugin, `/api` dev proxy to `VITE_API_PROXY_TARGET || 'http://localhost:8080'`, Vitest `jsdom` test config), `tailwind.config.js`, `postcss.config.js`, and ESLint configuration (`eslint.config.js`).
3.3. Scaffold `frontend/src/` directories (`api`, `components`, `context`, `layouts`, `pages`, `routes`) per `specs/tech-stack.md` Section 4 and configure Tailwind directives in `src/index.css`.
3.4. Create centralized Axios client (`src/api/client.js` with `baseURL: '/api'` and standard error normalization) and `src/api/healthApi.js` (`fetchHealth()`).
3.5. Implement `HealthStatusPage` (`src/pages/HealthStatusPage.jsx`) and router setup (`src/routes/AppRouter.jsx`, `src/App.jsx`, `src/main.jsx`) displaying application branding, live API & MySQL connectivity indicators, server timestamp, loading spinner, error fallback state, and a "Re-check Status" button.

---

## Task Group 4 — Automated Backend & Frontend Tests and Linting

**Goal:** Ensure fast, deterministic unit/MockMvc tests, frontend component tests, ESLint checks, and production build scripts all pass cleanly.

4.1. Add `backend/src/test/resources/application-test.yml` (disabling live DB autoconfig where sliced or configuring test profile cleanly for fast unit/web tests).
4.2. Write `HealthServiceTest` (JUnit 5 + Mockito verifying `UP` when DB probe succeeds and `DOWN` when DB probe throws an exception).
4.3. Write `HealthControllerTest` (`@WebMvcTest` + `MockMvc` verifying `200 OK` JSON contract when healthy, `503 Service Unavailable` when DB is down, CORS preflight headers for `http://localhost:5173`, and `404` RFC-7807 `ProblemDetail` response on unknown `/api/*` routes).
4.4. Write Vitest + React Testing Library tests (`frontend/src/pages/__tests__/HealthStatusPage.test.jsx`) covering loading state, healthy (`UP` / DB `UP`) rendering, API error/offline state, and manual re-check button behavior.
4.5. Run backend tests (`./mvnw test` / `mvnw.cmd test`), frontend tests (`npm test`), linter (`npm run lint`), and production build (`npm run build`), fixing any warnings or errors.

---

## Task Group 5 — End-to-End Docker MySQL & Live Smoke Verification

**Goal:** Prove all 4 Global Definition of Done gates work together against a fresh MySQL 8 container before merging to `main`.

5.1. Start a fresh MySQL 8 instance (`docker compose down -v` followed by `docker compose up -d mysql`) and confirm container healthcheck reports `healthy`.
5.2. Boot the Spring Boot backend against the fresh Docker MySQL instance; verify Flyway applies `V1__init.sql` cleanly and Hibernate `ddl-auto=validate` succeeds without errors.
5.3. Verify `GET http://localhost:8080/api/health` directly via HTTP request (`curl` / `Invoke-RestMethod`) returns `200 OK` with `"status": "UP"` and `"database": "UP"`, and verify an unknown route (e.g., `/api/nonexistent`) returns RFC-7807 `404` JSON.
5.4. Start the Vite dev server (`npm run dev`), open `http://localhost:5173`, and verify the Status Page renders live healthy status through the `/api` Vite proxy with zero browser console or CORS errors.
5.5. Stop MySQL briefly (or simulate DB unavailability) to confirm `GET /api/health` degrades cleanly to `503` and the frontend displays the offline/degraded state gracefully, then restore MySQL and confirm recovery.
