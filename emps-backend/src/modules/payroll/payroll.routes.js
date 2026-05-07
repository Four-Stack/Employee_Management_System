const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./payroll.controller");
const {
  calculateSchema,
  processSchema,
  historySchema,
  payslipSchema,
} = require("./payroll.schemas");

const router = express.Router();

router.post("/calculate", authorize(ROLES.ADMIN, ROLES.HR), validate(calculateSchema), controller.calculate);
router.post("/process", authorize(ROLES.ADMIN, ROLES.HR), validate(processSchema), controller.processPayroll);
router.get(
  "/history",
  authorize(ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE, ROLES.FINANCE),
  validate(historySchema),
  controller.history
);
router.get(
  "/payslip/:employeeId/:year/:month",
  authorize(ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE, ROLES.FINANCE),
  validate(payslipSchema),
  controller.payslip
);

module.exports = router;
