# Insurance Domain & MLM Web Portal

Monorepo for the Insurance Domain & Multi-Level Marketing (MLM) Web Portal:
- **Backend (`backend/`)**: Spring Boot 3.x (Java 21 LTS, Maven, Flyway, Spring Data JPA)
- **Frontend (`frontend/`)**: React 18 (JavaScript/ESM, Vite, Tailwind CSS, React Router, Axios)
- **Database (`docker-compose.yml`)**: MySQL 8.x (InnoDB, `utf8mb4`)

## Prerequisites

- **Java 21 LTS JDK** with `JAVA_HOME` configured and `java` available on `PATH`
- **Node.js 20+** (with `npm`)
- **Docker** with Docker Compose v2+

## Quickstart

### 1. Environment Configuration (Optional)
Default local development values are built into `docker-compose.yml` and `application.yml`. To customize locally, copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

### 2. Start MySQL 8 via Docker Compose

```powershell
docker compose up -d mysql
docker compose ps
```

Wait until the `mysql` service reports `healthy`.

> **Port conflict note:** If another local MySQL service already occupies port `3306`, set `MYSQL_PORT=3307` and update `SPRING_DATASOURCE_URL` to use port `3307` in `.env` (or your shell environment).

### 3. Run the Spring Boot Backend

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

The API listens on `http://localhost:8080`. Flyway automatically applies migrations under `backend/src/main/resources/db/migration/` and Hibernate validates the schema (`ddl-auto=validate`).

Verify health directly:
```powershell
Invoke-RestMethod -Uri http://localhost:8080/api/health
```

### 4. Run the React Frontend (Vite Dev Server)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Requests to `/api/*` are proxied to `http://localhost:8080`.

## Phase 1 Authentication & Local Dev Seed Accounts

Flyway migration `V2__core_auth_tables.sql` provisions `security_question`, `user_login`, and `role_master` with deterministic **local development only** seed accounts (stored as BCrypt hashes). Rotate or disable these accounts before any non-local deployment.

| Username | Role | Local Dev Password | Security Question | Dev Recovery Answer | Portal Home |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `admin` | `ROLE_ADMIN` | `Admin@123` | `Q001` (First school) | `springfield` | `/admin` |
| `agent001` | `ROLE_AGENT` | `Agent@123` | `Q004` (Birth city) | `mumbai` | `/agent` |
| `user001` | `ROLE_USER` | `User@123` | `Q003` (First pet) | `bruno` | `/user` |

### Core Auth & Role Probe Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Live backend and MySQL connectivity probe |
| `GET` | `/api/auth/security-questions` | Public | Lists predefined password recovery questions (`Q001`–`Q005`) |
| `POST` | `/api/auth/login` | Public | Authenticates an active account and issues a signed HS256 JWT |
| `POST` | `/api/auth/recover-password` | Public | Resets password after verifying username, `questId`, and security answer |
| `GET` | `/api/auth/me` | Authenticated | Returns live session user details and active status |
| `POST` | `/api/auth/change-password` | Authenticated | Updates password after verifying the current password |
| `GET` | `/api/admin/overview` | `ROLE_ADMIN` | Admin Panel (MLM Blaster) role-guarded overview |
| `GET` | `/api/agent/overview` | `ROLE_AGENT` | Agent / IBO Portal role-guarded overview |
| `GET` | `/api/user/overview` | `ROLE_USER` | Policyholder Portal role-guarded overview |

### Phase 2 Master Data & Company Branding Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/company` | Public | Active corporate branding metadata (`company_info`) |
| `PUT` | `/api/admin/company` | `ROLE_ADMIN` | Updates singleton corporate identity & branding live |
| `GET/POST/PUT/DELETE` | `/api/admin/branches` | `ROLE_ADMIN` | Searchable Branch Master CRUD with FK-safe `409` delete guard |
| `GET/POST/PUT/DELETE` | `/api/admin/wings` | `ROLE_ADMIN` | Branch-scoped Wing Master CRUD (`UNIQUE(branch_code, wing)`) |
| `GET/POST/PUT/DELETE` | `/api/admin/tds` | `ROLE_ADMIN` | TDS Slab Master CRUD with string-serialized `BigDecimal` scale-2 precision |

### Phase 3 Insurance & Investment Plan Management Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/plans` | Public | Lists `Active` plans ordered by `planCode` (optional `branchCode`, `planType`, `search` filters) |
| `GET` | `/api/plans/{planCode}` | Public | Fetches a single `Active` plan (`404` if missing or `Inactive`) |
| `GET` | `/api/admin/plans` | `ROLE_ADMIN` | Lists all plans (`Active` & `Inactive`) with `branchCode`, `planType`, `status`, `search` filters |
| `GET` | `/api/admin/plans/{planCode}` | `ROLE_ADMIN` | Fetches any plan regardless of status |
| `POST` | `/api/admin/plans` | `ROLE_ADMIN` | Creates a new plan (`RD`/`FD`/`MIS`/`ENDOWMENT`) capturing `createdBy` from JWT |
| `PUT` | `/api/admin/plans/{planCode}` | `ROLE_ADMIN` | Updates mutable plan fields (preserving `planCode` and `createdBy`) |
| `PATCH` | `/api/admin/plans/{planCode}/status` | `ROLE_ADMIN` | Toggles plan visibility between `Active` and `Inactive` |
| `DELETE` | `/api/admin/plans/{planCode}` | `ROLE_ADMIN` | FK-safe delete for unreferenced plans (`409 Conflict` if referenced) |

Admin UI routes: `/admin/branches`, `/admin/wings`, `/admin/tds`, `/admin/plans`, `/admin/company`.

> **JWT Configuration:** Set `APP_JWT_SECRET` (at least 256 bits / 32 bytes) and `APP_JWT_EXPIRATION_MS` (default `86400000` / 24h) via `.env` or environment variables. See `.env.example`.

## Testing & Verification

### Backend Tests
```powershell
cd backend
.\mvnw.cmd test
```

### Frontend Lint, Tests & Production Build
```powershell
cd frontend
npm run lint
npm test
npm run build
```

## Project Specifications

See [`specs/`](./specs/) for the project constitution and phase plans:
- [Mission & Scope](./specs/mission.md)
- [Tech Stack Constitution](./specs/tech-stack.md)
- [Roadmap](./specs/roadmap.md)
