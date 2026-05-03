/*
  EMPS Unified SQL
  - Consolidated schema + reference seed + demo seed
  - BCNF-oriented structure for employee/designation linkage
  - Adds views, triggers, and transactional seed blocks
*/

SET XACT_ABORT ON;

BEGIN TRY
  BEGIN TRANSACTION;

  IF OBJECT_ID('Departments', 'U') IS NULL
  BEGIN
    CREATE TABLE Departments (
      DepartmentID INT IDENTITY(1,1) PRIMARY KEY,
      DepartmentName VARCHAR(50) NOT NULL UNIQUE,
      IsActive BIT NOT NULL DEFAULT 1,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL
    );
  END;

  IF OBJECT_ID('Designations', 'U') IS NULL
  BEGIN
    CREATE TABLE Designations (
      DesignationID INT IDENTITY(1,1) PRIMARY KEY,
      DesignationTitle VARCHAR(100) NOT NULL UNIQUE,
      BasicSalary DECIMAL(10,2) NOT NULL CHECK (BasicSalary >= 0),
      DepartmentID INT NOT NULL,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Designation_Department
        FOREIGN KEY (DepartmentID) REFERENCES Departments(DepartmentID)
    );
  END;

  IF OBJECT_ID('Employees', 'U') IS NULL
  BEGIN
    CREATE TABLE Employees (
      EmployeeID INT IDENTITY(1,1) PRIMARY KEY,
      FullName VARCHAR(100) NOT NULL,
      CNIC VARCHAR(25) NOT NULL UNIQUE,
      DesignationID INT NOT NULL,
      ContactNumber VARCHAR(20) NOT NULL,
      EmploymentStatus VARCHAR(20) NOT NULL,
      JoinDate DATE NOT NULL,
      IsDeleted BIT NOT NULL DEFAULT 0,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Employee_Designation
        FOREIGN KEY (DesignationID) REFERENCES Designations(DesignationID),
      CONSTRAINT CHK_Employee_Status
        CHECK (EmploymentStatus IN ('Active', 'On Leave', 'Resigned'))
    );
  END;

  IF OBJECT_ID('Users', 'U') IS NULL
  BEGIN
    CREATE TABLE Users (
      UserID INT IDENTITY(1,1) PRIMARY KEY,
      EmployeeID INT NULL,
      Username VARCHAR(50) NOT NULL UNIQUE,
      PasswordHash VARCHAR(255) NOT NULL,
      UserRole VARCHAR(20) NOT NULL,
      IsActive BIT NOT NULL DEFAULT 1,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Users_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
      CONSTRAINT CHK_UserRole CHECK (UserRole IN ('Admin', 'HR', 'Employee'))
    );
  END;

  IF OBJECT_ID('LeaveTypes', 'U') IS NULL
  BEGIN
    CREATE TABLE LeaveTypes (
      LeaveTypeID INT IDENTITY(1,1) PRIMARY KEY,
      LeaveName VARCHAR(50) NOT NULL UNIQUE,
      MaxDays INT NOT NULL CHECK (MaxDays >= 0),
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL
    );
  END;

  IF OBJECT_ID('Leaves', 'U') IS NULL
  BEGIN
    CREATE TABLE Leaves (
      LeaveID INT IDENTITY(1,1) PRIMARY KEY,
      EmployeeID INT NOT NULL,
      LeaveTypeID INT NOT NULL,
      StartDate DATE NOT NULL,
      EndDate DATE NOT NULL,
      LeaveStatus VARCHAR(20) NOT NULL,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Leave_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
      CONSTRAINT FK_Leave_Type FOREIGN KEY (LeaveTypeID) REFERENCES LeaveTypes(LeaveTypeID),
      CONSTRAINT CHK_Leave_Status CHECK (LeaveStatus IN ('Approved', 'Pending', 'Rejected', 'Cancelled')),
      CONSTRAINT CHK_Leave_Dates CHECK (EndDate >= StartDate)
    );
  END;

  IF OBJECT_ID('Attendance', 'U') IS NULL
  BEGIN
    CREATE TABLE Attendance (
      AttendanceID INT IDENTITY(1,1) PRIMARY KEY,
      EmployeeID INT NOT NULL,
      AttendanceDate DATE NOT NULL,
      AttendanceStatus VARCHAR(20) NOT NULL,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Attendance_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
      CONSTRAINT CHK_Attendance_Status CHECK (AttendanceStatus IN ('Present', 'Absent', 'Late', 'Leave')),
      CONSTRAINT UQ_Attendance UNIQUE (EmployeeID, AttendanceDate)
    );
  END;

  IF OBJECT_ID('OvertimeRates', 'U') IS NULL
  BEGIN
    CREATE TABLE OvertimeRates (
      RateID INT IDENTITY(1,1) PRIMARY KEY,
      DesignationID INT NOT NULL UNIQUE,
      HourlyRate DECIMAL(10,2) NOT NULL CHECK (HourlyRate >= 0),
      OvertimeMultiplier DECIMAL(5,2) NOT NULL DEFAULT 1 CHECK (OvertimeMultiplier >= 1),
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_OvertimeRates_Designation
        FOREIGN KEY (DesignationID) REFERENCES Designations(DesignationID)
    );
  END;

  IF OBJECT_ID('Overtime', 'U') IS NULL
  BEGIN
    CREATE TABLE Overtime (
      OvertimeID INT IDENTITY(1,1) PRIMARY KEY,
      EmployeeID INT NOT NULL,
      OvertimeDate DATE NOT NULL,
      HoursWorked DECIMAL(5,2) NOT NULL CHECK (HoursWorked >= 0),
      HourlyRate DECIMAL(10,2) NOT NULL CHECK (HourlyRate >= 0),
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Overtime_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
      CONSTRAINT UQ_Overtime UNIQUE (EmployeeID, OvertimeDate)
    );
  END;

  IF OBJECT_ID('DeductionTypes', 'U') IS NULL
  BEGIN
    CREATE TABLE DeductionTypes (
      DeductionTypeID INT IDENTITY(1,1) PRIMARY KEY,
      TypeName VARCHAR(50) NOT NULL UNIQUE,
      IsActive BIT NOT NULL DEFAULT 1,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL
    );
  END;

  IF OBJECT_ID('Deductions', 'U') IS NULL
  BEGIN
    CREATE TABLE Deductions (
      DeductionID INT IDENTITY(1,1) PRIMARY KEY,
      EmployeeID INT NOT NULL,
      DeductionTypeID INT NOT NULL,
      Amount DECIMAL(10,2) NOT NULL CHECK (Amount >= 0),
      DeductionDate DATE NOT NULL,
      Note VARCHAR(500) NULL,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Deduction_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
      CONSTRAINT FK_Deduction_Type FOREIGN KEY (DeductionTypeID) REFERENCES DeductionTypes(DeductionTypeID)
    );
  END;

  IF OBJECT_ID('Payroll', 'U') IS NULL
  BEGIN
    CREATE TABLE Payroll (
      PayrollID INT IDENTITY(1,1) PRIMARY KEY,
      EmployeeID INT NOT NULL,
      SalaryMonth INT NOT NULL CHECK (SalaryMonth BETWEEN 1 AND 12),
      SalaryYear INT NOT NULL CHECK (SalaryYear >= 2000),
      BasicSalary DECIMAL(10,2) NOT NULL CHECK (BasicSalary >= 0),
      OvertimePay DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (OvertimePay >= 0),
      TotalDeductions DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (TotalDeductions >= 0),
      NetSalary AS CAST(BasicSalary + OvertimePay - TotalDeductions AS DECIMAL(10,2)) PERSISTED,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Payroll_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
      CONSTRAINT UQ_Payroll UNIQUE (EmployeeID, SalaryMonth, SalaryYear)
    );
  END;

  IF OBJECT_ID('EmploymentHistory', 'U') IS NULL
  BEGIN
    CREATE TABLE EmploymentHistory (
      HistoryID INT IDENTITY(1,1) PRIMARY KEY,
      EmployeeID INT NOT NULL,
      OldDesignationID INT NULL,
      NewDesignationID INT NOT NULL,
      ChangeDate DATE NOT NULL,
      ChangedBy VARCHAR(100) NOT NULL,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      CONSTRAINT FK_History_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
      CONSTRAINT FK_History_OldDesignation FOREIGN KEY (OldDesignationID) REFERENCES Designations(DesignationID),
      CONSTRAINT FK_History_NewDesignation FOREIGN KEY (NewDesignationID) REFERENCES Designations(DesignationID)
    );
  END;

  IF OBJECT_ID('RefreshTokens', 'U') IS NULL
  BEGIN
    CREATE TABLE RefreshTokens (
      RefreshTokenID INT IDENTITY(1,1) PRIMARY KEY,
      UserID INT NOT NULL,
      TokenHash VARCHAR(128) NOT NULL UNIQUE,
      ExpiresAt DATETIME2 NOT NULL,
      IsRevoked BIT NOT NULL DEFAULT 0,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      CONSTRAINT FK_RefreshTokens_User FOREIGN KEY (UserID) REFERENCES Users(UserID)
    );
  END;

  IF OBJECT_ID('PayrollRuns', 'U') IS NULL
  BEGIN
    CREATE TABLE PayrollRuns (
      PayrollRunID INT IDENTITY(1,1) PRIMARY KEY,
      SalaryMonth INT NOT NULL CHECK (SalaryMonth BETWEEN 1 AND 12),
      SalaryYear INT NOT NULL CHECK (SalaryYear >= 2000),
      RunStatus VARCHAR(20) NOT NULL CHECK (RunStatus IN ('Draft', 'Processed', 'Archived')),
      LockedAt DATETIME2 NULL,
      ArchivedAt DATETIME2 NULL,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT UQ_PayrollRuns UNIQUE (SalaryMonth, SalaryYear)
    );
  END;

  IF OBJECT_ID('Payslips', 'U') IS NULL
  BEGIN
    CREATE TABLE Payslips (
      PayslipID INT IDENTITY(1,1) PRIMARY KEY,
      EmployeeID INT NOT NULL,
      SalaryMonth INT NOT NULL CHECK (SalaryMonth BETWEEN 1 AND 12),
      SalaryYear INT NOT NULL CHECK (SalaryYear >= 2000),
      PayrollID INT NOT NULL,
      SourceHash VARCHAR(128) NOT NULL,
      FilePath VARCHAR(255) NOT NULL,
      GeneratedBy VARCHAR(100) NOT NULL,
      GeneratedAt DATETIME2 NOT NULL,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
      UpdatedAt DATETIME2 NULL,
      CONSTRAINT FK_Payslip_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
      CONSTRAINT FK_Payslip_Payroll FOREIGN KEY (PayrollID) REFERENCES Payroll(PayrollID),
      CONSTRAINT UQ_Payslip UNIQUE (EmployeeID, SalaryMonth, SalaryYear)
    );
  END;

  IF OBJECT_ID('HolidayCalendar', 'U') IS NULL
  BEGIN
    CREATE TABLE HolidayCalendar (
      HolidayID INT IDENTITY(1,1) PRIMARY KEY,
      HolidayDate DATE NOT NULL UNIQUE,
      HolidayName VARCHAR(100) NOT NULL,
      CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
  END;

  -- Migrate pre-normalized installs to the BCNF-oriented structure.
  IF OBJECT_ID('Employees', 'U') IS NOT NULL
  BEGIN
    IF COL_LENGTH('Employees', 'DesignationID') IS NULL
      ALTER TABLE Employees ADD DesignationID INT NULL;

    IF COL_LENGTH('Employees', 'Designation') IS NOT NULL
    BEGIN
      DECLARE @EmployeeDesignationMapSql NVARCHAR(MAX);

      IF COL_LENGTH('Employees', 'DepartmentID') IS NOT NULL
      BEGIN
        SET @EmployeeDesignationMapSql = N'
          UPDATE e
          SET DesignationID = d.DesignationID
          FROM Employees e
          INNER JOIN Designations d
            ON d.DesignationTitle = e.Designation
           AND d.DepartmentID = e.DepartmentID
          WHERE e.DesignationID IS NULL;
        ';
      END;
      ELSE
      BEGIN
        SET @EmployeeDesignationMapSql = N'
          UPDATE e
          SET DesignationID = d.DesignationID
          FROM Employees e
          INNER JOIN Designations d ON d.DesignationTitle = e.Designation
          WHERE e.DesignationID IS NULL;
        ';
      END;

      EXEC sp_executesql @EmployeeDesignationMapSql;
    END;

    IF EXISTS (SELECT 1 FROM Employees WHERE DesignationID IS NULL)
      THROW 50010, 'Cannot normalize Employees.DesignationID; some rows do not map to Designations.', 1;

    IF NOT EXISTS (
      SELECT 1
      FROM sys.foreign_keys
      WHERE name = 'FK_Employee_Designation'
        AND parent_object_id = OBJECT_ID('Employees')
    )
      ALTER TABLE Employees
      ADD CONSTRAINT FK_Employee_Designation
      FOREIGN KEY (DesignationID) REFERENCES Designations(DesignationID);

    ALTER TABLE Employees ALTER COLUMN DesignationID INT NOT NULL;

    IF COL_LENGTH('Employees', 'DepartmentID') IS NOT NULL
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = 'FK_Employee_Department'
          AND parent_object_id = OBJECT_ID('Employees')
      )
        ALTER TABLE Employees DROP CONSTRAINT FK_Employee_Department;

      ALTER TABLE Employees DROP COLUMN DepartmentID;
    END;

    IF COL_LENGTH('Employees', 'Designation') IS NOT NULL
      ALTER TABLE Employees DROP COLUMN Designation;
  END;

  IF OBJECT_ID('OvertimeRates', 'U') IS NOT NULL
  BEGIN
    IF COL_LENGTH('OvertimeRates', 'DesignationID') IS NULL
      ALTER TABLE OvertimeRates ADD DesignationID INT NULL;

    IF COL_LENGTH('OvertimeRates', 'DesignationTitle') IS NOT NULL
    BEGIN
      EXEC sp_executesql N'
        UPDATE r
        SET DesignationID = d.DesignationID
        FROM OvertimeRates r
        INNER JOIN Designations d ON d.DesignationTitle = r.DesignationTitle
        WHERE r.DesignationID IS NULL;
      ';
    END;

    IF EXISTS (SELECT 1 FROM OvertimeRates WHERE DesignationID IS NULL)
      THROW 50011, 'Cannot normalize OvertimeRates.DesignationID; some rows do not map to Designations.', 1;

    IF NOT EXISTS (
      SELECT 1
      FROM sys.foreign_keys
      WHERE name = 'FK_OvertimeRates_Designation'
        AND parent_object_id = OBJECT_ID('OvertimeRates')
    )
      ALTER TABLE OvertimeRates
      ADD CONSTRAINT FK_OvertimeRates_Designation
      FOREIGN KEY (DesignationID) REFERENCES Designations(DesignationID);

    ALTER TABLE OvertimeRates ALTER COLUMN DesignationID INT NOT NULL;

    IF NOT EXISTS (
      SELECT 1
      FROM sys.indexes
      WHERE name = 'UQ_OvertimeRates_DesignationID'
        AND object_id = OBJECT_ID('OvertimeRates')
    )
      CREATE UNIQUE INDEX UQ_OvertimeRates_DesignationID
      ON OvertimeRates (DesignationID);

    IF COL_LENGTH('OvertimeRates', 'DesignationTitle') IS NOT NULL
      ALTER TABLE OvertimeRates DROP COLUMN DesignationTitle;
  END;

  IF OBJECT_ID('EmploymentHistory', 'U') IS NOT NULL
  BEGIN
    IF COL_LENGTH('EmploymentHistory', 'OldDesignationID') IS NULL
      ALTER TABLE EmploymentHistory ADD OldDesignationID INT NULL;
    IF COL_LENGTH('EmploymentHistory', 'NewDesignationID') IS NULL
      ALTER TABLE EmploymentHistory ADD NewDesignationID INT NULL;

    IF COL_LENGTH('EmploymentHistory', 'OldDesignation') IS NOT NULL
    BEGIN
      EXEC sp_executesql N'
        UPDATE h
        SET OldDesignationID = d.DesignationID
        FROM EmploymentHistory h
        LEFT JOIN Designations d ON d.DesignationTitle = h.OldDesignation
        WHERE h.OldDesignationID IS NULL;
      ';
    END;

    IF COL_LENGTH('EmploymentHistory', 'NewDesignation') IS NOT NULL
    BEGIN
      EXEC sp_executesql N'
        UPDATE h
        SET NewDesignationID = d.DesignationID
        FROM EmploymentHistory h
        INNER JOIN Designations d ON d.DesignationTitle = h.NewDesignation
        WHERE h.NewDesignationID IS NULL;
      ';
    END;

    IF EXISTS (SELECT 1 FROM EmploymentHistory WHERE NewDesignationID IS NULL)
      THROW 50012, 'Cannot normalize EmploymentHistory.NewDesignationID; some rows do not map to Designations.', 1;

    IF NOT EXISTS (
      SELECT 1
      FROM sys.foreign_keys
      WHERE name = 'FK_History_OldDesignation'
        AND parent_object_id = OBJECT_ID('EmploymentHistory')
    )
      ALTER TABLE EmploymentHistory
      ADD CONSTRAINT FK_History_OldDesignation
      FOREIGN KEY (OldDesignationID) REFERENCES Designations(DesignationID);

    IF NOT EXISTS (
      SELECT 1
      FROM sys.foreign_keys
      WHERE name = 'FK_History_NewDesignation'
        AND parent_object_id = OBJECT_ID('EmploymentHistory')
    )
      ALTER TABLE EmploymentHistory
      ADD CONSTRAINT FK_History_NewDesignation
      FOREIGN KEY (NewDesignationID) REFERENCES Designations(DesignationID);

    ALTER TABLE EmploymentHistory ALTER COLUMN NewDesignationID INT NOT NULL;

    IF COL_LENGTH('EmploymentHistory', 'OldDesignation') IS NOT NULL
      ALTER TABLE EmploymentHistory DROP COLUMN OldDesignation;
    IF COL_LENGTH('EmploymentHistory', 'NewDesignation') IS NOT NULL
      ALTER TABLE EmploymentHistory DROP COLUMN NewDesignation;
  END;

  IF OBJECT_ID('Payroll', 'U') IS NOT NULL
  BEGIN
    IF COL_LENGTH('Payroll', 'NetSalary') IS NULL
    BEGIN
      ALTER TABLE Payroll
      ADD NetSalary AS CAST(BasicSalary + OvertimePay - TotalDeductions AS DECIMAL(10,2)) PERSISTED;
    END;
    ELSE IF COLUMNPROPERTY(OBJECT_ID('Payroll'), 'NetSalary', 'IsComputed') = 0
    BEGIN
      ALTER TABLE Payroll DROP COLUMN NetSalary;
      ALTER TABLE Payroll
      ADD NetSalary AS CAST(BasicSalary + OvertimePay - TotalDeductions AS DECIMAL(10,2)) PERSISTED;
    END;
  END;

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0
    ROLLBACK TRANSACTION;
  THROW;
