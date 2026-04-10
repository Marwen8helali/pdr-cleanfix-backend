const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.MAIL_PORT || '587'),
  secure: process.env.MAIL_SECURE === 'true',
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

function severityLabel(s) {
  return s === 'high' ? '🔴 Élevée' : s === 'medium' ? '🟡 Moyenne' : '🟢 Faible';
}
function confidenceLabel(c) {
  return c === 'high' ? '🟢 Haute' : c === 'medium' ? '🟡 Moyenne' : '🔴 Faible';
}

async function sendQuoteNotification({ contactName, contactMethod, contactValue, carBrand, carModel, year, damageDescription, aiResult }) {
  // Send to the CLIENT; business owner receives a silent BCC copy
  const to  = contactValue;
  const bcc = process.env.BUSINESS_EMAIL || process.env.MAIL_USER;

  const subject = `🚗 Nouveau devis PDR — ${contactName} | ${carBrand} ${carModel}${year ? ` (${year})` : ''}`;

  const contactLine =
    contactMethod === 'whatsapp'
      ? `<a href="https://wa.me/${contactValue.replace(/\D/g, '')}" style="color:#25D366;font-weight:bold;">WhatsApp : ${contactValue}</a>`
      : `<a href="mailto:${contactValue}" style="color:#764ba2;font-weight:bold;">Email : ${contactValue}</a>`;

  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:'Segoe UI',Arial,sans-serif;color:#e0e0e0;">
  <div style="max-width:600px;margin:32px auto;background:#1a1a1a;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;">

    <!-- Header -->
    <div style="background:linear-gradient(135deg,#667eea,#764ba2);padding:32px 24px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:26px;font-weight:700;letter-spacing:-0.5px;">🚗 PDR AutoFix</h1>
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">Nouveau devis client reçu</p>
    </div>

    <!-- Client info -->
    <div style="padding:24px;border-bottom:1px solid #2a2a2a;">
      <h2 style="margin:0 0 16px;font-size:16px;color:#999;text-transform:uppercase;letter-spacing:1px;">👤 Client</h2>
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

    <!-- Vehicle -->
    <div style="padding:24px;border-bottom:1px solid #2a2a2a;">
      <h2 style="margin:0 0 16px;font-size:16px;color:#999;text-transform:uppercase;letter-spacing:1px;">🚘 Véhicule</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;width:40%;">Marque / Modèle</td>
          <td style="padding:8px 0;font-size:15px;font-weight:600;color:#fff;">${carBrand} ${carModel}${year ? ` (${year})` : ''}</td>
        </tr>
        ${damageDescription ? `<tr><td style="padding:8px 0;color:#999;font-size:14px;vertical-align:top;">Description</td><td style="padding:8px 0;font-size:14px;color:#ccc;">${damageDescription}</td></tr>` : ''}
      </table>
    </div>

    <!-- AI Result -->
    <div style="padding:24px;border-bottom:1px solid #2a2a2a;">
      <h2 style="margin:0 0 16px;font-size:16px;color:#999;text-transform:uppercase;letter-spacing:1px;">🤖 Estimation IA</h2>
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
          <td style="padding:8px 0;color:#999;font-size:14px;">Méthode de réparation</td>
          <td style="padding:8px 0;font-size:15px;color:#ccc;">${aiResult.repair_method}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">💰 Prix estimé</td>
          <td style="padding:8px 0;font-size:20px;font-weight:700;background:linear-gradient(135deg,#667eea,#764ba2);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">${aiResult.estimated_price_tnd} TND</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">⏱️ Durée estimée</td>
          <td style="padding:8px 0;font-size:15px;color:#fff;">${aiResult.estimated_duration_minutes} min</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#999;font-size:14px;">Fiabilité IA</td>
          <td style="padding:8px 0;font-size:14px;">${confidenceLabel(aiResult.confidence)}</td>
        </tr>
      </table>
      ${aiResult.explanation ? `<div style="margin-top:16px;background:#242424;border-left:3px solid #667eea;border-radius:4px;padding:12px 16px;font-size:13px;color:#aaa;line-height:1.6;">${aiResult.explanation}</div>` : ''}
    </div>

    <!-- Footer -->
    <div style="padding:20px 24px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#555;">PDR AutoFix · Estimation générée automatiquement par IA · Prix indicatif avant inspection</p>
    </div>
  </div>
</body>
</html>`;

  await transporter.sendMail({
    from: `"PDR AutoFix" <${process.env.MAIL_USER}>`,
    to,
    bcc,
    subject,
    html,
  });

  console.log(`[email] Quote notification sent to ${to}`);
}

// ── Appointment confirmation ───────────────────────────────────────────────────
async function sendAppointmentConfirmation(appt) {
  const { confirmationNumber, clientName, service, date, timeSlot, contactMethod, contactValue } = appt;

  // Format date nicely: "Lundi 14 Avril 2025"
  const [y, m, d] = date.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const formattedDate = dateObj.toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const contactLine =
    contactMethod === 'whatsapp'
      ? `<a href="https://wa.me/${contactValue.replace(/\D/g, '')}" style="color:#25D366;font-weight:bold;">WhatsApp : ${contactValue}</a>`
      : `<a href="mailto:${contactValue}" style="color:#764ba2;font-weight:bold;">${contactValue}</a>`;

  const subject = `✅ Rendez-vous confirmé — ${formattedDate} à ${timeSlot} | PDR AutoFix`;

  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:'Segoe UI',Arial,sans-serif;color:#e0e0e0;">
  <div style="max-width:560px;margin:32px auto;background:#1a1a1a;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;">

    <div style="background:linear-gradient(135deg,#667eea,#764ba2);padding:32px 24px;text-align:center;">
      <div style="font-size:48px;margin-bottom:8px;">📅</div>
      <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;">Rendez-vous confirmé !</h1>
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">PDR AutoFix · Tunisie</p>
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

      <div style="background:linear-gradient(135deg,rgba(102,126,234,0.15),rgba(118,75,162,0.15));border:1px solid rgba(102,126,234,0.3);border-radius:10px;padding:16px;text-align:center;margin-bottom:20px;">
        <p style="margin:0 0 4px;font-size:12px;color:#999;">Numéro de confirmation</p>
        <p style="margin:0;font-size:22px;font-weight:700;letter-spacing:3px;background:linear-gradient(135deg,#667eea,#764ba2);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">${confirmationNumber}</p>
      </div>

      <div style="background:#1e1e1e;border-left:3px solid #667eea;border-radius:4px;padding:12px 16px;font-size:13px;color:#aaa;line-height:1.6;">
        📍 <strong style="color:#ccc;">Adresse :</strong> Tunis, Tunisie<br>
        🕐 <strong style="color:#ccc;">Horaires :</strong> Lun–Sam 8h–18h<br>
        📞 Présentez ce numéro de confirmation lors de votre arrivée.
      </div>
    </div>

    <div style="padding:16px 24px;text-align:center;border-top:1px solid #2a2a2a;">
      <p style="margin:0;font-size:12px;color:#555;">PDR AutoFix · Estimation & réparation par IA · Tunisie</p>
    </div>
  </div>
</body>
</html>`;

  const recipients = [];
  // Send to client if they gave an email
  if (contactMethod === 'email') recipients.push(contactValue);
  // Always BCC the business
  const bcc = process.env.BUSINESS_EMAIL || process.env.MAIL_USER;

  if (recipients.length === 0 && !bcc) return; // nothing to send

  await transporter.sendMail({
    from: `"PDR AutoFix" <${process.env.MAIL_USER}>`,
    to: recipients.length > 0 ? recipients.join(',') : bcc,
    bcc: recipients.length > 0 ? bcc : undefined,
    subject,
    html,
  });

  console.log(`[email] Appointment confirmation sent — ${confirmationNumber}`);
}

module.exports = { sendQuoteNotification, sendAppointmentConfirmation };
