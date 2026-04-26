/*
  Comprehensive demo seed for EMPS
  - Safe to run multiple times (idempotent inserts)
  - Covers all core tables with realistic company-like sample data
  - Default seeded user password: Welcome@123
  - Admin fallback password (if admin user is missing): Admin@123
*/

DECLARE @DefaultPasswordHash VARCHAR(255) = '$2a$10$IT5lPE92uA71ZegMxlCvi.dV78rFFM/zShaTRwg2C6zCEUBRhFCra'; -- Welcome@123
DECLARE @AdminPasswordHash VARCHAR(255) = '$2a$10$9GVifEgS/usctp0JiuKX8.d46nuxyDm1VPZypztqd1s2etAWx08nm'; -- Admin@123

/* 1) Departments */
;WITH DepartmentSeed AS (
  SELECT 'Human Resources' AS DepartmentName
  UNION ALL SELECT 'Finance'
  UNION ALL SELECT 'Information Technology'
  UNION ALL SELECT 'Operations'
  UNION ALL SELECT 'Marketing'
  UNION ALL SELECT 'Sales'
  UNION ALL SELECT 'Customer Support'
)
INSERT INTO Departments (DepartmentName, IsActive)
SELECT s.DepartmentName, 1
FROM DepartmentSeed s
WHERE NOT EXISTS (
  SELECT 1 FROM Departments d WHERE d.DepartmentName = s.DepartmentName
);

/* 2) Leave types */
;WITH LeaveTypeSeed AS (
  SELECT 'Sick Leave' AS LeaveName, 10 AS MaxDays
  UNION ALL SELECT 'Casual Leave', 7
  UNION ALL SELECT 'Annual Leave', 14
  UNION ALL SELECT 'Maternity Leave', 90
  UNION ALL SELECT 'Paternity Leave', 10
  UNION ALL SELECT 'Bereavement Leave', 5
)
INSERT INTO LeaveTypes (LeaveName, MaxDays)
SELECT s.LeaveName, s.MaxDays
FROM LeaveTypeSeed s
WHERE NOT EXISTS (
  SELECT 1 FROM LeaveTypes lt WHERE lt.LeaveName = s.LeaveName
);

/* 3) Deduction types */
;WITH DeductionTypeSeed AS (
  SELECT 'Tax' AS TypeName
  UNION ALL SELECT 'Loan'
  UNION ALL SELECT 'Late Penalty'
  UNION ALL SELECT 'Insurance'
  UNION ALL SELECT 'Provident Fund'
)
INSERT INTO DeductionTypes (TypeName, IsActive)
SELECT s.TypeName, 1
FROM DeductionTypeSeed s
WHERE NOT EXISTS (
  SELECT 1 FROM DeductionTypes dt WHERE dt.TypeName = s.TypeName
);

/* 4) Designations */
;WITH DesignationSeed AS (
  SELECT 'HR Manager' AS DesignationTitle, CAST(180000.00 AS DECIMAL(10,2)) AS BasicSalary, 'Human Resources' AS DepartmentName
  UNION ALL SELECT 'HR Officer', 120000.00, 'Human Resources'
  UNION ALL SELECT 'Finance Manager', 220000.00, 'Finance'
  UNION ALL SELECT 'Accountant', 130000.00, 'Finance'
  UNION ALL SELECT 'Payroll Specialist', 145000.00, 'Finance'
  UNION ALL SELECT 'IT Manager', 250000.00, 'Information Technology'
  UNION ALL SELECT 'Software Engineer', 180000.00, 'Information Technology'
  UNION ALL SELECT 'QA Engineer', 150000.00, 'Information Technology'
  UNION ALL SELECT 'Operations Manager', 200000.00, 'Operations'
  UNION ALL SELECT 'Operations Executive', 110000.00, 'Operations'
  UNION ALL SELECT 'Marketing Manager', 190000.00, 'Marketing'
  UNION ALL SELECT 'Digital Marketing Specialist', 125000.00, 'Marketing'
  UNION ALL SELECT 'Sales Executive', 105000.00, 'Sales'
  UNION ALL SELECT 'Customer Support Specialist', 90000.00, 'Customer Support'
)
INSERT INTO Designations (DesignationTitle, BasicSalary, DepartmentID)
SELECT s.DesignationTitle, s.BasicSalary, d.DepartmentID
FROM DesignationSeed s
INNER JOIN Departments d ON d.DepartmentName = s.DepartmentName
WHERE NOT EXISTS (
  SELECT 1 FROM Designations z WHERE z.DesignationTitle = s.DesignationTitle
);

