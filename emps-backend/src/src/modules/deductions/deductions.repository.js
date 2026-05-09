const { query, sql } = require("../../config/db");
const { getYearMonthRange } = require("../../utils/date");

const create = async (payload, transaction = null) => {
  const result = await query({
    text: `
      INSERT INTO Deductions (
        EmployeeID, DeductionTypeID, Amount, DeductionDate, Note
      )
      OUTPUT INSERTED.DeductionID, INSERTED.EmployeeID, INSERTED.DeductionTypeID,
             INSERTED.Amount, INSERTED.DeductionDate, INSERTED.Note
      VALUES (
        @employeeId, @deductionTypeId, @amount, @deductionDate, @note
      )
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: payload.employeeId },
      { name: "deductionTypeId", type: sql.Int, value: payload.deductionTypeId },
      { name: "amount", type: sql.Decimal(10, 2), value: payload.amount },
      { name: "deductionDate", type: sql.Date, value: payload.deductionDate },
      { name: "note", type: sql.VarChar(500), value: payload.note || null },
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
      INSERT INTO Deductions (EmployeeID, DeductionTypeID, Amount, DeductionDate, Note)
      SELECT a.EmployeeID, @deductionTypeId, @amountPerLate, @deductionDate, 'Auto late penalty'
      FROM Attendance a
      WHERE MONTH(a.AttendanceDate) = @month
        AND YEAR(a.AttendanceDate) = @year
        AND a.AttendanceStatus = 'Late'
        AND NOT EXISTS (
          SELECT 1
          FROM Deductions d
          WHERE d.EmployeeID = a.EmployeeID
            AND d.DeductionTypeID = @deductionTypeId
            AND MONTH(d.DeductionDate) = @month
            AND YEAR(d.DeductionDate) = @year
        )
      GROUP BY a.EmployeeID
    `,
    inputs: [
      { name: "deductionTypeId", type: sql.Int, value: deductionTypeId },
      { name: "amountPerLate", type: sql.Decimal(10, 2), value: amountPerLate },
      { name: "deductionDate", type: sql.Date, value: endDate },
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
    ],
    transaction,
  });
  return result.rowsAffected[0] || 0;
};

const report = async (month, year, employeeId = null) => {
  const result = await query({
    text: `
      SELECT d.DeductionID, d.EmployeeID, e.FullName, dt.TypeName, d.Amount, d.DeductionStatus, d.IsWaived, d.DeductionDate, d.Note
      FROM Deductions d
      INNER JOIN Employees e ON e.EmployeeID = d.EmployeeID
      INNER JOIN DeductionTypes dt ON dt.DeductionTypeID = d.DeductionTypeID
      WHERE MONTH(d.DeductionDate) = @month
        AND YEAR(d.DeductionDate) = @year
        AND (@employeeId IS NULL OR d.EmployeeID = @employeeId)
      ORDER BY e.FullName, d.DeductionDate
    `,
    inputs: [
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
      { name: "employeeId", type: sql.Int, value: employeeId || null },
    ],
  });
  return result.recordset;
};

const updateStatus = async (deductionId, isWaived, status, transaction = null) => {
  const result = await query({
    text: `
      UPDATE Deductions
      SET IsWaived = @isWaived, DeductionStatus = @status, UpdatedAt = SYSUTCDATETIME()
      WHERE DeductionID = @deductionId
      OUTPUT INSERTED.DeductionID, INSERTED.IsWaived, INSERTED.DeductionStatus
    `,
    inputs: [
      { name: "deductionId", type: sql.Int, value: deductionId },
      { name: "isWaived", type: sql.Bit, value: isWaived },
      { name: "status", type: sql.VarChar(20), value: status },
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
