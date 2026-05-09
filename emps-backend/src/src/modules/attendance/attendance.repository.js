const { query, sql } = require("../../config/db");

const findByEmployeeAndDate = async (employeeId, attendanceDate, transaction = null) => {
  const result = await query({
    text: `
      SELECT AttendanceID, EmployeeID, AttendanceDate, AttendanceStatus
      FROM Attendance
      WHERE EmployeeID = @employeeId AND AttendanceDate = @attendanceDate
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "attendanceDate", type: sql.Date, value: attendanceDate },
    ],
    transaction,
  });
  return result.recordset[0] || null;
};

const insert = async (employeeId, attendanceDate, status, transaction = null) => {
  await query({
    text: `
      INSERT INTO Attendance (EmployeeID, AttendanceDate, AttendanceStatus)
      VALUES (@employeeId, @attendanceDate, @status)
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "attendanceDate", type: sql.Date, value: attendanceDate },
      { name: "status", type: sql.VarChar(20), value: status },
    ],
    transaction,
  });
};

const update = async (attendanceId, status, transaction = null) => {
  await query({
    text: `
      UPDATE Attendance
      SET AttendanceStatus = @status,
          UpdatedAt = SYSUTCDATETIME()
      WHERE AttendanceID = @attendanceId
    `,
    inputs: [
      { name: "attendanceId", type: sql.Int, value: attendanceId },
      { name: "status", type: sql.VarChar(20), value: status },
    ],
    transaction,
  });
};

const history = async ({ employeeId, from, to }) => {
  const result = await query({
    text: `
      SELECT a.AttendanceID, a.EmployeeID, e.FullName, a.AttendanceDate, a.AttendanceStatus
      FROM Attendance a
      INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
      WHERE (@employeeId IS NULL OR a.EmployeeID = @employeeId)
        AND (@from IS NULL OR a.AttendanceDate >= @from)
        AND (@to IS NULL OR a.AttendanceDate <= @to)
      ORDER BY a.AttendanceDate DESC, a.EmployeeID
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId || null },
      { name: "from", type: sql.Date, value: from || null },
      { name: "to", type: sql.Date, value: to || null },
    ],
  });
  return result.recordset;
};

const monthlySummary = async (month, year) => {
  const result = await query({
    text: `
      SELECT a.EmployeeID, e.FullName, a.AttendanceStatus, COUNT(1) AS TotalCount
      FROM Attendance a
      INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
      WHERE MONTH(a.AttendanceDate) = @month
        AND YEAR(a.AttendanceDate) = @year
      GROUP BY a.EmployeeID, e.FullName, a.AttendanceStatus
      ORDER BY e.FullName, a.AttendanceStatus
    `,
    inputs: [
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
    ],
  });
  return result.recordset;
};

const workingDaysByEmployee = async (month, year, employeeId = null) => {
  const result = await query({
    text: `
      SELECT a.EmployeeID, e.FullName, COUNT(1) AS WorkingDays
      FROM Attendance a
      INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
      WHERE a.AttendanceStatus = 'Present'
        AND MONTH(a.AttendanceDate) = @month
        AND YEAR(a.AttendanceDate) = @year
        AND (@employeeId IS NULL OR a.EmployeeID = @employeeId)
      GROUP BY a.EmployeeID, e.FullName
      ORDER BY WorkingDays DESC
    `,
    inputs: [
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
      { name: "employeeId", type: sql.Int, value: employeeId || null },
    ],
  });
  return result.recordset;
};

module.exports = {
  findByEmployeeAndDate,
  insert,
  update,
  history,
  monthlySummary,
  workingDaysByEmployee,
};
