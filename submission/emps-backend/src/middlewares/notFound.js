const { sendError } = require("../utils/response");

const notFound = (req, res) =>
  sendError(
    res,
    `Route not found: ${req.method} ${req.originalUrl}`,
    "ROUTE_NOT_FOUND",
    404
  );

module.exports = notFound;
