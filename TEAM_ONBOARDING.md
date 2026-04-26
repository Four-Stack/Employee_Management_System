# EMPS Team Onboarding Guide

This guide is for teammates joining the Employee Management & Payroll System (EMPS) project.
It explains how to run the full app, how code is organized, and what each major file/folder does.

## 1) What This Repo Contains

- `emps-backend/`: Node.js + Express API with SQL Server.
- `emps-frontend/`: React (Vite) web app that consumes backend APIs.
- `run-dev.ps1`: helper script to start both frontend and backend in separate terminals.

## 2) Quick Start (First Time)

Prerequisites:

- Node.js + npm installed.
- SQL Server instance running and reachable from your machine.
- Backend and frontend `.env` files configured.

Steps:

1. Backend install:
   `cd emps-backend && npm install`
2. Frontend install:
   `cd ../emps-frontend && npm install`
3. Backend DB bootstrap:
   `cd ../emps-backend && npm run migrate && npm run seed`
4. Start backend:
   `npm run dev`
5. Start frontend:
   `cd ../emps-frontend && npm run dev`

## 3) Paste-Ready PowerShell Script (Run Both Apps)

Paste this directly into PowerShell from repo root (`C:\Developer\Employee_Management_System`):

```powershell
$root = "C:\Developer\Employee_Management_System"
Start-Process powershell -ArgumentList "-NoExit","-ExecutionPolicy","Bypass","-Command","Set-Location -LiteralPath `"$root\emps-backend`"; npm.cmd run dev"
Start-Process powershell -ArgumentList "-NoExit","-ExecutionPolicy","Bypass","-Command","Set-Location -LiteralPath `"$root\emps-frontend`"; npm.cmd run dev"
```

If you prefer the reusable script file:

```powershell
powershell -ExecutionPolicy Bypass -File .\run-dev.ps1
```

## 4) Environment Configuration

### Backend (`emps-backend/.env`)

```env
NODE_ENV=development
PORT=3000

DB_SERVER=localhost
DB_PORT=1433
DB_NAME=EMPS
DB_USER=emps_app
DB_PASSWORD=ChangeThis!VeryStrong123
DB_ENCRYPT=false
DB_TRUST_SERVER_CERTIFICATE=true

JWT_ACCESS_SECRET=<strong-secret>
JWT_REFRESH_SECRET=<strong-secret>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

Notes:

- The backend server listens on `http://localhost:3000`.
- SQL Server must be listening on the configured host/port.

### Frontend (`emps-frontend/.env`)

```env
VITE_API_BASE_URL=http://localhost:3000/api
```

Important:

- `src/api/http.js` has a fallback of `http://localhost:5000/api`.
- Always set `VITE_API_BASE_URL` in `.env` so frontend points to backend port `3000`.

## 5) High-Level Runtime Flow

1. User opens frontend (`5173`).
2. Frontend login page calls `POST /api/auth/login`.
3. Backend validates user and returns access + refresh tokens.
4. Frontend stores tokens in localStorage (`emps.auth.session`).
5. Protected pages call API using bearer token.
6. If token expires, frontend auto-calls `POST /api/auth/refresh`.
7. Backend validates refresh token from DB (`RefreshTokens` table) and rotates tokens.

## 6) Repository Structure

```text
Employee_Management_System/
  emps-backend/
  emps-frontend/
  run-dev.ps1
  TEAM_ONBOARDING.md
  README.md
```

### Root

- `README.md`: top-level project intro and links.
- `plan.md`: planning notes.
- `run-dev.ps1`: starts backend/frontend in separate PowerShell windows.
- `TEAM_ONBOARDING.md`: this guide.
- `Documentation Deliverables/`: academic/project delivery artifacts.

### Backend (`emps-backend`)

### Backend top-level files

- `package.json`: scripts (`dev`, `migrate`, `seed`, `test`) and dependencies.
- `index.js`: minimal entry that imports `src/server`.
- `README.md`: backend quick start.
- `.env.example`: backend variable template.

### Backend scripts folder

- `scripts/migrate.js`: executes all SQL files in `src/db/sql` in lexical order.
- `scripts/seed.js`: ensures fallback admin user exists (`admin / Admin@123`).

### Backend source core

- `src/server.js`: opens DB pool and starts Express server.
- `src/app.js`: creates Express app, middleware, root route, `/api` mount.
- `src/routes/index.js`: central API router and module mounts.
- `src/config/env.js`: loads environment variables into structured config.
- `src/config/db.js`: SQL Server pool, query helper, transaction helper.

### Backend middleware

- `src/middlewares/auth.js`: JWT auth guard.
- `src/middlewares/authorize.js`: role-based authorization guard.
- `src/middlewares/validate.js`: request validation with Zod schemas.
- `src/middlewares/errorHandler.js`: consistent error envelope.
- `src/middlewares/notFound.js`: 404 handler.

### Backend utilities/constants

- `src/utils/apiError.js`: app-level error abstraction.
- `src/utils/catchAsync.js`: async controller wrapper.
- `src/utils/password.js`: bcrypt password hash/compare helpers.
- `src/utils/tokens.js`: JWT creation + token hash logic.
- `src/utils/date.js`: date helpers used by attendance/payroll logic.
- `src/utils/response.js`: standardized success/error response shape.
- `src/constants/roles.js`: role enum (`Admin`, `HR`, `Employee`).

### Backend modules (domain-driven folders)

Pattern for most modules:

- `*.routes.js`: endpoint registration + middleware chain.
- `*.controller.js`: HTTP request/response orchestration.
- `*.service.js`: business rules and orchestration logic.
- `*.repository.js`: SQL calls and persistence layer.
- `*.schemas.js`: Zod validators for request bodies/queries.

