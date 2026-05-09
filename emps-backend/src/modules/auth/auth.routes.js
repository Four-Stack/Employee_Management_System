const express = require("express");
const validate = require("../../middlewares/validate");
const authController = require("./auth.controller");
const { loginSchema, refreshSchema, logoutSchema } = require("./auth.schemas");

const router = express.Router();

router.post("/login",   validate(loginSchema),   authController.login);
router.post("/refresh", validate(refreshSchema), authController.refresh);
router.post("/logout",  validate(logoutSchema),  authController.logout);

// /me route added from files3 — returns decoded user from token
router.get("/me", require("../../middlewares/auth"), (req, res) => {
  res.json({ success: true, data: req.user, message: "User info" });
});

module.exports = router;
