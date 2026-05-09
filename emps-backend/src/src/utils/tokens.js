const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const env = require("../config/env");

const signAccessToken = ({ userId, role, employeeId }) =>
  jwt.sign(
    { sub: userId, role, employeeId },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );

const signRefreshToken = ({ userId, role, employeeId }) =>
  jwt.sign(
    { sub: userId, role, employeeId },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );

const verifyAccessToken = (token) => jwt.verify(token, env.jwt.accessSecret);

const verifyRefreshToken = (token) => jwt.verify(token, env.jwt.refreshSecret);

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
};
