const express = require("express");
const { sendSuccess } = require("../../utils/response");

const router = express.Router();

router.get("/", (_req, res) => {
  sendSuccess(res, { status: "healthy", timestamp: new Date().toISOString() });
});

module.exports = router;
