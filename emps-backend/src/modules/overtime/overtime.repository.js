const { query, sql } = require("../../config/db");

const listRates = async () => {
  const result = await query({
    text: `
      SELECT RateID, DesignationTitle, HourlyRate, OvertimeMultiplier
      FROM OvertimeRates
      ORDER BY DesignationTitle
    `,
  });
  return result.recordset;
};

const findRateByDesignation = async (designationTitle) => {
  const result = await query({
    text: `
      SELECT RateID, DesignationTitle, HourlyRate, OvertimeMultiplier
      FROM OvertimeRates
      WHERE DesignationTitle = @designationTitle
    `,
    inputs: [
      { name: "designationTitle", type: sql.VarChar(100), value: designationTitle },
    ],
  });
  return result.recordset[0] || null;
};

const upsertRate = async ({ designationTitle, hourlyRate, overtimeMultiplier }) => {
  const result = await query({
    text: `
      MERGE OvertimeRates AS target
      USING (SELECT @designationTitle AS DesignationTitle) AS source
      ON target.DesignationTitle = source.DesignationTitle
      WHEN MATCHED THEN
        UPDATE SET HourlyRate = @hourlyRate,
                   OvertimeMultiplier = COALESCE(@overtimeMultiplier, target.OvertimeMultiplier),
                   UpdatedAt = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (DesignationTitle, HourlyRate, OvertimeMultiplier)
        VALUES (@designationTitle, @hourlyRate, COALESCE(@overtimeMultiplier, 1))
      OUTPUT inserted.RateID, inserted.DesignationTitle, inserted.HourlyRate, inserted.OvertimeMultiplier;
    `,
    inputs: [
      { name: "designationTitle", type: sql.VarChar(100), value: designationTitle },
      { name: "hourlyRate", type: sql.Decimal(10, 2), value: hourlyRate },
      {
        name: "overtimeMultiplier",
        type: sql.Decimal(5, 2),
        value:
          typeof overtimeMultiplier === "number" ? overtimeMultiplier : null,
      },
    ],
  });
  return result.recordset[0];
};

const findRecordByEmployeeAndDate = async (employeeId, overtimeDate) => {
  const result = await query({
    text: `
      SELECT OvertimeID, EmployeeID, OvertimeDate, HoursWorked, HourlyRate
      FROM Overtime
      WHERE EmployeeID = @employeeId
        AND OvertimeDate = @overtimeDate
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "overtimeDate", type: sql.Date, value: overtimeDate },
    ],
  });
  return result.recordset[0] || null;
};

const insertRecord = async ({ employeeId, overtimeDate, hoursWorked, hourlyRate }) => {
  const result = await query({
    text: `
      INSERT INTO Overtime (EmployeeID, OvertimeDate, HoursWorked, HourlyRate)
      OUTPUT INSERTED.OvertimeID, INSERTED.EmployeeID, INSERTED.OvertimeDate, INSERTED.HoursWorked, INSERTED.HourlyRate
      VALUES (@employeeId, @overtimeDate, @hoursWorked, @hourlyRate)
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "overtimeDate", type: sql.Date, value: overtimeDate },
      { name: "hoursWorked", type: sql.Decimal(5, 2), value: hoursWorked },
      { name: "hourlyRate", type: sql.Decimal(10, 2), value: hourlyRate },
    ],
  });
  return result.recordset[0];
};

const findEmployeeById = async (employeeId) => {
  const result = await query({
    text: `
      SELECT EmployeeID, FullName, Designation, IsDeleted
      FROM Employees
      WHERE EmployeeID = @employeeId
    `,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
  });
  return result.recordset[0] || null;
};

const summary = async (month, year, employeeId = null) => {
  const result = await query({
    text: `
      SELECT o.EmployeeID, e.FullName,
             SUM(o.HoursWorked) AS TotalHours,
             SUM(o.HoursWorked * o.HourlyRate) AS TotalOvertimePay
      FROM Overtime o
      INNER JOIN Employees e ON e.EmployeeID = o.EmployeeID
      WHERE MONTH(o.OvertimeDate) = @month
        AND YEAR(o.OvertimeDate) = @year
        AND (@employeeId IS NULL OR o.EmployeeID = @employeeId)
      GROUP BY o.EmployeeID, e.FullName
      ORDER BY TotalOvertimePay DESC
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
  listRates,
  findRateByDesignation,
  upsertRate,
  findRecordByEmployeeAndDate,
  insertRecord,
  findEmployeeById,
  summary,
};
