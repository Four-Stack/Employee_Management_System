const crypto = require("crypto");
const { query, sql } = require("../../config/db");

const listPayrollEligibleEmployees = async (employeeId = null) => {
  const result = await query({
    text: `
      SELECT e.EmployeeID, e.FullName, d.DesignationTitle AS Designation, e.EmploymentStatus,
             d.BasicSalary
      FROM Employees e
      INNER JOIN Designations d ON d.DesignationID = e.DesignationID
      WHERE e.IsDeleted = 0
        AND e.EmploymentStatus IN ('Active', 'On Leave')
        AND (@employeeId IS NULL OR e.EmployeeID = @employeeId)
      ORDER BY e.EmployeeID
    `,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId || null }],
  });
  return result.recordset;
};

const getPeriodOvertime = async (employeeId, month, year) => {
  const result = await query({
    text: `
      SELECT COALESCE(SUM(HoursWorked * HourlyRate), 0) AS OvertimePay
      FROM Overtime
      WHERE EmployeeID = @employeeId
        AND MONTH(OvertimeDate) = @month
        AND YEAR(OvertimeDate) = @year
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
    ],
  });
  return Number(result.recordset[0].OvertimePay || 0);
};

const getPeriodDeductions = async (employeeId, month, year) => {
  const result = await query({
    text: `
      SELECT COALESCE(SUM(Amount), 0) AS TotalDeductions
      FROM Deductions
      WHERE EmployeeID = @employeeId
        AND MONTH(DeductionDate) = @month
        AND YEAR(DeductionDate) = @year
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
    ],
  });
  return Number(result.recordset[0].TotalDeductions || 0);
};

const upsertPayrollRecord = async (
  {
    employeeId,
    month,
    year,
    basicSalary,
    overtimePay,
    totalDeductions,
    bankAccountId = null,
  },
  transaction = null
) => {
  const result = await query({
    text: `
      MERGE Payroll AS target
      USING (SELECT @employeeId AS EmployeeID, @month AS SalaryMonth, @year AS SalaryYear) source
      ON target.EmployeeID = source.EmployeeID
        AND target.SalaryMonth = source.SalaryMonth
        AND target.SalaryYear = source.SalaryYear
      WHEN MATCHED THEN
        UPDATE SET BasicSalary = @basicSalary,
                   OvertimePay = @overtimePay,
                   TotalDeductions = @totalDeductions,
                   BankAccountID = @bankAccountId,
                   UpdatedAt = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (EmployeeID, SalaryMonth, SalaryYear, BasicSalary, OvertimePay, TotalDeductions, BankAccountID)
        VALUES (@employeeId, @month, @year, @basicSalary, @overtimePay, @totalDeductions, @bankAccountId)
      OUTPUT inserted.PayrollID, inserted.EmployeeID, inserted.SalaryMonth, inserted.SalaryYear,
             inserted.BasicSalary, inserted.OvertimePay, inserted.TotalDeductions, inserted.NetSalary, inserted.BankAccountID;
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
      { name: "basicSalary", type: sql.Decimal(10, 2), value: basicSalary },
      { name: "overtimePay", type: sql.Decimal(10, 2), value: overtimePay },
      {
        name: "totalDeductions",
        type: sql.Decimal(10, 2),
        value: totalDeductions,
      },
      {
        name: "bankAccountId",
        type: sql.Int,
        value: bankAccountId,
      },
    ],
    transaction,
  });
  return result.recordset[0];
};

const getPendingDeductions = async (month, year) => {
  const result = await query({
    text: `
      SELECT COUNT(*) AS PendingCount
      FROM Deductions
      WHERE DeductionStatus = 'Pending'
        AND MONTH(DeductionDate) = @month
        AND YEAR(DeductionDate) = @year
    `,
    inputs: [
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
    ],
  });
  return result.recordset[0].PendingCount || 0;
};

const deductFromBankAccount = async (bankAccountId, amount, transaction = null) => {
  const result = await query({
    text: `
      UPDATE CompanyBankAccounts
      SET Balance = Balance - @amount, UpdatedAt = SYSUTCDATETIME()
      WHERE BankAccountID = @bankAccountId AND Balance >= @amount
      OUTPUT INSERTED.BankAccountID, INSERTED.Balance
    `,
    inputs: [
      { name: "bankAccountId", type: sql.Int, value: bankAccountId },
      { name: "amount", type: sql.Decimal(12, 2), value: amount },
    ],
    transaction,
  });
  return result.recordset[0] || null;
};

const createFundRequest = async (requestedBy, amount, reason, transaction = null) => {
  const result = await query({
    text: `
      INSERT INTO FundRequests (RequestedBy, Amount, Reason)
      OUTPUT INSERTED.FundRequestID, INSERTED.RequestedBy, INSERTED.Amount, INSERTED.Reason, INSERTED.Status
      VALUES (@requestedBy, @amount, @reason)
    `,
    inputs: [
      { name: "requestedBy", type: sql.Int, value: requestedBy },
      { name: "amount", type: sql.Decimal(12, 2), value: amount },
      { name: "reason", type: sql.VarChar(500), value: reason },
    ],
    transaction,
  });
  return result.recordset[0];
};

const findPayrollRun = async (month, year) => {
  const result = await query({
    text: `
      SELECT PayrollRunID, SalaryMonth, SalaryYear, RunStatus, LockedAt, ArchivedAt
      FROM PayrollRuns
      WHERE SalaryMonth = @month
        AND SalaryYear = @year
    `,
    inputs: [
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
    ],
  });
  return result.recordset[0] || null;
};

const upsertPayrollRun = async (month, year, status, transaction = null) => {
  const result = await query({
    text: `
      MERGE PayrollRuns AS target
      USING (SELECT @month AS SalaryMonth, @year AS SalaryYear) source
      ON target.SalaryMonth = source.SalaryMonth
        AND target.SalaryYear = source.SalaryYear
      WHEN MATCHED THEN
        UPDATE SET RunStatus = @status,
                   LockedAt = CASE WHEN @status = 'Processed' THEN SYSUTCDATETIME() ELSE target.LockedAt END,
                   ArchivedAt = CASE WHEN @status = 'Archived' THEN SYSUTCDATETIME() ELSE target.ArchivedAt END,
                   UpdatedAt = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (SalaryMonth, SalaryYear, RunStatus, LockedAt, ArchivedAt)
        VALUES (
          @month, @year, @status,
          CASE WHEN @status = 'Processed' THEN SYSUTCDATETIME() ELSE NULL END,
          CASE WHEN @status = 'Archived' THEN SYSUTCDATETIME() ELSE NULL END
        )
      OUTPUT inserted.PayrollRunID, inserted.SalaryMonth, inserted.SalaryYear,
             inserted.RunStatus, inserted.LockedAt, inserted.ArchivedAt;
    `,
    inputs: [
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
      { name: "status", type: sql.VarChar(20), value: status },
    ],
    transaction,
  });
  return result.recordset[0];
};

const upsertPayslip = async (
  { employeeId, month, year, payrollId, netSalary, generatedBy },
  transaction = null
) => {
  const sourceHash = crypto
    .createHash("sha256")
    .update(`${employeeId}:${month}:${year}:${netSalary}`)
    .digest("hex");

  const result = await query({
    text: `
      MERGE Payslips AS target
      USING (SELECT @employeeId AS EmployeeID, @month AS SalaryMonth, @year AS SalaryYear) source
      ON target.EmployeeID = source.EmployeeID
        AND target.SalaryMonth = source.SalaryMonth
        AND target.SalaryYear = source.SalaryYear
      WHEN MATCHED THEN
        UPDATE SET PayrollID = @payrollId,
                   SourceHash = @sourceHash,
                   FilePath = @filePath,
                   GeneratedBy = @generatedBy,
                   GeneratedAt = SYSUTCDATETIME(),
                   UpdatedAt = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (EmployeeID, SalaryMonth, SalaryYear, PayrollID, SourceHash, FilePath, GeneratedBy, GeneratedAt)
        VALUES (@employeeId, @month, @year, @payrollId, @sourceHash, @filePath, @generatedBy, SYSUTCDATETIME())
      OUTPUT inserted.PayslipID, inserted.EmployeeID, inserted.SalaryMonth, inserted.SalaryYear,
             inserted.PayrollID, inserted.SourceHash, inserted.FilePath, inserted.GeneratedAt;
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
      { name: "payrollId", type: sql.Int, value: payrollId },
      { name: "sourceHash", type: sql.VarChar(128), value: sourceHash },
      {
        name: "filePath",
        type: sql.VarChar(255),
        value: `/payslips/${year}-${String(month).padStart(2, "0")}/${employeeId}.pdf`,
      },
      { name: "generatedBy", type: sql.VarChar(100), value: generatedBy },
    ],
    transaction,
  });
  return result.recordset[0];
};

