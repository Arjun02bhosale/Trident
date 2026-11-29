const env = require('../config/env');

/**
 * Transactional email. Provider is picked from the environment:
 *   1. RESEND_API_KEY  → Resend HTTP API (works on Render's free tier, which blocks SMTP ports)
 *   2. SMTP_HOST       → any SMTP server via nodemailer
 *   3. neither         → nothing is sent; the message is logged and callers fall back to showing
 *                        the link to the admin so it can be shared by hand.
 * Credentials only ever live in backend env vars.
 */
let smtpTransport = null;

function provider() {
  if (env.email.resendApiKey) return 'resend';
  if (env.email.smtp.host) return 'smtp';
  return 'none';
}

async function sendViaResend({ to, subject, html, text }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.email.resendApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.email.from, to: [to], subject, html, text }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Resend responded ${res.status}: ${body.slice(0, 300)}`);
  }
}

async function sendViaSmtp({ to, subject, html, text }) {
  if (!smtpTransport) {
    // Lazy require keeps nodemailer out of the startup path when it isn't used.
    // eslint-disable-next-line global-require
    const nodemailer = require('nodemailer');
    const { host, port, secure, user, pass } = env.email.smtp;
    smtpTransport = nodemailer.createTransport({ host, port, secure, auth: user ? { user, pass } : undefined });
  }
  await smtpTransport.sendMail({ from: env.email.from, to, subject, html, text });
}

/** Returns { sent: boolean, provider, error? } and never throws, so a mail outage can't break a request. */
async function sendEmail(message) {
  const p = provider();
  try {
    if (p === 'resend') await sendViaResend(message);
    else if (p === 'smtp') await sendViaSmtp(message);
    else {
      console.log(`[email] No email provider configured — not sending "${message.subject}" to ${message.to}`);
      return { sent: false, provider: p, error: 'Email delivery is not configured on the server' };
    }
    return { sent: true, provider: p };
  } catch (err) {
    console.error(`[email] Sending "${message.subject}" to ${message.to} failed:`, err.message);
    return { sent: false, provider: p, error: 'The email could not be sent' };
  }
}

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function invitationEmail({ organisationName, inviterName, role, acceptUrl, expiresAt, accentHsl }) {
  const accent = accentHsl ? `hsl(${accentHsl.replace(/ /g, ', ').replace(/,\s*,/g, ',')})` : '#3b5bdb';
  const expires = new Date(expiresAt).toUTCString().replace(' GMT', ' UTC');
  const roleLabel = role === 'admin' ? 'an admin' : 'a member';
  const subject = `You're invited to ${organisationName} on Overload`;
  const text = [
    `${inviterName || 'An admin'} invited you to join ${organisationName} on Overload as ${roleLabel}.`,
    '',
    `Accept the invitation: ${acceptUrl}`,
    '',
    `This link expires on ${expires}. If you weren't expecting it, you can ignore this email.`,
  ].join('\n');
  const html = `<!doctype html>
<html><body style="margin:0;background:#f4f5fa;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#151931">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:14px;border:1px solid #e3e6ef">
        <tr><td style="padding:28px 32px 0">
          <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em">Overload</div>
        </td></tr>
        <tr><td style="padding:20px 32px 8px">
          <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3">Join ${escapeHtml(organisationName)}</h1>
          <p style="margin:0 0 8px;font-size:15px;line-height:1.6">
            ${escapeHtml(inviterName || 'An admin')} invited you to join <strong>${escapeHtml(organisationName)}</strong>
            on Overload as ${roleLabel}.
          </p>
        </td></tr>
        <tr><td style="padding:16px 32px 8px">
          <a href="${escapeHtml(acceptUrl)}" style="display:inline-block;background:${accent};color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">Accept invitation</a>
        </td></tr>
        <tr><td style="padding:12px 32px 28px;font-size:13px;line-height:1.6;color:#5d6380">
          This invitation expires on ${escapeHtml(expires)}. If the button doesn't work, paste this link into your browser:<br>
          <a href="${escapeHtml(acceptUrl)}" style="color:#5d6380;word-break:break-all">${escapeHtml(acceptUrl)}</a><br><br>
          If you weren't expecting this, you can ignore it — nothing happens until you accept.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return { subject, html, text };
}

module.exports = { sendEmail, invitationEmail, emailProvider: provider };
