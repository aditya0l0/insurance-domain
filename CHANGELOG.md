# Changelog

## 2026-12-15

- Add Phase 2 organization master data and company branding migration (`V3__org_master_and_company_info.sql`) with `branch_master`, `wing_master`, `tds_master`, `company_info`, and local dev seed data
- Implement public `/api/company` and admin CRUD APIs (`/api/admin/branches`, `/api/admin/wings`, `/api/admin/tds`, `/api/admin/company`) with FK-safe conflict handling and global exception responses
- Build React `CompanyContext` dynamic branding across public/portal layouts and Admin management pages for branches, wings, TDS slabs, and company profile
- Add Phase 2 specifications, backend/frontend master data and branding test suites, and endpoint documentation in `README.md`

## 2026-12-14

- Add initial project specification and roadmap constitution
- Scaffold Phase 0 monorepo with Docker MySQL 8, Spring Boot health API, and React status UI
- Add `update-changelog` agent skill for maintaining date-headed changelog entries
- Add Phase 1 authentication schema migration (`V2__core_auth_tables.sql`) with `security_question`, `user_login`, `role_master`, and BCrypt-hashed local dev seed accounts
- Implement stateless HS256 JWT authentication, `/api/auth/*` login and password recovery/change endpoints, and Spring Security RBAC with role-guarded portal overview APIs
- Build React authentication context, Axios JWT interceptors, `ProtectedRoute` guards, login/password management views, and role-based Admin, Agent, and Policyholder portal shells
- Add Phase 1 specifications, backend/frontend auth and RBAC test suites, and JWT/seed account documentation in `README.md` and `.env.example`
