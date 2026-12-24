# Sakthi Auto PCMS — Project Overview Report

**Project:** Sakthi Auto Component Limited — 4M Change Management System (PCMS)
**Repository:** SACL-Change-Management-System
**Report date:** 4 December 2026
**Scope:** Full repository review — frontend, both backend runtimes, SQL schema, auth/RBAC, workflow, tests, deployment.

---

## 1. Executive Summary

This is a full-stack enterprise application for managing **4M (Man / Machine / Material / Method) engineering changes** at Sakthi Auto Component Limited. It digitizes the complete change lifecycle: a Process Change Requisition Form (PCRF) is raised, then moves through seven interrelated quality forms and a 10-stage approval workflow, ending in closure. It supports multiple manufacturing facilities (Foundry, Machine Shop, Quality, Corporate) and an external customer-company portal with per-company data isolation.

The application is substantial (~20,800 lines across the main source files inspected) and functionally complete for its domain. Its most notable architectural characteristic is that it ships **two parallel backends**:

1. An **Express + Microsoft SQL Server API** (`backend/server.js`, port 5000).
2. An **integrated Express + JSON-file preview server** (`backend/previewServer.ts`, port 3000) that also serves the React app through Vite.

The repository's root scripts (`dev`, `start`) and the Docker image both run **mode 2**, not the MSSQL backend. This is the single most important thing to understand before deploying or extending the system.

**Overall assessment:** strong domain modeling and feature coverage; main risks are the dual-backend/deployment mismatch, duplicated workflow rules across runtimes, demo-grade authentication defaults, and a test suite that is not wired into any runnable script. Details and recommendations follow.

---

## 2. What the System Does

| Area | Capability |
|---|---|
| Change initiation | Create PCRF with part, customer, department, 4M classification, facility scope and reason |
| Official forms | Seven interconnected, printable quality forms (Form 1–7) |
| Workflow | 10-stage lifecycle with CFT decision gates and role-restricted approvals |
| Approvals | Approval Center, per-stage approve / return / reject, comments and audit trail |
| Dashboards | Role-specific dashboards, company dashboards, KPI and analytics views |
| Master data | Companies, departments/CFT units, customers, parts |
| Administration | Users & roles, company accounts, departments, audit logs, settings |
| Notifications | Per-user/role notification feed with read/unread state |
| Documents | Document center metadata and official-form print/PDF output |
| Customer access | Company portal users can only see their own company's parts and PCRFs |

---

## 3. Technology Stack

### Frontend
- **React 19** + **TypeScript 7** (strict-ish config, `noEmit`)
- **Vite 8** with `@vitejs/plugin-react`
- **Tailwind CSS 4** via `@tailwindcss/vite`
- **lucide-react** icons, **motion** for animation, **sonner** for toasts
- No router library — navigation is state-driven in `App.tsx`
- No state-management library — `useState`/`useCallback` and prop drilling
- API access through a hand-written typed client (`src/api/client.ts`)

### Backend A — MSSQL API
- **Node.js + Express 4** (CommonJS)
- **mssql** driver (connection pool, parameterized queries)
- **jsonwebtoken** (HS256, 12h expiry), **bcryptjs**
- **cors**, **dotenv**

### Backend B — Integrated Preview Server
- **Express 4 + Vite middleware mode**
- TypeScript run through **tsx**
- Persistence: a single JSON file at `data/sacl-db.json`
- Custom JWT implementation (HMAC-SHA256), `scrypt` password hashing
- No SQL dependency; seeds its own demo dataset

### Database
- **Microsoft SQL Server** (Docker image `mcr.microsoft.com/mssql/server:2025-latest`)
- Idempotent bootstrap script: `mssql/sacl_database.sql` (877 lines)

