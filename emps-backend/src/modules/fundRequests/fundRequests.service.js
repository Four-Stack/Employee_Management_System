const ApiError = require("../../utils/apiError");
const repository = require("./fundRequests.repository");

const createRequest = async (requestedBy, amount, reason) => {
  return repository.create(requestedBy, amount, reason);
};

const listRequests = async (status = null) => {
  return repository.listRequests(status);
};

const approveRequest = async (fundRequestId) => {
  const request = await repository.findById(fundRequestId);
  if (!request) {
    throw new ApiError(404, "Fund request not found", "FUND_REQUEST_NOT_FOUND");
  }
  if (request.Status !== "Pending") {
    throw new ApiError(409, "Request already processed", "REQUEST_ALREADY_PROCESSED");
  }
  return repository.updateStatus(fundRequestId, "Approved");
};

const rejectRequest = async (fundRequestId) => {
  const request = await repository.findById(fundRequestId);
  if (!request) {
    throw new ApiError(404, "Fund request not found", "FUND_REQUEST_NOT_FOUND");
  }
  if (request.Status !== "Pending") {
    throw new ApiError(409, "Request already processed", "REQUEST_ALREADY_PROCESSED");
  }
  return repository.updateStatus(fundRequestId, "Rejected");
};

module.exports = {
  createRequest,
  listRequests,
  approveRequest,
  rejectRequest,
};
