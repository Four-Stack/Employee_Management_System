const sendSuccess = (res, data, message = "OK", statusCode = 200) => {
  res.status(statusCode).json({
    success: true,
    data,
    message,
    errorCode: null,
  });
};

const sendError = (res, message, errorCode, statusCode = 500, details = null) => {
  res.status(statusCode).json({
    success: false,
    data: null,
    message,
    errorCode,
    details,
  });
};

module.exports = {
  sendSuccess,
  sendError,
};
