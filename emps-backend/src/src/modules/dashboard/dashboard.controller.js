const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./dashboard.service");

/** GET /api/dashboard  — full dashboard payload (all widgets) */
const getDashboard = catchAsync(async (req, res) => {
  const data = await service.getDashboardData();
  sendSuccess(res, data, "Dashboard data fetched");
});

/** GET /api/dashboard/summary */
const getSummary = catchAsync(async (req, res) => {
  const data = await service.getSummaryStats();
  sendSuccess(res, data, "Summary stats fetched");
});

/** GET /api/dashboard/weekly-attendance */
const getWeeklyAttendance = catchAsync(async (req, res) => {
  const data = await service.getWeeklyAttendance();
  sendSuccess(res, data, "Weekly attendance fetched");
});

/** GET /api/dashboard/department-attendance */
const getDepartmentAttendance = catchAsync(async (req, res) => {
  const data = await service.getDepartmentAttendance();
  sendSuccess(res, data, "Department attendance fetched");
});

/** GET /api/dashboard/latest-leaves */
const getLatestLeaves = catchAsync(async (req, res) => {
  const data = await service.getLatestLeaveRequests();
  sendSuccess(res, data, "Latest leave requests fetched");
});

module.exports = {
  getDashboard,
  getSummary,
  getWeeklyAttendance,
  getDepartmentAttendance,
  getLatestLeaves,
};
