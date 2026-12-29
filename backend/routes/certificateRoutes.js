const express = require('express');
const certificateController = require('../controllers/certificateController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/hackathon-selection', requireRoles('admin'), certificateController.getHackathonSelection);
router.get('/blockchain-history', requireRoles('admin'), certificateController.getBlockchainHistory);
router.get('/registration-summary', requireRoles('admin'), certificateController.getRegistrationSummary);
router.post('/bulk-generate', requireRoles('admin'), certificateController.bulkGenerateCertificates);
router.post('/bulk-register', requireRoles('admin'), certificateController.bulkRegisterCertificates);
router.post('/test-blockchain-registration', requireRoles('admin'), certificateController.testBlockchainRegistration);
router.post('/generate', requireRoles('admin'), certificateController.generateCertificate);
router.get('/', requireRoles('admin', 'student'), certificateController.getCertificates);
router.post('/register', requireRoles('admin'), certificateController.registerCertificate);
router.post('/revoke', requireRoles('admin'), certificateController.revokeCertificate);
router.get('/:certificateId', requireRoles('admin', 'student'), certificateController.getCertificateById);
router.get('/:certificateId/download', requireRoles('admin', 'student'), certificateController.downloadCertificate);
router.post('/:certificateId/confirm', requireRoles('admin'), certificateController.confirmCertificate);
router.post('/:certificateId/approve', requireRoles('admin'), certificateController.confirmCertificate);
router.post('/:certificateId/register', requireRoles('admin'), certificateController.registerCertificate);
router.post('/:certificateId/revoke', requireRoles('admin'), certificateController.revokeCertificate);

module.exports = router;
