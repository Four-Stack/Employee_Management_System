const ApiError = require("../../utils/apiError");
const { withTransaction } = require("../../config/db");
const repository = require("./attendance.repository");

const markAttendance = async ({ date, overwrite, entries }) =>
  withTransaction(async (transaction) => {
    const duplicates = [];
    for (const entry of entries) {
      const existing = await repository.findByEmployeeAndDate(
        entry.employeeId,
        date,
        transaction
      );
      if (existing && !overwrite) {
        duplicates.push(entry.employeeId);
        continue;
      }
      if (existing && overwrite) {
        await repository.update(existing.AttendanceID, entry.status, transaction);
      } else {
        await repository.insert(entry.employeeId, date, entry.status, transaction);
      }
    }
    if (duplicates.length > 0) {
      throw new ApiError(
        409,
        "Attendance already marked for some employees",
        "ATTENDANCE_ALREADY_MARKED",
        { employeeIds: duplicates }
      );
    }
    return { date, totalEntries: entries.length, overwrite };
  });

const getHistory = async (params) => repository.history(params);

const getMonthlySummary = async ({ month, year }) =>
  repository.monthlySummary(month, year);

const getWorkingDays = async ({ month, year, employeeId }) =>
  repository.workingDaysByEmployee(month, year, employeeId);

module.exports = {
  markAttendance,
  getHistory,
  getMonthlySummary,
  getWorkingDays,
};
