const ApiError = require("../../utils/apiError");
const repository = require("./departments.repository");

const list = async () => repository.listDepartments();

const create = async ({ departmentName }) => {
  const existing = await repository.findByName(departmentName);
  if (existing) {
    throw new ApiError(
      409,
      "Department with same name already exists",
      "DEPARTMENT_EXISTS"
    );
  }
  return repository.createDepartment(departmentName);
};

const update = async (departmentId, { departmentName }) => {
  const byId = await repository.findById(departmentId);
  if (!byId) {
    throw new ApiError(404, "Department not found", "DEPARTMENT_NOT_FOUND");
  }

  const existingByName = await repository.findByName(departmentName);
  if (existingByName && existingByName.DepartmentID !== departmentId) {
    throw new ApiError(409, "Department name conflict", "DEPARTMENT_CONFLICT");
  }

  return repository.updateDepartment(departmentId, departmentName);
};

const remove = async (departmentId) => {
  const byId = await repository.findById(departmentId);

  if (!byId) {
    throw new ApiError(404, "Department not found", "DEPARTMENT_NOT_FOUND");
  }

  return repository.deleteDepartment(departmentId);
};
module.exports = {
  list,
  create,
  update,
  remove,
};
