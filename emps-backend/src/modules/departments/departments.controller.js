const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./departments.service");

const list = catchAsync(async (_req, res) => {
  const data = await service.list();
  sendSuccess(res, data, "Departments fetched");
});

const create = catchAsync(async (req, res) => {
  const data = await service.create(req.body);
  sendSuccess(res, data, "Department created", 201);
});

const update = catchAsync(async (req, res) => {
  const data = await service.update(Number(req.params.id), req.body);
  sendSuccess(res, data, "Department updated");
});
const remove = catchAsync(async (req, res) => {
  const data = await service.remove(Number(req.params.id));
  sendSuccess(res, data, "Department deleted");
});
module.exports = {
  list,
  create,
  update,
  remove,
};
