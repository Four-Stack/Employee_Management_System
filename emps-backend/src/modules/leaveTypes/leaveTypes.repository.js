const { query, sql } = require("../../config/db");

const list = async () => {
  const result = await query({
    text: `
      SELECT LeaveTypeID, LeaveName, MaxDays, CreatedAt, UpdatedAt
      FROM LeaveTypes
      ORDER BY LeaveTypeID
    `,
  });
  return result.recordset;
};

const findById = async (leaveTypeId) => {
  const result = await query({
    text: `
      SELECT LeaveTypeID, LeaveName, MaxDays
      FROM LeaveTypes
      WHERE LeaveTypeID = @leaveTypeId
    `,
    inputs: [{ name: "leaveTypeId", type: sql.Int, value: leaveTypeId }],
  });
  return result.recordset[0] || null;
};

const findByName = async (leaveName) => {
  const result = await query({
    text: `
      SELECT LeaveTypeID, LeaveName, MaxDays
      FROM LeaveTypes
      WHERE LeaveName = @leaveName
    `,
    inputs: [{ name: "leaveName", type: sql.VarChar(50), value: leaveName }],
  });
  return result.recordset[0] || null;
};

const create = async ({ leaveName, maxDays }) => {
  const result = await query({
    text: `
      INSERT INTO LeaveTypes (LeaveName, MaxDays)
      OUTPUT INSERTED.LeaveTypeID, INSERTED.LeaveName, INSERTED.MaxDays
      VALUES (@leaveName, @maxDays)
    `,
    inputs: [
      { name: "leaveName", type: sql.VarChar(50), value: leaveName },
      { name: "maxDays", type: sql.Int, value: maxDays },
    ],
  });
  return result.recordset[0];
};

const update = async (leaveTypeId, payload) => {
  const result = await query({
    text: `
      UPDATE LeaveTypes
      SET LeaveName = COALESCE(@leaveName, LeaveName),
          MaxDays = COALESCE(@maxDays, MaxDays),
          UpdatedAt = SYSUTCDATETIME()
      OUTPUT INSERTED.LeaveTypeID, INSERTED.LeaveName, INSERTED.MaxDays
      WHERE LeaveTypeID = @leaveTypeId
    `,
    inputs: [
      { name: "leaveTypeId", type: sql.Int, value: leaveTypeId },
      { name: "leaveName", type: sql.VarChar(50), value: payload.leaveName || null },
      {
        name: "maxDays",
        type: sql.Int,
        value: typeof payload.maxDays === "number" ? payload.maxDays : null,
      },
    ],
  });
  return result.recordset[0] || null;
};
const remove = async (leaveTypeId) => {
  await query({
    text: `DELETE FROM Leaves WHERE LeaveTypeID = @leaveTypeId`,
    inputs: [{ name: "leaveTypeId", type: sql.Int, value: leaveTypeId }],
  });

  await query({
    text: `DELETE FROM LeaveTypes WHERE LeaveTypeID = @leaveTypeId`,
    inputs: [{ name: "leaveTypeId", type: sql.Int, value: leaveTypeId }],
  });
};
module.exports = {
  list,
  findById,
  findByName,
  create,
  update,
  remove,
};
