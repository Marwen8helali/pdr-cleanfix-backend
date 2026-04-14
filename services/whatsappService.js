// WhatsApp messaging via Green API (free tier: https://green-api.com)
// Setup: create account → connect your phone via QR code → get Instance ID + API Token

function normalizePhone(raw) {
  let n = raw.replace(/\D/g, '');
  if (n.startsWith('00'))  n = n.slice(2);          // 00216XXXXXXXX → 216XXXXXXXX
  if (n.startsWith('0'))   n = '216' + n.slice(1);  // 0XXXXXXXX → 216XXXXXXXX (TN local)
  if (n.length === 8)      n = '216' + n;            // 8-digit TN number
  return n;
}

function buildQuoteMessage({ contactName, carBrand, carModel, year, aiResult }) {
  const severityFr = aiResult.severity === 'high' ? '🔴 Élevée' : aiResult.severity === 'medium' ? '🟡 Moyenne' : '🟢 Faible';
  const lines = [
    `🚗 *Votre devis PDR CleanFix*`,
    ``,
    `Bonjour *${contactName}* 👋`,
    ``,
    `Voici votre estimation pour votre *${carBrand} ${carModel}${year ? ` (${year})` : ''}* :`,
    ``,
    `🔧 *Dommage :* ${aiResult.damage_type}`,
    `⚠️ *Sévérité :* ${severityFr}`,
    `🛠️ *Méthode :* ${aiResult.repair_method}`,
    `💰 *Prix estimé :* ${aiResult.estimated_price_tnd} TND`,
    `⏱️ *Durée :* ${aiResult.estimated_duration_minutes} min`,
  ];

  if (aiResult.explanation) {
    lines.push(``, `📝 ${aiResult.explanation}`);
  }

  lines.push(
    ``,
    `━━━━━━━━━━━━━━━`,
    `_Prix indicatif avant inspection physique._`,
    `_Prenez rendez-vous sur notre site pour confirmer._`
  );

  return lines.join('\n');
}

async function sendWhatsAppQuote({ phone, contactName, carBrand, carModel, year, aiResult }) {
  const instanceId = process.env.WHATSAPP_INSTANCE_ID;
  const apiToken   = process.env.WHATSAPP_API_TOKEN;

  if (!instanceId || !apiToken) {
    console.warn('[whatsapp] WHATSAPP_INSTANCE_ID or WHATSAPP_API_TOKEN not configured — skipping WA send');
    return { sent: false, reason: 'not_configured' };
  }

  const normalized = normalizePhone(phone);
  const chatId     = `${normalized}@c.us`;
  const message    = buildQuoteMessage({ contactName, carBrand, carModel, year, aiResult });

  const url = `https://api.green-api.com/waInstance${instanceId}/sendMessage/${apiToken}`;

  const res = await fetch(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ chatId, message }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(`Green API ${res.status}: ${JSON.stringify(data)}`);
  }

  console.log(`[whatsapp] Quote sent to ${chatId} — id: ${data.idMessage}`);
  return { sent: true, chatId, idMessage: data.idMessage };
}

module.exports = { sendWhatsAppQuote };
