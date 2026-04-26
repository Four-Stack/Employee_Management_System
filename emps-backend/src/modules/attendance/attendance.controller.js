const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./attendance.service");

const mark = catchAsync(async (req, res) => {
  const data = await service.markAttendance(req.body);
  sendSuccess(res, data, "Attendance marked", 201);
});

const history = catchAsync(async (req, res) => {
  const data = await service.getHistory(req.query);
  sendSuccess(res, data, "Attendance history fetched");
});

const monthlySummary = catchAsync(async (req, res) => {
  const data = await service.getMonthlySummary(req.query);
  sendSuccess(res, data, "Attendance monthly summary fetched");
});

const workingDays = catchAsync(async (req, res) => {
  const data = await service.getWorkingDays(req.query);
  sendSuccess(res, data, "Working days fetched");
});

module.exports = {
  mark,
  history,
  monthlySummary,
  workingDays,
};
