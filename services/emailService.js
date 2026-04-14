const nodemailer = require('nodemailer');

// ── Transporter ───────────────────────────────────────────────────────────────
// Port 465 + SSL is more reliable on cloud providers (Render blocks 587 often)
const transporter = nodemailer.createTransport({
  host:   process.env.MAIL_HOST   || 'smtp.gmail.com',
  port:   parseInt(process.env.MAIL_PORT || '465'),
  secure: process.env.MAIL_SECURE !== 'false', // true by default → SSL
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
  tls: { rejectUnauthorized: false }, // prevents SSL cert issues on cloud
});

// Verify SMTP connection on startup (logs result, never crashes the server)
transporter.verify((err) => {
  if (err) {
    console.error('[email] SMTP connection FAILED:', err.message);
    console.error('[email] Check MAIL_USER, MAIL_PASS, MAIL_PORT, MAIL_SECURE env vars on Render dashboard');
  } else {
    console.log('[email] SMTP connection OK — ready to send');
  }
});

// ── Helpers ───────────────────────────────────────────────────────────────────
function severityLabel(s)   { return s === 'high' ? '🔴 Élevée'  : s === 'medium' ? '🟡 Moyenne' : '🟢 Faible'; }
function confidenceLabel(c) { return c === 'high' ? '🟢 Haute'   : c === 'medium' ? '🟡 Moyenne' : '🔴 Faible'; }

