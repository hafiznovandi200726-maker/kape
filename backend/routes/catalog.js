
const express = require('express');
const router = express.Router();

const { createProductCatalog } = require('../product-catalog');

const catalog = createProductCatalog(require('../db'));

router.get('/categories', catalog.categories);
router.get('/items', catalog.items);

module.exports = router;
