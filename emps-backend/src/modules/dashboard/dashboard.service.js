const repository = require("./dashboard.repository");

const getWeeklyAttendance = async () => {
  const rows = await repository.weeklyAttendance();
  return rows.map((r) => ({
    date: r.DayDate,
    day: r.DayName.slice(0, 3),          // "Mon", "Tue", …
    present: Number(r.Present),
    absent: Number(r.Absent),
    late: Number(r.Late),
    total: Number(r.Present) + Number(r.Absent) + Number(r.Late),
  }));
};

const getDepartmentAttendance = async () => {
  const rows = await repository.departmentAttendance();
  const total = rows.reduce((acc, r) => acc + Number(r.PresentCount), 0);
  return rows.map((r) => ({
    department: r.DepartmentName,
    count: Number(r.PresentCount),
    percentage: total > 0 ? +((Number(r.PresentCount) / total) * 100).toFixed(1) : 0,
  }));
};

const getLatestLeaveRequests = async () => {
  const rows = await repository.latestLeaveRequests();
  return rows.map((r) => ({
    leaveId: r.LeaveID,
    employeeName: r.EmployeeName,
    leaveType: r.LeaveType,
    startDate: r.StartDate,
    endDate: r.EndDate,
    totalDays: Number(r.TotalDays),
    status: r.LeaveStatus,
    submittedAt: r.CreatedAt,
  }));
};

const getSummaryStats = async () => {
  const row = await repository.summaryStats();
  return {
    totalEmployees: Number(row.TotalEmployees),
    presentToday: Number(row.PresentToday),
    onLeaveToday: Number(row.OnLeaveToday),
    pendingLeaves: Number(row.PendingLeaves),
    totalDepartments: Number(row.TotalDepartments),
  };
};

/**
 * Single aggregated call — fetches all four widgets in parallel
 * so the dashboard can be loaded with one HTTP request.
 */
const getDashboardData = async () => {
      const [
        summary,
        weeklyAttendance,
        departmentAttendance,
        latestLeaves,
        recentActivity,
      ] = await Promise.all([
        getSummaryStats(),
        getWeeklyAttendance(),
        getDepartmentAttendance(),
        getLatestLeaveRequests(),
        getRecentActivity(),
      ]);

      return {
        summary,
        weeklyAttendance,
        departmentAttendance,
        latestLeaves,
        recentActivity,
      };
};
const getRecentActivity = async () => {
  const rows = await repository.recentActivity();

  return rows.map((r) => ({
    type: r.Type,
    title: r.Title,
    description: r.Description,
    date: r.ActivityDate,
    tone: r.Tone,
  }));
};
module.exports = {
  getWeeklyAttendance,
  getDepartmentAttendance,
  getLatestLeaveRequests,
  getSummaryStats,
  getRecentActivity,
  getDashboardData,
};