END CATCH;
GO

CREATE OR ALTER VIEW dbo.vwEmployeeDirectory
AS
SELECT
  e.EmployeeID,
  e.FullName,
  e.CNIC,
  d.DepartmentID,
  dept.DepartmentName,
  d.DesignationID,
  d.DesignationTitle AS Designation,
  e.ContactNumber,
  e.EmploymentStatus,
  e.JoinDate,
  e.IsDeleted,
  e.CreatedAt,
  e.UpdatedAt
FROM Employees e
INNER JOIN Designations d ON d.DesignationID = e.DesignationID
INNER JOIN Departments dept ON dept.DepartmentID = d.DepartmentID;
GO

CREATE OR ALTER VIEW dbo.vwOvertimeRates
AS
SELECT
  r.RateID,
  r.DesignationID,
  d.DesignationTitle,
  r.HourlyRate,
  r.OvertimeMultiplier,
  r.CreatedAt,
  r.UpdatedAt
FROM OvertimeRates r
INNER JOIN Designations d ON d.DesignationID = r.DesignationID;
GO

CREATE OR ALTER TRIGGER dbo.TR_Employees_UpdateTimestamp
ON dbo.Employees
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;

  IF TRIGGER_NESTLEVEL() > 1
    RETURN;

  UPDATE e
  SET UpdatedAt = SYSUTCDATETIME()
  FROM Employees e
  INNER JOIN inserted i ON i.EmployeeID = e.EmployeeID;
