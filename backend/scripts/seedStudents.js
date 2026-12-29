require('dotenv').config();
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');
const Student = require('../models/Student');

const RAW_STUDENTS = [
  { name: 'MANU CHAVHAN', studentId: '1AK22CS048' },
  { name: 'A M P DHANANJAY', studentId: '1AK24CS001' },
  { name: 'ADITHYA K M', studentId: '1AK24CS003' },
  { name: 'AJAY C K', studentId: '1AK24CS004' },
  { name: 'AJITH KUMAR', studentId: '1AK24CS005' },
  { name: 'AKASH C', studentId: '1AK24CS006' },
  { name: 'AKSHATA D S', studentId: '1AK24CS007' },
  { name: 'AMBIKA D', studentId: '1AK24CS008' },
  { name: 'AMEER', studentId: '1AK24CS009' },
  { name: 'ANIL K H', studentId: '1AK24CS010' },
  { name: 'ANKITHA R S', studentId: '1AK24CS011' },
  { name: 'AYYANNA', studentId: '1AK24CS012' },
  { name: 'B PREETHI', studentId: '1AK24CS013' },
  { name: 'B T YASHASWINI', studentId: '1AK24CS014' },
  { name: 'BABY H K', studentId: '1AK24CS015' },
  { name: 'BASAVA', studentId: '1AK24CS016' },
  { name: 'BHAGYASHREE PATIL', studentId: '1AK24CS017' },
  { name: 'BHOOMIKA', studentId: '1AK24CS018' },
  { name: 'BHOOMIKA S N', studentId: '1AK24CS019' },
  { name: 'BINDU N', studentId: '1AK24CS021' },
  { name: 'BINDHUSHREE N', studentId: '1AK24CS022' },
  { name: 'CHAITHRA D R', studentId: '1AK24CS023' },
  { name: 'CHAITRA SHIVANAND SULKUDE', studentId: '1AK24CS024' },
  { name: 'CHAYA H', studentId: '1AK24CS025' },
  { name: 'CHINMAYI M N', studentId: '1AK24CS026' },
  { name: 'DEEKSHITH M', studentId: '1AK24CS028' },
  { name: 'DEEKSHITHA R', studentId: '1AK24CS029' },
  { name: 'DEEPIKA', studentId: '1AK24CS030' },
  { name: 'DHANYASHREE N', studentId: '1AK24CS032' },
  { name: 'DISHANTH GOWDA K C', studentId: '1AK24CS033' },
  { name: 'GEETA SIDAGOUDA', studentId: '1AK24CS034' },
  { name: 'GIRISH H', studentId: '1AK24CS035' },
  { name: 'HARSHA S', studentId: '1AK24CS037' },
  { name: 'HARSHITHA Y', studentId: '1AK24CS038' },
  { name: 'HEMASHREE P', studentId: '1AK24CS039' },
  { name: 'JAYASIMHA K N', studentId: '1AK24CS040' },
  { name: 'JNANEDRAH V', studentId: '1AK24CS041' },
  { name: 'KALPANA', studentId: '1AK24CS042' },
  { name: 'KARTHIKEYAA G R', studentId: '1AK24CS043' },
  { name: 'KAVERI KULAKARNI', studentId: '1AK24CS044' },
  { name: 'KEDARI RAGHU YAMAGAR', studentId: '1AK24CS045' },
  { name: 'KIRAN G P', studentId: '1AK24CS046' },
  { name: 'M AKSHATA', studentId: '1AK24CS047' },
  { name: 'MADHUR', studentId: '1AK24CS048' },
  { name: 'MAGALA RAMYA', studentId: '1AK24CS049' },
  { name: 'MANASA D R', studentId: '1AK24CS051' },
  { name: 'MANASA V', studentId: '1AK24CS052' },
  { name: 'SHASHANK', studentId: '1AK24CS084' },
  { name: 'DEEPIKA M R', studentId: '1AK25CS400' },
  { name: 'JAGADEESH G P', studentId: '1AK25CS401' },
  { name: 'MADHUSUDHAN GN', studentId: '1AK25CS402' },
  { name: 'NAGARAJA BADIGER', studentId: '1AK25CS403' },
  { name: 'NAYAN KUMAR D L', studentId: '1AK25CS404' },
  { name: 'SINCHANA S U', studentId: '1AK25CS405' },
  { name: 'VENUGOPAL', studentId: '1AK25CS406' }
];

const INSTITUTION_DEFAULTS = {
  department: 'Computer Science and Engineering',
  course: 'B.Tech Computer Science',
  collegeName: 'Akshaya Institute of Technology, Tumakuru',
  academicYear: '2024-26'
};

async function seedStudents() {
  await connectDatabase();

  let upserted = 0;
  let updated = 0;

  for (const item of RAW_STUDENTS) {
    const email = `${item.studentId.toLowerCase()}@gmail.com`;
    const result = await Student.updateOne(
      { studentId: item.studentId },
      {
        $set: {
          studentId: item.studentId,
          name: item.name,
          email,
          department: INSTITUTION_DEFAULTS.department,
          course: INSTITUTION_DEFAULTS.course,
          collegeName: INSTITUTION_DEFAULTS.collegeName,
          academicYear: INSTITUTION_DEFAULTS.academicYear,
          isActive: true
        }
      },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      upserted += 1;
    } else if (result.modifiedCount > 0) {
      updated += 1;
    }
  }

  const totalActive = await Student.countDocuments({ isActive: true });
  console.log(`Seed complete. Upserted: ${upserted}, Updated: ${updated}, Total active students: ${totalActive}`);
  await mongoose.disconnect();
}

seedStudents().catch(async (err) => {
  console.error('Failed to seed students:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
