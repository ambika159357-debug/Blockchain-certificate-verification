const express = require('express');
const authController = require('../controllers/authController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register/student', authController.registerStudent);
router.post('/register/verifier', authController.registerVerifier);
router.post('/verify-email', authController.verifyEmail);
router.post('/login', authController.login);
router.post('/:role/login', authController.login);
router.post('/logout', authMiddleware, authController.logout);
router.get('/profile', authMiddleware, authController.getProfile);

module.exports = router;
