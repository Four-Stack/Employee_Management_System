const ApiError = require("../utils/apiError");
const { verifyAccessToken } = require("../utils/tokens");

// ── Primary authenticate middleware ───────────────────────────────────────────
const auth = (req, _res, next) => {
  const authHeader = req.headers.authorization || "";
  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return next(new ApiError(401, "Unauthorized", "UNAUTHORIZED"));
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      userId:     Number(payload.sub),
      role:       payload.role,
      employeeId: payload.employeeId ? Number(payload.employeeId) : null,
      username:   payload.username  || null,
      fullName:   payload.fullName  || null,
    };
    return next();
  } catch (error) {
    return next(new ApiError(401, "Invalid or expired token", "INVALID_TOKEN"));
  }
};

// ── Role guard helper (from files3) ───────────────────────────────────────────
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, `Access denied. Required role(s): ${roles.join(", ")}`, "FORBIDDEN"));
  }
  next();
};

module.exports = auth;
module.exports.requireRole = requireRole;