### Tooling / Deployment
- Root `package.json` orchestrates build, lint and preview.
- **Dockerfile** (Node 22 Alpine) builds the frontend and starts the preview server.
- **docker-compose**: app + MSSQL 2025 + optional Cloudflare Tunnel.
- `frontend/vercel.json` provides SPA rewrites for static hosting.

---

## 4. Repository Layout

```
.
├── frontend/                     React SPA
│   ├── src/
│   │   ├── api/client.ts         Typed API client + token storage
│   │   ├── components/           Shell, dashboards, pages, approval center
│   │   │   ├── forms/            Seven official form components
│   │   │   ├── print/            Official print templates + modal
│   │   │   └── ui/               StatusBadge, role labels
│   │   ├── config/apiConfig.ts   API base URL resolution
│   │   ├── types/pcms.ts         Single source of truth for domain types
│   │   ├── utils/workflow.ts     Stage model, gates, defaults, sync helpers
│   │   ├── utils/spacingSystem.ts  8-point spacing enforcement
│   │   └── utils/notify.tsx      Toast helpers
│   └── vite.config.ts
├── backend/                      Two server implementations
│   ├── server.js                 MSSQL API entry point (port 5000)
│   ├── previewServer.ts          Integrated JSON-store server (port 3000)
│   ├── previewSeedData.ts        Demo/seed dataset
│   ├── config/db.js              MSSQL pool + query helper
│   ├── routes/apiRoutes.js       All MSSQL REST routes
│   ├── controllers/              14 domain controllers
│   ├── middleware/authMiddleware.js  JWT signing/verification + role guard
│   └── utils/                    JWT/RBAC, profile validation, form sync, tests
├── mssql/sacl_database.sql       Database bootstrap + seed
├── Dockerfile / docker-compose.yml
└── ENV_AND_MSSQL_SETUP.md        Detailed MSSQL setup guide
```

---

## 5. Runtime Architecture

### 5.1 Two Modes

| | MSSQL mode | Integrated preview mode |
|---|---|---|
| Entry point | `backend/server.js` | `backend/previewServer.ts` |
| Port | 5000 (API only) | 3000 (API + SPA) |
| Database | SQL Server `SACL` | `data/sacl-db.json` |
| Frontend | separate Vite dev server on 3000 | served by the same Express process |
| Auth | `jsonwebtoken` + bcrypt | custom HMAC JWT + scrypt |
| Start command | `cd backend && npm start` + `cd frontend && npm run dev` | root `npm run dev` |

```
MSSQL mode
  React SPA :3000 ──/api/*──> Express :5000 ──pool──> SQL Server :1433

Preview mode
  Browser :3000 ──> Express + Vite middleware ──read/write──> data/sacl-db.json
```

### 5.2 API Compatibility
Both runtimes expose the same `/api` contract, including:
- auth: login, me, profile, password, portal accounts
- users, companies, company accounts, departments, customers, parts
- `/api/master-data`
- PCRFs: list, get, create
- Forms 1–7, each with a descriptive route, a short alias (e.g. `/pcrf`, `/pptr`, `/ppap`), and a unified `/forms/:formKey`
- decisions, analytics, notifications, audit logs

`frontend/src/api/client.ts` maps form keys to the descriptive routes, so the SPA is source-compatible with both servers.

### 5.3 Deployment Reality (Important)
- Root `npm run build` builds the SPA to `dist/`.
- Root `npm run start` runs `tsx backend/previewServer.ts`.
- The **Dockerfile** runs that same `start`, so the container serves the preview server.
- In production (`NODE_ENV=production`) the preview server serves `dist/` statically; otherwise it mounts Vite middleware.
- **docker-compose starts SQL Server 2025, but the app container never connects to it.** The app service receives no DB env vars and its start command uses the JSON store. The SQL container is effectively unused unless the app command is changed.
- The Cloudflare Tunnel service is wired to the app and is optional (`CLOUDFLARE_TUNNEL_TOKEN`).

