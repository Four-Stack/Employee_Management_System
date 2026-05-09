const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./leaves.controller");
const { requestSchema, decisionSchema, balanceSchema } = require("./leaves.schemas");

const router = express.Router();

router.post(
  "/request",
  authorize(ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE),
  validate(requestSchema),
  controller.requestLeave
);
router.put(
  "/:id/decision",
  authorize(ROLES.ADMIN, ROLES.HR),
  validate(decisionSchema),
  controller.decideLeave
);
router.get(
  "/balance",
  authorize(ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE, ROLES.FINANCE),
  validate(balanceSchema),
  controller.balance
);


router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.HR, ROLES.FINANCE),
  controller.list
);

module.exports = router;
