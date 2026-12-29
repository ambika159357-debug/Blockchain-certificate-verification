const CONTRACT_ABI = [
  'constructor()',
  'function owner() view returns (address)',
  'function authorizedIssuers(address) view returns (bool)',
  'function authorizeIssuer(address _issuer)',
  'function removeIssuer(address _issuer)',
  'function registerCertificate(string _certificateId, string _sha256Hash)',
  'function getCertificate(string _certificateId) view returns (string certificateId, string sha256Hash, address issuer, uint256 registeredAt, bool revoked, bool exists)',
  'function verifyCertificate(string _certificateId, string _sha256Hash) view returns (bool isValid, bool exists, bool hashMatches, bool revoked, address issuer, uint256 registeredAt)',
  'function revokeCertificate(string _certificateId)',
  'function checkCertificateStatus(string _certificateId) view returns (bool exists, bool revoked, string sha256Hash, uint256 registeredAt)',
  'event IssuerAuthorized(address indexed issuer)',
  'event IssuerRemoved(address indexed issuer)',
  'event CertificateRegistered(string indexed certificateIdHash, string certificateId, string sha256Hash, address indexed issuer, uint256 registeredAt)',
  'event CertificateRevoked(string indexed certificateIdHash, string certificateId, address indexed revokedBy, uint256 revokedAt)'
];

module.exports = { CONTRACT_ABI };
