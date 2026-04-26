# EMPS Data Dictionary (Core)

## Key tables
- `Departments`: organizational departments.
- `Designations`: title + base salary mapping.
- `Employees`: core employee profile (`CNIC` unique, soft-delete via `IsDeleted`).
- `Users`: login accounts with role and active state.
- `Attendance`: daily employee attendance entries.
- `LeaveTypes`: configured leave categories + yearly max days.
- `Leaves`: leave requests and approvals.
- `OvertimeRates`: designation-level overtime hourly configuration.
- `Overtime`: overtime entries by employee/date.
- `DeductionTypes`: configurable deduction categories.
- `Deductions`: employee-level deduction events.
- `Payroll`: monthly computed payroll records per employee.
- `EmploymentHistory`: designation transition audit trail.
- `RefreshTokens`: refresh token lifecycle storage and revocation.
- `PayrollRuns`: period lock state (`Draft`, `Processed`, `Archived`).
- `Payslips`: generated payslip metadata/hash/path.
- `HolidayCalendar`: optional date exclusions for working-day logic.
