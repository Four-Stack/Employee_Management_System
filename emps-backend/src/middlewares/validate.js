const ApiError = require("../utils/apiError");

const validate = (schema) => async (req, _res, next) => {
  try {
    const parsed = await schema.parseAsync({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    req.body = parsed.body;
    req.params = parsed.params;
    req.query = parsed.query;
    next();
  } catch (error) {
    if (error.name === "ZodError") {
      return next(
        new ApiError(400, "Validation failed", "VALIDATION_ERROR", error.issues)
      );
    }
    return next(error);
  }
};

module.exports = validate;
