const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./overtime.service");

const listRates = catchAsync(async (_req, res) => {
  const data = await service.listRates();
  sendSuccess(res, data, "Overtime rates fetched");
});

const upsertRate = catchAsync(async (req, res) => {
  const data = await service.upsertRate(req.body);
  sendSuccess(res, data, "Overtime rate saved");
});

const record = catchAsync(async (req, res) => {
  const data = await service.record(req.body);
  sendSuccess(res, data, "Overtime recorded", 201);
});

const summary = catchAsync(async (req, res) => {
  const data = await service.summary(req.query);
  sendSuccess(res, data, "Overtime summary fetched");
});

module.exports = {
  listRates,
  upsertRate,
  record,
  summary,
};
