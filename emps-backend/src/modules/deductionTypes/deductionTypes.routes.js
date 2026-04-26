const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./deductionTypes.controller");
const { createSchema, listSchema } = require("./deductionTypes.schemas");

const router = express.Router();

router.get("/", authorize(ROLES.ADMIN, ROLES.HR), validate(listSchema), controller.list);
router.post("/", authorize(ROLES.ADMIN), validate(createSchema), controller.create);

module.exports = router;
