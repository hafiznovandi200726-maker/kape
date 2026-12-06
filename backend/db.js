
const { Pool } = require('pg');
const { database } = require('./config');

const pool = new Pool(database);

pool.on('error', (err) => {
  console.error('DATABASE POOL ERROR:', err.message);
});

module.exports = pool;
