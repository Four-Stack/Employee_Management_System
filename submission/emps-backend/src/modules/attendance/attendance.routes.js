const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./attendance.controller");
const {
  markSchema,
  historySchema,
  monthlySummarySchema,
  workingDaysSchema,
} = require("./attendance.schemas");

const router = express.Router();

router.post("/mark", authorize(ROLES.ADMIN, ROLES.HR), validate(markSchema), controller.mark);
router.get("/history", authorize(ROLES.ADMIN, ROLES.HR), validate(historySchema), controller.history);
router.get(
  "/monthly-summary",
  authorize(ROLES.ADMIN, ROLES.HR),
  validate(monthlySummarySchema),
  controller.monthlySummary
);
router.get(
  "/working-days",
  authorize(ROLES.ADMIN, ROLES.HR),
  validate(workingDaysSchema),
  controller.workingDays
);

module.exports = router;
