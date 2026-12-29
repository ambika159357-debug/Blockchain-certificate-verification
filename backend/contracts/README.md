# CertificateVerification Smart Contract

## Overview
`CertificateVerification.sol` stores only the minimal cryptographic proof needed for academic certificate verification:
- `certificateId` (unique identifier)
- `sha256Hash` (64-character hexadecimal SHA-256 digest of the generated PDF)
- `issuer` (authorized Ethereum address)
- `registeredAt` (block timestamp)
- `revoked` (boolean revocation flag)

No student names, email addresses, or full PDF documents are stored on-chain.

## Deploying with Ganache + Remix IDE
1. Start **Ganache** locally on `http://127.0.0.1:7545`.
2. Open **Remix IDE** (`https://remix.ethereum.org`) and paste `CertificateVerification.sol`.
3. Compile with Solidity `0.8.20` (or `^0.8.20`).
4. Under **Deploy & Run Transactions**, select **Custom - External Http Provider** (`http://127.0.0.1:7545`) or **Injected Provider - MetaMask** connected to Ganache.
5. Deploy `CertificateVerification`.
6. Copy the deployed contract address into `backend/.env` as `CONTRACT_ADDRESS`, and copy the deployer account private key from Ganache into `ISSUER_PRIVATE_KEY`.
