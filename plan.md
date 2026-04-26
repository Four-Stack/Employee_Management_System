## EMPS Backend-First Implementation Plan (Express + Node + React + SQL Server)

### Summary

Build the system in backend-first mode, using Express + Node.js and SQL Server with raw SQL (`mssql`), then implement React frontend after API stabilization.  
Source-of-truth decisions locked from your clarifications:

1. Delivery scope: `Backend-first`
2. Payroll model: `Basic formula` (`BasicSalary + OvertimePay - TotalDeductions`)
3. Schema strategy: `Minimal extension` over Deliverable v2 schema
4. Auth: `JWT + refresh`
5. Data access: `Raw SQL (mssql)`
6. Frontend base: `Decide later`

### Key Implementation Changes

1. **Backend architecture**

- Layered structure: `routes -> controllers -> services -> repositories -> SQL`.
- Central validation layer (request DTO validation), RBAC middleware (`Admin`, `HR`, `Employee`), standardized error envelope.
- Transaction boundary at service layer for multi-table workflows (leave approval, payroll processing, promotion + history, late penalty runs).

2. **SQL Server schema (minimal extension over Deliverable v2)**

- Keep core tables from docs: `Departments, Employees, Attendance, LeaveTypes, Leaves, Overtime, Deductions, Payroll, Users, Designations, EmploymentHistory, OvertimeRates`.
- Add minimal required tables/columns:
- `RefreshTokens` (JWT refresh session tracking, revocation, expiry).
- `PayrollRuns` (period-level lock/status: `Draft/Processed/Archived`) to support UC-36/UC-38 behavior.
- `Payslips` (store generated payslip metadata/path/hash for retrieval and regeneration).
- `DeductionTypes` (configurable deduction types referenced by `Deductions`).
- `Employees.CNIC` with unique constraint (needed by UC duplicate employee rule).
- `Leaves.LeaveStatus` enum expanded to include `Cancelled` (use-case alternate flow).
- Optional but recommended if needed for UC-19 correctness: `HolidayCalendar` (if omitted, default weekend logic is explicit in docs).

3. **Business rules to implement**

- Login with hashed password verification and account status checks.
- Employee delete implemented as soft-delete/inactive strategy to preserve payroll/history integrity.
- Attendance uniqueness by employee/date; prevent duplicate unless explicit overwrite path is provided.
- Leave approval/rejection updates status and leave balance effects; overlap checks enforced.
- Overtime entry uniqueness by employee/date and monthly aggregation for payroll.
- Late penalty runner creates deductions idempotently per period.
- Payroll processing validates prerequisites, computes net salary with basic formula, creates payroll records, locks run, and archives history state via `PayrollRuns`.

### Public APIs / Interfaces

1. **Auth**

- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`

2. **Admin + HR domain APIs**

- `GET/POST/PUT/DELETE /api/employees` (delete = soft delete)
- `PUT /api/employees/:id/status`
- `GET /api/employees/:id/history`
- `GET/POST/PUT /api/departments`
- `GET/POST/PUT/DELETE /api/designations`
- `POST /api/attendance/mark`
- `GET /api/attendance/history`
- `GET /api/attendance/monthly-summary`
- `GET /api/attendance/working-days`
- `GET/POST/PUT /api/leave-types`
- `POST /api/leaves/request`
- `PUT /api/leaves/:id/decision`
- `GET /api/leaves/balance`
- `GET/POST /api/overtime/rates`
- `POST /api/overtime/records`
- `GET /api/overtime/summary`
- `GET/POST /api/deduction-types`
- `POST /api/deductions`
- `POST /api/deductions/late-penalty/run`
- `GET /api/deductions/report`
- `POST /api/payroll/calculate`
- `POST /api/payroll/process`
- `GET /api/payroll/history`
- `GET /api/payroll/payslip/:employeeId/:year/:month`

3. **Interface contracts**

- Common response envelope: `{ success, data, message, errorCode }`.
- Date handling contract: ISO dates (`YYYY-MM-DD`) for all period-based endpoints.
- Role matrix:
- `Admin`: full access.
- `HR`: operational modules, no super-admin config routes.
- `Employee`: self leave request + self payslip/history view (if frontend enables in phase 2).

### Execution Plan (Backend-First)

1. **Phase A: Foundation**

- Set up Express app skeleton, config management, SQL connection pool, logging, validation, error middleware, RBAC middleware.
- Add migration runner and seed scripts for SQL Server.
- Implement baseline health endpoint and CI checks.

2. **Phase B: Auth + User Management**

- Implement users repository, password hashing, JWT access/refresh token issuance, refresh token rotation/revocation.
- Implement role middleware and auth guard tests.

3. **Phase C: Core Master Data**

- Departments, Designations, Employees, EmploymentHistory APIs.
- Enforce CNIC uniqueness and employee status transitions.
- Implement soft-delete and dependency checks.

4. **Phase D: Attendance + Leaves + Overtime**

- Attendance mark/history/summary/working-days endpoints.
- Leave types, request, approve/reject, and balance calculations.
- Overtime rates/records/summary with duplicate prevention and monthly aggregation.

5. **Phase E: Deductions + Payroll**

- Deduction types, manual deductions, late penalty batch runner.
- Payroll calculation preview and process run with locking (`PayrollRuns`).
- Payslip generation metadata persistence and salary history retrieval.

6. **Phase F: API hardening and handoff**

- OpenAPI spec completion, Postman collection, operational runbook, data dictionary.
- Freeze backend contracts for frontend implementation phase.

### Test Plan

1. **Unit tests**

- Validation, service-level business rules, formula correctness, status transitions, RBAC permission checks.

2. **Integration tests**

- End-to-end module flows:
- Login -> protected routes
- Add/update/delete employee with history and dependency behavior
- Attendance -> monthly summary -> payroll prerequisites
- Leave request -> approve/reject -> balance updates
- Overtime + deductions -> payroll calculation
- Payroll process -> lock period -> payslip retrieval

3. **Security tests**

- Invalid token, expired token, refresh replay/reuse, role escalation attempt, SQL injection-safe parameterized query checks.

4. **Data integrity tests**

- Transaction rollback on partial failure.
- Unique constraints and idempotent late-penalty/payroll-run behavior.
- Referential integrity for all FK-linked records.

### Assumptions and Defaults

1. Deliverable v2 schema is base, with only minimal extensions listed above.
2. Basic payroll formula is production logic for v1; advanced allowance/tax formula is deferred.
3. Phase 1.1 PDF appears largely scanned/non-extractable in this environment, so planning uses extracted DOCX/SQL plus diagram review as primary source.
4. Frontend implementation starts after backend API contract freeze; tooling choice (CRA vs Vite) stays open until that point.
