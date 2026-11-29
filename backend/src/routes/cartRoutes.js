const { Router } = require('express');
const controller = require('../controllers/cartController');
const { optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const asyncHandler = require('../utils/asyncHandler');

const router = Router();

router.use(optionalAuth);

router.get('/', asyncHandler(controller.getCart));
router.delete('/', asyncHandler(controller.clearCart));
router.post('/items', validate(schemas.addCartItem), asyncHandler(controller.addItem));
router.patch(
  '/items/:productId',
  validate(schemas.productIdParam, 'params'),
  validate(schemas.updateCartItem),
  asyncHandler(controller.updateItem),
);
router.delete(
  '/items/:productId',
  validate(schemas.productIdParam, 'params'),
  asyncHandler(controller.removeItem),
);

module.exports = router;