Consequence: the documented "MSSQL production mode" is not what the container actually runs. A real MSSQL deployment must override the app command to `node backend/server.js` and supply DB env vars, while separately serving the SPA or setting up a proxy.

---

## 6. Domain Model

### 6.1 Frontend Types (`frontend/src/types/pcms.ts`)
Single shared type module used by both the SPA and the preview server (and TypeScript backend utilities import it across the `backend → frontend` boundary).

Core entities:
- `UserAccount`, `CompanyRecord`, `DepartmentRecord`, `CustomerRecord`, `PartMasterRecord`
- `ChangeRequestRecord` — the aggregate root, embedding `form1` … `form7`, `workflow`, `documents`, `activityHistory`
- Seven form interfaces: `Form1PCRF`, `Form2Feasibility`, `Form3RiskAnalysis`, `Form4TimingPlan`, `Form5ChangeChecklist`, `Form6PTR`, `Form7PPAP`
- Supporting row types for particulars, signatures, risk points, timing activities, checklist items, PTR stages and PPAP sign-offs
- `NotificationItem`, `AuditLogItem`, `WorkflowStageState`

### 6.2 SQL Server Schema (`mssql/sacl_database.sql`)
**15 tables**
1. `Companies`
2. `Users`
3. `Departments`
4. `Customers`
5. `Parts`
6. `ChangeRequests` (workflow/history/documents stored as validated JSON)
7. `Form1_PCRF`
8. `Form2_Feasibility`
9. `Form3_RiskAnalysis`
10. `Form4_TimingPlan`
11. `Form5_ChangeChecklist`
12. `Form6_PTR`
13. `Form7_PPAP`
14. `Notifications`
15. `AuditLogs`

Each form table stores its payload in a `formDataJson NVARCHAR(MAX)` column with an `ISJSON` check and cascading FK to `ChangeRequests`.

**4 views:** `vw_UserDirectory`, `vw_ChangeRequestOverview`, `vw_CompanyUnitKPI`, `vw_PendingApprovalsQueue`.

**4 stored procedures:** `sp_UpdateUserProfile`, `sp_GetChangeRequestBundle`, `sp_GetDashboardSummary`, `sp_RecordAuditEvent`.

Indexes cover users by role/active and company, plus workflow and form lookups. The script is idempotent: it creates the database if absent, adds missing columns on re-run, refreshes constraints/views/procedures, and preserves existing data.

**Seed data:** eight Sakthi Auto role accounts (EMP101, HOD201, HOF301, COF302, CFT401, CFTL01, PH001, ADM001) with default password `password123`. The preview seed additionally provisions four customer portals (TATA, MAHINDRA, MARUTI, ASHOK) and demo companies/parts/change requests.

---

## 7. Roles and Access Control

**Nine roles:** `ADMIN`, `EMPLOYEE`, `HOD`, `HOF`, `COF`, `CFT`, `CFT_LEADER`, `PLANT_HEAD`, `COMPANY`.

- `COMPANY` is derived from `companyId` (and normalized from legacy `COMPANY_USER`), not trusted from the client.
- JWT claims carry id, employeeId, name, role, department, companyId/code/name; tokens expire in 12 hours.
- Server-side `requireRole(...)` guards sensitive routes; `verifyToken` populates `req.user`.
- Company isolation is enforced in queries/controllers: company users are scoped to their company's PCRFs, parts and users.
- Admin-only: user CRUD, company create/update, audit logs (also Plant Head), password changes.
- PCRF creation: ADMIN, EMPLOYEE, COMPANY, HOD, HOF, COF, CFT_LEADER.
- The SPA mirrors the same role gates for navigation and screens, but the server remains the authority.

### Password storage
- Seeded SQL users use `scrypt$salt$hash`.
- Users created through the API use **bcrypt** (cost 10).
- Login supports both formats, so the system migrated schemes without a forced reset.
- The preview server uses scrypt throughout.

