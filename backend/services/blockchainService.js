const { ethers } = require('ethers');
const { getReadOnlyContract, getSignerContract, getProvider, getContractAddress } = require('../config/blockchain');
const { CONTRACT_ABI } = require('../config/contractConfig');
const { ApiError } = require('../utils/responseHandler');

function wrapBlockchainError(err, fallbackMessage) {
  if (err instanceof ApiError) return err;
  const reason = err?.reason || err?.shortMessage || err?.message || fallbackMessage;
  if (
    err?.code === 'NETWORK_ERROR' ||
    err?.code === 'ECONNREFUSED' ||
    /could not detect network|ECONNREFUSED|fetch failed/i.test(String(reason))
  ) {
    return new ApiError(
      503,
      `Blockchain node is unreachable at ${process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:7545'}. Ensure Ganache is running.`,
      'VERIFICATION_UNAVAILABLE'
    );
  }
  return new ApiError(502, reason || fallbackMessage, 'BLOCKCHAIN_ERROR');
}

async function checkConnectivity() {
  const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:7545';
  const contractAddress = process.env.CONTRACT_ADDRESS || '';
  const privateKey = process.env.ISSUER_PRIVATE_KEY || '';

  const diagnostics = {
    connected: false,
    rpcUrl,
    chainId: null,
    blockNumber: null,
    contractAddress: contractAddress || null,
    contractDeployed: false,
    issuerWallet: null,
    walletBalanceEth: null,
    isAuthorizedIssuer: null
  };

  try {
    const provider = getProvider();
    const network = await provider.getNetwork();
    diagnostics.connected = true;
    diagnostics.chainId = Number(network.chainId);
    diagnostics.blockNumber = await provider.getBlockNumber();

    if (contractAddress && ethers.isAddress(contractAddress)) {
      const code = await provider.getCode(contractAddress);
      diagnostics.contractDeployed = Boolean(code && code !== '0x');
    }

    if (privateKey) {
      const wallet = new ethers.Wallet(privateKey, provider);
      diagnostics.issuerWallet = wallet.address;
      const bal = await provider.getBalance(wallet.address);
      diagnostics.walletBalanceEth = ethers.formatEther(bal);

      if (diagnostics.contractDeployed) {
        const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
        diagnostics.isAuthorizedIssuer = await contract.authorizedIssuers(wallet.address);
      }
    }

    return diagnostics;
  } catch (err) {
    const wrapped = wrapBlockchainError(err, 'Unable to connect to blockchain RPC.');
    console.error('[Blockchain Status Error]', wrapped.message);
    throw wrapped;
  }
}

async function registerCertificateOnChain(certificateId, sha256Hash) {
  try {
    const provider = getProvider();
    const address = getContractAddress();
    const code = await provider.getCode(address);
    if (!code || code === '0x') {
      throw new ApiError(
        500,
        `No smart contract deployed at CONTRACT_ADDRESS (${address}). Deploy CertificateVerification.sol to Ganache first.`
      );
    }

    const contract = getSignerContract();
    const signerAddress = await contract.runner.getAddress();
    const balance = await provider.getBalance(signerAddress);
    if (balance === 0n) {
      throw new ApiError(400, `Issuer wallet ${signerAddress} has 0 ETH balance in Ganache.`);
    }

    const isAuthorized = await contract.authorizedIssuers(signerAddress);
    if (!isAuthorized) {
      throw new ApiError(403, `Issuer wallet ${signerAddress} is not an authorized issuer on the smart contract.`);
    }

    const tx = await contract.registerCertificate(certificateId, sha256Hash);
    const receipt = await tx.wait(1);
    if (!receipt || receipt.status !== 1) {
      throw new ApiError(502, 'Blockchain transaction was mined with failed status.');
    }

    return {
      transactionHash: receipt.hash || tx.hash,
      blockNumber: receipt.blockNumber
    };
  } catch (err) {
    const wrapped = wrapBlockchainError(err, 'Failed to register certificate on blockchain.');
    console.error('[Blockchain Registration Error]', certificateId, wrapped.message);
    throw wrapped;
  }
}

async function ensureContractDeployed() {
  const provider = getProvider();
  const address = getContractAddress();
  const code = await provider.getCode(address);
  if (!code || code === '0x') {
    throw new ApiError(
      503,
      `Smart contract not found at ${address} on the current Ganache network (Ganache Quickstart resets on restart). Run "npm run deploy:contract" in backend/ and restart the backend.`,
      'VERIFICATION_UNAVAILABLE'
    );
  }
}

async function getCertificateFromChain(certificateId) {
  try {
    await ensureContractDeployed();
    const contract = getReadOnlyContract();
    const [id, sha256Hash, issuer, registeredAt, revoked, exists] = await contract.getCertificate(certificateId);
    return {
      certificateId: id,
      sha256Hash,
      issuer,
      registeredAt: Number(registeredAt),
      revoked: Boolean(revoked),
      exists: Boolean(exists)
    };
  } catch (err) {
    const wrapped = wrapBlockchainError(err, 'Failed to retrieve certificate from blockchain.');
    console.error('[Blockchain Read Error]', certificateId, wrapped.message);
    throw wrapped;
  }
}

async function verifyCertificateOnChain(certificateId, sha256Hash) {
  try {
    await ensureContractDeployed();
    const contract = getReadOnlyContract();
    const [isValid, exists, hashMatches, revoked, issuer, registeredAt] = await contract.verifyCertificate(
      certificateId,
      sha256Hash
    );
    return {
      isValid: Boolean(isValid),
      exists: Boolean(exists),
      hashMatches: Boolean(hashMatches),
      revoked: Boolean(revoked),
      issuer,
      registeredAt: Number(registeredAt)
    };
  } catch (err) {
    const wrapped = wrapBlockchainError(err, 'Blockchain verification failed.');
    console.error('[Blockchain Verify Error]', certificateId, wrapped.message);
    throw wrapped;
  }
}

async function revokeCertificateOnChain(certificateId) {
  try {
    const contract = getSignerContract();
    const tx = await contract.revokeCertificate(certificateId);
    const receipt = await tx.wait(1);
    if (!receipt || receipt.status !== 1) {
      throw new ApiError(502, 'Revocation transaction was mined with failed status.');
    }
    return {
      transactionHash: receipt.hash || tx.hash,
      blockNumber: receipt.blockNumber
    };
  } catch (err) {
    const wrapped = wrapBlockchainError(err, 'Failed to revoke certificate on blockchain.');
    console.error('[Blockchain Revoke Error]', certificateId, wrapped.message);
    throw wrapped;
  }
}

module.exports = {
  checkConnectivity,
  registerCertificateOnChain,
  getCertificateFromChain,
  verifyCertificateOnChain,
  revokeCertificateOnChain
};
