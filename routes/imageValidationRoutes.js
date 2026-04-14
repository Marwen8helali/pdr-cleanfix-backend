const router = require('express').Router();
const { uploadMiddleware, validate } = require('../controllers/imageValidationController');

router.post('/', uploadMiddleware, validate);

module.exports = router;
