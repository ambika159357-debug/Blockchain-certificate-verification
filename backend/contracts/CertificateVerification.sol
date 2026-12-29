// SPDX-License-Identifier: MIT
pragma solidity >=0.8.20 <=0.9.0;

/**
 * @title CertificateVerification
 * @dev Stores only minimal cryptographic certificate metadata (ID, SHA-256 hash,
 *      issuer address, timestamp, and revocation flag). No student PII or full
 *      documents are stored on-chain.
 */
contract CertificateVerification {
    struct CertificateRecord {
        string certificateId;
        string sha256Hash;
        address issuer;
        uint256 registeredAt;
        bool revoked;
        bool exists;
    }

    address public owner;
    mapping(address => bool) public authorizedIssuers;
    mapping(string => CertificateRecord) private certificates;

    event IssuerAuthorized(address indexed issuer);
    event IssuerRemoved(address indexed issuer);
    event CertificateRegistered(
        string indexed certificateIdHash,
        string certificateId,
        string sha256Hash,
        address indexed issuer,
        uint256 registeredAt
    );
    event CertificateRevoked(
        string indexed certificateIdHash,
        string certificateId,
        address indexed revokedBy,
        uint256 revokedAt
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only contract owner is allowed");
        _;
    }

    modifier onlyAuthorizedIssuer() {
        require(authorizedIssuers[msg.sender], "Caller is not an authorized issuer");
        _;
    }

    constructor() {
        owner = msg.sender;
        authorizedIssuers[msg.sender] = true;
        emit IssuerAuthorized(msg.sender);
    }

    function authorizeIssuer(address _issuer) external onlyOwner {
        require(_issuer != address(0), "Invalid issuer address");
        authorizedIssuers[_issuer] = true;
        emit IssuerAuthorized(_issuer);
    }

    function removeIssuer(address _issuer) external onlyOwner {
        require(_issuer != owner, "Cannot remove contract owner");
        authorizedIssuers[_issuer] = false;
        emit IssuerRemoved(_issuer);
    }

    function registerCertificate(
        string calldata _certificateId,
        string calldata _sha256Hash
    ) external onlyAuthorizedIssuer {
        require(bytes(_certificateId).length > 0, "Certificate ID is required");
        require(bytes(_sha256Hash).length == 64, "Invalid SHA-256 hash length");
        require(!certificates[_certificateId].exists, "Certificate already registered");

        certificates[_certificateId] = CertificateRecord({
            certificateId: _certificateId,
            sha256Hash: _sha256Hash,
            issuer: msg.sender,
            registeredAt: block.timestamp,
            revoked: false,
            exists: true
        });

        emit CertificateRegistered(
            _certificateId,
            _certificateId,
            _sha256Hash,
            msg.sender,
            block.timestamp
        );
    }

    function getCertificate(
        string calldata _certificateId
    )
        external
        view
        returns (
            string memory certificateId,
            string memory sha256Hash,
            address issuer,
            uint256 registeredAt,
            bool revoked,
            bool exists
        )
    {
        CertificateRecord memory record = certificates[_certificateId];
        return (
            record.certificateId,
            record.sha256Hash,
            record.issuer,
            record.registeredAt,
            record.revoked,
            record.exists
        );
    }

    function verifyCertificate(
        string calldata _certificateId,
        string calldata _sha256Hash
    )
        external
        view
        returns (
            bool isValid,
            bool exists,
            bool hashMatches,
            bool revoked,
            address issuer,
            uint256 registeredAt
        )
    {
        CertificateRecord memory record = certificates[_certificateId];
        if (!record.exists) {
            return (false, false, false, false, address(0), 0);
        }

        bool matches = keccak256(abi.encodePacked(record.sha256Hash)) ==
            keccak256(abi.encodePacked(_sha256Hash));

        bool valid = matches && !record.revoked;

        return (
            valid,
            true,
            matches,
            record.revoked,
            record.issuer,
            record.registeredAt
        );
    }

    function revokeCertificate(
        string calldata _certificateId
    ) external onlyAuthorizedIssuer {
        CertificateRecord storage record = certificates[_certificateId];
        require(record.exists, "Certificate not found");
        require(!record.revoked, "Certificate already revoked");

        record.revoked = true;

        emit CertificateRevoked(
            _certificateId,
            _certificateId,
            msg.sender,
            block.timestamp
        );
    }

    function checkCertificateStatus(
        string calldata _certificateId
    )
        external
        view
        returns (
            bool exists,
            bool revoked,
            string memory sha256Hash,
            uint256 registeredAt
        )
    {
        CertificateRecord memory record = certificates[_certificateId];
        return (
            record.exists,
            record.revoked,
            record.sha256Hash,
            record.registeredAt
        );
    }
}
