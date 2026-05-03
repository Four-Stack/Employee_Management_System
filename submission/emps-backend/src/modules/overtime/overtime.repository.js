const { query, sql } = require("../../config/db");

const findDesignationByTitle = async (designationTitle) => {
  const result = await query({
    text: `
      SELECT DesignationID, DesignationTitle
      FROM Designations
      WHERE DesignationTitle = @designationTitle
    `,
    inputs: [
      { name: "designationTitle", type: sql.VarChar(100), value: designationTitle },
    ],
  });
  return result.recordset[0] || null;
};

const listRates = async () => {
  const result = await query({
    text: `
      SELECT r.RateID, r.DesignationID, d.DesignationTitle, r.HourlyRate, r.OvertimeMultiplier
      FROM OvertimeRates r
      INNER JOIN Designations d ON d.DesignationID = r.DesignationID
      ORDER BY d.DesignationTitle
    `,
  });
  return result.recordset;
};

const findRateByDesignation = async (designationTitle) => {
  const result = await query({
    text: `
      SELECT r.RateID, r.DesignationID, d.DesignationTitle, r.HourlyRate, r.OvertimeMultiplier
      FROM OvertimeRates r
      INNER JOIN Designations d ON d.DesignationID = r.DesignationID
      WHERE d.DesignationTitle = @designationTitle
    `,
    inputs: [
      { name: "designationTitle", type: sql.VarChar(100), value: designationTitle },
    ],
  });
  return result.recordset[0] || null;
};

const upsertRate = async ({ designationTitle, hourlyRate, overtimeMultiplier }) => {
  const designation = await findDesignationByTitle(designationTitle);
  if (!designation) {
    return null;
  }

  const result = await query({
    text: `
      MERGE OvertimeRates AS target
      USING (SELECT @designationId AS DesignationID) AS source
      ON target.DesignationID = source.DesignationID
      WHEN MATCHED THEN
        UPDATE SET HourlyRate = @hourlyRate,
                   OvertimeMultiplier = COALESCE(@overtimeMultiplier, target.OvertimeMultiplier),
                   UpdatedAt = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (DesignationID, HourlyRate, OvertimeMultiplier)
        VALUES (@designationId, @hourlyRate, COALESCE(@overtimeMultiplier, 1))
      OUTPUT inserted.RateID, inserted.DesignationID, inserted.HourlyRate, inserted.OvertimeMultiplier;
    `,
    inputs: [
      { name: "designationId", type: sql.Int, value: designation.DesignationID },
      { name: "hourlyRate", type: sql.Decimal(10, 2), value: hourlyRate },
      {
        name: "overtimeMultiplier",
        type: sql.Decimal(5, 2),
        value:
          typeof overtimeMultiplier === "number" ? overtimeMultiplier : null,
      },
    ],
  });
  const upserted = result.recordset[0];
  if (!upserted) {
    return null;
  }
  return findRateByDesignation(designationTitle);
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
      SELECT e.EmployeeID, e.FullName, d.DesignationTitle AS Designation, e.IsDeleted
      FROM Employees e
      INNER JOIN Designations d ON d.DesignationID = e.DesignationID
      WHERE e.EmployeeID = @employeeId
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
  findDesignationByTitle,
  upsertRate,
  findRecordByEmployeeAndDate,
  insertRecord,
  findEmployeeById,
  summary,
};
