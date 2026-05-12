const { query, sql } = require("../../config/db");

const selectEmployeeProjection = `
  e.EmployeeID,
  e.FullName,
  e.CNIC,
  d.DepartmentID,
  dept.DepartmentName,
  d.DesignationTitle AS Designation,
  e.ContactNumber,
  e.EmploymentStatus,
  e.JoinDate,
  e.IsDeleted,
  e.CreatedAt,
  e.UpdatedAt
`;

const list = async ({ status, search, includeDeleted }) => {
  const result = await query({
    text: `
      SELECT ${selectEmployeeProjection}
      FROM Employees e
      INNER JOIN Designations d ON d.DesignationID = e.DesignationID
      INNER JOIN Departments dept ON dept.DepartmentID = d.DepartmentID
      WHERE (@status IS NULL OR e.EmploymentStatus = @status)
        AND (@includeDeleted = 1 OR e.IsDeleted = 0)
        AND (
          @search IS NULL
          OR e.FullName LIKE CONCAT('%', @search, '%')
          OR e.CNIC LIKE CONCAT('%', @search, '%')
          OR d.DesignationTitle LIKE CONCAT('%', @search, '%')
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
      SELECT ${selectEmployeeProjection}
      FROM Employees e
      INNER JOIN Designations d ON d.DesignationID = e.DesignationID
      INNER JOIN Departments dept ON dept.DepartmentID = d.DepartmentID
      WHERE e.EmployeeID = @employeeId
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

const findDesignationForAssignment = async (
  { designation, departmentId = null },
  transaction = null
) => {
  const result = await query({
    text: `
      SELECT DesignationID, DesignationTitle, DepartmentID
      FROM Designations
      WHERE DesignationTitle = @designation
        AND (@departmentId IS NULL OR DepartmentID = @departmentId)
    `,
    inputs: [
      { name: "designation", type: sql.VarChar(100), value: designation },
      { name: "departmentId", type: sql.Int, value: departmentId },
    ],
    transaction,
  });
  return result.recordset[0] || null;
};

const create = async (payload, transaction = null) => {
  // OUTPUT all needed columns directly — avoids a second query inside the
  // open transaction which causes SQL Server to deadlock on its own row lock.
  const result = await query({
    text: `
      INSERT INTO Employees (
        FullName, CNIC, DesignationID, ContactNumber,
        EmploymentStatus, JoinDate, IsDeleted
      )
      OUTPUT
        INSERTED.EmployeeID,
        INSERTED.FullName,
        INSERTED.CNIC,
        INSERTED.DesignationID,
        INSERTED.ContactNumber,
        INSERTED.EmploymentStatus,
        INSERTED.JoinDate,
        INSERTED.IsDeleted,
        INSERTED.CreatedAt,
        INSERTED.UpdatedAt
      VALUES (
        @fullName, @cnic, @designationId, @contactNumber,
        @employmentStatus, @joinDate, 0
      )
    `,
    inputs: [
      { name: "fullName",         type: sql.VarChar(100), value: payload.fullName },
      { name: "cnic",             type: sql.VarChar(25),  value: payload.cnic },
      { name: "designationId",    type: sql.Int,          value: payload.designationId },
      { name: "contactNumber",    type: sql.VarChar(20),  value: payload.contactNumber },
      { name: "employmentStatus", type: sql.VarChar(20),  value: payload.employmentStatus },
      { name: "joinDate",         type: sql.Date,         value: payload.joinDate },
    ],
    transaction,
  });

  const row = result.recordset[0];
  // Return a shape compatible with the rest of the service
  // Full projection (with joins) happens after the transaction commits via findById
  return {
    EmployeeID:       row.EmployeeID,
    FullName:         row.FullName,
    CNIC:             row.CNIC,
    DesignationID:    row.DesignationID,
    ContactNumber:    row.ContactNumber,
    EmploymentStatus: row.EmploymentStatus,
    JoinDate:         row.JoinDate,
    IsDeleted:        row.IsDeleted,
    CreatedAt:        row.CreatedAt,
    UpdatedAt:        row.UpdatedAt,
  };
};

const update = async (employeeId, payload, transaction = null) => {
  await query({
    text: `
      UPDATE Employees
      SET FullName = COALESCE(@fullName, FullName),
          CNIC = COALESCE(@cnic, CNIC),
          DesignationID = COALESCE(@designationId, DesignationID),
          ContactNumber = COALESCE(@contactNumber, ContactNumber),
          EmploymentStatus = COALESCE(@employmentStatus, EmploymentStatus),
          JoinDate = COALESCE(@joinDate, JoinDate),
          UpdatedAt = SYSUTCDATETIME()
      WHERE EmployeeID = @employeeId
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      { name: "fullName", type: sql.VarChar(100), value: payload.fullName || null },
      { name: "cnic", type: sql.VarChar(25), value: payload.cnic || null },
      { name: "designationId", type: sql.Int, value: payload.designationId || null },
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
  return findById(employeeId);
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
  const oldDesignationRecord =
    oldDesignation &&
    (await findDesignationForAssignment({
      designation: oldDesignation,
      departmentId: null,
    }, transaction));
  const newDesignationRecord =
    newDesignation &&
    (await findDesignationForAssignment({
      designation: newDesignation,
      departmentId: null,
    }, transaction));

  await query({
    text: `
      INSERT INTO EmploymentHistory (
        EmployeeID, OldDesignationID, NewDesignationID, ChangeDate, ChangedBy
      )
      VALUES (
        @employeeId,
        @oldDesignationId,
        @newDesignationId,
        CAST(SYSUTCDATETIME() AS DATE),
        @changedBy
      )
    `,
    inputs: [
      { name: "employeeId", type: sql.Int, value: employeeId },
      {
        name: "oldDesignationId",
        type: sql.Int,
        value: oldDesignationRecord ? oldDesignationRecord.DesignationID : null,
      },
      {
        name: "newDesignationId",
        type: sql.Int,
        value: newDesignationRecord ? newDesignationRecord.DesignationID : null,
      },
      { name: "changedBy", type: sql.VarChar(100), value: changedBy },
    ],
    transaction,
  });
};

const listHistory = async (employeeId) => {
  const result = await query({
    text: `
      SELECT h.HistoryID, h.EmployeeID,
             oldD.DesignationTitle AS OldDesignation,
             newD.DesignationTitle AS NewDesignation,
             h.ChangeDate, h.ChangedBy
      FROM EmploymentHistory h
      LEFT JOIN Designations oldD ON oldD.DesignationID = h.OldDesignationID
      LEFT JOIN Designations newD ON newD.DesignationID = h.NewDesignationID
      WHERE h.EmployeeID = @employeeId
      ORDER BY h.ChangeDate DESC, h.HistoryID DESC
    `,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
  });
  return result.recordset;
};

const createDesignation = async ({ designationTitle, departmentId, basicSalary = 0 }, transaction = null) => {
  const result = await query({
    text: `
      INSERT INTO Designations (DesignationTitle, DepartmentID, BasicSalary)
      OUTPUT INSERTED.DesignationID, INSERTED.DesignationTitle, INSERTED.DepartmentID
      VALUES (@designationTitle, @departmentId, @basicSalary)
    `,
    inputs: [
      { name: "designationTitle", type: sql.VarChar(100), value: designationTitle },
      { name: "departmentId",     type: sql.Int,          value: departmentId },
      { name: "basicSalary",      type: sql.Decimal(10,2),value: basicSalary },
    ],
    transaction,
  });
  return result.recordset[0];
};

const createUser = async ({ employeeId, username, passwordHash, userRole = "Employee" }, transaction = null) => {
  const result = await query({
    text: `
      INSERT INTO Users (EmployeeID, Username, PasswordHash, UserRole, IsActive)
      OUTPUT INSERTED.UserID, INSERTED.Username, INSERTED.UserRole
      VALUES (@employeeId, @username, @passwordHash, @userRole, 1)
    `,
    inputs: [
      { name: "employeeId",   type: sql.Int,         value: employeeId },
      { name: "username",     type: sql.VarChar(50),  value: username },
      { name: "passwordHash", type: sql.VarChar(255), value: passwordHash },
      { name: "userRole",     type: sql.VarChar(20),  value: userRole },
    ],
    transaction,
  });
  return result.recordset[0];
};

const findUserByEmployeeId = async (employeeId) => {
  const result = await query({
    text: `SELECT UserID, Username, UserRole FROM Users WHERE EmployeeID = @employeeId`,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
  });
  return result.recordset[0] || null;
};
const hardDeleteEmployeeRelations = async (employeeId, transaction = null) => {

    await query({
  text: `DELETE FROM EmploymentHistory WHERE EmployeeID = @employeeId`,
  inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
  transaction,
});

  await query({
    text: `DELETE FROM Attendance WHERE EmployeeID = @employeeId`,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });

  await query({
    text: `DELETE FROM Leaves WHERE EmployeeID = @employeeId`,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });

  await query({
    text: `DELETE FROM Overtime WHERE EmployeeID = @employeeId`,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });

  await query({
    text: `DELETE FROM Deductions WHERE EmployeeID = @employeeId`,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });

  await query({
    text: `DELETE FROM Payroll WHERE EmployeeID = @employeeId`,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });

  await query({
    text: `DELETE FROM Users WHERE EmployeeID = @employeeId`,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });

  await query({
    text: `DELETE FROM Employees WHERE EmployeeID = @employeeId`,
    inputs: [{ name: "employeeId", type: sql.Int, value: employeeId }],
    transaction,
  });
};
module.exports = {
  list,
  findById,
  findByCnic,
  findDesignationForAssignment,
  createDesignation,
  create,
  update,
  setStatus,
  softDelete,
  pendingDependencyCounts,
  insertHistory,
  listHistory,
  createUser,
  findUserByEmployeeId,
  hardDeleteEmployeeRelations,
};