END;
GO

BEGIN TRY
  BEGIN TRANSACTION;

  IF NOT EXISTS (SELECT 1 FROM Departments WHERE DepartmentName = 'Human Resources')
    INSERT INTO Departments (DepartmentName) VALUES ('Human Resources');
  IF NOT EXISTS (SELECT 1 FROM Departments WHERE DepartmentName = 'Finance')
    INSERT INTO Departments (DepartmentName) VALUES ('Finance');
  IF NOT EXISTS (SELECT 1 FROM Departments WHERE DepartmentName = 'Information Technology')
    INSERT INTO Departments (DepartmentName) VALUES ('Information Technology');
  IF NOT EXISTS (SELECT 1 FROM Departments WHERE DepartmentName = 'Operations')
    INSERT INTO Departments (DepartmentName) VALUES ('Operations');
  IF NOT EXISTS (SELECT 1 FROM Departments WHERE DepartmentName = 'Marketing')
    INSERT INTO Departments (DepartmentName) VALUES ('Marketing');
  IF NOT EXISTS (SELECT 1 FROM Departments WHERE DepartmentName = 'Sales')
    INSERT INTO Departments (DepartmentName) VALUES ('Sales');
  IF NOT EXISTS (SELECT 1 FROM Departments WHERE DepartmentName = 'Customer Support')
    INSERT INTO Departments (DepartmentName) VALUES ('Customer Support');

  IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Sick Leave')
    INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Sick Leave', 10);
  IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Casual Leave')
    INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Casual Leave', 7);
  IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Annual Leave')
    INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Annual Leave', 14);
  IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Maternity Leave')
    INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Maternity Leave', 90);
  IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Paternity Leave')
    INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Paternity Leave', 10);
  IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Bereavement Leave')
    INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Bereavement Leave', 5);

  IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Tax')
    INSERT INTO DeductionTypes (TypeName) VALUES ('Tax');
  IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Loan')
    INSERT INTO DeductionTypes (TypeName) VALUES ('Loan');
  IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Late Penalty')
    INSERT INTO DeductionTypes (TypeName) VALUES ('Late Penalty');
  IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Insurance')
    INSERT INTO DeductionTypes (TypeName) VALUES ('Insurance');
  IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Provident Fund')
    INSERT INTO DeductionTypes (TypeName) VALUES ('Provident Fund');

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

  ;WITH EmployeeSeed AS (
    SELECT 'Ali Raza' AS FullName, '35202-0000001-1' AS CNIC, 'IT Manager' AS Designation, '0300-1000001' AS ContactNumber, 'Active' AS EmploymentStatus, CAST('2021-05-10' AS DATE) AS JoinDate, CAST(0 AS BIT) AS IsDeleted
    UNION ALL SELECT 'Ayesha Khan', '35202-0000002-2', 'Software Engineer', '0300-1000002', 'Active', '2022-08-15', 0
    UNION ALL SELECT 'Bilal Ahmed', '35202-0000003-3', 'QA Engineer', '0300-1000003', 'Active', '2023-01-09', 0
    UNION ALL SELECT 'Sara Iqbal', '35202-0000004-4', 'HR Manager', '0300-1000004', 'Active', '2020-11-01', 0
    UNION ALL SELECT 'Hamza Siddiqui', '35202-0000005-5', 'HR Officer', '0300-1000005', 'Active', '2024-02-12', 0
    UNION ALL SELECT 'Omar Farooq', '35202-0000006-6', 'Finance Manager', '0300-1000006', 'Active', '2021-01-03', 0
    UNION ALL SELECT 'Nida Malik', '35202-0000007-7', 'Accountant', '0300-1000007', 'Active', '2022-03-07', 0
    UNION ALL SELECT 'Hassan Javed', '35202-0000008-8', 'Payroll Specialist', '0300-1000008', 'Active', '2023-06-19', 0
    UNION ALL SELECT 'Usman Tariq', '35202-0000009-9', 'Operations Manager', '0300-1000009', 'Active', '2019-09-23', 0
    UNION ALL SELECT 'Mahnoor Aslam', '35202-0000010-0', 'Operations Executive', '0300-1000010', 'On Leave', '2024-01-29', 0
    UNION ALL SELECT 'Zainab Noor', '35202-0000011-1', 'Marketing Manager', '0300-1000011', 'Active', '2022-10-18', 0
    UNION ALL SELECT 'Hira Salman', '35202-0000012-2', 'Customer Support Specialist', '0300-1000012', 'Active', '2025-01-06', 0
    UNION ALL SELECT 'Fahad Qureshi', '35202-0000013-3', 'Sales Executive', '0300-1000013', 'Resigned', '2021-04-05', 1
  )
  INSERT INTO Employees (FullName, CNIC, DesignationID, ContactNumber, EmploymentStatus, JoinDate, IsDeleted)
  SELECT s.FullName, s.CNIC, d.DesignationID, s.ContactNumber, s.EmploymentStatus, s.JoinDate, s.IsDeleted
  FROM EmployeeSeed s
  INNER JOIN Designations d ON d.DesignationTitle = s.Designation
  WHERE NOT EXISTS (
    SELECT 1 FROM Employees e WHERE e.CNIC = s.CNIC
  );

  IF NOT EXISTS (SELECT 1 FROM Users WHERE Username = 'admin')
  BEGIN
    INSERT INTO Users (EmployeeID, Username, PasswordHash, UserRole, IsActive)
    VALUES (NULL, 'admin', '$2a$10$9GVifEgS/usctp0JiuKX8.d46nuxyDm1VPZypztqd1s2etAWx08nm', 'Admin', 1);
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
  SELECT e.EmployeeID, s.Username, '$2a$10$IT5lPE92uA71ZegMxlCvi.dV78rFFM/zShaTRwg2C6zCEUBRhFCra', s.UserRole, s.IsActive
  FROM UserSeed s
  INNER JOIN Employees e ON e.CNIC = s.EmployeeCNIC
  WHERE NOT EXISTS (
    SELECT 1 FROM Users u WHERE u.Username = s.Username
  );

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
  INSERT INTO OvertimeRates (DesignationID, HourlyRate, OvertimeMultiplier)
  SELECT d.DesignationID, s.HourlyRate, s.OvertimeMultiplier
  FROM OvertimeRateSeed s
  INNER JOIN Designations d ON d.DesignationTitle = s.DesignationTitle
  WHERE NOT EXISTS (
    SELECT 1 FROM OvertimeRates r WHERE r.DesignationID = d.DesignationID
  );

  ;WITH EmploymentHistorySeed AS (
    SELECT '35202-0000002-2' AS EmployeeCNIC, 'Junior Software Engineer' AS OldDesignation, 'Software Engineer' AS NewDesignation, CAST('2024-07-01' AS DATE) AS ChangeDate, 'Sara Iqbal' AS ChangedBy
    UNION ALL SELECT '35202-0000008-8', 'Accountant', 'Payroll Specialist', '2025-11-15', 'Omar Farooq'
    UNION ALL SELECT '35202-0000009-9', 'Operations Executive', 'Operations Manager', '2023-03-01', 'admin'
  )
  INSERT INTO EmploymentHistory (EmployeeID, OldDesignationID, NewDesignationID, ChangeDate, ChangedBy)
  SELECT
    e.EmployeeID,
    oldD.DesignationID,
    newD.DesignationID,
    s.ChangeDate,
    s.ChangedBy
  FROM EmploymentHistorySeed s
  INNER JOIN Employees e ON e.CNIC = s.EmployeeCNIC
  LEFT JOIN Designations oldD ON oldD.DesignationTitle = s.OldDesignation
  INNER JOIN Designations newD ON newD.DesignationTitle = s.NewDesignation
  WHERE NOT EXISTS (
    SELECT 1
    FROM EmploymentHistory h
    WHERE h.EmployeeID = e.EmployeeID
      AND h.NewDesignationID = newD.DesignationID
      AND h.ChangeDate = s.ChangeDate
  );

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0
    ROLLBACK TRANSACTION;
  THROW;
END CATCH;
GO
