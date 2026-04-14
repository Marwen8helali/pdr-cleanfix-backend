const { Ollama } = require('ollama');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// ─── Provider selection ────────────────────────────────────────────────────────
const USE_GEMINI = process.env.use_gemini === 'true';
const USE_OLLAMA = process.env.use_ollama === 'true';

// ─── Clients ──────────────────────────────────────────────────────────────────
const ollama = new Ollama({ host: process.env.OLLAMA_BASE_URL || 'http://localhost:11434' });
const genAI  = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const VISION_MODEL    = process.env.OLLAMA_VISION_MODEL    || 'llava';
const REASONING_MODEL = process.env.OLLAMA_REASONING_MODEL || 'mistral';
const GEMINI_MODEL    = process.env.GEMINI_MODEL           || 'gemini-flash-latest';

const GEMINI_FALLBACKS = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-flash-latest'];

// ─── Helpers ──────────────────────────────────────────────────────────────────
// imageFiles: [{ buffer: Buffer, mimetype: string, originalname: string }]

function parseJSON(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error(`AI returned non-JSON response: ${raw.slice(0, 300)}`);
  }
}

const ESTIMATION_PROMPT = (carBrand, carModel, year, damageDescription, visualContext) => `
You are an expert Paintless Dent Repair (PDR) estimator in Tunisia.

CAR: ${carBrand} ${carModel} ${year || ''}
CUSTOMER DESCRIPTION: ${damageDescription || 'Not provided'}
${visualContext ? `VISUAL ANALYSIS: ${visualContext}` : ''}

Pricing guidelines (Tunisian Dinar):
- Minor surface scratch (no dent): 50–150 TND
- Small dent < 3cm (PDR): 80–200 TND
- Medium dent 3–8cm: 150–400 TND
- Large dent > 8cm or crease: 300–800 TND
- Hail damage (multiple dents): 500–2000 TND
- Crack or broken part: 400–1500 TND

Duration guidelines:
- Minor scratch: 30–60 min
- Small PDR dent: 60–120 min
- Medium dent: 90–180 min
- Large/complex: 180–360 min
- Hail damage: 240–480 min

Return ONLY a valid JSON object — no markdown, no extra text:
{
  "damage_type": "concise type in French (ex: Bosse, Rayure, Fissure, Grêle)",
  "severity": "low" or "medium" or "high",
  "repair_method": "repair method in French (ex: Débosselage PDR, Remplacement pièce)",
  "estimated_price_tnd": <integer>,
  "estimated_duration_minutes": <integer>,
  "confidence": "low" or "medium" or "high",
  "explanation": "2-3 sentences in French justifying the assessment and price"
}`.trim();

// ─── Gemini provider ──────────────────────────────────────────────────────────
async function analyzeWithGemini(imageFiles, carInfo) {
  const { carBrand, carModel, year, damageDescription } = carInfo;

  const imageParts = imageFiles.map((f) => ({
    inlineData: { data: f.buffer.toString('base64'), mimeType: f.mimetype },
  }));

  const prompt = ESTIMATION_PROMPT(carBrand, carModel, year, damageDescription, null);

  const modelsToTry = [GEMINI_MODEL, ...GEMINI_FALLBACKS.filter((m) => m !== GEMINI_MODEL)];

  let lastError;
  for (const modelName of modelsToTry) {
    try {
      console.log(`[gemini] trying model: ${modelName}`);
      const model  = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent([prompt, ...imageParts]);
      const raw    = result.response.text().trim();
      console.log(`[gemini] ${modelName} OK:`, raw.slice(0, 200));
      return parseJSON(raw);
    } catch (err) {
      const is503 = err.message?.includes('503') || err.message?.includes('overloaded') || err.message?.includes('high demand');
      console.warn(`[gemini] ${modelName} failed (${is503 ? '503-overloaded' : 'error'}):`, err.message?.slice(0, 100));
      lastError = err;
      if (!is503) throw err;
    }
  }
  throw lastError;
}

