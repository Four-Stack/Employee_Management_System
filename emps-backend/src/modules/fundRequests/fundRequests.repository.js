const { query, sql } = require("../../config/db");

const create = async (requestedBy, amount, reason, transaction = null) => {
  const result = await query({
    text: `
      INSERT INTO FundRequests (RequestedBy, Amount, Reason)
      OUTPUT INSERTED.FundRequestID, INSERTED.RequestedBy, INSERTED.Amount, INSERTED.Reason,
             INSERTED.Status, INSERTED.RequestedAt
      VALUES (@requestedBy, @amount, @reason)
    `,
    inputs: [
      { name: "requestedBy", type: sql.Int, value: requestedBy },
      { name: "amount", type: sql.Decimal(12, 2), value: amount },
      { name: "reason", type: sql.VarChar(500), value: reason },
    ],
    transaction,
  });
  return result.recordset[0];
};

const listRequests = async (status = null) => {
  const result = await query({
    text: `
      SELECT fr.FundRequestID, fr.RequestedBy, u.Username, fr.Amount, fr.Reason,
             fr.Status, fr.RequestedAt, fr.ProcessedAt
      FROM FundRequests fr
      INNER JOIN Users u ON u.UserID = fr.RequestedBy
      ${status ? "WHERE fr.Status = @status" : ""}
      ORDER BY fr.RequestedAt DESC
    `,
    inputs: status
      ? [{ name: "status", type: sql.VarChar(20), value: status }]
      : [],
  });
  return result.recordset;
};

const findById = async (fundRequestId) => {
  const result = await query({
    text: `
      SELECT FundRequestID, RequestedBy, Amount, Reason, Status, RequestedAt, ProcessedAt
      FROM FundRequests
      WHERE FundRequestID = @fundRequestId
    `,
    inputs: [{ name: "fundRequestId", type: sql.Int, value: fundRequestId }],
  });
  return result.recordset[0] || null;
};

const updateStatus = async (fundRequestId, status, transaction = null) => {
  const result = await query({
    text: `
      UPDATE FundRequests
      SET Status = @status, ProcessedAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME()
      WHERE FundRequestID = @fundRequestId
      OUTPUT INSERTED.FundRequestID, INSERTED.Status, INSERTED.ProcessedAt
    `,
    inputs: [
      { name: "fundRequestId", type: sql.Int, value: fundRequestId },
      { name: "status", type: sql.VarChar(20), value: status },
    ],
    transaction,
  });
  return result.recordset[0];
};

module.exports = {
  create,
  listRequests,
  findById,
  updateStatus,
};