### Authentication observations
- `GET /api/auth/portal-accounts` is **public** and enumerates active usernames, names, roles and company codes to populate the login screen. This is intentional UX but is an information-disclosure surface.
- The login screen (`App.tsx`) supports `?autostart=1`, which automatically logs in as `ADM001` with `password123`. This is demo behavior and should be removed or gated outside development.
- CORS uses `origin: true` with credentials.
- No rate limiting, lockout, MFA, password complexity (minimum 4 characters) or token revocation/refresh.
- Tokens and user objects are stored in `localStorage`.
- Default JWT secrets and a default SA password are hard-coded as fallbacks in backend config.

---

## 8. Change Workflow

The workflow is defined in `frontend/src/utils/workflow.ts` and duplicated (in JavaScript) in `backend/controllers/workflowController.js`. The preview server imports the TypeScript version directly.

### Stages (10)
| # | Stage key | Form | Approver roles |
|---|---|---|---|
| 01 | `PCRF` | QF/07/MRO-15 | HOD, HOF, COF, ADMIN |
| 02 | `CHANGE_CHECKLIST` | QF/07/MRO-03 | CFT, CFT_LEADER, HOD, COF, ADMIN |
| 03 | `FEASIBILITY` | QF/07/MRO-02 | CFT, CFT_LEADER, COF, ADMIN |
| 04 | `RISK_ANALYSIS` | QF/07/MKT-14 | CFT, CFT_LEADER, ADMIN |
| 04B | `INTERNAL_APPROVAL` | QF/07/MRO-15 | PLANT_HEAD, HOF, COF, ADMIN |
| 05 | `TIMING_PLAN` | QF/07/MKT-08 | CFT_LEADER, PLANT_HEAD, COF, ADMIN |
| 06 | `PTR` | QF/07/MRO-16 | CFT, CFT_LEADER, HOD, ADMIN |
| 07 | `PPAP` | QF/07/MRO-05 | CFT_LEADER, PLANT_HEAD, HOF, CFT, ADMIN |
| CO-1 | `CLOSEOUT_SOPS` | QF/07/MRO-03 | CFT, CFT_LEADER, HOD, PLANT_HEAD, ADMIN |
| CO-2 | `CLOSURE` | — | PLANT_HEAD, CFT_LEADER, ADMIN |

### Decisions and gates
- **APPROVE** completes the current stage and moves to the next; the final stage closes the request.
- **REJECT** marks the current stage rejected and the overall request Rejected.
- **RETURN** sends the request back with stage-specific loops:
  - PTR → Timing Plan
  - PPAP → PPAP (revise and resubmit)
  - Internal Approval → PCRF
- Gate copy and allowed actions per stage live in `getStageDecisionCopy`.
- PTR has an additional in-form gate: PTR 2 unlocks only after PTR 1 is OK (or not required); PTR 3 requires both previous stages OK. This is enforced in both `canAdvancePTRStage` and the preview server's form save handler.
- Form 5 has a "Yes → next, No → terminate" rule computed by `computeChecklistProgress`.

### Interconnection
`synchronizeInterconnectedFields` propagates Form 1 metadata (PCRF no., part name/number, customer, department, reason, from) into Forms 2–7 so data is entered once. This runs on Form 1 save in both backends.

### Risk scoring
`computeOverallRisk` escalates overall risk to **H** if any risk point is HIGH, otherwise **M** if any MEDIUM, otherwise **L**. Form 3 maintains 18 default risk points across Man, Method, Machine, Material, Cost, Quality and Delivery.

---

## 9. Feature Inventory

