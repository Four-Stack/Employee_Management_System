const { query, sql } = require("../../config/db");

const list = async ({ status, search, includeDeleted }) => {
  const result = await query({
    text: `
      SELECT e.EmployeeID, e.FullName, e.CNIC, e.DepartmentID, d.DepartmentName,
             e.Designation, e.ContactNumber, e.EmploymentStatus, e.JoinDate,
             e.IsDeleted, e.CreatedAt, e.UpdatedAt
      FROM Employees e
      INNER JOIN Departments d ON d.DepartmentID = e.DepartmentID
      WHERE (@status IS NULL OR e.EmploymentStatus = @status)
        AND (@includeDeleted = 1 OR e.IsDeleted = 0)
        AND (
          @search IS NULL
          OR e.FullName LIKE CONCAT('%', @search, '%')
          OR e.CNIC LIKE CONCAT('%', @search, '%')
          OR e.Designation LIKE CONCAT('%', @search, '%')
        )
      ORDER BY e.EmployeeID DESC
    `,
    inputs: [
      { name: "status", type: sql.VarChar(20), value: status || null },
      { name: "includeDeleted", type: sql.Bit, value: includeDeleted ? 1 : 0 },
      { name: "search", type: sql.VarChar(100), value: search || null },
    ],
  });
  return result.recordset;
};

const findById = async (employeeId) => {
  const result = await query({
    text: `
      SELECT EmployeeID, FullName, CNIC, DepartmentID, Designation, ContactNumber,
             EmploymentStatus, JoinDate, IsDeleted
      FROM Employees
      WHERE EmployeeID = @employeeId
    `,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
  });
  return result.recordset[0] || null;
};

const findByCnic = async (cnic) => {
  const result = await query({
    text: `
      SELECT EmployeeID, CNIC
      FROM Employees
      WHERE CNIC = @cnic
    `,
    inputs: [{ name: "cnic", type: sql.VarChar(25), value: cnic }],
  });
  return result.recordset[0] || null;
};

const create = async (payload, transaction = null) => {
  const result = await query({
    text: `
      INSERT INTO Employees (
        FullName, CNIC, DepartmentID, Designation, ContactNumber,
        EmploymentStatus, JoinDate, IsDeleted
      )
      OUTPUT INSERTED.EmployeeID, INSERTED.FullName, INSERTED.CNIC, INSERTED.DepartmentID,
             INSERTED.Designation, INSERTED.ContactNumber, INSERTED.EmploymentStatus,
             INSERTED.JoinDate, INSERTED.IsDeleted
      VALUES (
        @fullName, @cnic, @departmentId, @designation, @contactNumber,
        @employmentStatus, @joinDate, 0
      )
    `,
    inputs: [
      { name: "fullName", type: sql.VarChar(100), value: payload.fullName },
      { name: "cnic", type: sql.VarChar(25), value: payload.cnic },
      { name: "departmentId", type: sql.Int, value: payload.departmentId },
      { name: "designation", type: sql.VarChar(100), value: payload.designation },
      {
        name: "contactNumber",
        type: sql.VarChar(20),
        value: payload.contactNumber,
      },
      {
        name: "employmentStatus",
        type: sql.VarChar(20),
        value: payload.employmentStatus,
      },
      { name: "joinDate", type: sql.Date, value: payload.joinDate },
    ],
    transaction,
  });
  return result.recordset[0];
};

const update = async (employeeId, payload, transaction = null) => {
  const result = await query({
    text: `
      UPDATE Employees
      SET FullName = COALESCE(@fullName, FullName),
          CNIC = COALESCE(@cnic, CNIC),
          DepartmentID = COALESCE(@departmentId, DepartmentID),
          Designation = COALESCE(@designation, Designation),
          ContactNumber = COALESCE(@contactNumber, ContactNumber),
          EmploymentStatus = COALESCE(@employmentStatus, EmploymentStatus),
          JoinDate = COALESCE(@joinDate, JoinDate),
          UpdatedAt = SYSUTCDATETIME()
      OUTPUT INSERTED.EmployeeID, INSERTED.FullName, INSERTED.CNIC, INSERTED.DepartmentID,
             INSERTED.Designation, INSERTED.ContactNumber, INSERTED.EmploymentStatus,
             INSERTED.JoinDate, INSERTED.IsDeleted
      WHERE EmployeeID = @employeeId
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "fullName", type: sql.VarChar(100), value: payload.fullName || null },
      { name: "cnic", type: sql.VarChar(25), value: payload.cnic || null },
      {
        name: "departmentId",
        type: sql.Int,
        value: payload.departmentId || null,
      },
      {
        name: "designation",
        type: sql.VarChar(100),
        value: payload.designation || null,
      },
      {
        name: "contactNumber",
        type: sql.VarChar(20),
        value: payload.contactNumber || null,
      },
      {
        name: "employmentStatus",
        type: sql.VarChar(20),
        value: payload.employmentStatus || null,
      },
      { name: "joinDate", type: sql.Date, value: payload.joinDate || null },
    ],
    transaction,
  });
  return result.recordset[0] || null;
};

const setStatus = async (employeeId, employmentStatus) =>
  update(employeeId, { employmentStatus });

const softDelete = async (employeeId, transaction = null) => {
  await query({
    text: `
      UPDATE Employees
      SET IsDeleted = 1,
          EmploymentStatus = 'Resigned',
          UpdatedAt = SYSUTCDATETIME()
      WHERE EmployeeID = @employeeId
    `,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });
  await query({
    text: `
      UPDATE Users
      SET IsActive = 0,
          UpdatedAt = SYSUTCDATETIME()
      WHERE EmployeeID = @employeeId
    `,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });
};

const pendingDependencyCounts = async (employeeId) => {
  const result = await query({
    text: `
      SELECT
        (SELECT COUNT(1) FROM Leaves WHERE EmployeeID = @employeeId AND LeaveStatus = 'Pending') AS PendingLeaves,
        (SELECT COUNT(1) FROM Payroll WHERE EmployeeID = @employeeId) AS PayrollRecords
    `,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
  });
  return result.recordset[0];
};

const insertHistory = async (
  employeeId,
  oldDesignation,
  newDesignation,
  changedBy,
  transaction = null
) => {
  await query({
    text: `
      INSERT INTO EmploymentHistory (
        EmployeeID, OldDesignation, NewDesignation, ChangeDate, ChangedBy
      )
      VALUES (@employeeId, @oldDesignation, @newDesignation, CAST(SYSUTCDATETIME() AS DATE), @changedBy)
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "oldDesignation", type: sql.VarChar(100), value: oldDesignation },
      { name: "newDesignation", type: sql.VarChar(100), value: newDesignation },
      { name: "changedBy", type: sql.VarChar(100), value: changedBy },
    ],
    transaction,
  });
};

const listHistory = async (employeeId) => {
  const result = await query({
    text: `
      SELECT HistoryID, EmployeeID, OldDesignation, NewDesignation, ChangeDate, ChangedBy
      FROM EmploymentHistory
      WHERE EmployeeID = @employeeId
      ORDER BY ChangeDate DESC, HistoryID DESC
    `,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
  });
  return result.recordset;
};

module.exports = {
  list,
  findById,
  findByCnic,
  create,
  update,
  setStatus,
  softDelete,
  pendingDependencyCounts,
  insertHistory,
  listHistory,
};
