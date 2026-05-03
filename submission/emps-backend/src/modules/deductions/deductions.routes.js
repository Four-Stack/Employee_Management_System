const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./deductions.controller");
const { createSchema, latePenaltySchema, reportSchema } = require("./deductions.schemas");

const router = express.Router();

router.post("/", authorize(ROLES.ADMIN, ROLES.HR), validate(createSchema), controller.create);
router.post(
  "/late-penalty/run",
  authorize(ROLES.ADMIN, ROLES.HR),
  validate(latePenaltySchema),
  controller.latePenaltyRun
);
router.get("/report", authorize(ROLES.ADMIN, ROLES.HR), validate(reportSchema), controller.report);

module.exports = router;
