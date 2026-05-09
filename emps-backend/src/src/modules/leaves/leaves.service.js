const ApiError = require("../../utils/apiError");
const ROLES = require("../../constants/roles");
const { withTransaction } = require("../../config/db");
const leavesRepository = require("./leaves.repository");
const employeeRepository = require("../employees/employees.repository");

const calculateDays = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
};

const resolveEmployeeId = (requestedEmployeeId, actor) => {
  if (actor.role === ROLES.EMPLOYEE) {
    if (!actor.employeeId) {
      throw new ApiError(
        403,
        "Employee account is not linked with employee profile",
        "EMPLOYEE_PROFILE_MISSING"
      );
    }
    return actor.employeeId;
  }
  if (!requestedEmployeeId) {
    throw new ApiError(400, "employeeId is required", "EMPLOYEE_ID_REQUIRED");
  }
  return requestedEmployeeId;
};

const requestLeave = async (payload, actor) => {
  const employeeId = resolveEmployeeId(payload.employeeId, actor);
  if (payload.endDate < payload.startDate) {
    throw new ApiError(400, "Invalid date range", "INVALID_DATE_RANGE");
  }

  const employee = await employeeRepository.findById(employeeId);
  if (!employee || employee.IsDeleted) {
    throw new ApiError(404, "Employee not found", "EMPLOYEE_NOT_FOUND");
  }

  const leaveType = await leavesRepository.getLeaveType(payload.leaveTypeId);
  if (!leaveType) {
    throw new ApiError(404, "Leave type not found", "LEAVE_TYPE_NOT_FOUND");
  }

  const hasOverlap = await leavesRepository.hasOverlap(
    employeeId,
    payload.startDate,
    payload.endDate
  );
  if (hasOverlap) {
    throw new ApiError(409, "Leave date overlap detected", "LEAVE_DATE_OVERLAP");
  }

  const daysRequested = calculateDays(payload.startDate, payload.endDate);
  const approvedDays = await leavesRepository.getApprovedDaysUsed(
    employeeId,
    payload.leaveTypeId
  );

  if (approvedDays + daysRequested > leaveType.MaxDays) {
    throw new ApiError(
      409,
      "Insufficient leave balance",
      "INSUFFICIENT_LEAVE_BALANCE",
      {
        maxDays: leaveType.MaxDays,
        approvedDays,
        requestedDays: daysRequested,
      }
    );
  }

  const created = await leavesRepository.create({
    employeeId,
    leaveTypeId: payload.leaveTypeId,
    startDate: payload.startDate,
    endDate: payload.endDate,
    leaveStatus: "Pending",
  });

  return {
    ...created,
    daysRequested,
  };
};

const decideLeave = async (leaveId, leaveStatus) =>
  withTransaction(async (transaction) => {
    const leave = await leavesRepository.findById(leaveId);
    if (!leave) {
      throw new ApiError(404, "Leave request not found", "LEAVE_NOT_FOUND");
    }
    if (leave.LeaveStatus !== "Pending" && leaveStatus !== "Cancelled") {
      throw new ApiError(
        409,
        "Only pending leaves can be approved/rejected",
        "LEAVE_NOT_PENDING"
      );
    }
    if (leaveStatus === "Approved") {
      const hasOverlap = await leavesRepository.hasOverlap(
        leave.EmployeeID,
        leave.StartDate,
        leave.EndDate,
        leaveId
      );
      if (hasOverlap) {
        throw new ApiError(
          409,
          "Leave date overlap detected",
          "LEAVE_DATE_OVERLAP"
        );
      }
      const leaveType = await leavesRepository.getLeaveType(leave.LeaveTypeID);
      const approvedDays = await leavesRepository.getApprovedDaysUsed(
        leave.EmployeeID,
        leave.LeaveTypeID
      );
      const requestDays = calculateDays(leave.StartDate, leave.EndDate);
      if (approvedDays + requestDays > leaveType.MaxDays) {
        throw new ApiError(
          409,
          "Insufficient leave balance",
          "INSUFFICIENT_LEAVE_BALANCE"
        );
      }
    }
    return leavesRepository.updateStatus(leaveId, leaveStatus, transaction);
  });

const getBalance = async (queryEmployeeId, actor) => {
  const employeeId = resolveEmployeeId(queryEmployeeId, actor);
  return leavesRepository.getLeaveBalances(employeeId);
};

module.exports = {
  requestLeave,
  decideLeave,
  getBalance,
};
