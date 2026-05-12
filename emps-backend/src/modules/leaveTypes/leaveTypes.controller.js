const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./leaveTypes.service");

const list = catchAsync(async (_req, res) => {
  const data = await service.list();
  sendSuccess(res, data, "Leave types fetched");
});

const create = catchAsync(async (req, res) => {
  const data = await service.create(req.body);
  sendSuccess(res, data, "Leave type created", 201);
});

const update = catchAsync(async (req, res) => {
  const data = await service.update(Number(req.params.id), req.body);
  sendSuccess(res, data, "Leave type updated");
});
const remove = catchAsync(async (req, res) => {
  await service.remove(Number(req.params.id));
  sendSuccess(res, null, "Leave type deleted");
});
module.exports = {
  list,
  create,
  update,
  remove,
};
