const ApiError = require("../../utils/apiError");
const ROLES = require("../../constants/roles");
const { withTransaction } = require("../../config/db");
const repository = require("./payroll.repository");
const bankAccountRepository = require("../companyBankAccounts/bankAccounts.repository");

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

const processPayroll = async ({ month, year, bankAccountId }, actor) =>
  withTransaction(async (transaction) => {
    const run = await repository.findPayrollRun(month, year);
    if (run && (run.RunStatus === "Processed" || run.RunStatus === "Archived")) {
      throw new ApiError(
        409,
        "Payroll already processed for this period",
        "PAYROLL_ALREADY_PROCESSED"
      );
    }

    const pendingDeductions = await repository.getPendingDeductions(month, year);
    if (pendingDeductions > 0) {
      throw new ApiError(
        409,
        "There are pending deductions for this period. Please resolve them before processing payroll.",
        "PENDING_DEDUCTIONS_EXIST"
      );
    }

    const computed = await computePayrollForEmployees(month, year);
    if (computed.length === 0) {
      throw new ApiError(409, "No payroll eligible employees", "PAYROLL_EMPTY");
    }

    let bankAccount = null;
    if (bankAccountId) {
      bankAccount = await bankAccountRepository.findById(bankAccountId);
      if (!bankAccount) {
        throw new ApiError(404, "Bank account not found", "BANK_ACCOUNT_NOT_FOUND");
      }

      const totalPayroll = computed.reduce((sum, item) => sum + item.netSalary, 0);
      if (Number(bankAccount.Balance) < totalPayroll) {
        await repository.createFundRequest(
          actor?.userId || null,
          totalPayroll - Number(bankAccount.Balance),
          `Insufficient funds for payroll ${month}/${year}. Required: $${totalPayroll.toFixed(2)}, Available: $${Number(bankAccount.Balance).toFixed(2)}`,
          transaction
        );
        throw new ApiError(
          409,
          "Insufficient funds in bank account. Fund request sent to Finance department.",
          "INSUFFICIENT_FUNDS"
        );
      }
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
          bankAccountId: bankAccountId || null,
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

    if (bankAccountId) {
      const totalPayroll = computed.reduce((sum, item) => sum + item.netSalary, 0);
      await repository.deductFromBankAccount(bankAccountId, totalPayroll, transaction);
    }

    const processedRun = await repository.upsertPayrollRun(
      month,
      year,
      "Processed",
      transaction
    );
    await repository.upsertPayrollRun(month, year, "Archived", transaction);

    const payslipData = {
      fullName: "All Employees",
      month,
      year,
      basicSalary: computed.reduce((sum, item) => sum + item.basicSalary, 0),
      overtimePay: computed.reduce((sum, item) => sum + item.overtimePay, 0),
      totalDeductions: computed.reduce((sum, item) => sum + item.totalDeductions, 0),
      netSalary: computed.reduce((sum, item) => sum + item.netSalary, 0),
      bankName: bankAccount?.BankName || null,
    };

    return {
      run: processedRun,
      recordsProcessed: payrollRecords.length,
      payslipData,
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

  const bankAccount = slip.BankAccountID ? await bankAccountRepository.findById(slip.BankAccountID) : null;

  return {
    ...slip,
    payslipData: {
      fullName: slip.FullName,
      month,
      year,
      basicSalary: slip.BasicSalary,
      overtimePay: slip.OvertimePay,
      totalDeductions: slip.TotalDeductions,
      netSalary: slip.NetSalary,
      bankName: bankAccount?.BankName || null,
    },
  };
};

module.exports = {
  calculate,
  processPayroll,
  history,
  payslip,
};
