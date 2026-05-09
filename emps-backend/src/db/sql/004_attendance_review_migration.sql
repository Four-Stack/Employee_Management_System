-- 004_attendance_review_migration.sql
-- Creates AttendanceReviews table for employee attendance correction requests

IF OBJECT_ID('AttendanceReviews', 'U') IS NULL
BEGIN
  CREATE TABLE AttendanceReviews (
    ReviewID        INT IDENTITY(1,1) PRIMARY KEY,
    EmployeeID      INT NOT NULL,
    AttendanceDate  DATE NOT NULL,
    CurrentStatus   VARCHAR(20) NOT NULL,
    RequestedStatus VARCHAR(20) NOT NULL,
    Reason          VARCHAR(500) NOT NULL,
    ReviewStatus    VARCHAR(20) NOT NULL DEFAULT 'Pending',
    ReviewedBy      VARCHAR(100) NULL,
    ReviewedAt      DATETIME2 NULL,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt       DATETIME2 NULL,
    CONSTRAINT FK_AttendanceReview_Employee FOREIGN KEY (EmployeeID) REFERENCES Employees(EmployeeID),
    CONSTRAINT CHK_ReviewStatus CHECK (ReviewStatus IN ('Pending', 'Approved', 'Rejected')),
    CONSTRAINT CHK_AttReview_ReqStatus CHECK (RequestedStatus IN ('Present', 'Absent', 'Late', 'Leave'))
  );
  PRINT 'Created AttendanceReviews table';
END;
ELSE
  PRINT 'AttendanceReviews table already exists, skipping.';
