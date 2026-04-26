const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./payroll.service");

const calculate = catchAsync(async (req, res) => {
  const data = await service.calculate(req.body);
  sendSuccess(res, data, "Payroll calculation preview generated");
});

const processPayroll = catchAsync(async (req, res) => {
  const data = await service.processPayroll(req.body, req.user);
  sendSuccess(res, data, "Payroll processed successfully");
});

const history = catchAsync(async (req, res) => {
  const data = await service.history(req.query, req.user);
  sendSuccess(res, data, "Payroll history fetched");
});

const payslip = catchAsync(async (req, res) => {
  const data = await service.payslip(
    {
      employeeId: Number(req.params.employeeId),
      month: Number(req.params.month),
      year: Number(req.params.year),
    },
    req.user
  );
  sendSuccess(res, data, "Payslip fetched");
});

module.exports = {
  calculate,
  processPayroll,
  history,
  payslip,
};
