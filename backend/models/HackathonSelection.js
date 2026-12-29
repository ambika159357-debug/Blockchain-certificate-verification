const mongoose = require('mongoose');

const hackathonSelectionSchema = new mongoose.Schema(
  {
    selectionKey: {
      type: String,
      required: true,
      unique: true,
      default: 'default_hackathon'
    },
    students: [
      {
        studentId: { type: String, required: true },
        name: { type: String, required: true },
        email: { type: String, required: true },
        department: { type: String, required: true },
        course: { type: String, required: true },
        collegeName: { type: String, required: true },
        academicYear: { type: String, required: true },
        isFixed: { type: Boolean, default: false }
      }
    ]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('HackathonSelection', hackathonSelectionSchema);
