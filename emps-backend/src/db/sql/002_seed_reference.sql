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

IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Sick Leave')
  INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Sick Leave', 10);
IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Casual Leave')
  INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Casual Leave', 7);
IF NOT EXISTS (SELECT 1 FROM LeaveTypes WHERE LeaveName = 'Annual Leave')
  INSERT INTO LeaveTypes (LeaveName, MaxDays) VALUES ('Annual Leave', 14);

IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Tax')
  INSERT INTO DeductionTypes (TypeName) VALUES ('Tax');
IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Loan')
  INSERT INTO DeductionTypes (TypeName) VALUES ('Loan');
IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Late Penalty')
  INSERT INTO DeductionTypes (TypeName) VALUES ('Late Penalty');
IF NOT EXISTS (SELECT 1 FROM DeductionTypes WHERE TypeName = 'Insurance')
  INSERT INTO DeductionTypes (TypeName) VALUES ('Insurance');
