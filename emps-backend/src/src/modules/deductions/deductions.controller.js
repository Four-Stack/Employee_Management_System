const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./deductions.service");

const create = catchAsync(async (req, res) => {
  const data = await service.create(req.body);
  sendSuccess(res, data, "Deduction recorded", 201);
});

const latePenaltyRun = catchAsync(async (req, res) => {
  const data = await service.runLatePenalty(req.body);
  sendSuccess(res, data, "Late penalty run completed");
});

const report = catchAsync(async (req, res) => {
  const data = await service.report(req.query);
  sendSuccess(res, data, "Deduction report fetched");
});

const waive = catchAsync(async (req, res) => {
  const data = await service.waiveDeduction(req.params.id);
  sendSuccess(res, data, "Deduction waived");
});

module.exports = {
  create,
  latePenaltyRun,
  report,
  waive,
};