// ── Quote notification ────────────────────────────────────────────────────────
async function sendQuoteNotification({ contactName, contactMethod, contactValue, carBrand, carModel, year, damageDescription, aiResult }) {
  const businessEmail = process.env.BUSINESS_EMAIL || process.env.MAIL_USER;

  // ⚠️ FIX: Only send email to client if they provided an EMAIL address.
  //         WhatsApp clients give a phone number — never use it as email recipient.
  const clientEmail  = contactMethod === 'email' ? contactValue : null;
  const to           = clientEmail || businessEmail; // fallback to business if no client email
  const bcc          = clientEmail ? businessEmail : undefined; // BCC business only when client received

  if (!to) {
    console.warn('[email] No recipient — skipping quote notification');
    return;
  }

  const subject = `🚗 Devis PDR — ${contactName} | ${carBrand} ${carModel}${year ? ` (${year})` : ''}`;

  const contactLine =
    contactMethod === 'whatsapp'
      ? `<span style="color:#25D366;font-weight:bold;">📱 WhatsApp : ${contactValue}</span>`
      : `<a href="mailto:${contactValue}" style="color:#764ba2;font-weight:bold;">✉️ ${contactValue}</a>`;

  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:'Segoe UI',Arial,sans-serif;color:#e0e0e0;">
  <div style="max-width:600px;margin:32px auto;background:#1a1a1a;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;">

    <div style="background:linear-gradient(135deg,#00AEEF,#0077FF);padding:32px 24px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:26px;font-weight:700;letter-spacing:-0.5px;">🚗 PDR CleanFix</h1>
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">
        ${clientEmail ? 'Votre devis est prêt !' : 'Nouveau devis client reçu'}
      </p>
    </div>

    <div style="padding:24px;border-bottom:1px solid #2a2a2a;">
      <h2 style="margin:0 0 16px;font-size:14px;color:#888;text-transform:uppercase;letter-spacing:1px;">👤 Client</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;width:40%;">Nom</td>
          <td style="padding:8px 0;font-size:15px;font-weight:600;color:#fff;">${contactName}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">Contact</td>
          <td style="padding:8px 0;font-size:15px;">${contactLine}</td>
        </tr>
      </table>
    </div>

    <div style="padding:24px;border-bottom:1px solid #2a2a2a;">
      <h2 style="margin:0 0 16px;font-size:14px;color:#888;text-transform:uppercase;letter-spacing:1px;">🚘 Véhicule</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;width:40%;">Marque / Modèle</td>
          <td style="padding:8px 0;font-size:15px;font-weight:600;color:#fff;">${carBrand} ${carModel}${year ? ` (${year})` : ''}</td>
        </tr>
        ${damageDescription ? `<tr><td style="padding:8px 0;color:#999;font-size:14px;vertical-align:top;">Description</td><td style="padding:8px 0;font-size:14px;color:#ccc;">${damageDescription}</td></tr>` : ''}
      </table>
    </div>

    <div style="padding:24px;border-bottom:1px solid #2a2a2a;">
      <h2 style="margin:0 0 16px;font-size:14px;color:#888;text-transform:uppercase;letter-spacing:1px;">🤖 Estimation IA</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;width:40%;">Type de dommage</td>
          <td style="padding:8px 0;font-size:15px;font-weight:600;color:#fff;">${aiResult.damage_type}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">Sévérité</td>
          <td style="padding:8px 0;font-size:15px;">${severityLabel(aiResult.severity)}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">Méthode</td>
          <td style="padding:8px 0;font-size:15px;color:#ccc;">${aiResult.repair_method}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">💰 Prix estimé</td>
          <td style="padding:8px 0;font-size:22px;font-weight:700;color:#00AEEF;">${aiResult.estimated_price_tnd} TND</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">⏱️ Durée</td>
          <td style="padding:8px 0;font-size:15px;color:#fff;">${aiResult.estimated_duration_minutes} min</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">Fiabilité IA</td>
          <td style="padding:8px 0;font-size:14px;">${confidenceLabel(aiResult.confidence)}</td>
        </tr>
      </table>
      ${aiResult.explanation ? `<div style="margin-top:16px;background:#242424;border-left:3px solid #00AEEF;border-radius:4px;padding:12px 16px;font-size:13px;color:#aaa;line-height:1.6;">${aiResult.explanation}</div>` : ''}
    </div>

    <div style="padding:20px 24px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#555;">PDR CleanFix · Estimation générée par IA · Prix indicatif avant inspection physique</p>
    </div>
  </div>
</body>
</html>`;

  try {
    await transporter.sendMail({
      from: `"PDR CleanFix" <${process.env.MAIL_USER}>`,
      to,
      bcc,
      subject,
      html,
    });
    console.log(`[email] Quote sent → to: ${to}${bcc ? ` | bcc: ${bcc}` : ''}`);
  } catch (err) {
    console.error('[email] sendQuoteNotification FAILED:', err.message);
    if (err.response) console.error('[email] SMTP response:', err.response);
    throw err;
  }
}

// ── Appointment confirmation ───────────────────────────────────────────────────
async function sendAppointmentConfirmation(appt) {
  const { confirmationNumber, clientName, service, date, timeSlot, contactMethod, contactValue } = appt;
  const businessEmail = process.env.BUSINESS_EMAIL || process.env.MAIL_USER;

  const [y, m, d] = date.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const formattedDate = dateObj.toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const contactLine =
    contactMethod === 'whatsapp'
      ? `<span style="color:#25D366;font-weight:bold;">📱 WhatsApp : ${contactValue}</span>`
      : `<a href="mailto:${contactValue}" style="color:#0077FF;font-weight:bold;">✉️ ${contactValue}</a>`;

  const subject = `✅ Rendez-vous confirmé — ${formattedDate} à ${timeSlot} | PDR CleanFix`;

  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:'Segoe UI',Arial,sans-serif;color:#e0e0e0;">
  <div style="max-width:560px;margin:32px auto;background:#1a1a1a;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;">

    <div style="background:linear-gradient(135deg,#00AEEF,#0077FF);padding:32px 24px;text-align:center;">
      <div style="font-size:48px;margin-bottom:8px;">📅</div>
      <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;">Rendez-vous confirmé !</h1>
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">PDR CleanFix · Tunisie</p>
    </div>

    <div style="padding:24px;">
      <p style="margin:0 0 20px;font-size:15px;color:#ccc;">Bonjour <strong style="color:#fff;">${clientName}</strong>, votre rendez-vous est bien enregistré.</p>

      <div style="background:#242424;border-radius:12px;padding:20px;margin-bottom:20px;">
        <table style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="padding:8px 0;color:#999;font-size:13px;width:40%;border-bottom:1px solid #333;">📋 Service</td>
            <td style="padding:8px 0;font-size:14px;font-weight:600;color:#fff;border-bottom:1px solid #333;">${service}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#999;font-size:13px;border-bottom:1px solid #333;">📅 Date</td>
            <td style="padding:8px 0;font-size:14px;font-weight:600;color:#fff;text-transform:capitalize;border-bottom:1px solid #333;">${formattedDate}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#999;font-size:13px;border-bottom:1px solid #333;">⏰ Heure</td>
            <td style="padding:8px 0;font-size:14px;font-weight:600;color:#fff;border-bottom:1px solid #333;">${timeSlot}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#999;font-size:13px;">📞 Contact</td>
            <td style="padding:8px 0;font-size:14px;">${contactLine}</td>
          </tr>
        </table>
      </div>

      <div style="background:rgba(0,174,239,0.1);border:1px solid rgba(0,174,239,0.3);border-radius:10px;padding:16px;text-align:center;margin-bottom:20px;">
        <p style="margin:0 0 4px;font-size:12px;color:#999;">Numéro de confirmation</p>
        <p style="margin:0;font-size:24px;font-weight:700;letter-spacing:3px;color:#00AEEF;">${confirmationNumber}</p>
      </div>

      <div style="background:#1e1e1e;border-left:3px solid #00AEEF;border-radius:4px;padding:12px 16px;font-size:13px;color:#aaa;line-height:1.6;">
        📍 <strong style="color:#ccc;">Adresse :</strong> Tunis, Tunisie<br>
        🕐 <strong style="color:#ccc;">Horaires :</strong> Lun–Sam 8h–18h<br>
        📞 Présentez ce numéro de confirmation lors de votre arrivée.
      </div>
    </div>

    <div style="padding:16px 24px;text-align:center;border-top:1px solid #2a2a2a;">
      <p style="margin:0;font-size:12px;color:#555;">PDR CleanFix · Débosselage sans peinture · Tunisie</p>
    </div>
  </div>
</body>
</html>`;

  // Send to client (email only) + always BCC business
  const clientEmail = contactMethod === 'email' ? contactValue : null;
  const to          = clientEmail || businessEmail;
  const bcc         = clientEmail ? businessEmail : undefined;

  if (!to) { console.warn('[email] No recipient for appointment confirmation'); return; }

  try {
    await transporter.sendMail({
      from: `"PDR CleanFix" <${process.env.MAIL_USER}>`,
      to,
      bcc,
      subject,
      html,
    });
    console.log(`[email] Appointment confirmation sent → ${confirmationNumber} | to: ${to}`);
  } catch (err) {
    console.error('[email] sendAppointmentConfirmation FAILED:', err.message);
    if (err.response) console.error('[email] SMTP response:', err.response);
    throw err;
  }
}

module.exports = { sendQuoteNotification, sendAppointmentConfirmation };
