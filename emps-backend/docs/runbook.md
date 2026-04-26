# EMPS Backend Runbook

## 1) Environment setup
- Configure `.env` from `.env.example`.
- Ensure SQL Server is reachable and credentials are valid.

## 2) Bootstrap
1. `npm install`
2. `npm run migrate`
3. `npm run seed`
4. `npm run dev`

## 3) Operational checks
- Health endpoint: `GET /api/health`
- Authentication: `POST /api/auth/login`
- Payroll process dry check: `POST /api/payroll/calculate`

## 4) Troubleshooting
- DB connection failure: verify host/port, SQL auth mode, firewall.
- Auth errors: verify JWT secrets and token expiry settings.
- Payroll lock errors: check `PayrollRuns` for period status.
