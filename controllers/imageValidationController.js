const multer = require('multer');
const { validateImage } = require('../services/aiService');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
}).single('image');

exports.uploadMiddleware = upload;

exports.validate = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image provided' });

    const result = await validateImage({
      buffer:   req.file.buffer,
      mimetype: req.file.mimetype,
    });

    res.json(result);
  } catch (err) {
    console.error('[imageValidation]', err.message);
    res.status(500).json({
      error:   'Validation failed',
      message: err.message,
      // Safe fallback so frontend is not blocked if AI is unavailable
      valid:        true,
      hasVehicle:   true,
      hasDamage:    true,
      damageVisible:true,
      photoType:    'unclear',
      messageFr:    'Validation IA indisponible — photo acceptée.',
    });
  }
};
