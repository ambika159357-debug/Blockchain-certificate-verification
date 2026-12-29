require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { connectDatabase } = require('./config/database');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const certificateRoutes = require('./routes/certificateRoutes');
const verificationRoutes = require('./routes/verificationRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const blockchainController = require('./controllers/blockchainController');
const dashboardController = require('./controllers/dashboardController');
const studentController = require('./controllers/studentController');
const certificateController = require('./controllers/certificateController');
const verificationController = require('./controllers/verificationController');
const { authMiddleware } = require('./middleware/authMiddleware');
const { requireRoles } = require('./middleware/roleMiddleware');
const errorMiddleware = require('./middleware/errorMiddleware');

const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Blockchain-Based Academic Certificate Verification API',
    apiBaseUrl: '/api',
    health: '/api/health'
  });
});

app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    status: 'ok',
    service: 'Blockchain Certificate Verification API',
    database: dbConnected ? 'connected' : 'disconnected'
  });
});

// Primary REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/verify', verificationRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Blockchain inspection routes (Admin)
app.get('/api/blockchain/status', authMiddleware, requireRoles('admin'), blockchainController.getBlockchainStatus);
app.get('/api/blockchain/certificates/:certificateId', authMiddleware, requireRoles('admin'), blockchainController.getBlockchainCertificate);

// Role-prefixed aliases for seamless frontend integration
app.get('/api/admin/stats', authMiddleware, requireRoles('admin'), dashboardController.getAdminDashboard);
app.use('/api/admin/students', studentRoutes);
app.use('/api/admin/certificates', certificateRoutes);
app.get('/api/admin/verification-history', authMiddleware, requireRoles('admin'), verificationController.getVerificationHistory);

app.get('/api/student/dashboard', authMiddleware, requireRoles('student'), dashboardController.getStudentDashboard);
app.get('/api/student/profile', authMiddleware, requireRoles('student'), studentController.getOwnProfile);
app.get('/api/student/certificates', authMiddleware, requireRoles('student'), certificateController.getCertificates);

app.get('/api/verifier/dashboard', authMiddleware, requireRoles('verifier'), dashboardController.getVerifierDashboard);
app.get('/api/verifier/history', authMiddleware, requireRoles('verifier'), verificationController.getVerificationHistory);

app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.method} ${req.originalUrl} not found.` });
});

app.use(errorMiddleware);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err.message);
      process.exit(1);
    });
}

module.exports = app;
