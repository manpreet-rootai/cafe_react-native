const express = require('express');
const router = express.Router();
const {
  getMenuItems,
  getMenuItem,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');
const { createMenuItemValidator } = require('../validators/menuValidator');

router.get('/', getMenuItems);
router.get('/:id', getMenuItem);
router.post(
  '/',
  authMiddleware,
  roleMiddleware('vendor', 'admin'),
  upload.single('image'),
  createMenuItemValidator,
  createMenuItem
);
router.put(
  '/:id',
  authMiddleware,
  roleMiddleware('vendor', 'admin'),
  upload.single('image'),
  updateMenuItem
);
router.delete(
  '/:id',
  authMiddleware,
  roleMiddleware('vendor', 'admin'),
  deleteMenuItem
);

module.exports = router;

