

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
    constraint CHK_Employee_Status CHECK (EmploymentStatus in ('Active', 'On Leave', 'Resigned'))
);

CREATE TABLE Attendance (
    AttendanceID int identity(1,1) primary key,
    EmployeeID int NOT NULL,
    AttendanceDate date NOT NULL,
    AttendanceStatus varchar(20) NOT NULL,
    constraint FK_Attendance_Employee foreign key (EmployeeID) references Employees(EmployeeID),
    constraint CHK_Attendance_Status CHECK (AttendanceStatus in ('Present', 'Absent', 'Late')),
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
    constraint CHK_Leave_Status CHECK (LeaveStatus in ('Approved', 'Pending', 'Rejected')),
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


-----more

CREATE TABLE Users (
    UserID int identity(1,1) primary key,
    EmployeeID int null,
    Username varchar(50) not null unique,
    PasswordHash varchar(255) not null,
    UserRole varchar(20) not null,
    IsActive bit not null default 1,
    constraint FK_Users_Employee foreign key (EmployeeID) references Employees(EmployeeID),
    constraint CHK_UserRole check (UserRole in ('Admin', 'HR', 'Employee'))
);

CREATE TABLE Designations (
    DesignationID int identity(1,1) primary key,
    DesignationTitle varchar(100) not null unique,
    BasicSalary decimal(10,2) not null check (BasicSalary >= 0),
    DepartmentID int not null,
    constraint FK_Designation_Department foreign key (DepartmentID) references Departments(DepartmentID)
);

CREATE TABLE EmploymentHistory (
    HistoryID int identity(1,1) primary key,
    EmployeeID int not null,
    OldDesignation varchar(100) not null,
    NewDesignation varchar(100) not null,
    ChangeDate date not null,
    ChangedBy varchar(100) not null,
    constraint FK_History_Employee foreign key (EmployeeID) references Employees(EmployeeID)
);

CREATE TABLE OvertimeRates (
    RateID int identity(1,1) primary key,
    DesignationTitle varchar(100) not null unique,
    HourlyRate decimal(10,2) not null check (HourlyRate >= 0)
);




--insertion of data

insert into Departments (DepartmentName) values ('Human Resources');
insert into Departments (DepartmentName) values ('Finance');
insert into Departments (DepartmentName) values ('Information Technology');
insert into Departments (DepartmentName) values ('Operations');
insert into Departments (DepartmentName) values ('Marketing');

insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('Software Engineer', 80000.00, 3);
insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('Senior Software Engineer', 110000.00, 3);
insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('Junior Developer', 55000.00, 3);
insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('HR Manager', 70000.00, 1);
insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('HR Assistant', 45000.00, 1);
insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('Accountant', 60000.00, 2);
insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('Finance Analyst', 65000.00, 2);
insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('Operations Manager', 90000.00, 4);
insert into Designations (DesignationTitle, BasicSalary, DepartmentID) values ('Marketing Executive', 50000.00, 5);

insert into OvertimeRates (DesignationTitle, HourlyRate) values ('Software Engineer', 500.00);
insert into OvertimeRates (DesignationTitle, HourlyRate) values ('Senior Software Engineer', 650.00);
insert into OvertimeRates (DesignationTitle, HourlyRate) values ('Junior Developer', 350.00);
insert into OvertimeRates (DesignationTitle, HourlyRate) values ('HR Manager', 450.00);
insert into OvertimeRates (DesignationTitle, HourlyRate) values ('Accountant', 400.00);
insert into OvertimeRates (DesignationTitle, HourlyRate) values ('Finance Analyst', 450.00);
insert into OvertimeRates (DesignationTitle, HourlyRate) values ('Operations Manager', 600.00);
insert into OvertimeRates (DesignationTitle, HourlyRate) values ('Marketing Executive', 350.00);

insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate) values ('Ahmed Raza', 3, 'Software Engineer', '0321-1234567', 'Active', '2021-03-15');
insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate) values ('Sara Khan', 1, 'HR Manager', '0300-9876543', 'Active', '2019-07-01');
insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate) values ('Bilal Hassan', 2, 'Accountant', '0333-5556677', 'Active', '2020-01-10');
insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate) values ('Fatima Malik', 3, 'Junior Developer', '0345-4443322', 'Active', '2022-06-20');
insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate) values ('Usman Ali', 4, 'Operations Manager', '0311-7778899', 'Active', '2018-11-05');
insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate) values ('Zainab Iqbal', 5, 'Marketing Executive', '0322-1112233', 'On Leave', '2023-02-14');
insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate) values ('Hassan Tariq', 2, 'Finance Analyst', '0312-6667788', 'Active', '2021-09-01');
insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate) values ('Ayesha Noor', 1, 'HR Assistant', '0300-2223344', 'Resigned', '2020-04-22');

