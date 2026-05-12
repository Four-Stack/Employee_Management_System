const { query, sql } = require("../../config/db");

const list = async () => {
  const result = await query({
    text: `
      SELECT d.DesignationID, d.DesignationTitle, d.BasicSalary, d.DepartmentID,
             dept.DepartmentName
      FROM Designations d
      INNER JOIN Departments dept ON dept.DepartmentID = d.DepartmentID
      ORDER BY DesignationID ASC
    `,
  });
  return result.recordset;
};

const findById = async (designationId) => {
  const result = await query({
    text: `
      SELECT DesignationID, DesignationTitle, BasicSalary, DepartmentID
      FROM Designations
      WHERE DesignationID = @designationId
    `,
    inputs: [{ name: "designationId", type: sql.Int, value: designationId }],
  });
  return result.recordset[0] || null;
};

const findByTitle = async (designationTitle) => {
  const result = await query({
    text: `
      SELECT DesignationID, DesignationTitle, BasicSalary, DepartmentID
      FROM Designations
      WHERE DesignationTitle = @designationTitle
    `,
    inputs: [
      { name: "designationTitle", type: sql.VarChar(100), value: designationTitle },
    ],
  });
  return result.recordset[0] || null;
};

const create = async ({ designationTitle, basicSalary, departmentId }) => {
  const result = await query({
    text: `
      INSERT INTO Designations (DesignationTitle, BasicSalary, DepartmentID)
      OUTPUT INSERTED.DesignationID, INSERTED.DesignationTitle, INSERTED.BasicSalary, INSERTED.DepartmentID
      VALUES (@designationTitle, @basicSalary, @departmentId)
    `,
    inputs: [
      { name: "designationTitle", type: sql.VarChar(100), value: designationTitle },
      { name: "basicSalary", type: sql.Decimal(10, 2), value: basicSalary },
      { name: "departmentId", type: sql.Int, value: departmentId },
    ],
  });
  return result.recordset[0];
};

const update = async (designationId, payload) => {
  const result = await query({
    text: `
      UPDATE Designations
      SET DesignationTitle = COALESCE(@designationTitle, DesignationTitle),
          BasicSalary = COALESCE(@basicSalary, BasicSalary),
          DepartmentID = COALESCE(@departmentId, DepartmentID),
          UpdatedAt = SYSUTCDATETIME()
      OUTPUT INSERTED.DesignationID, INSERTED.DesignationTitle, INSERTED.BasicSalary, INSERTED.DepartmentID
      WHERE DesignationID = @designationId
    `,
    inputs: [
      { name: "designationId", type: sql.Int, value: designationId },
      {
        name: "designationTitle",
        type: sql.VarChar(100),
        value: payload.designationTitle || null,
      },
      {
        name: "basicSalary",
        type: sql.Decimal(10, 2),
        value:
          typeof payload.basicSalary === "number" ? payload.basicSalary : null,
      },
      {
        name: "departmentId",
        type: sql.Int,
        value: payload.departmentId || null,
      },
    ],
  });
  return result.recordset[0] || null;
};

const countActiveEmployeesByDesignation = async (designationId) => {
  const result = await query({
    text: `
      SELECT COUNT(1) AS Total
      FROM Employees
      WHERE DesignationID = @designationId
        AND IsDeleted = 0
        AND EmploymentStatus <> 'Resigned'
    `,
    inputs: [
      { name: "designationId", type: sql.Int, value: designationId },
    ],
  });
  return Number(result.recordset[0].Total || 0);
};

const remove = async (designationId) => {
  await query({
    text: `
      DELETE FROM EmploymentHistory
      WHERE OldDesignationID = @designationId
         OR NewDesignationID = @designationId
    `,
    inputs: [{ name: "designationId", type: sql.Int, value: designationId }],
  });

  await query({
    text: `
      DELETE FROM Designations
      WHERE DesignationID = @designationId
    `,
    inputs: [{ name: "designationId", type: sql.Int, value: designationId }],
  });
};
module.exports = {
  list,
  findById,
  findByTitle,
  create,
  update,
  countActiveEmployeesByDesignation,
  remove,
};
