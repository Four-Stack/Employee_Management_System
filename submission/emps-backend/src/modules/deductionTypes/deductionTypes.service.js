const ApiError = require("../../utils/apiError");
const repository = require("./deductionTypes.repository");

const list = async (query) => repository.list(Boolean(query.includeInactive));

const create = async (payload) => {
  const existing = await repository.findByName(payload.typeName);
  if (existing) {
    throw new ApiError(
      409,
      "Deduction type already exists",
      "DEDUCTION_TYPE_EXISTS"
    );
  }
  return repository.create(payload);
};

module.exports = {
  list,
  create,
};