/* 5) Employees */
;WITH EmployeeSeed AS (
  SELECT 'Ali Raza' AS FullName, '35202-0000001-1' AS CNIC, 'Information Technology' AS DepartmentName, 'IT Manager' AS Designation, '0300-1000001' AS ContactNumber, 'Active' AS EmploymentStatus, CAST('2021-05-10' AS DATE) AS JoinDate, CAST(0 AS BIT) AS IsDeleted
  UNION ALL SELECT 'Ayesha Khan', '35202-0000002-2', 'Information Technology', 'Software Engineer', '0300-1000002', 'Active', '2022-08-15', 0
  UNION ALL SELECT 'Bilal Ahmed', '35202-0000003-3', 'Information Technology', 'QA Engineer', '0300-1000003', 'Active', '2023-01-09', 0
  UNION ALL SELECT 'Sara Iqbal', '35202-0000004-4', 'Human Resources', 'HR Manager', '0300-1000004', 'Active', '2020-11-01', 0
  UNION ALL SELECT 'Hamza Siddiqui', '35202-0000005-5', 'Human Resources', 'HR Officer', '0300-1000005', 'Active', '2024-02-12', 0
  UNION ALL SELECT 'Omar Farooq', '35202-0000006-6', 'Finance', 'Finance Manager', '0300-1000006', 'Active', '2021-01-03', 0
  UNION ALL SELECT 'Nida Malik', '35202-0000007-7', 'Finance', 'Accountant', '0300-1000007', 'Active', '2022-03-07', 0
  UNION ALL SELECT 'Hassan Javed', '35202-0000008-8', 'Finance', 'Payroll Specialist', '0300-1000008', 'Active', '2023-06-19', 0
  UNION ALL SELECT 'Usman Tariq', '35202-0000009-9', 'Operations', 'Operations Manager', '0300-1000009', 'Active', '2019-09-23', 0
  UNION ALL SELECT 'Mahnoor Aslam', '35202-0000010-0', 'Operations', 'Operations Executive', '0300-1000010', 'On Leave', '2024-01-29', 0
  UNION ALL SELECT 'Zainab Noor', '35202-0000011-1', 'Marketing', 'Marketing Manager', '0300-1000011', 'Active', '2022-10-18', 0
  UNION ALL SELECT 'Hira Salman', '35202-0000012-2', 'Customer Support', 'Customer Support Specialist', '0300-1000012', 'Active', '2025-01-06', 0
  UNION ALL SELECT 'Fahad Qureshi', '35202-0000013-3', 'Sales', 'Sales Executive', '0300-1000013', 'Resigned', '2021-04-05', 1
)
INSERT INTO Employees (
  FullName, CNIC, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate, IsDeleted
)
SELECT
  s.FullName,
  s.CNIC,
  d.DepartmentID,
  s.Designation,
  s.ContactNumber,
  s.EmploymentStatus,
  s.JoinDate,
  s.IsDeleted
FROM EmployeeSeed s
INNER JOIN Departments d ON d.DepartmentName = s.DepartmentName
WHERE NOT EXISTS (
  SELECT 1 FROM Employees e WHERE e.CNIC = s.CNIC
);

