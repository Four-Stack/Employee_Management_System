const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./designations.controller");
const {
  createSchema,
  updateSchema,
  deleteSchema,
  listSchema,
} = require("./designations.schemas");

const router = express.Router();

router.get("/", authorize(ROLES.ADMIN, ROLES.HR, ROLES.FINANCE), validate(listSchema), controller.list);
router.post("/", authorize(ROLES.ADMIN), validate(createSchema), controller.create);
router.put("/:id", authorize(ROLES.ADMIN), validate(updateSchema), controller.update);
router.delete("/:id", authorize(ROLES.ADMIN), validate(deleteSchema), controller.remove);

module.exports = router;
