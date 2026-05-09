const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./payroll.service");

const calculate = catchAsync(async (req, res) => {
  const data = await service.calculate(req.body);
  sendSuccess(res, data, "Payroll calculation preview generated");
});

const processPayroll = catchAsync(async (req, res) => {
  const { month, year, bankAccountId } = req.body;
  const data = await service.processPayroll({ month, year, bankAccountId }, req.user);
  res.json({
    success: true,
    data: {
      ...data,
      payslipHTML: undefined,
    },
    message: "Payroll processed successfully",
    errorCode: null,
  });
  if (data.payslipHTML) {
    res.locals.payslipHTML = data.payslipHTML;
  }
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