/* 6) Users (admin + HR + employee users) */
IF NOT EXISTS (SELECT 1 FROM Users WHERE Username = 'admin')
BEGIN
  INSERT INTO Users (EmployeeID, Username, PasswordHash, UserRole, IsActive)
  VALUES (NULL, 'admin', @AdminPasswordHash, 'Admin', 1);
END;

;WITH UserSeed AS (
  SELECT 'ali.admin' AS Username, '35202-0000001-1' AS EmployeeCNIC, 'Admin' AS UserRole, CAST(1 AS BIT) AS IsActive
  UNION ALL SELECT 'sara.hr', '35202-0000004-4', 'HR', 1
  UNION ALL SELECT 'hamza.hr', '35202-0000005-5', 'HR', 1
  UNION ALL SELECT 'ayesha.emp', '35202-0000002-2', 'Employee', 1
  UNION ALL SELECT 'bilal.emp', '35202-0000003-3', 'Employee', 1
  UNION ALL SELECT 'omar.emp', '35202-0000006-6', 'Employee', 1
  UNION ALL SELECT 'nida.emp', '35202-0000007-7', 'Employee', 1
  UNION ALL SELECT 'hassan.emp', '35202-0000008-8', 'Employee', 1
  UNION ALL SELECT 'usman.emp', '35202-0000009-9', 'Employee', 1
  UNION ALL SELECT 'mahnoor.emp', '35202-0000010-0', 'Employee', 1
  UNION ALL SELECT 'zainab.emp', '35202-0000011-1', 'Employee', 1
  UNION ALL SELECT 'hira.emp', '35202-0000012-2', 'Employee', 1
  UNION ALL SELECT 'fahad.emp', '35202-0000013-3', 'Employee', 0
)
INSERT INTO Users (EmployeeID, Username, PasswordHash, UserRole, IsActive)
SELECT e.EmployeeID, s.Username, @DefaultPasswordHash, s.UserRole, s.IsActive
FROM UserSeed s
INNER JOIN Employees e ON e.CNIC = s.EmployeeCNIC
WHERE NOT EXISTS (
  SELECT 1 FROM Users u WHERE u.Username = s.Username
);

/* 7) Employment history */
;WITH EmploymentHistorySeed AS (
  SELECT '35202-0000002-2' AS EmployeeCNIC, 'Junior Software Engineer' AS OldDesignation, 'Software Engineer' AS NewDesignation, CAST('2024-07-01' AS DATE) AS ChangeDate, 'Sara Iqbal' AS ChangedBy
  UNION ALL SELECT '35202-0000008-8', 'Accountant', 'Payroll Specialist', '2025-11-15', 'Omar Farooq'
  UNION ALL SELECT '35202-0000009-9', 'Operations Executive', 'Operations Manager', '2023-03-01', 'admin'
)
INSERT INTO EmploymentHistory (EmployeeID, OldDesignation, NewDesignation, ChangeDate, ChangedBy)
SELECT e.EmployeeID, s.OldDesignation, s.NewDesignation, s.ChangeDate, s.ChangedBy
FROM EmploymentHistorySeed s
INNER JOIN Employees e ON e.CNIC = s.EmployeeCNIC
WHERE NOT EXISTS (
  SELECT 1
  FROM EmploymentHistory h
  WHERE h.EmployeeID = e.EmployeeID
    AND h.OldDesignation = s.OldDesignation
    AND h.NewDesignation = s.NewDesignation
    AND h.ChangeDate = s.ChangeDate
);

