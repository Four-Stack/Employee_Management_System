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
    DepartmentID INT NOT NULL,
    Designation VARCHAR(100) NOT NULL,
    ContactNumber VARCHAR(20) NOT NULL,
    EmploymentStatus VARCHAR(20) NOT NULL,
    JoinDate DATE NOT NULL,
    IsDeleted BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT FK_Employee_Department
      FOREIGN KEY (DepartmentID) REFERENCES Departments(DepartmentID),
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
    DesignationTitle VARCHAR(100) NOT NULL UNIQUE,
    HourlyRate DECIMAL(10,2) NOT NULL CHECK (HourlyRate >= 0),
    OvertimeMultiplier DECIMAL(5,2) NOT NULL DEFAULT 1 CHECK (OvertimeMultiplier >= 1),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NULL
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
    NetSalary DECIMAL(10,2) NOT NULL,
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
    OldDesignation VARCHAR(100) NOT NULL,
    NewDesignation VARCHAR(100) NOT NULL,
    ChangeDate DATE NOT NULL,
    ChangedBy VARCHAR(100) NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_History_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID)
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