const payrollHistory = async ({ employeeId, month, year }) => {
  const result = await query({
    text: `
      SELECT p.PayrollID, p.EmployeeID, e.FullName, p.SalaryMonth, p.SalaryYear,
             p.BasicSalary, p.OvertimePay, p.TotalDeductions, p.NetSalary
      FROM Payroll p
      INNER JOIN Employees e ON e.EmployeeID = p.EmployeeID
      WHERE (@employeeId IS NULL OR p.EmployeeID = @employeeId)
        AND (@month IS NULL OR p.SalaryMonth = @month)
        AND (@year IS NULL OR p.SalaryYear = @year)
      ORDER BY p.SalaryYear DESC, p.SalaryMonth DESC, p.EmployeeID
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId || null },
      { name: "month", type: sql.Int, value: month || null },
      { name: "year", type: sql.Int, value: year || null },
    ],
  });
  return result.recordset;
};

const getPayslip = async (employeeId, month, year) => {
  const result = await query({
    text: `
      SELECT ps.PayslipID, ps.EmployeeID, e.FullName, ps.SalaryMonth, ps.SalaryYear,
             ps.FilePath, ps.GeneratedAt, p.BasicSalary, p.OvertimePay, p.TotalDeductions, p.NetSalary
      FROM Payslips ps
      INNER JOIN Payroll p ON p.PayrollID = ps.PayrollID
      INNER JOIN Employees e ON e.EmployeeID = ps.EmployeeID
      WHERE ps.EmployeeID = @employeeId
        AND ps.SalaryMonth = @month
        AND ps.SalaryYear = @year
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "month", type: sql.Int, value: month },
      { name: "year", type: sql.Int, value: year },
    ],
  });
  return result.recordset[0] || null;
};

module.exports = {
  listPayrollEligibleEmployees,
  getPeriodOvertime,
  getPeriodDeductions,
  getPendingDeductions,
  deductFromBankAccount,
  createFundRequest,
  upsertPayrollRecord,
  findPayrollRun,
  upsertPayrollRun,
  upsertPayslip,
  payrollHistory,
  getPayslip,
};
