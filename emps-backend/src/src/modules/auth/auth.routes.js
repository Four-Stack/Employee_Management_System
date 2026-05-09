const express = require("express");
const validate = require("../../middlewares/validate");
const authController = require("./auth.controller");
const { loginSchema, refreshSchema, logoutSchema } = require("./auth.schemas");

const router = express.Router();

router.post("/login", validate(loginSchema), authController.login);
router.post("/refresh", validate(refreshSchema), authController.refresh);
router.post("/logout", validate(logoutSchema), authController.logout);

module.exports = router;