### Frontend pages/components
- **Login** — portal account directory, credentials, optional autostart
- **AppShell** — role-filtered navigation, global search, notifications, breadcrumbs, user menu
- **RoleDashboard** — role-specific stats, workflow pipeline, recent requests, quick actions
- **CompanyDashboard** — customer-portal view of own parts, users, PCRFs
- **PCRFListPage** — filterable/searchable change request list
- **CreatePCRFPage** — guided initiation with company/department/customer/part selection
- **ChangeRequestDetails** — tabbed workspace: overview, Forms 1–7, approval gate, documents, history; sequential form wizard
- **ApprovalCenter** — pending approvals for the current role with inline decisions
- **ConsultancyFormsHub** — entry point to all seven official forms
- **MyTasksPage**, **NotificationsPage**, **ReportsAnalyticsPage**, **DocumentCenterPage**
- **UsersRolesPage**, **CompaniesPage**, **AddCompanyPage**, **CompanyViewPage**, **DepartmentsPage**, **AuditLogsPage**, **SettingsPage**
- **ProfilePage** — self-service profile, notifications preferences, admin password change
- **OfficialFormPrintModal + OfficialFormsPrintTemplates** — print/PDF layouts for all seven forms, with print-only CSS

### Seven official forms
1. **QF/07/MRO-15** Process Change Requisition Form
2. **QF/07/MRO-02** Feasibility Report for Change Request
3. **QF/07/MRO-03** Checklist for Managing and Tracking Change (4 pages, 33 items)
4. **QF/07/MKT-14** Risk Analysis Check Sheet
5. **QF/07/MKT-08** Timing Plan (APQP, 24-week grid, 6-month labels)
6. **QF/07/MRO-16** PTR Initiation Form (three sequential PTR stages + core-team approvals)
7. **QF/07/MRO-05** PPAP Initiation Form cum Production Report

### Backend controllers (MSSQL mode, 14)
`auth`, `company`, `department`, `customerPart`, `processChangeRequisitionForm`, `feasibilityReportForChangeRequest`, `riskAnalysisCheckSheet`, `timingPlan`, `checklistForManagingAndTrackingChange`, `ptrInitiationForm`, `ppapInitiationFormCumProductionReport`, `workflow`, `notification`, `auditLog`.

---

## 10. Testing and Code Quality

### Automated tests (4 files, `node:test`)
- `backend/utils/jwtRbac.test.ts` — JWT signing/verification, tampering, expiry, scrypt hashing, role boundaries, company claims, admin-only password change
- `backend/utils/profileValidation.test.ts` — initials derivation, sanitization, email/name validation, password-change rules
- `frontend/src/utils/workflow.test.ts` — field synchronization, risk escalation, checklist progress/termination, PTR progression, RBAC + stage progression
- `frontend/src/utils/spacingSystem.test.ts` — 8-point scale helpers and a scan asserting UI files use on-grid spacing

### What was verified in this review
- **Frontend typecheck passes:** `cd frontend && npx tsc --noEmit` → exit 0.
- **Tests could not be executed in this environment:**
  - `bun` is not installed (`bun test` unavailable).
  - `node --test` fails because the tests use extensionless imports (e.g. `./workflow`) that Node's native TypeScript loader does not resolve.
  - No root/backend/frontend `test` script exists in any `package.json`.
- The frontend typecheck does **not** cover backend `.js` files or backend `.ts` utilities.

### Structural observations
- Large components: `SecondaryPages.tsx` (2,024 lines), `CompanyViewPage.tsx` (1,601), `OfficialFormsPrintTemplates.tsx` (1,412), `CompanyDashboard.tsx` (941), `previewServer.ts` (1,765). These are maintainability hotspots.
- Workflow rules are implemented twice — TypeScript utility and MSSQL controller — which can drift. The preview server uses the TypeScript version, so the two backends can already behave differently.
- Domain types live in `frontend/src/types` and are imported by backend code. Conceptually shared types belong in a neutral `shared/` package.
- The MSSQL controller hard-codes an HTML-ish label set and stage order separately from the frontend; the SQL comment says "9-stage" while the actual model has 10 stages.
- No ESLint/Prettier configuration, no CI workflow, and no test runner integration in the repo.
- The 8-point spacing test is an unusual and effective custom UI consistency guard.
- Only one working-tree change exists at review time: `frontend/package-lock.json` (dependency metadata).

