const { sendError } = require("../utils/response");

const errorHandler = (error, _req, res, _next) => {
  const statusCode = error.statusCode || 500;
  const message = error.message || "Internal server error";
  const errorCode = error.errorCode || "INTERNAL_SERVER_ERROR";
  const details = error.details || null;
  return sendError(res, message, errorCode, statusCode, details);
};

module.exports = errorHandler;
