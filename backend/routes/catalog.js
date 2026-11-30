const express = require('express');
const { listCategories, listItems } = require('../catalog-read');
const router = express.Router();
// Hanya pembacaan katalog publik; seluruh mutasi tetap melalui API admin.
router.get('/categories', listCategories);
router.get('/items', listItems(true));
module.exports = router;
