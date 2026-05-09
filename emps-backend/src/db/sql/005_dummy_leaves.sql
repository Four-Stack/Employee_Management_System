-- 005_dummy_leaves.sql
-- Inserts dummy leave records for testing.
-- Assumes at least 2 employees and 3 leave types exist.
-- Run 003_leaves_reason_migration.sql first (adds Reason column).
-- Safe to run multiple times (only inserts if Leaves table is empty).

IF NOT EXISTS (SELECT 1 FROM Leaves)
BEGIN

  -- ── Approved leaves ───────────────────────────────────────────────────────
  INSERT INTO Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus, Reason)
  SELECT e.EmployeeID, lt.LeaveTypeID, '2025-01-06', '2025-01-08', 'Approved', 'Family event'
  FROM   (SELECT TOP 1 EmployeeID FROM Employees WHERE ISNULL(IsDeleted,0)=0 ORDER BY EmployeeID) e
  CROSS JOIN (SELECT TOP 1 LeaveTypeID FROM LeaveTypes ORDER BY LeaveTypeID) lt;

  INSERT INTO Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus, Reason)
  SELECT e.EmployeeID, lt.LeaveTypeID, '2025-02-10', '2025-02-12', 'Approved', 'Medical appointment'
  FROM   (SELECT TOP 1 EmployeeID FROM Employees WHERE ISNULL(IsDeleted,0)=0 ORDER BY EmployeeID DESC) e
  CROSS JOIN (SELECT TOP 1 LeaveTypeID FROM LeaveTypes ORDER BY LeaveTypeID) lt;

  -- ── Pending leaves ────────────────────────────────────────────────────────
  INSERT INTO Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus, Reason)
  SELECT e.EmployeeID, lt.LeaveTypeID, '2025-05-19', '2025-05-20', 'Pending', 'Personal work'
  FROM   (SELECT TOP 1 EmployeeID FROM Employees WHERE ISNULL(IsDeleted,0)=0 ORDER BY EmployeeID) e
  CROSS JOIN (SELECT TOP 1 LeaveTypeID FROM LeaveTypes WHERE LeaveTypeID NOT IN (SELECT TOP 1 LeaveTypeID FROM LeaveTypes ORDER BY LeaveTypeID) ORDER BY LeaveTypeID) lt;

  INSERT INTO Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus, Reason)
  SELECT e.EmployeeID, lt.LeaveTypeID, '2025-05-26', '2025-05-28', 'Pending', 'Travelling'
  FROM   (SELECT TOP 1 EmployeeID FROM Employees WHERE ISNULL(IsDeleted,0)=0 ORDER BY EmployeeID DESC) e
  CROSS JOIN (SELECT TOP 1 LeaveTypeID FROM LeaveTypes ORDER BY LeaveTypeID) lt;

  -- ── Rejected leave ────────────────────────────────────────────────────────
  INSERT INTO Leaves (EmployeeID, LeaveTypeID, StartDate, EndDate, LeaveStatus, Reason)
  SELECT e.EmployeeID, lt.LeaveTypeID, '2025-03-03', '2025-03-03', 'Rejected', 'Short notice'
  FROM   (SELECT TOP 1 EmployeeID FROM Employees WHERE ISNULL(IsDeleted,0)=0 ORDER BY EmployeeID) e
  CROSS JOIN (SELECT TOP 1 LeaveTypeID FROM LeaveTypes ORDER BY LeaveTypeID DESC) lt;

  PRINT 'Inserted 5 dummy leave records.';
END
ELSE
  PRINT 'Leaves table already has data, skipping dummy insert.';
