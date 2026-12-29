const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/admin', requireRoles('admin'), dashboardController.getAdminDashboard);
router.get('/student', requireRoles('student'), dashboardController.getStudentDashboard);
router.get('/verifier', requireRoles('verifier'), dashboardController.getVerifierDashboard);

module.exports = router;
