const ApiError = require("../../utils/apiError");
const { comparePassword } = require("../../utils/password");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} = require("../../utils/tokens");
const { withTransaction } = require("../../config/db");
const authRepository = require("./auth.repository");

const parseJwtExpiryToDate = (token) => {
  const payload = verifyRefreshToken(token);
  return new Date(payload.exp * 1000);
};

const toPublicUser = (user) => ({
  userId: user.UserID,
  employeeId: user.EmployeeID,
  username: user.Username,
  role: user.UserRole,
});

const validateUserActive = (user) => {
  if (!user || !user.IsActive) {
    throw new ApiError(401, "Invalid credentials", "INVALID_CREDENTIALS");
  }
  if (user.UserRole === "Employee" && user.IsDeleted) {
    throw new ApiError(403, "Employee account is inactive", "ACCOUNT_INACTIVE");
  }
};

const issueTokenPair = async ({ userId, role, employeeId }, oldRefreshHash = null) =>
  withTransaction(async (transaction) => {
    if (oldRefreshHash) {
      await authRepository.revokeRefreshToken(oldRefreshHash, transaction);
    }
    const accessToken = signAccessToken({ userId, role, employeeId });
    const refreshToken = signRefreshToken({ userId, role, employeeId });
    const refreshTokenHash = hashToken(refreshToken);
    const expiresAt = parseJwtExpiryToDate(refreshToken);

    await authRepository.createRefreshToken(
      userId,
      refreshTokenHash,
      expiresAt,
      transaction
    );

    return {
      accessToken,
      refreshToken,
    };
  });

const login = async ({ username, password }) => {
  const user = await authRepository.findUserByUsername(username);
  validateUserActive(user);

  const passwordOk = await comparePassword(password, user.PasswordHash);
  if (!passwordOk) {
    throw new ApiError(401, "Invalid credentials", "INVALID_CREDENTIALS");
  }

  const tokens = await issueTokenPair({
    userId: user.UserID,
    role: user.UserRole,
    employeeId: user.EmployeeID,
  });

  return {
    user: toPublicUser(user),
    ...tokens,
  };
};

const refresh = async ({ refreshToken }) => {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new ApiError(401, "Invalid refresh token", "INVALID_REFRESH_TOKEN");
  }

  const refreshHash = hashToken(refreshToken);
  const existing = await authRepository.findRefreshToken(refreshHash);
  if (!existing || existing.IsRevoked) {
    throw new ApiError(401, "Refresh token revoked", "REFRESH_TOKEN_REVOKED");
  }
  if (new Date(existing.ExpiresAt) < new Date()) {
    throw new ApiError(401, "Refresh token expired", "REFRESH_TOKEN_EXPIRED");
  }

  const user = await authRepository.getUserById(Number(payload.sub));
  validateUserActive(user);

  const tokens = await issueTokenPair(
    {
      userId: user.UserID,
      role: user.UserRole,
      employeeId: user.EmployeeID,
    },
    refreshHash
  );

  return {
    user: toPublicUser(user),
    ...tokens,
  };
};

const logout = async ({ refreshToken }) => {
  try {
    verifyRefreshToken(refreshToken);
  } catch (_error) {
    return { loggedOut: true };
  }
  const refreshHash = hashToken(refreshToken);
  await authRepository.revokeRefreshToken(refreshHash);
  return { loggedOut: true };
};

module.exports = {
  login,
  refresh,
  logout,
};
