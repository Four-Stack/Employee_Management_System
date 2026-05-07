const ApiError = require("../../utils/apiError");
const repository = require("./bankAccounts.repository");

const listAccounts = async () => {
  return repository.listAccounts();
};

const getAccount = async (bankAccountId) => {
  const account = await repository.findById(bankAccountId);
  if (!account) {
    throw new ApiError(404, "Bank account not found", "BANK_ACCOUNT_NOT_FOUND");
  }
  return account;
};

const updateBalance = async (bankAccountId, amount, operation) => {
  const account = await repository.findById(bankAccountId);
  if (!account) {
    throw new ApiError(404, "Bank account not found", "BANK_ACCOUNT_NOT_FOUND");
  }

  let newBalance;
  if (operation === "add") {
    newBalance = Number(account.Balance) + Number(amount);
  } else if (operation === "deduct") {
    newBalance = Number(account.Balance) - Number(amount);
    if (newBalance < 0) {
      throw new ApiError(409, "Insufficient balance", "INSUFFICIENT_BALANCE");
    }
  } else {
    throw new ApiError(400, "Invalid operation", "INVALID_OPERATION");
  }

  return repository.updateBalance(bankAccountId, newBalance);
};

module.exports = {
  listAccounts,
  getAccount,
  updateBalance,
};
