const express = require('express');
const verificationController = require('../controllers/verificationController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { uploadPdf } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/upload', requireRoles('admin', 'verifier'), uploadPdf.single('certificate'), verificationController.verifyUpload);
router.get('/history', requireRoles('admin', 'verifier'), verificationController.getVerificationHistory);
router.get('/:certificateId', requireRoles('admin', 'verifier'), verificationController.verifyById);

module.exports = router;
