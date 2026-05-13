const { query, sql } = require("../../config/db");

const findById = async (leaveId) => {
  const result = await query({
    text: `
      SELECT
        LeaveID,
        EmployeeID,
        LeaveTypeID,
        StartDate,
        EndDate,
        LeaveStatus
      FROM Leaves
      WHERE LeaveID = @leaveId
    `,
    inputs: [
      { name: "leaveId", type: sql.Int, value: leaveId },
    ],
  });

  return result.recordset[0] || null;
};

const hasOverlap = async (
  employeeId,
  startDate,
  endDate,
  ignoreLeaveId = null
) => {
  const result = await query({
    text: `
      SELECT COUNT(*) AS Total
      FROM Leaves
      WHERE EmployeeID = @employeeId
        AND LeaveStatus = 'Approved'
        AND (@ignoreLeaveId IS NULL OR LeaveID <> @ignoreLeaveId)
        AND StartDate <= @endDate
        AND EndDate >= @startDate
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "startDate", type: sql.Date, value: startDate },
      { name: "endDate", type: sql.Date, value: endDate },
      { name: "ignoreLeaveId", type: sql.Int, value: ignoreLeaveId },
    ],
  });

  return result.recordset[0].Total > 0;
};

const create = async (data, transaction = null) => {
  const result = await query({
    text: `
      INSERT INTO Leaves (
        EmployeeID,
        LeaveTypeID,
        StartDate,
        EndDate,
        LeaveStatus,
        Reason
      )

      OUTPUT
        INSERTED.LeaveID,
        INSERTED.EmployeeID,
        INSERTED.LeaveTypeID,
        INSERTED.StartDate,
        INSERTED.EndDate,
        INSERTED.LeaveStatus,
        INSERTED.Reason

      VALUES (
        @employeeId,
        @leaveTypeId,
        @startDate,
        @endDate,
        @leaveStatus,
        @reason
      )
    `,
    inputs: [
      {
        name: "employeeId",
        type: sql.Int,
        value: data.employeeId,
      },
      {
        name: "leaveTypeId",
        type: sql.Int,
        value: data.leaveTypeId,
      },
      {
        name: "startDate",
        type: sql.Date,
        value: data.startDate,
      },
      {
        name: "endDate",
        type: sql.Date,
        value: data.endDate,
      },
      {
        name: "leaveStatus",
        type: sql.VarChar(20),
        value: data.leaveStatus || "Pending",
      },
      {
        name: "reason",
        type: sql.VarChar(500),
        value: data.reason || null,
      },
    ],
    transaction,
  });

  return result.recordset[0];
};

const updateStatus = async (
  leaveId,
  leaveStatus,
  transaction = null
) => {
  const result = await query({
    text: `
      UPDATE Leaves
      SET
        LeaveStatus = @leaveStatus,
        UpdatedAt = SYSUTCDATETIME()

      OUTPUT
        INSERTED.LeaveID,
        INSERTED.EmployeeID,
        INSERTED.LeaveTypeID,
        INSERTED.StartDate,
        INSERTED.EndDate,
        INSERTED.LeaveStatus

      WHERE LeaveID = @leaveId
    `,
    inputs: [
      {
        name: "leaveId",
        type: sql.Int,
        value: leaveId,
      },
      {
        name: "leaveStatus",
        type: sql.VarChar(20),
        value: leaveStatus,
      },
    ],
    transaction,
  });

  return result.recordset[0] || null;
};

const getLeaveType = async (leaveTypeId) => {
  const result = await query({
    text: `
      SELECT
        LeaveTypeID,
        LeaveName,
        MaxDays
      FROM LeaveTypes
      WHERE LeaveTypeID = @leaveTypeId
    `,
    inputs: [
      {
        name: "leaveTypeId",
        type: sql.Int,
        value: leaveTypeId,
      },
    ],
  });

  return result.recordset[0] || null;
};

const getApprovedDaysUsed = async (
  employeeId,
  leaveTypeId
) => {
  const result = await query({
    text: `
      SELECT
        COALESCE(
          SUM(DATEDIFF(DAY, StartDate, EndDate) + 1),
          0
        ) AS DaysUsed

      FROM Leaves

      WHERE EmployeeID = @employeeId
        AND LeaveTypeID = @leaveTypeId
        AND LeaveStatus = 'Approved'
    `,
    inputs: [
      {
        name: "employeeId",
        type: sql.Int,
        value: employeeId,
      },
      {
        name: "leaveTypeId",
        type: sql.Int,
        value: leaveTypeId,
      },
    ],
  });

  return Number(result.recordset[0].DaysUsed);
};

const getLeaveBalances = async (employeeId) => {
  const result = await query({
    text: `
      SELECT
        lt.LeaveTypeID,
        lt.LeaveName,
        lt.MaxDays,

        COALESCE(
          SUM(
            CASE
              WHEN l.LeaveStatus = 'Approved'
              THEN DATEDIFF(DAY, l.StartDate, l.EndDate) + 1
              ELSE 0
            END
          ),
          0
        ) AS ApprovedDays,

        COALESCE(
          SUM(
            CASE
              WHEN l.LeaveStatus = 'Pending'
              THEN DATEDIFF(DAY, l.StartDate, l.EndDate) + 1
              ELSE 0
            END
          ),
          0
        ) AS PendingDays

      FROM LeaveTypes lt

      LEFT JOIN Leaves l
        ON l.LeaveTypeID = lt.LeaveTypeID
       AND l.EmployeeID = @employeeId

      GROUP BY
        lt.LeaveTypeID,
        lt.LeaveName,
        lt.MaxDays

      ORDER BY lt.LeaveName
    `,
    inputs: [
      {
        name: "employeeId",
        type: sql.Int,
        value: employeeId,
      },
    ],
  });

  return result.recordset.map((item) => ({
    leaveTypeId: item.LeaveTypeID,
    leaveName: item.LeaveName,
    maxDays: Number(item.MaxDays),
    approvedDays: Number(item.ApprovedDays),
    pendingDays: Number(item.PendingDays),
    remainingDays:
      Number(item.MaxDays) - Number(item.ApprovedDays),
  }));
};

const list = async ({
  employeeId = null,
  status = null,
} = {}) => {
  const result = await query({
    text: `
      SELECT
        l.LeaveID,
        l.EmployeeID,
        e.FullName,
        l.LeaveTypeID,
        lt.LeaveName,
        l.StartDate,
        l.EndDate,
        l.LeaveStatus,
        l.Reason,
        l.CreatedAt

      FROM Leaves l

      JOIN Employees e
        ON e.EmployeeID = l.EmployeeID

      JOIN LeaveTypes lt
        ON lt.LeaveTypeID = l.LeaveTypeID

      WHERE
        (@employeeId IS NULL OR l.EmployeeID = @employeeId)
        AND (@status IS NULL OR l.LeaveStatus = @status)
        AND ISNULL(e.IsDeleted, 0) = 0

      ORDER BY l.CreatedAt DESC
    `,
    inputs: [
      {
        name: "employeeId",
        type: sql.Int,
        value: employeeId,
      },
      {
        name: "status",
        type: sql.VarChar(20),
        value: status,
      },
    ],
  });

  return result.recordset;
};

module.exports = {
  findById,
  hasOverlap,
  create,
  updateStatus,
  getLeaveType,
  getApprovedDaysUsed,
  getLeaveBalances,
  list,
};