insert into Users (EmployeeID, Username, PasswordHash, UserRole) values (null, 'admin', 'admin123hashed', 'Admin');
insert into Users (EmployeeID, Username, PasswordHash, UserRole) values (2, 'sara.hr', 'sara123hashed', 'HR');
insert into Users (EmployeeID, Username, PasswordHash, UserRole) values (1, 'ahmed.emp', 'ahmed123hashed', 'Employee');
insert into Users (EmployeeID, Username, PasswordHash, UserRole) values (3, 'bilal.emp', 'bilal123hashed', 'Employee');
insert into Users (EmployeeID, Username, PasswordHash, UserRole) values (5, 'usman.emp', 'usman123hashed', 'Employee');

insert into LeaveTypes (LeaveName, MaxDays) values ('Sick Leave', 10);
insert into LeaveTypes (LeaveName, MaxDays) values ('Casual Leave', 7);
insert into LeaveTypes (LeaveName, MaxDays) values ('Annual Leave', 14);

insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (1, '2025-04-01', 'Present');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (1, '2025-04-02', 'Present');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (1, '2025-04-03', 'Late');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (2, '2025-04-01', 'Present');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (2, '2025-04-02', 'Absent');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (2, '2025-04-03', 'Late');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (3, '2025-04-01', 'Present');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (3, '2025-04-02', 'Late');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (4, '2025-04-01', 'Present');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (4, '2025-04-02', 'Present');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (5, '2025-04-01', 'Absent');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (6, '2025-04-01', 'Present');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (7, '2025-04-01', 'Present');
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus) values (7, '2025-04-02', 'Present');

insert into Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus) values (6, 3, '2025-04-01', '2025-04-07', 'Approved');
insert into Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus) values (2, 1, '2025-04-02', '2025-04-03', 'Approved');
insert into Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus) values (4, 2, '2025-04-10', '2025-04-11', 'Pending');
insert into Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus) values (1, 1, '2025-03-15', '2025-03-17', 'Approved');
insert into Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus) values (3, 2, '2025-04-20', '2025-04-21', 'Rejected');

insert into Overtime (EmployeeID, OvertimeDate, HoursWorked, HourlyRate) values (1, '2025-04-01', 3.00, 500.00);
insert into Overtime (EmployeeID, OvertimeDate, HoursWorked, HourlyRate) values (1, '2025-04-02', 2.00, 500.00);
insert into Overtime (EmployeeID, OvertimeDate, HoursWorked, HourlyRate) values (3, '2025-04-01', 4.00, 400.00);
insert into Overtime (EmployeeID, OvertimeDate, HoursWorked, HourlyRate) values (7, '2025-04-01', 1.50, 450.00);
insert into Overtime (EmployeeID, OvertimeDate, HoursWorked, HourlyRate) values (5, '2025-04-02', 2.50, 600.00);

