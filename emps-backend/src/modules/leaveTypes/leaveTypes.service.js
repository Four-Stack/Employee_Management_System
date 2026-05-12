const ApiError = require("../../utils/apiError");
const repository = require("./leaveTypes.repository");

const list = async () => repository.list();

const create = async (payload) => {
  const existing = await repository.findByName(payload.leaveName);
  if (existing) {
    throw new ApiError(409, "Leave type already exists", "LEAVE_TYPE_EXISTS");
  }
  return repository.create(payload);
};

const update = async (leaveTypeId, payload) => {
  const existing = await repository.findById(leaveTypeId);
  if (!existing) {
    throw new ApiError(404, "Leave type not found", "LEAVE_TYPE_NOT_FOUND");
  }
  if (payload.leaveName && payload.leaveName !== existing.LeaveName) {
    const byName = await repository.findByName(payload.leaveName);
    if (byName) {
      throw new ApiError(409, "Leave type already exists", "LEAVE_TYPE_EXISTS");
    }
  }
  return repository.update(leaveTypeId, payload);
};
const remove = async (leaveTypeId) => {
  const existing = await repository.findById(leaveTypeId);
  if (!existing) {
    throw new ApiError(404, "Leave type not found", "LEAVE_TYPE_NOT_FOUND");
  }

  await repository.remove(leaveTypeId);
};
module.exports = {
  list,
  create,
  update,
  remove,
};
