# EMPS Frontend

React frontend for the Employee Management & Payroll System, built to match the backend-first API contract.

## Stack

- React (Vite)
- React Router
- Fetch API with JWT access/refresh support

## Environment

Create `.env` from `.env.example` and set:

```env
VITE_API_BASE_URL=http://localhost:3000/api
```

## Run

```bash
npm install
npm start
```

Default dev URL: `http://localhost:5173`

## Implemented modules

- Auth: login, refresh, logout session flow
- Dashboard: payroll and leave overview
- Employees: list, create, status update, soft delete, history
- Attendance: mark, history, monthly summary, working days
- Leaves: request, decision by leave id, balances
- Overtime: rates, records, summary
- Deductions: types, manual deductions, late penalty runner, report
- Payroll: calculate, process, history, payslip lookup
- Master Data (Admin): departments, designations, leave types

## Role access

- Admin: full frontend access
- HR: operational modules
- Employee: dashboard, leaves, payroll history/payslip (self)

## Notes

- All API responses are handled with the backend envelope: `{ success, data, message, errorCode }`.
- Date inputs use `YYYY-MM-DD` where required by backend contracts.
