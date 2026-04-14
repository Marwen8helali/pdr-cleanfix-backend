const Quote = require('../models/Quote');
const { analyzeDamage }       = require('../services/aiService');
const { sendQuoteNotification } = require('../services/emailService');
const { sendWhatsAppQuote }   = require('../services/whatsappService');

// POST /api/quotes
async function createQuote(req, res) {
  try {
    const { carBrand, carModel, year, damageDescription, contactName, contactMethod, contactValue } = req.body;

    if (!carBrand || !carModel) {
      return res.status(400).json({ error: 'carBrand and carModel are required.' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'At least one image is required.' });
    }

    // memoryStorage gives us buffers, not paths
    const imageBuffers = req.files.map((file) => ({
      buffer:   file.buffer,
      mimetype: file.mimetype,
      originalname: file.originalname,
    }));

    // Call AI service
    const aiResult = await analyzeDamage(imageBuffers, {
      carBrand,
      carModel,
      year,
      damageDescription,
    });

    // Persist to MongoDB (store original filenames as reference)
    const quote = await Quote.create({
      images: imageBuffers.map((f) => f.originalname),
      carBrand,
      carModel,
      year,
      damageDescription: damageDescription || '',
      aiResult,
      contactName:   contactName   || '',
      contactMethod: contactMethod || '',
      contactValue:  contactValue  || '',
    });

    // ── Email (fire-and-forget) ──────────────────────────────────────────────
    sendQuoteNotification({
      contactName:   contactName   || '',
      contactMethod: contactMethod || '',
      contactValue:  contactValue  || '',
      carBrand,
      carModel,
      year,
      damageDescription: damageDescription || '',
      aiResult,
    }).catch((err) => console.error('[email] Failed to send notification:', err.message));

    // ── WhatsApp (fire-and-forget, only when client chose WhatsApp) ──────────
    if (contactMethod === 'whatsapp' && contactValue) {
      sendWhatsAppQuote({
        phone:       contactValue,
        contactName: contactName || '',
        carBrand,
        carModel,
        year,
        aiResult,
      }).catch((err) => console.error('[whatsapp] Failed to send quote:', err.message));
    }

    res.status(201).json(quote);
  } catch (err) {
    console.error('createQuote error:', err.message);

    // Ollama not running or model not found
    if (err.cause?.code === 'ECONNREFUSED' || err.message?.includes('ECONNREFUSED')) {
      return res.status(503).json({ error: 'ollama_offline', message: 'Ollama is not running. Start it with: ollama serve' });
    }
    if (err.message?.includes('model') && err.message?.includes('not found')) {
      return res.status(503).json({ error: 'ollama_model', message: `Model not found. Pull it with: ollama pull ${process.env.OLLAMA_MODEL || 'llava'}` });
    }

    res.status(500).json({ error: err.message });
  }
}

// GET /api/quotes
async function getAllQuotes(_req, res) {
  try {
    const quotes = await Quote.find().sort({ createdAt: -1 });
    res.json(quotes);
  } catch (err) {
    console.error('getAllQuotes error:', err.message);
    res.status(500).json({ error: err.message });
  }
}

// GET /api/quotes/:id
async function getQuoteById(req, res) {
  try {
    const quote = await Quote.findById(req.params.id);
    if (!quote) return res.status(404).json({ error: 'Quote not found.' });
    res.json(quote);
  } catch (err) {
    console.error('getQuoteById error:', err.message);
    res.status(500).json({ error: err.message });
  }
}

module.exports = { createQuote, getAllQuotes, getQuoteById };
