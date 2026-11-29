const { Router } = require('express');
const controller = require('../controllers/checkoutController');
const { optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const asyncHandler = require('../utils/asyncHandler');

const router = Router();

router.post(
  '/payment-intent',
  optionalAuth,
  validate(schemas.checkout),
  asyncHandler(controller.createPaymentIntent),
);

module.exports = router;
