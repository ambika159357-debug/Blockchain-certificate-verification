const { ethers } = require('ethers');
const { CONTRACT_ABI } = require('./contractConfig');

function getProvider() {
  const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:7545';
  const fetchReq = new ethers.FetchRequest(rpcUrl);
  fetchReq.timeout = 4000;
  return new ethers.JsonRpcProvider(fetchReq, undefined, { staticNetwork: true });
}

function getContractAddress() {
  const address = process.env.CONTRACT_ADDRESS;
  if (!address || !ethers.isAddress(address)) {
    throw new Error('Valid CONTRACT_ADDRESS is not configured in environment variables.');
  }
  return address;
}

function getReadOnlyContract() {
  const provider = getProvider();
  const address = getContractAddress();
  return new ethers.Contract(address, CONTRACT_ABI, provider);
}

function getSignerContract() {
  const provider = getProvider();
  const address = getContractAddress();
  const privateKey = process.env.ISSUER_PRIVATE_KEY;

  if (!privateKey) {
    throw new Error('ISSUER_PRIVATE_KEY is not configured in environment variables.');
  }

  const wallet = new ethers.Wallet(privateKey, provider);
  return new ethers.Contract(address, CONTRACT_ABI, wallet);
}

module.exports = {
  getProvider,
  getContractAddress,
  getReadOnlyContract,
  getSignerContract
};
