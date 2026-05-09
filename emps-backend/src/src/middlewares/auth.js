const ApiError = require("../utils/apiError");
const { verifyAccessToken } = require("../utils/tokens");

const auth = (req, _res, next) => {
  const authHeader = req.headers.authorization || "";
  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return next(new ApiError(401, "Unauthorized", "UNAUTHORIZED"));
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      userId: Number(payload.sub),
      role: payload.role,
      employeeId: payload.employeeId ? Number(payload.employeeId) : null,
    };
    return next();
  } catch (error) {
    return next(new ApiError(401, "Invalid or expired token", "INVALID_TOKEN"));
  }
};

module.exports = auth;
