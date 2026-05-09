const service = require("./bankAccounts.service");
const { sendSuccess } = require("../../utils/response");

const listAccounts = async (req, res, next) => {
  try {
    const accounts = await service.listAccounts();
    sendSuccess(res, accounts);
  } catch (error) {
    next(error);
  }
};

const getAccount = async (req, res, next) => {
  try {
    const account = await service.getAccount(req.params.id);
    sendSuccess(res, account);
  } catch (error) {
    next(error);
  }
};

const updateBalance = async (req, res, next) => {
  try {
    const { amount, operation } = req.body;
    const account = await service.updateBalance(req.params.id, amount, operation);
    sendSuccess(res, account);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listAccounts,
  getAccount,
  updateBalance,
};
