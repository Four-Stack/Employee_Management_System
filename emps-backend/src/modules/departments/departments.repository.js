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

module.exports = {
  listDepartments,
  findByName,
  createDepartment,
  findById,
  updateDepartment,
};
