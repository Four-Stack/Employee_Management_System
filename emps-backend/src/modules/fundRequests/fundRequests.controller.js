const service = require("./fundRequests.service");

const createRequest = async (req, res, next) => {
  try {
    const { amount, reason } = req.body;
    const request = await service.createRequest(req.user.userId, amount, reason);
    res.status(201).json(request);
  } catch (error) {
    next(error);
  }
};

const listRequests = async (req, res, next) => {
  try {
    const { status } = req.query;
    const requests = await service.listRequests(status);
    res.json(requests);
  } catch (error) {
    next(error);
  }
};

const approveRequest = async (req, res, next) => {
  try {
    const request = await service.approveRequest(req.params.id);
    res.json(request);
  } catch (error) {
    next(error);
  }
};

const rejectRequest = async (req, res, next) => {
  try {
    const request = await service.rejectRequest(req.params.id);
    res.json(request);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRequest,
  listRequests,
  approveRequest,
  rejectRequest,
};
