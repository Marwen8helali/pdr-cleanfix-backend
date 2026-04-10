const express = require('express');
const router  = express.Router();
const multer  = require('multer');
const { createQuote, getAllQuotes, getQuoteById } = require('../controllers/quoteController');

// Use memory storage — Render has an ephemeral filesystem (files disappear on redeploy)
const storage = multer.memoryStorage();

const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const fileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
  else cb(new Error('Only JPEG, PNG, and WebP images are allowed.'));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB per file
});

function handleUpload(req, res, next) {
  upload.array('images', 5)(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE')
        return res.status(400).json({ error: 'File too large. Maximum 5 MB per image.' });
      return res.status(400).json({ error: err.message });
    }
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}

router.post('/', handleUpload, createQuote);
router.get('/',    getAllQuotes);
router.get('/:id', getQuoteById);

module.exports = router;
