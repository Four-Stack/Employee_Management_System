const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service = require("./leaves.service");

const requestLeave = catchAsync(async (req, res) => {
  const data = await service.requestLeave(req.body, req.user);
  sendSuccess(res, data, "Leave request submitted", 201);
});

const decideLeave = catchAsync(async (req, res) => {
  const data = await service.decideLeave(
    Number(req.params.id),
    req.body.leaveStatus
  );
  sendSuccess(res, data, "Leave decision recorded");
});

const balance = catchAsync(async (req, res) => {
  const data = await service.getBalance(req.query.employeeId, req.user);
  sendSuccess(res, data, "Leave balance fetched");
});

const list = catchAsync(async (req, res) => {
  const data = await service.list({
    employeeId: req.query.employeeId ? Number(req.query.employeeId) : null,
    status:     req.query.status || null,
  });
  sendSuccess(res, data, "Leaves fetched");
});

module.exports = {
  requestLeave,
  decideLeave,
  balance,
  list,
};
