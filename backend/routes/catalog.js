const express = require('express');
const { listCategories, listItems } = require('../catalog-read');
const router = express.Router();
// Hanya pembacaan katalog publik; seluruh mutasi tetap melalui API admin.
if (process.env.CATALOG_SOURCE === 'products') {
  const { createProductCatalog } = require('../product-catalog');
  const catalog = createProductCatalog(require('../db'));
  router.get('/categories', catalog.categories);
  router.get('/items', catalog.items);
} else {
  router.get('/categories', listCategories);
  router.get('/items', listItems(true));
}
module.exports = router;
