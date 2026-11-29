const { Router } = require('express');
const controller = require('../controllers/productController');
const { requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const asyncHandler = require('../utils/asyncHandler');

const router = Router();

router.get('/', validate(schemas.productQuery, 'query'), asyncHandler(controller.listProducts));
router.get('/categories', asyncHandler(controller.listCategories));
router.get('/:id', validate(schemas.idParam, 'params'), asyncHandler(controller.getProduct));

router.post('/', requireAdmin, validate(schemas.productBody), asyncHandler(controller.createProduct));
router.patch(
  '/:id',
  requireAdmin,
  validate(schemas.idParam, 'params'),
  validate(schemas.productUpdate),
  asyncHandler(controller.updateProduct),
);
router.delete(
  '/:id',
  requireAdmin,
  validate(schemas.idParam, 'params'),
  asyncHandler(controller.deleteProduct),
);

module.exports = router;
