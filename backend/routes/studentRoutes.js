const express = require('express');
const studentController = require('../controllers/studentController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/', requireRoles('admin'), studentController.addStudent);
router.get('/', requireRoles('admin'), studentController.getAllStudents);
router.get('/:id', requireRoles('admin', 'student'), studentController.getStudentById);
router.put('/:id', requireRoles('admin'), studentController.updateStudent);
router.delete('/:id', requireRoles('admin'), studentController.deleteStudent);

module.exports = router;
