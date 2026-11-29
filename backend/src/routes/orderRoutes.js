const { Router } = require('express');
const controller = require('../controllers/orderController');
const { optionalAuth, requireAuth, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const asyncHandler = require('../utils/asyncHandler');

const router = Router();

router.get('/', requireAdmin, asyncHandler(controller.listAllOrders));
router.get('/mine', requireAuth, asyncHandler(controller.listMyOrders));
router.get('/:id', optionalAuth, validate(schemas.idParam, 'params'), asyncHandler(controller.getOrder));

module.exports = router;
