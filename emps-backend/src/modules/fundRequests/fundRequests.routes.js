const express = require("express");
const validate = require("../../middlewares/validate");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./fundRequests.controller");
const { createRequestSchema, getRequestsSchema, processRequestSchema } = require("./fundRequests.schemas");

const router = express.Router();

router.post("/", authorize(ROLES.ADMIN, ROLES.FINANCE), validate(createRequestSchema), controller.createRequest);
router.get("/", authorize(ROLES.ADMIN, ROLES.FINANCE), validate(getRequestsSchema), controller.listRequests);
router.put("/:id/approve", authorize(ROLES.ADMIN, ROLES.FINANCE), validate(processRequestSchema), controller.approveRequest);
router.put("/:id/reject", authorize(ROLES.ADMIN, ROLES.FINANCE), validate(processRequestSchema), controller.rejectRequest);

module.exports = router;
