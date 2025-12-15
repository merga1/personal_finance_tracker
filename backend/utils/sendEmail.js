require('dotenv').config();

let nodemailer;
let transporter = null;
let nodemailerAvailable = true;
try {
  nodemailer = require('nodemailer');
} catch (e) {
  nodemailerAvailable = false;
  console.warn('nodemailer not installed; email sending disabled. Run `npm install` to enable.');
}

function getTransporter() {
  if (!nodemailerAvailable) return null;
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST;
  if (!host) return null; // email not configured
  transporter = nodemailer.createTransport({
    host: host,
    port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  if (!nodemailerAvailable) {
    console.warn('sendEmail called but nodemailer is not installed. Skipping send.');
    return Promise.resolve(null);
  }
  const t = getTransporter();
  if (!t) {
    console.warn('SMTP not configured (set SMTP_HOST). Skipping send.');
    return Promise.resolve(null);
  }
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
  return t.sendMail({ from, to, subject, text, html });
}

module.exports = { sendEmail, getTransporter };