/* 8) Overtime rates */
;WITH OvertimeRateSeed AS (
  SELECT 'IT Manager' AS DesignationTitle, CAST(1800.00 AS DECIMAL(10,2)) AS HourlyRate, CAST(1.50 AS DECIMAL(5,2)) AS OvertimeMultiplier
  UNION ALL SELECT 'Software Engineer', 1200.00, 1.50
  UNION ALL SELECT 'QA Engineer', 900.00, 1.40
  UNION ALL SELECT 'HR Manager', 1000.00, 1.25
  UNION ALL SELECT 'HR Officer', 700.00, 1.20
  UNION ALL SELECT 'Finance Manager', 1600.00, 1.40
  UNION ALL SELECT 'Accountant', 800.00, 1.30
  UNION ALL SELECT 'Payroll Specialist', 850.00, 1.30
  UNION ALL SELECT 'Operations Manager', 1400.00, 1.35
  UNION ALL SELECT 'Operations Executive', 650.00, 1.25
  UNION ALL SELECT 'Marketing Manager', 1100.00, 1.30
  UNION ALL SELECT 'Digital Marketing Specialist', 750.00, 1.20
  UNION ALL SELECT 'Sales Executive', 600.00, 1.20
  UNION ALL SELECT 'Customer Support Specialist', 600.00, 1.20
)
INSERT INTO OvertimeRates (DesignationTitle, HourlyRate, OvertimeMultiplier)
SELECT s.DesignationTitle, s.HourlyRate, s.OvertimeMultiplier
FROM OvertimeRateSeed s
WHERE NOT EXISTS (
  SELECT 1 FROM OvertimeRates r WHERE r.DesignationTitle = s.DesignationTitle
);

/* 9) Leaves */
;WITH LeaveSeed AS (
  SELECT '35202-0000002-2' AS EmployeeCNIC, 'Sick Leave' AS LeaveName, CAST('2026-03-11' AS DATE) AS StartDate, CAST('2026-03-12' AS DATE) AS EndDate, 'Approved' AS LeaveStatus
  UNION ALL SELECT '35202-0000010-0', 'Annual Leave', '2026-04-20', '2026-04-30', 'Approved'
  UNION ALL SELECT '35202-0000003-3', 'Casual Leave', '2026-04-28', '2026-04-29', 'Pending'
  UNION ALL SELECT '35202-0000012-2', 'Casual Leave', '2026-03-25', '2026-03-26', 'Rejected'
  UNION ALL SELECT '35202-0000006-6', 'Annual Leave', '2026-02-18', '2026-02-20', 'Cancelled'
  UNION ALL SELECT '35202-0000007-7', 'Sick Leave', '2026-02-08', '2026-02-09', 'Approved'
  UNION ALL SELECT '35202-0000004-4', 'Bereavement Leave', '2026-01-14', '2026-01-15', 'Approved'
)
INSERT INTO Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus)
SELECT e.EmployeeID, lt.LeaveTypeID, s.StartDate, s.EndDate, s.LeaveStatus
FROM LeaveSeed s
INNER JOIN Employees e ON e.CNIC = s.EmployeeCNIC
INNER JOIN LeaveTypes lt ON lt.LeaveName = s.LeaveName
WHERE NOT EXISTS (
  SELECT 1
  FROM Leaves l
  WHERE l.EmployeeID = e.EmployeeID
    AND l.LeaveTypeID = lt.LeaveTypeID
    AND l.StartDate = s.StartDate
    AND l.EndDate = s.EndDate
);

