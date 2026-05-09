const ApiError = require("../../utils/apiError");
const { withTransaction } = require("../../config/db");
const { hashPassword } = require("../../utils/password");
const repository = require("./employees.repository");

const list = async (queryParams) =>
  repository.list({
    status: queryParams.status,
    search: queryParams.search,
    includeDeleted: queryParams.includeDeleted,
  });

const resolveDesignationAssignment = async ({
  designation,
  departmentId = null,
}, transaction = null) => {
  const resolved = await repository.findDesignationForAssignment(
    { designation, departmentId },
    transaction
  );
  if (!resolved) {
    throw new ApiError(
      400,
      `Designation "${designation}" does not exist for the selected department. Add it in Master Data first.`,
      "DESIGNATION_NOT_FOUND"
    );
  }
  return resolved;
};

const create = async (payload, actor) => {
  const existing = await repository.findByCnic(payload.cnic);
  if (existing) {
    throw new ApiError(409, "Employee CNIC already exists", "EMPLOYEE_EXISTS");
  }

  const createdEmployee = await withTransaction(async (transaction) => {
    const designation = await resolveDesignationAssignment({
      designation: payload.designation,
      departmentId: payload.departmentId,
    }, transaction);

    // create() now returns inserted row directly (no findById inside transaction)
    // which previously caused a deadlock on SQL Server row locks
    const employee = await repository.create(
      { ...payload, designationId: designation.DesignationID },
      transaction
    );

    await repository.insertHistory(
      employee.EmployeeID,
      designation.DesignationTitle,
      designation.DesignationTitle,
      actor.username || "System",
      transaction
    );

    // Auto-create login: username = firstname.lastname.id, password = CNIC
    const baseUsername = (payload.fullName || "employee")
      .toLowerCase()
      .replace(/\s+/g, ".")
      .replace(/[^a-z0-9.]/g, "")
      .slice(0, 40);

    const username = `${baseUsername}.${employee.EmployeeID}`;
    const passwordHash = await hashPassword(payload.cnic);

    await repository.createUser(
      { employeeId: employee.EmployeeID, username, passwordHash, userRole: "Employee" },
      transaction
    );

    return { employeeId: employee.EmployeeID, generatedUsername: username };
  });

  // Fetch full projection (with joins) AFTER transaction is committed —
  // avoids the row-lock deadlock that caused the 60s timeout
  const fullEmployee = await repository.findById(createdEmployee.employeeId);
  return { ...fullEmployee, generatedUsername: createdEmployee.generatedUsername };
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

  if (payload.departmentId && !payload.designation) {
    throw new ApiError(
      400,
      "Department can only be changed together with designation",
      "DEPARTMENT_CHANGE_REQUIRES_DESIGNATION"
    );
  }

  return withTransaction(async (transaction) => {
    const designation =
      payload.designation || payload.departmentId
        ? await resolveDesignationAssignment({
            designation: payload.designation || existing.Designation,
            departmentId: payload.departmentId || null,
          })
        : null;

    const updated = await repository.update(
      employeeId,
      {
        ...payload,
        designationId: designation ? designation.DesignationID : null,
      },
      transaction
    );

    const updatedDesignation = designation
      ? designation.DesignationTitle
      : existing.Designation;

    if (updatedDesignation !== existing.Designation) {
      await repository.insertHistory(
        employeeId,
        existing.Designation,
        updatedDesignation,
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
