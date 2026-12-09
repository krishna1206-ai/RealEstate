/**
 * Email: password reset codes and lead alerts.
 * Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM in .env (Brevo, Gmail, Zoho, any SMTP service).
 * Without them nothing is sent: each email is written to the server log instead, so things can be tried locally.
 */
const nodemailer = require('nodemailer');

const on = !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const from = process.env.MAIL_FROM || `India Residential <${process.env.SMTP_USER || 'no-reply@indiaresidential.com'}>`;
const port = Number(process.env.SMTP_PORT) || 587;

const transport = on
  ? nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
  : null;

/** Sends one email. Never throws: a failed email must not fail the request that caused it. */
async function sendMail({ to, subject, text }) {
  if (!to) return false;
  if (!transport) {
    // Locally the text is shown so a reset code can be used; on a live server (NODE_ENV=production) it is not,
    // because it holds reset codes and buyers' details.
    const body = process.env.NODE_ENV === 'production' ? '' : `\n${text.split('\n').map(l => `  | ${l}`).join('\n')}`;
    console.log(`EMAIL (not sent: SMTP is not set up) to ${to}: ${subject}${body}`);
    return false;
  }
  try {
    await transport.sendMail({ from, to, subject, text });
    return true;
  } catch (e) {
    console.error(`Could not email ${to}: ${e.message}`);
    return false;
  }
}

module.exports = { sendMail, mailOn: on };
