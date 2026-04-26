const ApiError = require("../../utils/apiError");
const { withTransaction } = require("../../config/db");
const repository = require("./employees.repository");

const list = async (queryParams) =>
  repository.list({
    status: queryParams.status,
    search: queryParams.search,
    includeDeleted: queryParams.includeDeleted,
  });

const create = async (payload, actor) => {
  const existing = await repository.findByCnic(payload.cnic);
  if (existing) {
    throw new ApiError(409, "Employee CNIC already exists", "EMPLOYEE_EXISTS");
  }

  return withTransaction(async (transaction) => {
    const employee = await repository.create(payload, transaction);
    await repository.insertHistory(
      employee.EmployeeID,
      payload.designation,
      payload.designation,
      actor.username || "System",
      transaction
    );
    return employee;
  });
};

const update = async (employeeId, payload, actor) => {
  const existing = await repository.findById(employeeId);
  if (!existing || existing.IsDeleted) {
    throw new ApiError(404, "Employee not found", "EMPLOYEE_NOT_FOUND");
  }

  if (payload.cnic && payload.cnic !== existing.CNIC) {
    const existingCnic = await repository.findByCnic(payload.cnic);
    if (existingCnic && existingCnic.EmployeeID !== employeeId) {
      throw new ApiError(409, "Employee CNIC already exists", "EMPLOYEE_EXISTS");
    }
  }

  return withTransaction(async (transaction) => {
    const updated = await repository.update(employeeId, payload, transaction);
    if (payload.designation && payload.designation !== existing.Designation) {
      await repository.insertHistory(
        employeeId,
        existing.Designation,
        payload.designation,
        actor.username || "System",
        transaction
      );
    }
    return updated;
  });
};

const remove = async (employeeId) => {
  const existing = await repository.findById(employeeId);
  if (!existing || existing.IsDeleted) {
    throw new ApiError(404, "Employee not found", "EMPLOYEE_NOT_FOUND");
  }

  const dependency = await repository.pendingDependencyCounts(employeeId);
  if (Number(dependency.PendingLeaves || 0) > 0) {
    throw new ApiError(
      409,
      "Cannot delete employee with pending leaves",
      "EMPLOYEE_HAS_PENDING_LEAVES"
    );
  }
  if (Number(dependency.PayrollRecords || 0) > 0) {
    throw new ApiError(
      409,
      "Cannot delete employee with payroll history",
      "EMPLOYEE_HAS_PAYROLL_HISTORY"
    );
  }

  return withTransaction(async (transaction) => {
    await repository.softDelete(employeeId, transaction);
    return { employeeId, deleted: true };
  });
};

const setStatus = async (employeeId, employmentStatus) => {
  const existing = await repository.findById(employeeId);
  if (!existing || existing.IsDeleted) {
    throw new ApiError(404, "Employee not found", "EMPLOYEE_NOT_FOUND");
  }
  return repository.setStatus(employeeId, employmentStatus);
};

const history = async (employeeId) => {
  const existing = await repository.findById(employeeId);
  if (!existing) {
    throw new ApiError(404, "Employee not found", "EMPLOYEE_NOT_FOUND");
  }
  return repository.listHistory(employeeId);
};

module.exports = {
  list,
  create,
  update,
  remove,
  setStatus,
  history,
};