// ─── Ollama provider (llava → mistral pipeline) ───────────────────────────────
async function describeWithLlava(imageFiles, carInfo) {
  const { carBrand, carModel, year, damageDescription } = carInfo;
  const images = imageFiles.map((f) => f.buffer.toString('base64'));

  const response = await ollama.chat({
    model: VISION_MODEL,
    messages: [{
      role: 'user',
      content: `You are a car damage inspector. Look carefully at the image(s).
Car: ${carBrand} ${carModel} ${year || ''}
User description: ${damageDescription || 'None'}
Describe precisely: location, type, size, depth, paint condition. Be factual, no pricing.`,
      images,
    }],
    options: { temperature: 0.1 },
  });
  return response.message.content.trim();
}

async function analyzeWithOllama(imageFiles, carInfo) {
  const { carBrand, carModel, year, damageDescription } = carInfo;

  const visualDescription = await describeWithLlava(imageFiles, carInfo);
  console.log('[llava] description:', visualDescription.slice(0, 200));

  const prompt = ESTIMATION_PROMPT(carBrand, carModel, year, damageDescription, visualDescription);

  const response = await ollama.chat({
    model: REASONING_MODEL,
    messages: [{ role: 'user', content: prompt }],
    format: 'json',
    options: { temperature: 0.15 },
  });

  const raw = response.message.content.trim();
  console.log('[mistral] raw response:', raw.slice(0, 300));
  return parseJSON(raw);
}

// ─── Main entry point ─────────────────────────────────────────────────────────
async function analyzeDamage(imageFiles, carInfo) {
  if (USE_GEMINI) {
    console.log('[aiService] Using provider: Gemini (' + GEMINI_MODEL + ')');
    return analyzeWithGemini(imageFiles, carInfo);
  }

  if (USE_OLLAMA) {
    console.log('[aiService] Using provider: Ollama (' + VISION_MODEL + ' → ' + REASONING_MODEL + ')');
    return analyzeWithOllama(imageFiles, carInfo);
  }

  throw new Error('No AI provider enabled. Set use_gemini=true or use_ollama=true in .env');
}

// ─── Image validation ─────────────────────────────────────────────────────────
const VALIDATION_PROMPT = `
You are a car damage photo validator for a Paintless Dent Repair service in Tunisia.

Carefully analyze this image and return ONLY a valid JSON object — no markdown, no extra text:

{
  "hasVehicle": <true if a car or vehicle is clearly visible in the image>,
  "hasDamage": <true if visible damage is present: dent, scratch, crack, hail damage, crease>,
  "damageVisible": <true if the damage is well-lit, in focus, and clearly identifiable>,
  "photoType": <one of: "close_up" (tight shot focused on the damage detail), "global" (wide/full view showing the whole vehicle or large section), "different_angle" (same damaged area shot from a different angle), "unclear">,
  "valid": <true ONLY if hasVehicle=true AND hasDamage=true AND damageVisible=true>,
  "message": <short feedback in French explaining the result, 80 characters max>
}`.trim();

async function validateImage(imageFile) {
  // imageFile: { buffer: Buffer, mimetype: string }
  if (USE_GEMINI) {
    const imagePart = { inlineData: { data: imageFile.buffer.toString('base64'), mimeType: imageFile.mimetype } };
    const modelsToTry = [GEMINI_MODEL, ...GEMINI_FALLBACKS.filter((m) => m !== GEMINI_MODEL)];
    let lastError;
    for (const modelName of modelsToTry) {
      try {
        const model  = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent([VALIDATION_PROMPT, imagePart]);
        const raw    = result.response.text().trim();
        console.log(`[validate] ${modelName} OK:`, raw.slice(0, 200));
        return parseJSON(raw);
      } catch (err) {
        const is503 = err.message?.includes('503') || err.message?.includes('overloaded');
        console.warn(`[validate] ${modelName} failed:`, err.message?.slice(0, 80));
        lastError = err;
        if (!is503) throw err;
      }
    }
    throw lastError;
  }

  if (USE_OLLAMA) {
    const response = await ollama.chat({
      model: VISION_MODEL,
      messages: [{
        role: 'user',
        content: VALIDATION_PROMPT,
        images: [imageFile.buffer.toString('base64')],
      }],
      format: 'json',
      options: { temperature: 0.05 },
    });
    return parseJSON(response.message.content.trim());
  }

  throw new Error('No AI provider enabled.');
}

module.exports = { analyzeDamage, validateImage };
