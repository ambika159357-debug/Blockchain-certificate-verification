const blockchainService = require('../services/blockchainService');
const { sendSuccess } = require('../utils/responseHandler');

async function getBlockchainStatus(req, res, next) {
  try {
    const status = await blockchainService.checkConnectivity();
    return sendSuccess(res, 200, status);
  } catch (err) {
    return next(err);
  }
}

async function getBlockchainCertificate(req, res, next) {
  try {
    const record = await blockchainService.getCertificateFromChain(req.params.certificateId);
    return sendSuccess(res, 200, record);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getBlockchainStatus,
  getBlockchainCertificate
};
