# Phase 0 Requirements — Monorepo Scaffold & Local Infrastructure

> **Phase:** 0 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-0-monorepo-scaffold`
> **Constitutional References:** [mission.md](../mission.md) | [tech-stack.md](../tech-stack.md) | [insurance-domain.md](../../insurance-domain.md)
> **Date:** 2026-12-14

---

## 1. Context & Objective

Phase 0 establishes the foundational monorepo, local MySQL 8.x database infrastructure, Spring Boot 3.x (Java 21) REST API skeleton, and React 18 (JavaScript + Vite + Tailwind CSS) client shell so every subsequent vertical slice (Phases 1–14) builds on a reproducible, tested, constitution-compliant baseline.

This phase delivers a single thin vertical slice end-to-end:
- **Database:** Dockerized MySQL 8.x (InnoDB, `utf8mb4`) initialized by Flyway (`V1__init.sql`) and validated by Hibernate (`ddl-auto=validate`).
- **Backend API:** Custom `GET /api/health` endpoint executing a live MySQL connectivity probe, backed by CORS configuration and a global RFC-7807 `ProblemDetail` exception handler.
- **Frontend UI:** Minimal Tailwind-styled System Status page that calls `GET /api/health` through a centralized Axios client and Vite `/api` dev proxy, rendering live backend and database connectivity status.

---

## 2. In-Scope Deliverables

### 2.1 Repository & Local Infrastructure
- Root `.gitignore` covering Java/Maven build artifacts (`target/`), Node dependencies/builds (`node_modules/`, `dist/`), IDE files, `.env` secrets, and the local KYC storage directory (`storage/`).
- Root `.env.example` documenting all required local environment variables with safe development defaults:
  - MySQL credentials & port (`MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `MYSQL_PORT`)
  - Backend server & datasource variables (`SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `APP_CORS_ALLOWED_ORIGINS`, `APP_STORAGE_KYC_DIR`)
  - Frontend proxy target (`VITE_API_PROXY_TARGET`)
- Root `docker-compose.yml` provisioning **MySQL 8.x** (`mysql:8.0`) with:
  - `utf8mb4` character set and `utf8mb4_unicode_ci` collation
  - Persistent named volume (`mysql_data`)
  - Container healthcheck (`mysqladmin ping`)
  - Port mapping `${MYSQL_PORT:-3306}:3306`
- Placeholder local KYC storage directory convention (`app.storage.kyc-dir`, default `./storage/kyc`) configured in backend config and `.env.example` (actual upload/download endpoints arrive in Phase 6).

### 2.2 Backend (`backend/`)
- **Build & Runtime:** Apache Maven project (`pom.xml`) targeting **Java 21 LTS** and **Spring Boot 3.x** with Maven Wrapper (`mvnw`, `mvnw.cmd`, `.mvn/`).
- **Package Structure:** Base package `com.reallife.insurance` following `tech-stack.md` Section 2.1 (`config`, `controller`, `service`, `repository`, `entity`, `dto`, `exception`, `util` — reserving `security` for Phase 1).
- **Configuration (`application.yml` & `application-test.yml`):**
  - Embedded Tomcat on port `8080`.
  - HikariCP datasource reading environment variables with local dev defaults matching `docker-compose.yml`.
  - `spring.jpa.hibernate.ddl-auto=validate` enforced for all non-scratch profiles.
  - Flyway enabled (`classpath:db/migration`).
  - `app.cors.allowed-origins` defaulting to `http://localhost:5173`.
  - `app.storage.kyc-dir` defaulting to `./storage/kyc`.
- **Database Migration (`V1__init.sql`):**
  - Creates a lightweight baseline table `app_metadata` (`meta_key VARCHAR(64) PRIMARY KEY`, `meta_value VARCHAR(255) NOT NULL`, `updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`) using InnoDB + `utf8mb4`.
  - Inserts baseline metadata rows (`app_name`, `schema_baseline`) so Flyway + JPA `ddl-auto=validate` verify an actual entity-to-table mapping from day one.
- **Health API (`GET /api/health`):**
  - Custom `HealthController` delegating to `HealthService` and returning a Java 21 `record` DTO (`HealthResponse`) — never exposing JPA `@Entity` objects directly.
  - Performs a live database connectivity probe against MySQL (`SELECT 1` / repository check).
  - Returns HTTP `200 OK` when backend and database are reachable:
    ```json
    {
      "status": "UP",
      "database": "UP",
      "application": "insurance-domain-api",
      "timestamp": "2026-12-14T10:30:00Z"
    }
    ```
  - Returns HTTP `503 Service Unavailable` with `status: "DOWN"` and `database: "DOWN"` if the database probe fails.
- **Cross-Cutting Foundations:**
  - Explicit CORS configuration (`CorsConfig`) allowing configured frontend origins (`http://localhost:5173` in dev) for `/api/**`.
  - Global `@RestControllerAdvice` (`GlobalExceptionHandler`) returning standardized RFC-7807 `ProblemDetail` payloads for validation errors (`400`), resource/endpoint not found (`404`), and unhandled exceptions (`500`).

### 2.3 Frontend (`frontend/`)
- **Tooling:** React 18+ using plain modern JavaScript (`.js`/`.jsx`, ESM — **no TypeScript**), Vite, Tailwind CSS, ESLint, Vitest, and React Testing Library.
- **Directory Scaffold:** `src/{api,components,context,layouts,pages,routes}` matching `tech-stack.md` Section 4.
- **Dev Proxy & HTTP Client:**
  - `vite.config.js` forwarding `/api` to `http://localhost:8080` (`VITE_API_PROXY_TARGET`).
  - Centralized Axios instance (`src/api/client.js`) configured with `baseURL: '/api'` and JSON headers, plus domain module `src/api/healthApi.js`.
- **Status UI:**
  - Minimal, responsive Tailwind CSS System Status page rendered at `/` (via React Router v6+).
  - Fetches `GET /api/health` on mount and provides a manual "Re-check Status" trigger.
  - Cleanly displays loading state, healthy state (API status, MySQL DB status, server timestamp), and degraded/unreachable error state.

---

## 3. Architectural Decisions (Locked for Phase 0)

| # | Decision Area | Agreed Choice | Rationale |
| :---: | :--- | :--- | :--- |
| **D1** | Local Runtime Topology | **MySQL 8 in Docker Compose + native local Maven/Vite dev servers** | Fastest edit-compile-HMR cycle for daily development while keeping the MySQL 8 environment reproducible via `docker-compose.yml` + `.env.example`. |
| **D2** | Health Endpoint & Flyway Baseline | **Custom `GET /api/health` with live MySQL probe + minimal `V1__init.sql` (`app_metadata`) + global `ProblemDetail` handler + CORS** | Keeps API responses decoupled from Actuator internals, ensures `ddl-auto=validate` validates a real Flyway-managed table on boot, and establishes error-handling & CORS contracts before Phase 1. |
| **D3** | Git Workflow | **Initial commit of baseline docs on `main`, feature work on `feat/phase-0-monorepo-scaffold`** | Preserves a clean `main` baseline commit (`e09b990`) and isolates Phase 0 implementation on a dedicated branch ready for review and merge. |
| **D4** | Verification Strategy | **All 4 Roadmap DoD gates** (fast unit/MockMvc `mvn test`, fresh Docker MySQL Flyway + `ddl-auto=validate` boot check, Vitest + ESLint + Vite build, live `/api/health` UI + curl smoke check) | Aligns with `specs/roadmap.md` Global DoD without slowing down `mvn test` in Phase 0. |

---

## 4. Explicit Out-of-Scope (Deferred to Later Phases)

- **Authentication, JWT, BCrypt, Spring Security filter chains, and Login UI** — deferred to Phase 1.
- **Domain business tables** (`branch_master`, `plan_master`, `user_login`, `registration`, etc.) — introduced incrementally starting in Phase 1–2.
- **OpenPDF and Apache POI dependencies** — added when Policy Certificates (Phase 6) and Office Exports (Phase 10) are implemented.
- **Production Nginx reverse-proxy config & container images for backend/frontend** — deferred to Phase 14 (Release Hardening).
- **Automated SMS, i18n, and public self-service IBO signup** — out of scope for v1 per `specs/mission.md` Section 5.

---

## 5. Environment Prerequisites & Known Context

- **Confirmed Available in Workspace Environment:** Node.js `v24.11.1`, npm `11.4.2`, Docker `29.7.2`.
- **Host Requirement to Verify Before Implementation:** Java 21 LTS JDK installed with `JAVA_HOME` configured and `java` available on `PATH` so Maven Wrapper (`./mvnw` / `mvnw.cmd`) can compile and run Spring Boot natively.
- **Constitutional Alignment:** No floating-point currency types introduced; all DTOs separated from JPA entities; Flyway acts as the single schema source of truth with `spring.jpa.hibernate.ddl-auto=validate`.
