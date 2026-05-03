const { query, sql } = require("../../config/db");

const list = async (includeInactive = false) => {
  const result = await query({
    text: `
      SELECT DeductionTypeID, TypeName, IsActive
      FROM DeductionTypes
      WHERE (@includeInactive = 1 OR IsActive = 1)
      ORDER BY TypeName
    `,
    inputs: [{ name: "includeInactive", type: sql.Bit, value: includeInactive ? 1 : 0 }],
  });
  return result.recordset;
};

const findByName = async (typeName) => {
  const result = await query({
    text: `
      SELECT DeductionTypeID, TypeName, IsActive
      FROM DeductionTypes
      WHERE TypeName = @typeName
    `,
    inputs: [{ name: "typeName", type: sql.VarChar(50), value: typeName }],
  });
  return result.recordset[0] || null;
};

const create = async ({ typeName, isActive }) => {
  const result = await query({
    text: `
      INSERT INTO DeductionTypes (TypeName, IsActive)
      OUTPUT INSERTED.DeductionTypeID, INSERTED.TypeName, INSERTED.IsActive
      VALUES (@typeName, @isActive)
    `,
    inputs: [
      { name: "typeName", type: sql.VarChar(50), value: typeName },
      { name: "isActive", type: sql.Bit, value: isActive ? 1 : 0 },
    ],
  });
  return result.recordset[0];
};

module.exports = {
  list,
  findByName,
  create,
};