/* 10) Attendance */
;WITH WorkDates AS (
  SELECT CAST('2026-03-02' AS DATE) AS AttendanceDate
  UNION ALL SELECT '2026-03-03'
  UNION ALL SELECT '2026-03-04'
  UNION ALL SELECT '2026-03-05'
  UNION ALL SELECT '2026-03-08'
  UNION ALL SELECT '2026-03-09'
  UNION ALL SELECT '2026-03-10'
  UNION ALL SELECT '2026-03-11'
  UNION ALL SELECT '2026-03-12'
  UNION ALL SELECT '2026-04-21'
  UNION ALL SELECT '2026-04-22'
  UNION ALL SELECT '2026-04-23'
  UNION ALL SELECT '2026-04-24'
  UNION ALL SELECT '2026-04-27'
),
AttendanceEmployees AS (
  SELECT EmployeeID, CNIC
  FROM Employees
  WHERE CNIC IN (
    '35202-0000001-1', '35202-0000002-2', '35202-0000003-3', '35202-0000004-4',
    '35202-0000005-5', '35202-0000006-6', '35202-0000007-7', '35202-0000008-8',
    '35202-0000009-9', '35202-0000010-0', '35202-0000011-1', '35202-0000012-2'
  )
),
AttendanceSeed AS (
  SELECT
    e.EmployeeID,
    d.AttendanceDate,
    CASE
      WHEN e.CNIC = '35202-0000010-0' AND d.AttendanceDate >= CAST('2026-04-21' AS DATE) THEN 'Leave'
      WHEN e.CNIC = '35202-0000002-2' AND d.AttendanceDate IN (CAST('2026-03-11' AS DATE), CAST('2026-03-12' AS DATE)) THEN 'Leave'
      WHEN e.CNIC = '35202-0000003-3' AND d.AttendanceDate = CAST('2026-03-04' AS DATE) THEN 'Late'
      WHEN e.CNIC = '35202-0000003-3' AND d.AttendanceDate = CAST('2026-03-10' AS DATE) THEN 'Absent'
      WHEN e.CNIC = '35202-0000007-7' AND d.AttendanceDate IN (CAST('2026-03-03' AS DATE), CAST('2026-03-05' AS DATE)) THEN 'Late'
      WHEN e.CNIC = '35202-0000008-8' AND d.AttendanceDate = CAST('2026-03-08' AS DATE) THEN 'Late'
      WHEN e.CNIC = '35202-0000012-2' AND d.AttendanceDate = CAST('2026-03-09' AS DATE) THEN 'Absent'
      WHEN e.CNIC = '35202-0000006-6' AND d.AttendanceDate = CAST('2026-04-23' AS DATE) THEN 'Absent'
      WHEN e.CNIC = '35202-0000009-9' AND d.AttendanceDate = CAST('2026-04-22' AS DATE) THEN 'Late'
      ELSE 'Present'
    END AS AttendanceStatus
  FROM AttendanceEmployees e
  CROSS JOIN WorkDates d
)
INSERT INTO Attendance (EmployeeID, AttendanceDate, AttendanceStatus)
SELECT s.EmployeeID, s.AttendanceDate, s.AttendanceStatus
FROM AttendanceSeed s
WHERE NOT EXISTS (
  SELECT 1
  FROM Attendance a
  WHERE a.EmployeeID = s.EmployeeID
    AND a.AttendanceDate = s.AttendanceDate
);

/* 11) Overtime records */
;WITH OvertimeSeed AS (
  SELECT '35202-0000002-2' AS EmployeeCNIC, CAST('2026-02-18' AS DATE) AS OvertimeDate, CAST(2.00 AS DECIMAL(5,2)) AS HoursWorked, CAST(1200.00 AS DECIMAL(10,2)) AS HourlyRate
  UNION ALL SELECT '35202-0000009-9', '2026-02-25', 3.50, 1400.00
  UNION ALL SELECT '35202-0000006-6', '2026-02-22', 2.50, 1600.00
  UNION ALL SELECT '35202-0000001-1', '2026-03-14', 5.00, 1800.00
  UNION ALL SELECT '35202-0000002-2', '2026-03-05', 2.50, 1200.00
  UNION ALL SELECT '35202-0000002-2', '2026-03-26', 3.00, 1200.00
  UNION ALL SELECT '35202-0000003-3', '2026-03-07', 2.00, 900.00
  UNION ALL SELECT '35202-0000008-8', '2026-03-28', 4.00, 850.00
  UNION ALL SELECT '35202-0000007-7', '2026-03-30', 3.00, 800.00
  UNION ALL SELECT '35202-0000011-1', '2026-03-19', 2.50, 1100.00
  UNION ALL SELECT '35202-0000012-2', '2026-04-22', 1.50, 600.00
)
INSERT INTO Overtime (EmployeeID, OvertimeDate, HoursWorked, HourlyRate)
SELECT e.EmployeeID, s.OvertimeDate, s.HoursWorked, s.HourlyRate
FROM OvertimeSeed s
INNER JOIN Employees e ON e.CNIC = s.EmployeeCNIC
WHERE NOT EXISTS (
  SELECT 1
  FROM Overtime o
  WHERE o.EmployeeID = e.EmployeeID
    AND o.OvertimeDate = s.OvertimeDate
);

