const { query, sql } = require("../../config/db");

const listAccounts = async () => {
  const result = await query({
    text: `
      SELECT BankAccountID, BankName, AccountNumber, Balance, IsActive, CreatedAt, UpdatedAt
      FROM CompanyBankAccounts
      WHERE IsActive = 1
      ORDER BY BankName
    `,
  });
  return result.recordset;
};

const findById = async (bankAccountId) => {
  const result = await query({
    text: `
      SELECT BankAccountID, BankName, AccountNumber, Balance, IsActive, CreatedAt, UpdatedAt
      FROM CompanyBankAccounts
      WHERE BankAccountID = @bankAccountId
    `,
    inputs: [{ name: "bankAccountId", type: sql.Int, value: bankAccountId }],
  });
  return result.recordset[0] || null;
};

const updateBalance = async (bankAccountId, newBalance, transaction = null) => {
  const result = await query({
    text: `
      UPDATE CompanyBankAccounts
      SET Balance = @newBalance, UpdatedAt = SYSUTCDATETIME()
      WHERE BankAccountID = @bankAccountId
      OUTPUT INSERTED.BankAccountID, INSERTED.BankName, INSERTED.Balance
    `,
    inputs: [
      { name: "bankAccountId", type: sql.Int, value: bankAccountId },
      { name: "newBalance", type: sql.Decimal(12, 2), value: newBalance },
    ],
    transaction,
  });
  return result.recordset[0] || null;
};

const deductBalance = async (bankAccountId, amount, transaction = null) => {
  const result = await query({
    text: `
      UPDATE CompanyBankAccounts
      SET Balance = Balance - @amount, UpdatedAt = SYSUTCDATETIME()
      WHERE BankAccountID = @bankAccountId AND Balance >= @amount
      OUTPUT INSERTED.BankAccountID, INSERTED.BankName, INSERTED.Balance
    `,
    inputs: [
      { name: "bankAccountId", type: sql.Int, value: bankAccountId },
      { name: "amount", type: sql.Decimal(12, 2), value: amount },
    ],
    transaction,
  });
  return result.recordset[0] || null;
};

module.exports = {
  listAccounts,
  findById,
  updateBalance,
  deductBalance,
};
