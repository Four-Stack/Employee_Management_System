const ApiError = require("../../utils/apiError");
const ROLES = require("../../constants/roles");
const { withTransaction } = require("../../config/db");
const repository = require("./payroll.repository");

const computePayrollForEmployees = async (month, year, employeeId = null) => {
  const employees = await repository.listPayrollEligibleEmployees(employeeId);
  const rows = [];
  for (const employee of employees) {
    const overtimePay = await repository.getPeriodOvertime(
      employee.EmployeeID,
      month,
      year
    );
    const totalDeductions = await repository.getPeriodDeductions(
      employee.EmployeeID,
      month,
      year
    );
    const basicSalary = Number(employee.BasicSalary);
    const netSalary = basicSalary + overtimePay - totalDeductions;
    rows.push({
      employeeId: employee.EmployeeID,
      fullName: employee.FullName,
      basicSalary,
      overtimePay,
      totalDeductions,
      netSalary: Number(netSalary.toFixed(2)),
    });
  }
  return rows;
};

const calculate = async ({ month, year, employeeId }) =>
  computePayrollForEmployees(month, year, employeeId || null);

const processPayroll = async ({ month, year }, actor) =>
  withTransaction(async (transaction) => {
    const run = await repository.findPayrollRun(month, year);
    if (run && (run.RunStatus === "Processed" || run.RunStatus === "Archived")) {
      throw new ApiError(
        409,
        "Payroll already processed for this period",
        "PAYROLL_ALREADY_PROCESSED"
      );
    }

    const computed = await computePayrollForEmployees(month, year);
    if (computed.length === 0) {
      throw new ApiError(409, "No payroll eligible employees", "PAYROLL_EMPTY");
    }

    await repository.upsertPayrollRun(month, year, "Draft", transaction);

    const payrollRecords = [];
    for (const item of computed) {
      const payroll = await repository.upsertPayrollRecord(
        {
          employeeId: item.employeeId,
          month,
          year,
          basicSalary: item.basicSalary,
          overtimePay: item.overtimePay,
          totalDeductions: item.totalDeductions,
          netSalary: item.netSalary,
        },
        transaction
      );
      payrollRecords.push(payroll);

      await repository.upsertPayslip(
        {
          employeeId: item.employeeId,
          month,
          year,
          payrollId: payroll.PayrollID,
          netSalary: item.netSalary,
          generatedBy: actor?.userId ? `User-${actor.userId}` : "System",
        },
        transaction
      );
    }

    const processedRun = await repository.upsertPayrollRun(
      month,
      year,
      "Processed",
      transaction
    );
    await repository.upsertPayrollRun(month, year, "Archived", transaction);

    return {
      run: processedRun,
      recordsProcessed: payrollRecords.length,
    };
  });

const history = async (query, actor) => {
  let employeeId = query.employeeId || null;
  if (actor.role === ROLES.EMPLOYEE) {
    if (!actor.employeeId) {
      throw new ApiError(
        403,
        "Employee account is not linked with employee profile",
        "EMPLOYEE_PROFILE_MISSING"
      );
    }
    employeeId = actor.employeeId;
  }
  return repository.payrollHistory({
    employeeId,
    month: query.month || null,
    year: query.year || null,
  });
};

const payslip = async ({ employeeId, month, year }, actor) => {
  if (actor.role === ROLES.EMPLOYEE && !actor.employeeId) {
    throw new ApiError(
      403,
      "Employee account is not linked with employee profile",
      "EMPLOYEE_PROFILE_MISSING"
    );
  }
  if (actor.role === ROLES.EMPLOYEE && actor.employeeId !== employeeId) {
    throw new ApiError(403, "Forbidden", "FORBIDDEN");
  }
  const slip = await repository.getPayslip(employeeId, month, year);
  if (!slip) {
    throw new ApiError(404, "Payslip not found", "PAYSLIP_NOT_FOUND");
  }
  return slip;
};

module.exports = {
  calculate,
  processPayroll,
  history,
  payslip,
};
