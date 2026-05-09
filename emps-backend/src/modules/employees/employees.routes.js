const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./employees.controller");
const {
  createSchema,
  updateSchema,
  listSchema,
  deleteSchema,
  statusSchema,
  historySchema,
} = require("./employees.schemas");

const router = express.Router();

// includeDeleted query param support added from files3
router.get("/",         authorize(ROLES.ADMIN, ROLES.HR, ROLES.FINANCE), validate(listSchema), controller.list);
router.post("/",        authorize(ROLES.ADMIN, ROLES.HR),                validate(createSchema), controller.create);
router.put("/:id",      authorize(ROLES.ADMIN, ROLES.HR),                validate(updateSchema), controller.update);
router.delete("/:id",   authorize(ROLES.ADMIN, ROLES.HR),                validate(deleteSchema), controller.remove);
router.put(
  "/:id/status",
  authorize(ROLES.ADMIN, ROLES.HR),
  validate(statusSchema),
  controller.setStatus
);
router.get(
  "/:id/history",
  authorize(ROLES.ADMIN, ROLES.HR, ROLES.FINANCE),
  validate(historySchema),
  controller.history
);

module.exports = router;
