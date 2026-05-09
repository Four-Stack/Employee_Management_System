const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./leaveTypes.controller");
const { createSchema, updateSchema, listSchema } = require("./leaveTypes.schemas");

const router = express.Router();

router.get("/", authorize(ROLES.ADMIN, ROLES.HR, ROLES.FINANCE, ROLES.EMPLOYEE), validate(listSchema), controller.list);
router.post("/", authorize(ROLES.ADMIN), validate(createSchema), controller.create);
router.put("/:id", authorize(ROLES.ADMIN), validate(updateSchema), controller.update);

module.exports = router;
