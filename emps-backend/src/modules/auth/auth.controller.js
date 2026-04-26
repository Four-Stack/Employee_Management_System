const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const authService = require("./auth.service");

const login = catchAsync(async (req, res) => {
  const data = await authService.login(req.body);
  sendSuccess(res, data, "Login successful");
});

const refresh = catchAsync(async (req, res) => {
  const data = await authService.refresh(req.body);
  sendSuccess(res, data, "Token refreshed");
});

const logout = catchAsync(async (req, res) => {
  const data = await authService.logout(req.body);
  sendSuccess(res, data, "Logged out");
});

module.exports = {
  login,
  refresh,
  logout,
};
