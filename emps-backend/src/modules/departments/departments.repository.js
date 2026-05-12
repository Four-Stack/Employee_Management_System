const { query, sql } = require("../../config/db");

const listDepartments = async () => {
  const result = await query({
    text: `
      SELECT DepartmentID, DepartmentName, IsActive, CreatedAt, UpdatedAt
      FROM Departments
      ORDER BY DepartmentID ASC
    `,
  });
  return result.recordset;
};

const findByName = async (departmentName) => {
  const result = await query({
    text: `
      SELECT DepartmentID, DepartmentName, IsActive
      FROM Departments
      WHERE DepartmentName = @departmentName
    `,
    inputs: [
      { name: "departmentName", type: sql.VarChar(50), value: departmentName },
    ],
  });
  return result.recordset[0] || null;
};

const createDepartment = async (departmentName) => {
  const result = await query({
    text: `
      INSERT INTO Departments (DepartmentName, IsActive)
      OUTPUT INSERTED.DepartmentID, INSERTED.DepartmentName, INSERTED.IsActive
      VALUES (@departmentName, 1)
    `,
    inputs: [
      { name: "departmentName", type: sql.VarChar(50), value: departmentName },
    ],
  });
  return result.recordset[0];
};

const findById = async (departmentId) => {
  const result = await query({
    text: `
      SELECT DepartmentID, DepartmentName, IsActive
      FROM Departments
      WHERE DepartmentID = @departmentId
    `,
    inputs: [{ name: "departmentId", type: sql.Int, value: departmentId }],
  });
  return result.recordset[0] || null;
};

const updateDepartment = async (departmentId, departmentName) => {
  const result = await query({
    text: `
      UPDATE Departments
      SET DepartmentName = @departmentName, UpdatedAt = SYSUTCDATETIME()
      OUTPUT INSERTED.DepartmentID, INSERTED.DepartmentName, INSERTED.IsActive
      WHERE DepartmentID = @departmentId
    `,
    inputs: [
      { name: "departmentId", type: sql.Int, value: departmentId },
      { name: "departmentName", type: sql.VarChar(50), value: departmentName },
    ],
  });
  return result.recordset[0] || null;
};
const deleteDepartment = async (departmentId) => {
  await query({
    text: `
      DELETE FROM EmploymentHistory
      WHERE EmployeeID IN (
        SELECT EmployeeID FROM Employees
        WHERE DesignationID IN (
          SELECT DesignationID FROM Designations WHERE DepartmentID = @departmentId
        )
      )
      OR OldDesignationID IN (
        SELECT DesignationID FROM Designations WHERE DepartmentID = @departmentId
      )
      OR NewDesignationID IN (
        SELECT DesignationID FROM Designations WHERE DepartmentID = @departmentId
      )
    `,
    inputs: [{ name: "departmentId", type: sql.Int, value: departmentId }],
  });

  await query({
    text: `
      DELETE FROM Employees
      WHERE DesignationID IN (
        SELECT DesignationID FROM Designations WHERE DepartmentID = @departmentId
      )
    `,
    inputs: [{ name: "departmentId", type: sql.Int, value: departmentId }],
  });

  await query({
    text: `
      DELETE FROM Designations
      WHERE DepartmentID = @departmentId
    `,
    inputs: [{ name: "departmentId", type: sql.Int, value: departmentId }],
  });

  await query({
    text: `
      DELETE FROM Departments
      WHERE DepartmentID = @departmentId
    `,
    inputs: [{ name: "departmentId", type: sql.Int, value: departmentId }],
  });
};
module.exports = {
  listDepartments,
  findByName,
  createDepartment,
  findById,
  updateDepartment,
  deleteDepartment,
};
