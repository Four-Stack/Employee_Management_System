# 👥 Employee Management & Payroll System (EMPS)

A backend-first Employee Management and Payroll System built with Express.js, Node.js, SQL Server, and React. The system covers employee records, attendance, leave management, overtime, deductions, and payroll processing with role-based access control.

📹[Demo Video :](https://youtu.be/5elZ20GtY3E?si=Q9Kl0CVA3Vmw6jOw)

---

## ✨ Features

- Three dedicated portals — Admin, HR, and Employee — each with a tailored dashboard and permission set
- Employee, department, and designation management with soft-delete and employment history tracking
- Attendance marking, monthly summaries, and working-day calculations
- Leave request, approval/rejection workflow, and balance tracking
- Overtime recording with monthly aggregation
- Configurable deductions and an idempotent late-penalty batch runner
- Payroll calculation and processing with period locking (Draft / Processed / Archived) and payslip generation
- Role-based access control (Admin, HR, Employee)

---

## 📁 Project Structure

```
Employee_Management_System/
  emps-backend/        # Express + Node.js API (SQL Server via raw SQL / mssql)
  emps-frontend/        # React frontend
  run-dev.ps1             # Script to run backend and frontend together (dev)
  TEAM_ONBOARDING.md      # Setup and contribution guide for team members
  README.md
```

---

## 🛠️ Tech Stack

- **Backend:** Node.js, Express.js
- **Database:** SQL Server (raw SQL via `mssql`, no ORM)
- **Auth:** JWT (access + refresh tokens)
- **Frontend:** React
- **Architecture:** Layered — routes → controllers → services → repositories → SQL

---

## 📋 Business Rules

- Login requires hashed password verification and an active account status check
- Employees are deleted via soft-delete to preserve payroll and history integrity
- Attendance is unique per employee/date; duplicates are rejected unless explicitly overwritten
- Leave approval/rejection updates status and leave balances, with overlap checks on request
- Overtime entries are unique per employee/date and aggregated monthly for payroll
- Late penalties are generated idempotently per pay period
- Payroll processing validates prerequisites, computes net salary (`BasicSalary + OvertimePay - TotalDeductions`), creates payroll records, and locks the run

---

## 🔐 Roles & Permissions

| Role     | Access                                                        |
|----------|----------------------------------------------------------------|
| Admin    | Full access, including configuration routes                    |
| HR       | Operational modules (employees, attendance, leave, payroll)   |
| Employee | Self leave requests, self payslip/history view                |

---

## 🧪 Testing

- **Unit tests:** validation, business rules, payroll formula correctness, status transitions, RBAC checks
- **Integration tests:** end-to-end flows for auth, employee lifecycle, attendance-to-payroll, leave approval, overtime/deductions, and payroll processing
- **Security tests:** invalid/expired tokens, refresh token replay, role escalation attempts, parameterized query checks
- **Data integrity tests:** transaction rollback on partial failure, unique constraints, idempotent payroll/late-penalty runs, referential integrity

---

## 🤝 Contributions

For questions or contributions, feel free to contact.

LinkedIn:

* [Alyan Asif](https://www.linkedin.com/in/alyan-asif-1a0817280/)
* [Moiz Irfan](https://www.linkedin.com/in/itsmoizirfan/)
* [Afraz Talat](https://www.linkedin.com/in/muhammad-afraz-306441169/)
* Sanan Rafiq

---

## 📄 License

This project is licensed under the MIT License.