/* 12) Deductions */
;WITH DeductionSeed AS (
  SELECT '35202-0000001-1' AS EmployeeCNIC, 'Tax' AS TypeName, CAST(12000.00 AS DECIMAL(10,2)) AS Amount, CAST('2026-02-28' AS DATE) AS DeductionDate, 'Monthly tax Feb 2026' AS Note
  UNION ALL SELECT '35202-0000002-2', 'Tax', 9000.00, '2026-02-28', 'Monthly tax Feb 2026'
  UNION ALL SELECT '35202-0000006-6', 'Tax', 11000.00, '2026-02-28', 'Monthly tax Feb 2026'
  UNION ALL SELECT '35202-0000007-7', 'Insurance', 2500.00, '2026-02-28', 'Medical insurance'
  UNION ALL SELECT '35202-0000009-9', 'Provident Fund', 5000.00, '2026-02-28', 'Employee PF contribution'
  UNION ALL SELECT '35202-0000008-8', 'Loan', 6000.00, '2026-02-28', 'Laptop loan installment'
  UNION ALL SELECT '35202-0000001-1', 'Tax', 12500.00, '2026-03-31', 'Monthly tax Mar 2026'
  UNION ALL SELECT '35202-0000002-2', 'Tax', 9200.00, '2026-03-31', 'Monthly tax Mar 2026'
  UNION ALL SELECT '35202-0000003-3', 'Tax', 7800.00, '2026-03-31', 'Monthly tax Mar 2026'
  UNION ALL SELECT '35202-0000004-4', 'Tax', 8500.00, '2026-03-31', 'Monthly tax Mar 2026'
  UNION ALL SELECT '35202-0000006-6', 'Tax', 11200.00, '2026-03-31', 'Monthly tax Mar 2026'
  UNION ALL SELECT '35202-0000007-7', 'Insurance', 2500.00, '2026-03-31', 'Medical insurance'
  UNION ALL SELECT '35202-0000008-8', 'Loan', 6000.00, '2026-03-31', 'Laptop loan installment'
  UNION ALL SELECT '35202-0000009-9', 'Provident Fund', 5200.00, '2026-03-31', 'Employee PF contribution'
  UNION ALL SELECT '35202-0000011-1', 'Tax', 9800.00, '2026-03-31', 'Monthly tax Mar 2026'
  UNION ALL SELECT '35202-0000012-2', 'Late Penalty', 1000.00, '2026-03-31', 'Auto late penalty'
  UNION ALL SELECT '35202-0000003-3', 'Late Penalty', 1000.00, '2026-03-31', 'Auto late penalty'
  UNION ALL SELECT '35202-0000007-7', 'Late Penalty', 1000.00, '2026-03-31', 'Auto late penalty'
)
INSERT INTO Deductions (EmployeeID, DeductionTypeID, Amount, DeductionDate, Note)
SELECT e.EmployeeID, dt.DeductionTypeID, s.Amount, s.DeductionDate, s.Note
FROM DeductionSeed s
INNER JOIN Employees e ON e.CNIC = s.EmployeeCNIC
INNER JOIN DeductionTypes dt ON dt.TypeName = s.TypeName
WHERE NOT EXISTS (
  SELECT 1
  FROM Deductions d
  WHERE d.EmployeeID = e.EmployeeID
    AND d.DeductionTypeID = dt.DeductionTypeID
    AND d.DeductionDate = s.DeductionDate
    AND d.Amount = s.Amount
    AND ISNULL(d.Note, '') = ISNULL(s.Note, '')
);

