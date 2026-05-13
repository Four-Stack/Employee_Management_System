const { query } = require("../../config/db");

const weeklyAttendance = async () => {
  const result = await query({
    text: `
      WITH WeekDays AS (
        SELECT
          CAST(DATEADD(DAY, n, DATEADD(DAY, 2 - DATEPART(WEEKDAY, GETUTCDATE()), CAST(GETUTCDATE() AS DATE))) AS DATE) AS DayDate,
          DATENAME(WEEKDAY, DATEADD(DAY, n, DATEADD(DAY, 2 - DATEPART(WEEKDAY, GETUTCDATE()), CAST(GETUTCDATE() AS DATE)))) AS DayName
        FROM (VALUES (0),(1),(2),(3),(4),(5),(6)) AS T(n)
      )

      SELECT
        wd.DayDate,
        wd.DayName,
        COALESCE(SUM(CASE WHEN a.AttendanceStatus = 'Present' THEN 1 ELSE 0 END), 0) AS Present,
        COALESCE(SUM(CASE WHEN a.AttendanceStatus = 'Absent' THEN 1 ELSE 0 END), 0) AS Absent,
        COALESCE(SUM(CASE WHEN a.AttendanceStatus = 'Late' THEN 1 ELSE 0 END), 0) AS Late

      FROM WeekDays wd

      LEFT JOIN Attendance a
        ON a.AttendanceDate = wd.DayDate

      GROUP BY wd.DayDate, wd.DayName

      ORDER BY wd.DayDate
    `,
    inputs: [],
  });

  return result.recordset;
};

const departmentAttendance = async () => {
  const result = await query({
    text: `
      SELECT
        dept.DepartmentName,
        COUNT(a.AttendanceID) AS PresentCount

      FROM Attendance a

      JOIN Employees e
        ON e.EmployeeID = a.EmployeeID

      JOIN Designations d
        ON d.DesignationID = e.DesignationID

      JOIN Departments dept
        ON dept.DepartmentID = d.DepartmentID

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

const latestLeaveRequests = async () => {
  const result = await query({
    text: `
      SELECT TOP 10
          l.LeaveID,
          e.FullName AS EmployeeName,
          lt.LeaveName AS LeaveType,
          l.StartDate,
          l.EndDate,
          l.LeaveStatus,
          l.CreatedAt,
          DATEDIFF(DAY, l.StartDate, l.EndDate) + 1 AS TotalDays

      FROM Leaves l

      JOIN Employees e
          ON e.EmployeeID = l.EmployeeID

      JOIN LeaveTypes lt
          ON lt.LeaveTypeID = l.LeaveTypeID

      ORDER BY l.CreatedAt DESC
    `,
    inputs: [],
  });

  return result.recordset;
};

const summaryStats = async () => {
  const result = await query({
    text: `
      SELECT
          (SELECT COUNT(*) 
           FROM Employees 
           WHERE IsDeleted = 0 
           AND EmploymentStatus = 'Active') AS TotalEmployees,

          (SELECT COUNT(*) 
           FROM Attendance 
           WHERE AttendanceDate = CAST(GETUTCDATE() AS DATE)
           AND AttendanceStatus = 'Present') AS PresentToday,

          (SELECT COUNT(*) 
           FROM Leaves 
           WHERE LeaveStatus = 'Approved'
           AND CAST(GETUTCDATE() AS DATE) BETWEEN StartDate AND EndDate) AS OnLeaveToday,

          (SELECT COUNT(*) 
           FROM Leaves 
           WHERE LeaveStatus = 'Pending') AS PendingLeaves,

          (SELECT COUNT(*) 
           FROM Departments 
           WHERE IsActive = 1) AS TotalDepartments
    `,
    inputs: [],
  });

  return result.recordset[0];
};

const recentActivity = async () => {
  const result = await query({
    text: `
      SELECT TOP 10
          Type,
          Title,
          Description,
          ActivityDate,
          Tone

      FROM (

          SELECT
              'leave' AS Type,
              e.FullName + ' requested leave' AS Title,
              l.LeaveStatus AS Description,
              l.CreatedAt AS ActivityDate,
              'warning' AS Tone

          FROM Leaves l

          JOIN Employees e
              ON e.EmployeeID = l.EmployeeID

          UNION ALL

          SELECT
              'employee' AS Type,
              e.FullName + ' joined company' AS Title,
              'New employee added' AS Description,
              e.CreatedAt AS ActivityDate,
              'info' AS Tone

          FROM Employees e

          UNION ALL

          SELECT
              'deduction' AS Type,
              e.FullName + ' deduction added' AS Title,
              'PKR ' + CAST(d.Amount AS VARCHAR) AS Description,
              d.CreatedAt AS ActivityDate,
              'danger' AS Tone

          FROM Deductions d

          JOIN Employees e
              ON e.EmployeeID = d.EmployeeID

          UNION ALL

          SELECT
              'overtime' AS Type,
              e.FullName + ' overtime recorded' AS Title,
              CAST(o.HoursWorked AS VARCHAR) + ' hours' AS Description,
              o.CreatedAt AS ActivityDate,
              'success' AS Tone

          FROM Overtime o

          JOIN Employees e
              ON e.EmployeeID = o.EmployeeID

      ) Activities

      WHERE ActivityDate IS NOT NULL

      ORDER BY ActivityDate DESC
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