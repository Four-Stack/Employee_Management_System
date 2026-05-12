const ApiError = require("../../utils/apiError");
const repository = require("./designations.repository");

const list = async () => repository.list();

const create = async (payload) => {
  const existing = await repository.findByTitle(payload.designationTitle);
  if (existing) {
    throw new ApiError(
      409,
      "Designation already exists",
      "DESIGNATION_EXISTS"
    );
  }
  return repository.create(payload);
};

const update = async (designationId, payload) => {
  const existing = await repository.findById(designationId);
  if (!existing) {
    throw new ApiError(404, "Designation not found", "DESIGNATION_NOT_FOUND");
  }

  if (payload.designationTitle) {
    const byName = await repository.findByTitle(payload.designationTitle);
    if (byName && byName.DesignationID !== designationId) {
      throw new ApiError(409, "Designation title conflict", "DESIGNATION_CONFLICT");
    }
  }

  return repository.update(designationId, payload);
};

const remove = async (designationId) => {
  const existing = await repository.findById(designationId);

  if (!existing) {
    throw new ApiError(404, "Designation not found", "DESIGNATION_NOT_FOUND");
  }

  await repository.remove(designationId);
};

module.exports = {
  list,
  create,
  update,
  remove,
};
