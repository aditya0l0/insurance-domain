# Phase 0 Validation & Merge Criteria — Monorepo Scaffold & Local Infrastructure

> **Phase:** 0 of 14 ([roadmap.md](../roadmap.md))
> **Branch:** `feat/phase-0-monorepo-scaffold`
> **Requirements:** [requirements.md](./requirements.md)
> **Plan:** [plan.md](./plan.md)

---

## 1. Merge Readiness Overview

Per the **Global Definition of Done** in [roadmap.md](../roadmap.md#L7-L13), `feat/phase-0-monorepo-scaffold` may only be merged into `main` when **all 4 mandatory gates** plus the structural hygiene checks below pass with zero failures.

---

## 2. Gate 1 — Flyway Migration & Schema Validation Gate

**Objective:** Confirm `V1__init.sql` applies cleanly from scratch on a brand-new MySQL 8.x instance and passes Hibernate schema validation (`ddl-auto=validate`).

### Verification Steps (PowerShell)
```powershell
# 1. Start from a completely clean MySQL volume
docker compose down -v
docker compose up -d mysql

# 2. Wait until Docker reports healthy
docker compose ps

# 3. Boot Spring Boot against fresh MySQL
cd backend
.\mvnw.cmd spring-boot:run
```

### Pass Criteria
- [ ] `docker compose ps` shows the `mysql` service in `healthy` state on port `3306`.
- [ ] Spring Boot startup logs confirm Flyway applied `V1__init.sql` (`Successfully applied 1 migration to schema`).
- [ ] Hibernate starts cleanly with `spring.jpa.hibernate.ddl-auto=validate` (no missing table/column or type mismatch errors).
- [ ] `flyway_schema_history` and `app_metadata` tables exist in `insurance_domain` with `utf8mb4` collation and seeded baseline rows.

---

## 3. Gate 2 — Backend Automated Test Gate

**Objective:** Confirm all JUnit 5 unit tests and `MockMvc` web-layer tests execute quickly and pass without requiring external network access.

### Verification Steps
```powershell
cd backend
.\mvnw.cmd test
```

### Pass Criteria
- [ ] Exit code `0` with all JUnit 5 / MockMvc tests passing.
- [ ] `HealthServiceTest` covers both healthy DB probe (`UP`) and DB failure (`DOWN`).
- [ ] `HealthControllerTest` (`MockMvc`) verifies:
  - `GET /api/health` returns `200 OK` with `{ status: "UP", database: "UP", application, timestamp }`.
  - `GET /api/health` returns `503 Service Unavailable` with `{ status: "DOWN", database: "DOWN", ... }` when DB check fails.
  - CORS headers allow `Origin: http://localhost:5173`.
  - Unknown route under `/api/**` returns `404` in RFC-7807 `ProblemDetail` JSON format (`application/problem+json`).
- [ ] No JPA `@Entity` classes are returned directly by controllers (only Java 21 `record` DTOs).

---

## 4. Gate 3 — Frontend Test, Lint & Build Gate

**Objective:** Confirm the React 18 (JavaScript) + Vite + Tailwind CSS app passes component tests, ESLint, and produces a clean production bundle.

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
- [ ] `npm test -- --run` (Vitest + React Testing Library) exits `0` and verifies:
  - Loading indicator renders while `GET /api/health` is pending.
  - Healthy response renders `UP` API and MySQL DB indicators plus timestamp.
  - Failed/`503` response renders clear degraded/error UI state.
  - Clicking "Re-check Status" re-invokes `GET /api/health`.
- [ ] `npm run build` succeeds with zero broken imports and outputs `frontend/dist/index.html` + bundled Tailwind CSS.
- [ ] Frontend codebase uses plain JavaScript (`.js`/`.jsx`) with no TypeScript files (`.ts`/`.tsx`).

---

## 5. Gate 4 — End-to-End Local Smoke Gate

**Objective:** Verify full-stack browser-to-database connectivity end-to-end against Docker Compose MySQL.

### Verification Steps
With Docker MySQL running, Spring Boot running on `:8080`, and Vite dev server running on `:5173`:

```powershell
# Direct API smoke check
Invoke-RestMethod -Uri http://localhost:8080/api/health

# Proxied Vite -> Spring Boot smoke check
Invoke-RestMethod -Uri http://localhost:5173/api/health
```

### Pass Criteria
- [ ] Direct `GET http://localhost:8080/api/health` returns HTTP `200` with `status: "UP"` and `database: "UP"`.
- [ ] Proxied `GET http://localhost:5173/api/health` returns the identical HTTP `200` payload via Vite's `/api` proxy.
- [ ] Opening `http://localhost:5173` in a browser renders the Tailwind-styled System Status page showing healthy API + MySQL status with zero console or network errors.
- [ ] Stopping the `mysql` container (`docker compose stop mysql`) causes `GET /api/health` to return HTTP `503` (`status: "DOWN"`, `database: "DOWN"`) and the UI to display an error/degraded state upon refresh; restarting MySQL (`docker compose start mysql`) restores `200 OK` on refresh.

---

## 6. Repository & Constitutional Hygiene Checklist

- [ ] No hardcoded production secrets committed; `.env` is gitignored and `.env.example` documents all variables.
- [ ] `storage/` (KYC dir placeholder) is gitignored and configurable via `app.storage.kyc-dir`.
- [ ] `git status` shows only intended Phase 0 files (no `target/`, `node_modules/`, `dist/`, or temp files tracked).
- [ ] All commits are on `feat/phase-0-monorepo-scaffold` branched cleanly from `main`, with no unintended edits to `specs/mission.md`, `specs/tech-stack.md`, or `specs/roadmap.md`.
