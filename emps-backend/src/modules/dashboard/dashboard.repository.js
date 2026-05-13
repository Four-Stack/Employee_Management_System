const { query, sql } = require("../../config/db");

/**
 * Weekly attendance counts (Mon–Sun of the current week).
 * Returns one row per day with Present / Absent / Late counts.
 */
const weeklyAttendance = async () => {
  const result = await query({
    text: `
      WITH WeekDays AS (
        SELECT CAST(DATEADD(DAY, n, DATEADD(DAY, 2 - DATEPART(WEEKDAY, GETUTCDATE()), CAST(GETUTCDATE() AS DATE))) AS DATE) AS DayDate,
               DATENAME(WEEKDAY, DATEADD(DAY, n, DATEADD(DAY, 2 - DATEPART(WEEKDAY, GETUTCDATE()), CAST(GETUTCDATE() AS DATE)))) AS DayName
        FROM (VALUES (0),(1),(2),(3),(4),(5),(6)) AS T(n)
      )
      SELECT
        wd.DayDate,
        wd.DayName,
        COALESCE(SUM(CASE WHEN a.AttendanceStatus = 'Present' THEN 1 ELSE 0 END), 0) AS Present,
        COALESCE(SUM(CASE WHEN a.AttendanceStatus = 'Absent'  THEN 1 ELSE 0 END), 0) AS Absent,
        COALESCE(SUM(CASE WHEN a.AttendanceStatus = 'Late'    THEN 1 ELSE 0 END), 0) AS Late
      FROM WeekDays wd
      LEFT JOIN Attendance a ON a.AttendanceDate = wd.DayDate
      GROUP BY wd.DayDate, wd.DayName
      ORDER BY wd.DayDate
    `,
    inputs: [],
  });
  return result.recordset;
};

/**
 * Attendance by department this week (for the pie chart).
 * Counts only Present records so the slice = active attendance share.
 */
const departmentAttendance = async () => {
  const result = await query({
    text: `
      SELECT
        dept.DepartmentName,
        COUNT(a.AttendanceID) AS PresentCount
      FROM Attendance a
      INNER JOIN Employees  e    ON e.EmployeeID      = a.EmployeeID
      INNER JOIN Designations d  ON d.DesignationID   = e.DesignationID
      INNER JOIN Departments dept ON dept.DepartmentID = d.DepartmentID
      WHERE a.AttendanceStatus = 'Present'
        AND a.AttendanceDate >= DATEADD(DAY, 2 - DATEPART(WEEKDAY, GETUTCDATE()), CAST(GETUTCDATE() AS DATE))
        AND a.AttendanceDate <= DATEADD(DAY, 8 - DATEPART(WEEKDAY, GETUTCDATE()), CAST(GETUTCDATE() AS DATE))
      GROUP BY dept.DepartmentName
      ORDER BY PresentCount DESC
    `,
    inputs: [],
  });
  return result.recordset;
};

/**
 * Latest 10 leave requests ordered by submission time.
 * Includes employee name, leave type, dates, and status.
 */
const latestLeaveRequests = async () => {
  const result = await query({
    text: `
      SELECT TOP 10
        l.LeaveID,
        e.FullName        AS EmployeeName,
        lt.LeaveName      AS LeaveType,
        l.StartDate,
        l.EndDate,
        l.LeaveStatus,
        l.CreatedAt,
        DATEDIFF(DAY, l.StartDate, l.EndDate) + 1 AS TotalDays
      FROM Leaves l
      INNER JOIN Employees  e  ON e.EmployeeID   = l.EmployeeID
      INNER JOIN LeaveTypes lt ON lt.LeaveTypeID = l.LeaveTypeID
      ORDER BY l.CreatedAt DESC
    `,
    inputs: [],
  });
  return result.recordset;
};

/**
 * Summary KPI cards:
 *  - Total active employees
 *  - Present today
 *  - On leave today (approved leaves covering today)
 *  - Pending leave requests
 */
const summaryStats = async () => {
  const result = await query({
    text: `
      SELECT
        (SELECT COUNT(1) FROM Employees WHERE IsDeleted = 0 AND EmploymentStatus = 'Active')
          AS TotalEmployees,

        (SELECT COUNT(1) FROM Attendance
          WHERE AttendanceDate = CAST(GETUTCDATE() AS DATE)
            AND AttendanceStatus = 'Present')
          AS PresentToday,

        (SELECT COUNT(DISTINCT EmployeeID) FROM Leaves
          WHERE LeaveStatus = 'Approved'
            AND CAST(GETUTCDATE() AS DATE) BETWEEN StartDate AND EndDate)
          AS OnLeaveToday,

        (SELECT COUNT(1) FROM Leaves WHERE LeaveStatus = 'Pending')
          AS PendingLeaves,

        (SELECT COUNT(1) FROM Departments WHERE IsActive = 1)
          AS TotalDepartments
    `,
    inputs: [],
  });
  return result.recordset[0];
};
const recentActivity = async () => {
  const result = await query({
    text: `
      SELECT TOP 10 *
      FROM (
        SELECT
          'leave' AS Type,
          e.FullName + ' requested ' + lt.LeaveName AS Title,
          'Leave request is ' + l.LeaveStatus AS Description,
          l.CreatedAt AS ActivityDate,
          CASE
            WHEN l.LeaveStatus = 'Approved' THEN 'success'
            WHEN l.LeaveStatus = 'Rejected' THEN 'danger'
            ELSE 'warning'
          END AS Tone
        FROM Leaves l
        INNER JOIN Employees e ON e.EmployeeID = l.EmployeeID
        INNER JOIN LeaveTypes lt ON lt.LeaveTypeID = l.LeaveTypeID

        UNION ALL

        SELECT
          'employee' AS Type,
          e.FullName + ' joined the company' AS Title,
          'New employee added' AS Description,
          e.CreatedAt AS ActivityDate,
          'info' AS Tone
        FROM Employees e
        WHERE e.CreatedAt IS NOT NULL

        UNION ALL

        SELECT
          'deduction' AS Type,
          e.FullName + ' received a deduction' AS Title,
          dt.TypeName + ' deduction of PKR ' + CAST(d.Amount AS VARCHAR(20)) AS Description,
          d.CreatedAt AS ActivityDate,
          CASE
            WHEN d.DeductionStatus = 'Applied' THEN 'danger'
            WHEN d.DeductionStatus = 'Waived' THEN 'muted'
            ELSE 'warning'
          END AS Tone
        FROM Deductions d
        INNER JOIN Employees e ON e.EmployeeID = d.EmployeeID
        INNER JOIN DeductionTypes dt ON dt.DeductionTypeID = d.DeductionTypeID
        WHERE d.CreatedAt IS NOT NULL

        UNION ALL

        SELECT
          'overtime' AS Type,
          e.FullName + ' worked overtime' AS Title,
          CAST(o.HoursWorked AS VARCHAR(20)) + ' hour(s) overtime recorded' AS Description,
          o.CreatedAt AS ActivityDate,
          'success' AS Tone
        FROM Overtime o
        INNER JOIN Employees e ON e.EmployeeID = o.EmployeeID
        WHERE o.CreatedAt IS NOT NULL
      ) x
      WHERE x.ActivityDate IS NOT NULL
      ORDER BY x.ActivityDate DESC
    `,
    inputs: [],
  });

  return result.recordset;
};
module.exports = {
  weeklyAttendance,
  departmentAttendance,
  latestLeaveRequests,
  summaryStats,
  recentActivity,
};
