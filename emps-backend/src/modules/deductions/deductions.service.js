const ApiError = require("../../utils/apiError");
const { withTransaction } = require("../../config/db");
const repository = require("./deductions.repository");
const employeeRepository = require("../employees/employees.repository");
const payrollRepository = require("../payroll/payroll.repository");

const assertPayrollNotProcessed = async (month, year) => {
  const run = await payrollRepository.findPayrollRun(month, year);
  if (run && (run.RunStatus === "Processed" || run.RunStatus === "Archived")) {
    throw new ApiError(
      409,
      `Payroll for ${month}/${year} has already been processed. Deductions cannot be added or modified for a locked period.`,
      "PAYROLL_PERIOD_LOCKED"
    );
  }
};

const create = async (payload) => {
  const deductionDate = new Date(payload.deductionDate);
  const month = deductionDate.getMonth() + 1;
  const year = deductionDate.getFullYear();

  await assertPayrollNotProcessed(month, year);

  const employee = await employeeRepository.findById(payload.employeeId);
  if (!employee || employee.IsDeleted) {
    throw new ApiError(404, "Employee not found", "EMPLOYEE_NOT_FOUND");
  }
  const deductionType = await repository.findDeductionTypeById(
    payload.deductionTypeId
  );
  if (!deductionType || !deductionType.IsActive) {
    throw new ApiError(
      404,
      "Deduction type not found or inactive",
      "DEDUCTION_TYPE_NOT_FOUND"
    );
  }
  return repository.create(payload);
};

const runLatePenalty = async ({ month, year, amountPerLate }) =>
  withTransaction(async (transaction) => {
    await assertPayrollNotProcessed(month, year);

    const latePenaltyType = await repository.findDeductionTypeByName("Late Penalty");
    if (!latePenaltyType || !latePenaltyType.IsActive) {
      throw new ApiError(
        409,
        "Late Penalty deduction type is not configured",
        "LATE_PENALTY_TYPE_MISSING"
      );
    }
    const createdCount = await repository.insertLatePenalties(
      latePenaltyType.DeductionTypeID,
      month,
      year,
      amountPerLate,
      transaction
    );
    return { month, year, createdCount };
  });

const report = async (query) =>
  repository.report(query.month, query.year, query.employeeId);

const waiveDeduction = async (deductionId) => {
  const result = await repository.updateStatus(deductionId, 1, "Waived");
  if (!result) {
    throw new ApiError(404, "Deduction not found", "DEDUCTION_NOT_FOUND");
  }
  return result;
};

module.exports = {
  create,
  runLatePenalty,
  report,
  waiveDeduction,
};
