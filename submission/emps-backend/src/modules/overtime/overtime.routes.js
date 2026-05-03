const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./overtime.controller");
const {
  createRateSchema,
  createRecordSchema,
  summarySchema,
  listRatesSchema,
} = require("./overtime.schemas");

const router = express.Router();

router.get("/rates", authorize(ROLES.ADMIN, ROLES.HR), validate(listRatesSchema), controller.listRates);
router.post("/rates", authorize(ROLES.ADMIN), validate(createRateSchema), controller.upsertRate);
router.post("/records", authorize(ROLES.ADMIN, ROLES.HR), validate(createRecordSchema), controller.record);
router.get("/summary", authorize(ROLES.ADMIN, ROLES.HR), validate(summarySchema), controller.summary);

module.exports = router;