insert into Deductions (EmployeeID, DeductionType, Amount, DeductionDate) values (1, 'Tax', 2000.00, '2025-04-30');
insert into Deductions (EmployeeID, DeductionType, Amount, DeductionDate) values (2, 'Late Penalty', 500.00, '2025-04-30');
insert into Deductions (EmployeeID, DeductionType, Amount, DeductionDate) values (3, 'Loan', 3000.00, '2025-04-30');
insert into Deductions (EmployeeID, DeductionType, Amount, DeductionDate) values (3, 'Late Penalty', 500.00, '2025-04-30');
insert into Deductions (EmployeeID, DeductionType, Amount, DeductionDate) values (5, 'Tax', 2500.00, '2025-04-30');
insert into Deductions (EmployeeID, DeductionType, Amount, DeductionDate) values (7, 'Tax', 1800.00, '2025-04-30');

insert into Payroll (EmployeeID, SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, NetSalary) values (1, 4, 2025, 80000.00, 2500.00, 2000.00, 80500.00);
insert into Payroll (EmployeeID, SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, NetSalary) values (2, 4, 2025, 70000.00, 0.00, 500.00, 69500.00);
insert into Payroll (EmployeeID, SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, NetSalary) values (3, 4, 2025, 60000.00, 1600.00, 3500.00, 58100.00);
insert into Payroll (EmployeeID, SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, NetSalary) values (5, 4, 2025, 90000.00, 1500.00, 2500.00, 89000.00);
insert into Payroll (EmployeeID, SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, NetSalary) values (7, 4, 2025, 65000.00, 675.00, 1800.00, 63875.00);

insert into EmploymentHistory (EmployeeID, OldDesignation, NewDesignation, ChangeDate, ChangedBy) values (1, 'Junior Developer', 'Software Engineer', '2021-03-15', 'Admin');
insert into EmploymentHistory (EmployeeID, OldDesignation, NewDesignation, ChangeDate, ChangedBy) values (3, 'Junior Accountant', 'Accountant', '2022-01-01', 'Admin');



-- usecase 1-4

-- UC-01: Login - validate any user credentials
select UserID, Username, UserRole
from Users
where Username = 'admin' and PasswordHash = 'admin123hashed' and IsActive = 1;

-- UC-02: Admin Login - validate admin specifically
select UserID, Username
from Users
where Username = 'admin' and PasswordHash = 'admin123hashed' and UserRole = 'Admin' and IsActive = 1;

-- UC-03: HR Login - validate HR user
select UserID, Username
from Users
where Username = 'sara.hr' and PasswordHash = 'sara123hashed' and UserRole = 'HR' and IsActive = 1;

-- UC-04: Validate Credentials - check if username exists and is active
select count(*) as IsValid
from Users
where Username = 'ahmed.emp' and IsActive = 1;


-- UC-05: View all active employees with department
select e.EmployeeID, e.FullName, e.Designation, d.DepartmentName, e.EmploymentStatus, e.JoinDate
from Employees e
join Departments d on e.DepartmentID = d.DepartmentID
where e.EmploymentStatus = 'Active';

-- UC-06: Add a new employee
insert into Employees (FullName, DepartmentID, Designation, ContactNumber, EmploymentStatus, JoinDate)
values ('Hamza Sheikh', 3, 'Junior Developer', '0300-1239876', 'Active', '2025-04-01');

-- UC-07: Update employee contact number
update Employees
set ContactNumber = '0321-9999999'
where EmployeeID = 1;

-- UC-08: Delete a resigned employee
delete from Employees
where EmployeeID = 8 and EmploymentStatus = 'Resigned';


-- UC-09: View full designation change history for an employee
select eh.HistoryID, e.FullName, eh.OldDesignation, eh.NewDesignation, eh.ChangeDate, eh.ChangedBy
from EmploymentHistory eh
join Employees e on eh.EmployeeID = e.EmployeeID
where eh.EmployeeID = 1
order by eh.ChangeDate desc;

-- UC-09: Insert a new history record when promotion happens
insert into EmploymentHistory (EmployeeID, OldDesignation, NewDesignation, ChangeDate, ChangedBy)
values (1, 'Software Engineer', 'Senior Software Engineer', '2025-04-01', 'Admin');



-- UC-10: Set employee status to On Leave
update Employees
set EmploymentStatus = 'On Leave'
where EmployeeID = 4;

