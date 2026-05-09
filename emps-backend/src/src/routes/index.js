const express = require("express");
const auth = require("../middlewares/auth");
const healthRoutes = require("../modules/health/health.routes");
const authRoutes = require("../modules/auth/auth.routes");
const employeeRoutes = require("../modules/employees/employees.routes");
const departmentRoutes = require("../modules/departments/departments.routes");
const designationRoutes = require("../modules/designations/designations.routes");
const attendanceRoutes = require("../modules/attendance/attendance.routes");
const leaveTypeRoutes = require("../modules/leaveTypes/leaveTypes.routes");
const leaveRoutes = require("../modules/leaves/leaves.routes");
const overtimeRoutes = require("../modules/overtime/overtime.routes");
const deductionTypeRoutes = require("../modules/deductionTypes/deductionTypes.routes");
const deductionRoutes = require("../modules/deductions/deductions.routes");
const payrollRoutes = require("../modules/payroll/payroll.routes");
const bankAccountRoutes = require("../modules/companyBankAccounts/bankAccounts.routes");
const fundRequestRoutes = require("../modules/fundRequests/fundRequests.routes");
const dashboardRoutes = require("../modules/dashboard/dashboard.routes");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);

router.use(auth);
router.use("/employees", employeeRoutes);
router.use("/departments", departmentRoutes);
router.use("/designations", designationRoutes);
router.use("/attendance", attendanceRoutes);
router.use("/leave-types", leaveTypeRoutes);
router.use("/leaves", leaveRoutes);
router.use("/overtime", overtimeRoutes);
router.use("/deduction-types", deductionTypeRoutes);
router.use("/deductions", deductionRoutes);
router.use("/payroll", payrollRoutes);
router.use("/bank-accounts", bankAccountRoutes);
router.use("/fund-requests", fundRequestRoutes);
router.use("/dashboard", dashboardRoutes);

module.exports = router;
