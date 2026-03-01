CREATE TABLE Departments (
DepartmentID int identity(1,1) primary key,
DepartmentName varchar(50) NOT NULL UNIQUE
);



CREATE TABLE Employees (
EmployeeID int identity(1,1) primary key,
FullName varchar(100) NOT NULL,
DepartmentID int NOT NULL,
Designation varchar(50) NOT NULL,
ContactNumber varchar(20) NOT NULL,
EmploymentStatus varchar(20) NOT NULL,
JoinDate date NOT NULL,
constraint FK_Employee_Department foreign key (DepartmentID) references Departments(DepartmentID),
constraint CHK_Employee_Status CHECK (EmploymentStatus in ('Active','On Leave','Resigned'))
);


CREATE TABLE Attendance (
AttendanceID int identity(1,1) primary key,
EmployeeID int NOT NULL,
AttendanceDate date NOT NULL,
AttendanceStatus varchar(20) NOT NULL,
constraint FK_Attendance_Employee foreign key (EmployeeID) references Employees(EmployeeID),
constraint CHK_Attendance_Status CHECK (AttendanceStatus in ('Present','Absent','Late')),
constraint UQ_Attendance UNIQUE (EmployeeID, AttendanceDate)
);




CREATE TABLE LeaveTypes (
LeaveTypeID int identity(1,1) primary key,
LeaveName varchar(50) NOT NULL UNIQUE,
MaxDays int NOT NULL CHECK (MaxDays >= 0)
);





CREATE TABLE Leaves (
LeaveID int identity(1,1) primary key,
EmployeeID int NOT NULL,
LeaveTypeID int NOT NULL,
StartDate date NOT NULL,
EndDate date NOT NULL,
LeaveStatus varchar(20) NOT NULL,
constraint FK_Leave_Employee foreign key (EmployeeID) references Employees(EmployeeID),
constraint FK_Leave_Type foreign key (LeaveTypeID) references LeaveTypes(LeaveTypeID),
constraint CHK_Leave_Status CHECK (LeaveStatus in ('Approved','Pending','Rejected')),
constraint CHK_Leave_Dates CHECK (EndDate >= StartDate)
);




CREATE TABLE Overtime (
OvertimeID int identity(1,1) primary key,
EmployeeID int NOT NULL,
OvertimeDate date NOT NULL,
HoursWorked decimal(5,2) NOT NULL CHECK (HoursWorked >= 0),
HourlyRate decimal(10,2) NOT NULL CHECK (HourlyRate >= 0),
constraint FK_Overtime_Employee foreign key (EmployeeID) references Employees(EmployeeID)
);




CREATE TABLE Deductions (
DeductionID int identity(1,1) primary key,
EmployeeID int NOT NULL,
DeductionType varchar(50) NOT NULL,
Amount decimal(10,2) NOT NULL CHECK (Amount >= 0),
DeductionDate date NOT NULL,
constraint FK_Deduction_Employee foreign key (EmployeeID) references Employees(EmployeeID)
);




CREATE TABLE Payroll (
PayrollID int identity(1,1) primary key,
EmployeeID int NOT NULL,
SalaryMonth int NOT NULL CHECK (SalaryMonth between 1 and 12),
SalaryYear int NOT NULL CHECK (SalaryYear >= 2000),
BasicSalary decimal(10,2) NOT NULL CHECK (BasicSalary >= 0),
OvertimePay decimal(10,2) NOT NULL default 0 CHECK (OvertimePay >= 0),
TotalDeductions decimal(10,2) NOT NULL default 0 CHECK (TotalDeductions >= 0),
NetSalary decimal(10,2) NOT NULL CHECK (NetSalary >= 0),
constraint FK_Payroll_Employee foreign key (EmployeeID) references Employees(EmployeeID),
constraint UQ_Payroll UNIQUE (EmployeeID, SalaryMonth, SalaryYear)
);





select 'departments' as table_name;
select * from departments;

select 'employees' as table_name;
select * from employees;

select 'attendance' as table_name;
select * from attendance;

select 'leavetypes' as table_name;
select * from leavetypes;

select 'leaves' as table_name;
select * from leaves;

select 'overtime' as table_name;
select * from overtime;

select 'deductions' as table_name;
select * from deductions;

select 'payroll' as table_name;
select * from payroll;