-- UC-10: View employees by status
select FullName, Designation, EmploymentStatus
from Employees
where EmploymentStatus = 'On Leave';


-- UC-11: View all departments
select * from Departments;

-- UC-12: Create a new department
insert into Departments (DepartmentName) values ('Legal');

-- UC-14: Update department name
update Departments
set DepartmentName = 'IT Department'
where DepartmentID = 3;


-- UC-13: View all designations
select dg.DesignationID, dg.DesignationTitle, dg.BasicSalary, d.DepartmentName
from Designations dg
join Departments d on dg.DepartmentID = d.DepartmentID
order by d.DepartmentName;

-- UC-13: Add new designation
insert into Designations (DesignationTitle, BasicSalary, DepartmentID)
values ('Tech Lead', 130000.00, 3);

-- UC-13: Update basic salary for a designation
update Designations
set BasicSalary = 115000.00
where DesignationTitle = 'Senior Software Engineer';

-- UC-13: Delete a designation that is no longer used
delete from Designations
where DesignationTitle = 'Tech Lead';


-- UC-15 / UC-16: Mark attendance for an employee
insert into Attendance (EmployeeID, AttendanceDate, AttendanceStatus)
values (4, '2025-04-03', 'Present');

-- UC-17: Monthly attendance summary per employee
select e.FullName,
       a.AttendanceStatus,
       count(*) as TotalCount
from Attendance a
join Employees e on a.EmployeeID = e.EmployeeID
where month(a.AttendanceDate) = 4 and year(a.AttendanceDate) = 2025
group by e.FullName, a.AttendanceStatus
order by e.FullName;

-- UC-18: View full attendance history for one employee
select e.FullName, a.AttendanceDate, a.AttendanceStatus
from Attendance a
join Employees e on a.EmployeeID = e.EmployeeID
where a.EmployeeID = 1
order by a.AttendanceDate;

-- UC-19: Calculate actual working days (Present only) per employee per month
select e.FullName,
       count(*) as WorkingDays
from Attendance a
join Employees e on a.EmployeeID = e.EmployeeID
where a.AttendanceStatus = 'Present'
and month(a.AttendanceDate) = 4 and year(a.AttendanceDate) = 2025
group by e.FullName
order by WorkingDays desc;


-- UC-22: Define a new leave type
insert into LeaveTypes (LeaveName, MaxDays) values ('Maternity Leave', 90);

-- UC-24: Employee submits leave request
insert into Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus)
values (1, 2, '2025-05-01', '2025-05-03', 'Pending');

-- UC-21: HR approves a pending leave
update Leaves
set LeaveStatus = 'Approved'
where LeaveID = 3 and LeaveStatus = 'Pending';

-- UC-21: HR rejects a pending leave
update Leaves
set LeaveStatus = 'Rejected'
where LeaveID = 5 and LeaveStatus = 'Pending';

-- UC-20: View all leaves with employee and leave type details
select e.FullName, lt.LeaveName, l.StartDate, l.EndDate,
       datediff(day, l.StartDate, l.EndDate) + 1 as DaysTaken,
       l.LeaveStatus
from Leaves l
join Employees e on l.EmployeeID = e.EmployeeID
join LeaveTypes lt on l.LeaveTypeID = lt.LeaveTypeID
order by l.StartDate;

-- UC-23: Track leave balance - days used vs max allowed per employee per leave type
select e.FullName,
       lt.LeaveName,
       lt.MaxDays,
       sum(datediff(day, l.StartDate, l.EndDate) + 1) as DaysUsed,
       lt.MaxDays - sum(datediff(day, l.StartDate, l.EndDate) + 1) as RemainingDays
from Leaves l
join Employees e on l.EmployeeID = e.EmployeeID
join LeaveTypes lt on l.LeaveTypeID = lt.LeaveTypeID
where l.LeaveStatus = 'Approved'
group by e.FullName, lt.LeaveName, lt.MaxDays
order by e.FullName;



