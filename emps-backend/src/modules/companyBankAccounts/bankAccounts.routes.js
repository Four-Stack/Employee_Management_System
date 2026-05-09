const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./bankAccounts.controller");
const { getAccountsSchema, getAccountByIdSchema, updateBalanceSchema } = require("./bankAccounts.schemas");

const router = express.Router();

router.get("/", authorize(ROLES.ADMIN, ROLES.HR, ROLES.FINANCE), validate(getAccountsSchema), controller.listAccounts);
router.get("/:id", authorize(ROLES.ADMIN, ROLES.HR, ROLES.FINANCE), validate(getAccountByIdSchema), controller.getAccount);
router.put("/:id/balance", authorize(ROLES.ADMIN, ROLES.FINANCE), validate(updateBalanceSchema), controller.updateBalance);

module.exports = router;
