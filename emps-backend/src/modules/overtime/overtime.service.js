const ApiError = require("../../utils/apiError");
const repository = require("./overtime.repository");

const listRates = async () => repository.listRates();

const upsertRate = async (payload) => {
  const updated = await repository.upsertRate(payload);
  if (!updated) {
    throw new ApiError(404, "Designation not found", "DESIGNATION_NOT_FOUND");
  }
  return updated;
};

const record = async (payload) => {
  const employee = await repository.findEmployeeById(payload.employeeId);
  if (!employee || employee.IsDeleted) {
    throw new ApiError(404, "Employee not found", "EMPLOYEE_NOT_FOUND");
  }

  const existing = await repository.findRecordByEmployeeAndDate(
    payload.employeeId,
    payload.overtimeDate
  );
  if (existing) {
    throw new ApiError(
      409,
      "Overtime already exists for employee/date",
      "OVERTIME_DUPLICATE"
    );
  }

  let hourlyRate = payload.hourlyRate;
  if (typeof hourlyRate !== "number") {
    const rate = await repository.findRateByDesignation(employee.Designation);
    if (!rate) {
      throw new ApiError(
        409,
        "No overtime rate configured for designation",
        "OVERTIME_RATE_MISSING"
      );
    }
    hourlyRate = Number(rate.HourlyRate) * Number(rate.OvertimeMultiplier || 1);
  }

  return repository.insertRecord({
    employeeId: payload.employeeId,
    overtimeDate: payload.overtimeDate,
    hoursWorked: payload.hoursWorked,
    hourlyRate,
  });
};

const summary = async (query) =>
  repository.summary(query.month, query.year, query.employeeId);

module.exports = {
  listRates,
  upsertRate,
  record,
  summary,
};