-- UC-28: Define overtime rate for a designation
insert into OvertimeRates (DesignationTitle, HourlyRate)
values ('HR Assistant', 300.00);

-- UC-28: Update overtime rate
update OvertimeRates
set HourlyRate = 520.00
where DesignationTitle = 'Software Engineer';

-- UC-26: Record overtime hours for an employee
insert into Overtime (EmployeeID, OvertimeDate, HoursWorked, HourlyRate)
values (4, '2025-04-03', 2.00, 350.00);

-- UC-27: Calculate total overtime pay per employee for a month
select e.FullName,
       sum(o.HoursWorked) as TotalHours,
       sum(o.HoursWorked * o.HourlyRate) as TotalOvertimePay
from Overtime o
join Employees e on o.EmployeeID = e.EmployeeID
where month(o.OvertimeDate) = 4 and year(o.OvertimeDate) = 2025
group by e.FullName
order by TotalOvertimePay desc;

-- UC-25: View overtime rates for all designations
select dg.DesignationTitle, dg.BasicSalary, ort.HourlyRate
from Designations dg
left join OvertimeRates ort on dg.DesignationTitle = ort.DesignationTitle
order by dg.DepartmentID;



-- UC-30: Record a manual deduction (loan or tax)
insert into Deductions (EmployeeID, DeductionType, Amount, DeductionDate)
values (4, 'Loan', 2000.00, '2025-04-30');

-- UC-31: Auto Late Penalty - insert deductions for employees marked Late this month
insert into Deductions (EmployeeID, DeductionType, Amount, DeductionDate)
select a.EmployeeID,
       'Late Penalty',
       200.00,
       '2025-04-30'
from Attendance a
where a.AttendanceStatus = 'Late'
and month(a.AttendanceDate) = 4
and year(a.AttendanceDate) = 2025
and a.EmployeeID not in (
    select EmployeeID from Deductions
    where DeductionType = 'Late Penalty'
    and month(DeductionDate) = 4
    and year(DeductionDate) = 2025
);

-- UC-32: Generate deduction report per employee for a month
select e.FullName,
       d.DeductionType,
       sum(d.Amount) as TotalAmount
from Deductions d
join Employees e on d.EmployeeID = e.EmployeeID
where month(d.DeductionDate) = 4 and year(d.DeductionDate) = 2025
group by e.FullName, d.DeductionType
order by e.FullName;

-- UC-29: View all deductions for a specific employee
select e.FullName, d.DeductionType, d.Amount, d.DeductionDate
from Deductions d
join Employees e on d.EmployeeID = e.EmployeeID
where d.EmployeeID = 3
order by d.DeductionDate;



-- UC-35: Process Promotion - update designation and log history
update Employees
set Designation = 'Senior Software Engineer'
where EmployeeID = 1;

insert into EmploymentHistory (EmployeeID, OldDesignation, NewDesignation, ChangeDate, ChangedBy)
values (1, 'Software Engineer', 'Senior Software Engineer', '2025-04-01', 'Admin');

-- UC-33 / UC-34: Calculate net salary using formula for each employee
select e.FullName,
       p.BasicSalary,
       p.OvertimePay,
       p.TotalDeductions,
       (p.BasicSalary + p.OvertimePay - p.TotalDeductions) as CalculatedNetSalary
from Payroll p
join Employees e on p.EmployeeID = e.EmployeeID
where p.SalaryMonth = 4 and p.SalaryYear = 2025;

-- UC-36: Process payroll - insert payroll record for an employee
insert into Payroll (EmployeeID, SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, NetSalary)
values (6, 4, 2025, 50000.00, 0.00, 0.00, 50000.00);

-- UC-37: Generate payslip for a specific employee
select e.FullName, e.Designation, d.DepartmentName,
       p.SalaryMonth, p.SalaryYear,
       p.BasicSalary, p.OvertimePay, p.TotalDeductions, p.NetSalary
from Payroll p
join Employees e on p.EmployeeID = e.EmployeeID
join Departments d on e.DepartmentID = d.DepartmentID
where p.EmployeeID = 1 and p.SalaryMonth = 4 and p.SalaryYear = 2025;

