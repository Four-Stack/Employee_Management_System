const { query, sql } = require("../../config/db");
const { getYearMonthRange } = require("../../utils/date");

const create = async (payload, transaction = null) => {
  // FIX: OUTPUT INSERTED.* inside INSERT throws in mssql driver.
  // Use plain INSERT then a follow-up SELECT TOP 1 instead.
  await query({
    text: `
      INSERT INTO Deductions (
        EmployeeID, DeductionTypeID, Amount, DeductionDate, Note, IsRecurring, DeductionStatus
      )
      VALUES (
        @employeeId, @deductionTypeId, @amount, @deductionDate, @note, @isRecurring, 'Pending'
      )
    `,
    inputs: [
      { name: "employeeId",      type: sql.Int,           value: payload.employeeId },
      { name: "deductionTypeId", type: sql.Int,           value: payload.deductionTypeId },
      { name: "amount",          type: sql.Decimal(10, 2), value: payload.amount },
      { name: "deductionDate",   type: sql.Date,           value: payload.deductionDate },
      { name: "note",            type: sql.VarChar(500),   value: payload.note || null },
      { name: "isRecurring",     type: sql.Bit,            value: payload.isRecurring ? 1 : 0 },
    ],
    transaction,
  });

  // Return the inserted row including joined employee/type names
  const result = await query({
    text: `
      SELECT TOP 1
        d.DeductionID, d.EmployeeID, e.FullName,
        d.DeductionTypeID, dt.TypeName,
        d.Amount, d.DeductionDate, d.Note,
        ISNULL(d.IsRecurring, 0)             AS IsRecurring,
        ISNULL(d.DeductionStatus, 'Pending') AS Status,
        ISNULL(d.IsWaived, 0)               AS IsWaived,
        d.CreatedAt
      FROM Deductions d
      INNER JOIN Employees      e  ON e.EmployeeID       = d.EmployeeID
      INNER JOIN DeductionTypes dt ON dt.DeductionTypeID = d.DeductionTypeID
      WHERE d.EmployeeID      = @employeeId
        AND d.DeductionTypeID = @deductionTypeId
        AND d.DeductionDate   = @deductionDate
      ORDER BY d.DeductionID DESC
    `,
    inputs: [
      { name: "employeeId",      type: sql.Int,  value: payload.employeeId },
      { name: "deductionTypeId", type: sql.Int,  value: payload.deductionTypeId },
      { name: "deductionDate",   type: sql.Date, value: payload.deductionDate },
    ],
    transaction,
  });

  return result.recordset[0];
};

const findDeductionTypeByName = async (typeName) => {
  const result = await query({
    text: `
      SELECT DeductionTypeID, TypeName, IsActive
      FROM DeductionTypes
      WHERE TypeName = @typeName
    `,
    inputs: [{ name: "typeName", type: sql.VarChar(50), value: typeName }],
  });
  return result.recordset[0] || null;
};

const findDeductionTypeById = async (deductionTypeId) => {
  const result = await query({
    text: `
      SELECT DeductionTypeID, TypeName, IsActive
      FROM DeductionTypes
      WHERE DeductionTypeID = @deductionTypeId
    `,
    inputs: [
      { name: "deductionTypeId", type: sql.Int, value: deductionTypeId },
    ],
  });
  return result.recordset[0] || null;
};

const insertLatePenalties = async (
  deductionTypeId,
  month,
  year,
  amountPerLate,
  transaction = null
) => {
  const { endDate } = getYearMonthRange(year, month);
  const result = await query({
    text: `
      INSERT INTO Deductions (EmployeeID, DeductionTypeID, Amount, DeductionDate, Note, DeductionStatus)
      SELECT a.EmployeeID, @deductionTypeId, @amountPerLate, @deductionDate, 'Auto late penalty', 'Pending'
      FROM Attendance a
      WHERE MONTH(a.AttendanceDate) = @month
        AND YEAR(a.AttendanceDate)  = @year
        AND a.AttendanceStatus      = 'Late'
        AND NOT EXISTS (
          SELECT 1 FROM Deductions d
          WHERE d.EmployeeID      = a.EmployeeID
            AND d.DeductionTypeID = @deductionTypeId
            AND MONTH(d.DeductionDate) = @month
            AND YEAR(d.DeductionDate)  = @year
        )
      GROUP BY a.EmployeeID
    `,
    inputs: [
      { name: "deductionTypeId", type: sql.Int,           value: deductionTypeId },
      { name: "amountPerLate",   type: sql.Decimal(10, 2), value: amountPerLate },
      { name: "deductionDate",   type: sql.Date,           value: endDate },
      { name: "month",           type: sql.Int,            value: month },
      { name: "year",            type: sql.Int,            value: year },
    ],
    transaction,
  });
  return result.rowsAffected[0] || 0;
};

const report = async (month, year, employeeId = null) => {
  const result = await query({
    text: `
      SELECT
        d.DeductionID, d.EmployeeID, e.FullName,
        dt.TypeName, d.Amount,
        ISNULL(d.DeductionStatus, 'Pending') AS DeductionStatus,
        ISNULL(d.IsWaived, 0) AS IsWaived,
        d.DeductionDate, d.Note
      FROM Deductions d
      INNER JOIN Employees      e  ON e.EmployeeID       = d.EmployeeID
      INNER JOIN DeductionTypes dt ON dt.DeductionTypeID = d.DeductionTypeID
      WHERE MONTH(d.DeductionDate) = @month
        AND YEAR(d.DeductionDate)  = @year
        AND (@employeeId IS NULL OR d.EmployeeID = @employeeId)
      ORDER BY e.FullName, d.DeductionDate
    `,
    inputs: [
      { name: "month",      type: sql.Int, value: month },
      { name: "year",       type: sql.Int, value: year },
      { name: "employeeId", type: sql.Int, value: employeeId || null },
    ],
  });
  return result.recordset;
};

const updateStatus = async (deductionId, isWaived, status, transaction = null) => {
  // FIX: OUTPUT INSERTED.* after WHERE in UPDATE throws "Incorrect syntax near OUTPUT"
  // in the mssql driver. Use plain UPDATE + follow-up SELECT instead.
  await query({
    text: `
      UPDATE Deductions
      SET IsWaived        = @isWaived,
          DeductionStatus = @status,
          UpdatedAt       = SYSUTCDATETIME()
      WHERE DeductionID = @deductionId
    `,
    inputs: [
      { name: "deductionId", type: sql.Int,         value: deductionId },
      { name: "isWaived",    type: sql.Bit,         value: isWaived },
      { name: "status",      type: sql.VarChar(20), value: status },
    ],
    transaction,
  });

  const result = await query({
    text: `
      SELECT DeductionID, IsWaived, DeductionStatus
      FROM Deductions
      WHERE DeductionID = @deductionId
    `,
    inputs: [
      { name: "deductionId", type: sql.Int, value: deductionId },
    ],
    transaction,
  });

  return result.recordset[0] || null;
};

module.exports = {
  create,
  findDeductionTypeById,
  findDeductionTypeByName,
  insertLatePenalties,
  report,
  updateStatus,
};
