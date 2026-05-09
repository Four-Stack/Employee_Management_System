const express = require("express");
const authorize = require("../../middlewares/authorize");
const ROLES = require("../../constants/roles");
const controller = require("./dashboard.controller");

const router = express.Router();

// All dashboard routes require Admin or HR role
const allowedRoles = [ROLES.ADMIN, ROLES.HR];

/**
 * GET /api/dashboard
 * Returns all four dashboard widgets in a single response.
 * Preferred endpoint — frontend should use this for the initial load.
 */
router.get("/", authorize(...allowedRoles), controller.getDashboard);

/**
 * Granular endpoints (useful for partial refreshes / lazy-loading widgets)
 */
router.get("/summary",               authorize(...allowedRoles), controller.getSummary);
router.get("/weekly-attendance",     authorize(...allowedRoles), controller.getWeeklyAttendance);
router.get("/department-attendance", authorize(...allowedRoles), controller.getDepartmentAttendance);
router.get("/latest-leaves",         authorize(...allowedRoles), controller.getLatestLeaves);

module.exports = router;