/* 13) Payroll runs */
;WITH PayrollRunSeed AS (
  SELECT 2 AS SalaryMonth, 2026 AS SalaryYear, 'Archived' AS RunStatus, CAST('2026-03-05T09:00:00' AS DATETIME2) AS LockedAt, CAST('2026-04-10T10:00:00' AS DATETIME2) AS ArchivedAt
  UNION ALL SELECT 3, 2026, 'Processed', CAST('2026-04-05T08:30:00' AS DATETIME2), NULL
  UNION ALL SELECT 4, 2026, 'Draft', NULL, NULL
)
MERGE PayrollRuns AS target
USING PayrollRunSeed AS source
ON target.SalaryMonth = source.SalaryMonth AND target.SalaryYear = source.SalaryYear
WHEN MATCHED THEN
  UPDATE SET
    target.RunStatus = source.RunStatus,
    target.LockedAt = source.LockedAt,
    target.ArchivedAt = source.ArchivedAt,
    target.UpdatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN
  INSERT (SalaryMonth, SalaryYear, RunStatus, LockedAt, ArchivedAt)
  VALUES (source.SalaryMonth, source.SalaryYear, source.RunStatus, source.LockedAt, source.ArchivedAt);

/* 14) Payroll records (computed from salaries + overtime - deductions) */
;WITH PeriodSeed AS (
  SELECT 2 AS SalaryMonth, 2026 AS SalaryYear
  UNION ALL SELECT 3, 2026
),
EligibleEmployees AS (
  SELECT e.EmployeeID, d.BasicSalary
  FROM Employees e
  INNER JOIN Designations d ON d.DesignationTitle = e.Designation
  WHERE e.IsDeleted = 0
    AND e.EmploymentStatus IN ('Active', 'On Leave')
),
OvertimeTotals AS (
  SELECT
    o.EmployeeID,
    MONTH(o.OvertimeDate) AS SalaryMonth,
    YEAR(o.OvertimeDate) AS SalaryYear,
    CAST(SUM(o.HoursWorked * o.HourlyRate) AS DECIMAL(10,2)) AS OvertimePay
  FROM Overtime o
  WHERE YEAR(o.OvertimeDate) = 2026
    AND MONTH(o.OvertimeDate) IN (2, 3)
  GROUP BY o.EmployeeID, MONTH(o.OvertimeDate), YEAR(o.OvertimeDate)
),
DeductionTotals AS (
  SELECT
    d.EmployeeID,
    MONTH(d.DeductionDate) AS SalaryMonth,
    YEAR(d.DeductionDate) AS SalaryYear,
    CAST(SUM(d.Amount) AS DECIMAL(10,2)) AS TotalDeductions
  FROM Deductions d
  WHERE YEAR(d.DeductionDate) = 2026
    AND MONTH(d.DeductionDate) IN (2, 3)
  GROUP BY d.EmployeeID, MONTH(d.DeductionDate), YEAR(d.DeductionDate)
)
INSERT INTO Payroll (
  EmployeeID, SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, NetSalary
)
SELECT
  e.EmployeeID,
  p.SalaryMonth,
  p.SalaryYear,
  e.BasicSalary,
  COALESCE(o.OvertimePay, 0),
  COALESCE(d.TotalDeductions, 0),
  CAST(e.BasicSalary + COALESCE(o.OvertimePay, 0) - COALESCE(d.TotalDeductions, 0) AS DECIMAL(10,2)) AS NetSalary
FROM PeriodSeed p
CROSS JOIN EligibleEmployees e
LEFT JOIN OvertimeTotals o
  ON o.EmployeeID = e.EmployeeID
 AND o.SalaryMonth = p.SalaryMonth
 AND o.SalaryYear = p.SalaryYear
LEFT JOIN DeductionTotals d
  ON d.EmployeeID = e.EmployeeID
 AND d.SalaryMonth = p.SalaryMonth
 AND d.SalaryYear = p.SalaryYear