-- UC-38: Store and view salary history for one employee (most recent first)
select SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, NetSalary
from Payroll
where EmployeeID = 1
order by SalaryYear desc, SalaryMonth desc;



-- adding features using keywords : like, having, uniom, intersect, exceppt, avg/min/max, joins

-- LIKE: Search employee by partial name
select * from Employees
where FullName like '%Ahmed%';

-- LIKE: Search designation by keyword
select * from Employees
where Designation like '%Manager%';

-- LIKE: Search deduction type
select * from Deductions
where DeductionType like '%Tax%';

-- HAVING: Employees late more than once in April
select e.FullName, count(*) as LateCount
from Attendance a
join Employees e on a.EmployeeID = e.EmployeeID
where a.AttendanceStatus = 'Late'
and month(a.AttendanceDate) = 4
group by e.FullName
having count(*) > 1;

-- HAVING: Departments with more than 1 active employee
select d.DepartmentName, count(*) as TotalActive
from Employees e
join Departments d on e.DepartmentID = d.DepartmentID
where e.EmploymentStatus = 'Active'
group by d.DepartmentName
having count(*) > 1;

-- AVG / MIN / MAX: Salary stats for the month
select avg(NetSalary) as AvgSalary,
       min(NetSalary) as MinSalary,
       max(NetSalary) as MaxSalary,
       sum(NetSalary) as TotalPayroll
from Payroll
where SalaryMonth = 4 and SalaryYear = 2025;

-- UNION: All employee IDs with any attendance or leave record
select EmployeeID from Attendance
union
select EmployeeID from Leaves;

-- UNION: Problem attendance report (Late + Absent combined)
select EmployeeID, AttendanceDate, 'Late' as IssueType
from Attendance
where AttendanceStatus = 'Late'
union
select EmployeeID, AttendanceDate, 'Absent'
from Attendance
where AttendanceStatus = 'Absent'
order by AttendanceDate;

-- INTERSECT: Employees who have both attendance and leave records
select EmployeeID from Attendance
intersect
select EmployeeID from Leaves;

-- EXCEPT: Employees with attendance but no leave taken
select EmployeeID from Attendance
except
select EmployeeID from Leaves;

-- FULL OUTER JOIN: All employees and all deductions (even if no match)
select e.FullName, d.DeductionType, d.Amount
from Employees e
full outer join Deductions d on e.EmployeeID = d.EmployeeID;

-- LEFT JOIN: All employees even if no payroll processed yet
select e.FullName, e.Designation, p.SalaryMonth, p.NetSalary
from Employees e
left join Payroll p on e.EmployeeID = p.EmployeeID;

-- RIGHT JOIN: All payroll records even if employee is deleted
select e.FullName, p.SalaryMonth, p.SalaryYear, p.NetSalary
from Employees e
right join Payroll p on e.EmployeeID = p.EmployeeID;

-- SUBQUERY: Employees earning above average salary
select e.FullName, p.NetSalary
from Payroll p
join Employees e on p.EmployeeID = e.EmployeeID
where p.NetSalary > (select avg(NetSalary) from Payroll)
order by p.NetSalary desc;

-- SUBQUERY: Employees who have overtime but zero deductions
select FullName from Employees
where EmployeeID in (select EmployeeID from Overtime)
and EmployeeID not in (select EmployeeID from Deductions);

-- SUBQUERY: Find employees in IT Department without hardcoding the ID
select FullName, Designation
from Employees
where DepartmentID = (
    select DepartmentID from Departments where DepartmentName = 'IT Department'
);

-- SUBQUERY: Employees who never took any leave
select FullName from Employees
where EmployeeID not in (select EmployeeID from Leaves);



select * from Departments;
select * from Employees;
select * from Attendance;
select * from LeaveTypes;
select * from Leaves;
select * from Overtime;
select * from Deductions;
select * from Payroll;
select * from Users;
select * from Designations;
select * from OvertimeRates;
select * from EmploymentHistory;