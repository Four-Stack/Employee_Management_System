const service = require("./bankAccounts.service");

const listAccounts = async (req, res, next) => {
  try {
    const accounts = await service.listAccounts();
    res.json(accounts);
  } catch (error) {
    next(error);
  }
};

const getAccount = async (req, res, next) => {
  try {
    const account = await service.getAccount(req.params.id);
    res.json(account);
  } catch (error) {
    next(error);
  }
};

const updateBalance = async (req, res, next) => {
  try {
    const { amount, operation } = req.body;
    const account = await service.updateBalance(req.params.id, amount, operation);
    res.json(account);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listAccounts,
  getAccount,
  updateBalance,
};
