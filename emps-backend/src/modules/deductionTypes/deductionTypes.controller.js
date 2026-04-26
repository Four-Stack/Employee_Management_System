const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./deductionTypes.service");

const list = catchAsync(async (req, res) => {
  const data = await service.list(req.query);
  sendSuccess(res, data, "Deduction types fetched");
});

const create = catchAsync(async (req, res) => {
  const data = await service.create(req.body);
  sendSuccess(res, data, "Deduction type created", 201);
});

module.exports = {
  list,
  create,
};