---

## 11. Security and Operational Risks

| Severity | Finding |
|---|---|
| High | `?autostart=1` auto-login as Admin with the default seed password in the client bundle. |
| High | Default fallback JWT secret and default SA password in backend source; default `password123` accounts in both seed datasets. |
| High | Docker deployment runs the JSON-file preview server while advertising a production MSSQL stack; no DB connection is configured in compose. |
| Medium | Public `/api/auth/portal-accounts` discloses active usernames, full names, roles and company codes. |
| Medium | Password policy is minimal (4 characters) and self-service password change is ADMIN-only. |
| Medium | No rate limiting, lockout, MFA, refresh/revocation; 12-hour bearer tokens in `localStorage`. |
| Medium | Permission rules and workflow logic duplicated across two backends, risking inconsistent authorization. |
| Medium | JSON-file persistence has no concurrency control or transactional integrity; multiple app replicas would corrupt/lose data. |
| Low | CORS reflects any origin (`origin: true`) with credentials. |
| Low | Audit log presence is modeled, but retention, immutability and coverage should be verified per deployment. |

---

## 12. How to Run

### Integrated preview (default, no SQL Server)
```bash
npm install
npm run dev            # http://localhost:3000
```
Data is stored in `data/sacl-db.json` (created and seeded automatically, gitignored).

### MSSQL full-stack
1. Provision SQL Server and run `mssql/sacl_database.sql`.
2. Configure `backend/.env` and `frontend/.env` (see `ENV_AND_MSSQL_SETUP.md`).
3. Start:
```bash
cd backend && npm install && npm start     # API on :5000
cd frontend && npm install && npm run dev  # SPA on :3000
```

### Docker
```bash
docker compose up -d --build
```
Note the caveat in §5.3: the app container currently serves the preview server, not the MSSQL API.

### Default accounts
`ADM001`, `EMP101`, `HOD201`, `HOF301`, `COF302`, `CFT401`, `CFTL01`, `PH001` — password `password123` (change immediately in any real deployment).

---

## 13. Recommendations (Prioritized)

1. **Resolve the deployment mismatch.** Decide whether production is MSSQL or JSON. If MSSQL, change the container command/env and remove the SQL service from compose only if intentionally unused. Document the chosen topology.
2. **Remove demo hooks.** Delete `?autostart=1`, remove default secrets from source (fail fast when unset), and force a password change for seeded accounts.
3. **Wire tests into scripts and CI.** Add `"test": "bun test"` (or migrate to Vitest/`tsx --test`), add a backend typecheck, and run tests on every change.
4. **Unify the backend.** Either make the preview server a thin adapter over the same domain services, or extract the workflow/RBAC rules into a shared module consumed by both. Eliminate the second implementation before it diverges further.
5. **Harden auth.** Add rate limiting, password strength rules, refresh/revocation, and a secure cookie option. Limit or protect the public account directory.
6. **Split large UI modules.** Break `SecondaryPages`, `CompanyViewPage` and print templates into focused files; introduce a router if the page count keeps growing.
7. **Add operational safeguards** for the JSON mode (locking/atomic writes) or formally restrict it to demos.
8. **Add migration and backup strategy** for MSSQL, plus a documented decision on audit-log retention.

---

## 14. Bottom Line

The system is a rich, domain-accurate implementation of Sakthi Auto's 4M change-management process: seven official forms, ten workflow stages with decision gates, role-based approvals, company-scoped portals, printable outputs, analytics, notifications and audit trails. It is well beyond a prototype in features, but its operational posture is still demo-oriented: two backends with duplicated rules, a Docker stack that does not use its database, default credentials, and an un-wired test suite. Fixing the deployment path, removing demo shortcuts, and consolidating workflow logic would turn a strong functional application into a production-ready one.
