const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const controller = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');

const router = Router();

// Limite les tentatives de connexion par IP (désactivé en test).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  message: { error: { message: 'Trop de tentatives, réessayez plus tard' } },
});

router.post('/register', authLimiter, validate(schemas.register), asyncHandler(controller.register));
router.post('/login', authLimiter, validate(schemas.login), asyncHandler(controller.login));
router.get('/me', requireAuth, asyncHandler(controller.me));

module.exports = router;
