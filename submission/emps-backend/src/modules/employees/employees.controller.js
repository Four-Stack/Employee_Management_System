const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./employees.service");

const list = catchAsync(async (req, res) => {
  const data = await service.list(req.query);
  sendSuccess(res, data, "Employees fetched");
});

const create = catchAsync(async (req, res) => {
  const data = await service.create(req.body, {
    username: req.user?.userId ? `User-${req.user.userId}` : "System",
  });
  sendSuccess(res, data, "Employee created", 201);
});

const update = catchAsync(async (req, res) => {
  const data = await service.update(Number(req.params.id), req.body, {
    username: req.user?.userId ? `User-${req.user.userId}` : "System",
  });
  sendSuccess(res, data, "Employee updated");
});

const remove = catchAsync(async (req, res) => {
  const data = await service.remove(Number(req.params.id));
  sendSuccess(res, data, "Employee deleted");
});

const setStatus = catchAsync(async (req, res) => {
  const data = await service.setStatus(
    Number(req.params.id),
    req.body.employmentStatus
  );
  sendSuccess(res, data, "Employee status updated");
});

const history = catchAsync(async (req, res) => {
  const data = await service.history(Number(req.params.id));
  sendSuccess(res, data, "Employment history fetched");
});

module.exports = {
  list,
  create,
  update,
  remove,
  setStatus,
  history,
};
