const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'certificates');

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function formatDateDDMMYYYY(dateValue) {
  if (!dateValue) return '17-12-2026';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '17-12-2026';
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function drawAcademicPattern(doc) {
  doc.save();
  doc.strokeColor('#E2E8F0').lineWidth(0.5).opacity(0.35);
  for (let x = 40; x < doc.page.width - 40; x += 36) {
    doc.moveTo(x, 40).lineTo(x + 28, doc.page.height - 40).stroke();
  }
  doc.restore();
}

function drawSeal(doc, cx, cy) {
  doc.save();
  doc.circle(cx, cy, 28).lineWidth(2).stroke('#C9A227').fillColor('#0B1F3A').fillAndStroke('#0B1F3A', '#C9A227');
  doc.circle(cx, cy, 22).lineWidth(1).stroke('#FDE68A');
  doc.font('Times-Bold').fontSize(11).fillColor('#FDE68A').text('AIT', cx - 18, cy - 8, { width: 36, align: 'center' });
  doc.font('Helvetica-Bold').fontSize(5.5).fillColor('#FFFFFF').text('VERIFIED', cx - 18, cy + 5, { width: 36, align: 'center' });
  doc.restore();
}

function generateCertificatePdf(details) {
  ensureUploadDir();
  const safeId = String(details.certificateId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(UPLOAD_DIR, `${safeId}.pdf`);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 45 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => {
      const pdfBuffer = Buffer.concat(chunks);
      fs.writeFile(filePath, pdfBuffer, (writeErr) => {
        if (writeErr) return reject(writeErr);
        return resolve({ filePath, pdfBuffer });
      });
    });

    const W = doc.page.width;
    const H = doc.page.height;

    // Subtle ivory background
    doc.rect(0, 0, W, H).fill('#FCFDFD');

    // Subtle academic background pattern
    drawAcademicPattern(doc);

    // Decorative double-line Navy & Gold border
    doc.rect(20, 20, W - 40, H - 40).lineWidth(4).stroke('#0B1F3A');
    doc.rect(30, 30, W - 60, H - 60).lineWidth(1.5).stroke('#C9A227');
    doc.rect(35, 35, W - 70, H - 70).lineWidth(0.75).stroke('#1D4ED8');

    // Gold corner accents
    const corners = [
      [30, 30],
      [W - 48, 30],
      [30, H - 48],
      [W - 48, H - 48]
    ];
    corners.forEach(([cx, cy]) => {
      doc.rect(cx, cy, 18, 18).lineWidth(1.2).stroke('#C9A227');
    });

    // Authorized college seal (top-left inside border)
    drawSeal(doc, 92, 84);

    // Demo banner when unconfirmed sample/demo
    if (details.isDemo && !details.confirmedByAdmin) {
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor('#B45309')
        .text('DEMO CERTIFICATE — SAMPLE ONLY (NOT FOR OFFICIAL USE)', 130, 48, {
          width: W - 260,
          align: 'center'
        });
    }

    const institution = String(details.institutionName || 'AKSHAYA INSTITUTE OF TECHNOLOGY, TUMAKURU').toUpperCase();
    const department = details.department || 'Computer Science and Engineering';
    const title = details.certificateTitle || 'CERTIFICATE OF COURSE COMPLETION';

    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor('#1D4ED8')
      .text(institution, 130, 68, { width: W - 260, align: 'center' });

    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#475569')
      .text(`Department of ${department}`, 130, 86, { width: W - 260, align: 'center' });

    // Gold divider
    doc.moveTo(W / 2 - 140, 108).lineTo(W / 2 + 140, 108).lineWidth(1.5).stroke('#C9A227');

    // Serif Certificate Title
    doc
      .font('Times-Bold')
      .fontSize(26)
      .fillColor('#0B1F3A')
      .text(title, 60, 122, { width: W - 120, align: 'center' });

    doc
      .font('Times-Italic')
      .fontSize(13)
      .fillColor('#475569')
      .text('This is proudly presented to', 60, 162, { width: W - 120, align: 'center' });

    // Prominent Student Name
    doc
      .font('Times-Bold')
      .fontSize(25)
      .fillColor('#0B1F3A')
      .text(String(details.studentName || '').toUpperCase(), 60, 186, { width: W - 120, align: 'center' });

    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#C9A227')
      .text(`USN: ${details.studentId}`, 60, 220, { width: W - 120, align: 'center' });

    // Body text by category
    if (details.eventName) {
      doc
        .font('Times-Roman')
        .fontSize(13.5)
        .fillColor('#1E293B')
        .text(
          `for active participation in ${String(details.eventName).toUpperCase()}, organized under the Department of ${department} (${details.academicYear || '2024-26'}).`,
          95,
          248,
          { width: W - 190, align: 'center', lineGap: 4 }
        );
    } else {
      const courseUpper = String(details.course || 'OBJECT ORIENTED PROGRAMMING IN JAVA').toUpperCase();
      const platformLine = details.learningPlatform ? ` via ${details.learningPlatform}` : '';
      doc
        .font('Times-Roman')
        .fontSize(13.5)
        .fillColor('#1E293B')
        .text(
          `for ${details.isDemo && !details.confirmedByAdmin ? 'sample record of' : 'successfully completing'} the course ${courseUpper}${platformLine} under the Department of ${department} (${details.academicYear || '2024-26'}).`,
          95,
          248,
          { width: W - 190, align: 'center', lineGap: 4 }
        );
    }

    // Metadata strip (Certificate ID & Issue Date DD-MM-YYYY)
    const issueDateStr = formatDateDDMMYYYY(details.issueDate);
    const metaY = 326;
    doc.rect(75, metaY, W - 150, 44).fillAndStroke('#F8FAFC', '#CBD5E1');

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#0B1F3A')
      .text(`Certificate ID: ${details.certificateId}`, 95, metaY + 15, { width: (W - 190) / 2, align: 'left' });

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#0B1F3A')
      .text(`Issue Date: ${issueDateStr}`, 95 + (W - 190) / 2, metaY + 15, {
        width: (W - 190) / 2,
        align: 'right'
      });

    // Signature Areas (Bottom Left & Bottom Right)
    const sigY = H - 105;
    doc.moveTo(85, sigY).lineTo(285, sigY).lineWidth(1).stroke('#0B1F3A');
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#0B1F3A')
      .text(details.issuingAuthority || 'Head of Department (CSE)', 85, sigY + 8, { width: 200, align: 'center' });
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#64748B')
      .text('Issuing Authority — AIT Tumakuru', 85, sigY + 23, { width: 200, align: 'center' });

    doc.moveTo(W - 285, sigY).lineTo(W - 85, sigY).lineWidth(1).stroke('#0B1F3A');
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#0B1F3A')
      .text('Principal / Authorized Signatory', W - 285, sigY + 8, { width: 200, align: 'center' });
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#64748B')
      .text('Akshaya Institute of Technology, Tumakuru', W - 285, sigY + 23, { width: 200, align: 'center' });

    doc.end();
  });
}

module.exports = { generateCertificatePdf, UPLOAD_DIR, formatDateDDMMYYYY };