WHERE NOT EXISTS (
  SELECT 1
  FROM Payroll pr
  WHERE pr.EmployeeID = e.EmployeeID
    AND pr.SalaryMonth = p.SalaryMonth
    AND pr.SalaryYear = p.SalaryYear
);

/* 15) Payslips for processed/archived payroll runs */
INSERT INTO Payslips (
  EmployeeID, SalaryMonth, SalaryYear, PayrollID, SourceHash, FilePath, GeneratedBy, GeneratedAt
)
SELECT
  p.EmployeeID,
  p.SalaryMonth,
  p.SalaryYear,
  p.PayrollID,
  LOWER(CONVERT(VARCHAR(128), HASHBYTES(
    'SHA2_256',
    CONCAT(p.EmployeeID, ':', p.SalaryMonth, ':', p.SalaryYear, ':', p.NetSalary)
  ), 2)) AS SourceHash,
  CONCAT('/payslips/', p.SalaryYear, '-', RIGHT(CONCAT('0', p.SalaryMonth), 2), '/', p.EmployeeID, '.pdf') AS FilePath,
  'Payroll Bot',
  DATEADD(DAY, 2, EOMONTH(DATEFROMPARTS(p.SalaryYear, p.SalaryMonth, 1))) AS GeneratedAt
FROM Payroll p
INNER JOIN PayrollRuns pr
  ON pr.SalaryMonth = p.SalaryMonth
 AND pr.SalaryYear = p.SalaryYear
WHERE pr.RunStatus IN ('Processed', 'Archived')
  AND NOT EXISTS (
    SELECT 1
    FROM Payslips ps
    WHERE ps.EmployeeID = p.EmployeeID
      AND ps.SalaryMonth = p.SalaryMonth
      AND ps.SalaryYear = p.SalaryYear
  );

/* 16) Refresh tokens (sample current + revoked sessions) */
;WITH RefreshTokenSeed AS (
  SELECT 'admin' AS Username, 'seed-admin-session-2026-04' AS TokenSeed, CAST('2026-05-31T23:59:59' AS DATETIME2) AS ExpiresAt, CAST(0 AS BIT) AS IsRevoked
  UNION ALL SELECT 'sara.hr', 'seed-sara-session-2026-04', '2026-05-15T23:59:59', 0
  UNION ALL SELECT 'fahad.emp', 'seed-fahad-old-session-2026-02', '2026-02-28T23:59:59', 1
)
INSERT INTO RefreshTokens (UserID, TokenHash, ExpiresAt, IsRevoked)
SELECT
  u.UserID,
  LOWER(CONVERT(VARCHAR(128), HASHBYTES('SHA2_256', s.TokenSeed), 2)) AS TokenHash,
  s.ExpiresAt,
  s.IsRevoked
FROM RefreshTokenSeed s
INNER JOIN Users u ON u.Username = s.Username
WHERE NOT EXISTS (
  SELECT 1
  FROM RefreshTokens rt
  WHERE rt.TokenHash = LOWER(CONVERT(VARCHAR(128), HASHBYTES('SHA2_256', s.TokenSeed), 2))
);

/* 17) Holiday calendar */
;WITH HolidaySeed AS (
  SELECT CAST('2026-01-01' AS DATE) AS HolidayDate, 'New Year Day' AS HolidayName
  UNION ALL SELECT '2026-03-23', 'Pakistan Day'
  UNION ALL SELECT '2026-05-01', 'Labour Day'
  UNION ALL SELECT '2026-06-18', 'Eid Holiday'
  UNION ALL SELECT '2026-08-14', 'Independence Day'
)
INSERT INTO HolidayCalendar (HolidayDate, HolidayName)
SELECT s.HolidayDate, s.HolidayName
FROM HolidaySeed s
WHERE NOT EXISTS (
  SELECT 1 FROM HolidayCalendar h WHERE h.HolidayDate = s.HolidayDate
);