Modules:

- `src/modules/health`: simple service health endpoint.
- `src/modules/auth`: login, refresh, logout session/token workflows.
- `src/modules/employees`: employee CRUD, soft delete, employment history.
- `src/modules/departments`: department master data.
- `src/modules/designations`: designation + salary master data.
- `src/modules/attendance`: mark attendance, history, summaries.
- `src/modules/leaveTypes`: leave type configuration.
- `src/modules/leaves`: leave requests, approvals, balances.
- `src/modules/overtime`: overtime rates, records, summaries.
- `src/modules/deductionTypes`: deduction category master data.
- `src/modules/deductions`: manual deductions and late-penalty runner.
- `src/modules/payroll`: payroll calculate/process/history/payslip.
- `src/modules/history`: currently reserved/empty.

### Backend database SQL

- `src/db/sql/001_init_schema.sql`: creates all core tables and constraints.
- `src/db/sql/002_seed_reference.sql`: inserts reference/master seed values.
- `src/db/sql/003_seed_dummy_company.sql`: realistic demo company dataset.

### Backend docs

- `docs/openapi.yaml`: API contract.
- `docs/postman_collection.json`: API testing collection.
- `docs/runbook.md`: ops runbook.
- `docs/data-dictionary.md`: core table overview.

### Backend tests

- `tests/unit/date.test.js`: unit tests for date logic.
- `tests/integration/app.test.js`: API integration smoke tests.

### Frontend (`emps-frontend`)

### Frontend top-level files

- `package.json`: Vite scripts (`dev`, `build`, `test`).
- `vite.config.js`: Vite tooling config.
- `README.md`: frontend quick start.
- `.env`: local frontend environment values.
- `index.html`: Vite entry HTML.

### Frontend entry and app shell

- `src/index.jsx`: React root renderer.
- `src/App.jsx`: routing tree + route protection by role.
- `src/App.css`, `src/index.css`: global and app-level styling.

### Frontend API and auth

- `src/api/http.js`: API client wrapper, request helper, token refresh retry.
- `src/context/AuthContext.jsx`: session state, localStorage persistence, auth actions.
- `src/constants/roles.js`: same role model used for route access checks.

### Frontend reusable components

- `src/components/AppLayout.jsx`: shell layout/navigation.
- `src/components/ProtectedRoute.jsx`: blocks unauthorized route access.
- `src/components/SectionCard.jsx`: shared UI card wrapper.

### Frontend pages

- `src/pages/LoginPage.jsx`: authentication UI.
- `src/pages/DashboardPage.jsx`: overview metrics and dashboard cards.
- `src/pages/EmployeesPage.jsx`: employee management screens.
- `src/pages/AttendancePage.jsx`: attendance marking/history/summary.
- `src/pages/LeavesPage.jsx`: leave requests and leave decisions.
- `src/pages/OvertimePage.jsx`: overtime rates + record management.
- `src/pages/DeductionsPage.jsx`: deduction types and deduction workflows.
- `src/pages/PayrollPage.jsx`: payroll calculate/process/history/payslip.
- `src/pages/MasterDataPage.jsx`: admin-only master data setup.
- `src/pages/UnauthorizedPage.jsx`: permission-denied page.
- `src/pages/NotFoundPage.jsx`: catch-all 404 page.

### Frontend helpers/tests

- `src/utils/date.js`, `src/utils/format.js`: display/date formatting helpers.
- `src/setupTests.js`, `src/App.test.jsx`, `src/reportWebVitals.js`: testing/perf scaffolding.

## 7) API Modules and Routes (Practical Map)

Mounted in backend via `src/routes/index.js`:

- `/api/health`
- `/api/auth`
- `/api/employees`
- `/api/departments`
- `/api/designations`
- `/api/attendance`
- `/api/leave-types`
- `/api/leaves`
- `/api/overtime`
- `/api/deduction-types`
- `/api/deductions`
- `/api/payroll`

Most detailed endpoint specs live in:

- `emps-backend/docs/openapi.yaml`
- `emps-backend/docs/postman_collection.json`

## 8) Database Model (Core Business Tables)

- Organization setup: `Departments`, `Designations`, `LeaveTypes`, `DeductionTypes`.
- Identity/security: `Users`, `RefreshTokens`.
- HR master: `Employees`, `EmploymentHistory`.
- Attendance & leave: `Attendance`, `Leaves`, `HolidayCalendar`.
- Payroll engine: `OvertimeRates`, `Overtime`, `Deductions`, `PayrollRuns`, `Payroll`, `Payslips`.

## 9) Common Team Commands

Backend:

- `npm run dev`: start API in watch mode.
- `npm run migrate`: apply SQL schema and seeds.
- `npm run seed`: ensure fallback admin user exists.
- `npm test`: run Jest tests.

Frontend:

- `npm run dev`: start Vite dev server.
- `npm run build`: production bundle.
- `npm run test`: run Vitest tests.

## 10) Troubleshooting Checklist

- Backend cannot connect DB:
  check SQL Server service running, TCP enabled, correct `DB_PORT`, SQL login credentials.
- Frontend login fails:
  verify backend is running and `VITE_API_BASE_URL=http://localhost:3000/api`.
- 401 after some time:
  check refresh token logic and JWT secrets in backend `.env`.
- Empty dashboard:
  rerun `npm run migrate` so dummy company seed data is present.

## 11) Suggested Team Workflow

1. Pull latest code.
2. Re-run backend migration when SQL files changed.
3. Start both apps (`run-dev.ps1` or paste script).
4. Validate module changes in UI and API.
5. Update docs (`openapi.yaml`, this guide) when contracts/folders change.
