require('dotenv').config();
const fs = require('fs');
const path = require('path');
const solc = require('solc');
const { ethers } = require('ethers');

async function deploy() {
  const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:7545';
  const contractPath = path.join(__dirname, '..', 'contracts', 'CertificateVerification.sol');
  const source = fs.readFileSync(contractPath, 'utf8');

  const input = {
    language: 'Solidity',
    sources: {
      'CertificateVerification.sol': { content: source }
    },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: 'paris',
      outputSelection: {
        '*': {
          '*': ['abi', 'evm.bytecode.object']
        }
      }
    }
  };

  const compiled = JSON.parse(solc.compile(JSON.stringify(input)));
  if (compiled.errors) {
    const fatal = compiled.errors.filter((e) => e.severity === 'error');
    if (fatal.length > 0) {
      throw new Error(fatal.map((e) => e.formattedMessage).join('\n'));
    }
  }

  const contractOutput = compiled.contracts['CertificateVerification.sol'].CertificateVerification;
  const abi = contractOutput.abi;
  const bytecode = '0x' + contractOutput.evm.bytecode.object;

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const ganacheSigner = await provider.getSigner(0);

  // Create and fund a dedicated issuer wallet from Ganache Account 0
  const issuerWallet = ethers.Wallet.createRandom().connect(provider);
  const fundTx = await ganacheSigner.sendTransaction({
    to: issuerWallet.address,
    value: ethers.parseEther('10.0')
  });
  await fundTx.wait(1);

  const factory = new ethers.ContractFactory(abi, bytecode, issuerWallet);
  const contract = await factory.deploy();
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  const deployTx = contract.deploymentTransaction();

  // Update backend/.env
  const envPath = path.join(__dirname, '..', '.env');
  let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const setEnvVar = (content, key, val) => {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    if (regex.test(content)) {
      return content.replace(regex, `${key}=${val}`);
    }
    return `${content.trimEnd()}\n${key}=${val}\n`;
  };

  envContent = setEnvVar(envContent, 'CONTRACT_ADDRESS', contractAddress);
  envContent = setEnvVar(envContent, 'ISSUER_PRIVATE_KEY', issuerWallet.privateKey);
  fs.writeFileSync(envPath, envContent, 'utf8');

  console.log(
    JSON.stringify(
      {
        deployed: true,
        contractAddress,
        deployTxHash: deployTx ? deployTx.hash : null,
        issuerAddress: issuerWallet.address,
        envUpdated: true
      },
      null,
      2
    )
  );
}

deploy().catch((err) => {
  console.error('Deployment failed:', err.message);
  process.exit(1);
});
