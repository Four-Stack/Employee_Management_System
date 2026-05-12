const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./departments.controller");
const { createSchema, listSchema, updateSchema, paramsSchema } = require("./departments.schemas");

const router = express.Router();

router.get("/", authorize(ROLES.ADMIN, ROLES.HR), validate(listSchema), controller.list);
router.post("/", authorize(ROLES.ADMIN), validate(createSchema), controller.create);
router.put("/:id", authorize(ROLES.ADMIN), validate(updateSchema), controller.update);
router.delete("/:id", authorize(ROLES.ADMIN), validate({
  body: require("zod").z.object({}).optional().default({}),
  params: paramsSchema,
  query: require("zod").z.object({}).optional().default({}),
}), controller.remove);

module.exports = router;
