const { query, sql } = require("../../config/db");

const findUserByUsername = async (username) => {
  const result = await query({
    text: `
      SELECT u.UserID, u.EmployeeID, u.Username, u.PasswordHash, u.UserRole, u.IsActive,
             e.IsDeleted
      FROM Users u
      LEFT JOIN Employees e ON e.EmployeeID = u.EmployeeID
      WHERE u.Username = @username
    `,
    inputs: [{ name: "username", type: sql.VarChar(50), value: username }],
  });
  return result.recordset[0] || null;
};

const getUserById = async (userId) => {
  const result = await query({
    text: `
      SELECT u.UserID, u.EmployeeID, u.Username, u.UserRole, u.IsActive,
             e.IsDeleted
      FROM Users u
      LEFT JOIN Employees e ON e.EmployeeID = u.EmployeeID
      WHERE u.UserID = @userId
    `,
    inputs: [{ name: "userId", type: sql.Int, value: userId }],
  });
  return result.recordset[0] || null;
};

const createRefreshToken = async (
  userId,
  tokenHash,
  expiresAt,
  transaction = null
) => {
  await query({
    text: `
      INSERT INTO RefreshTokens (UserID, TokenHash, ExpiresAt, IsRevoked)
      VALUES (@userId, @tokenHash, @expiresAt, 0)
    `,
    inputs: [
      { name: "userId", type: sql.Int, value: userId },
      { name: "tokenHash", type: sql.VarChar(128), value: tokenHash },
      { name: "expiresAt", type: sql.DateTime2, value: expiresAt },
    ],
    transaction,
  });
};

const findRefreshToken = async (tokenHash) => {
  const result = await query({
    text: `
      SELECT rt.RefreshTokenID, rt.UserID, rt.TokenHash, rt.ExpiresAt, rt.IsRevoked
      FROM RefreshTokens rt
      WHERE rt.TokenHash = @tokenHash
    `,
    inputs: [{ name: "tokenHash", type: sql.VarChar(128), value: tokenHash }],
  });
  return result.recordset[0] || null;
};

const revokeRefreshToken = async (tokenHash, transaction = null) => {
  await query({
    text: `
      UPDATE RefreshTokens
      SET IsRevoked = 1
      WHERE TokenHash = @tokenHash
    `,
    inputs: [{ name: "tokenHash", type: sql.VarChar(128), value: tokenHash }],
    transaction,
  });
};

module.exports = {
  findUserByUsername,
  getUserById,
  createRefreshToken,
  findRefreshToken,
  revokeRefreshToken,
};
