
const { Pool } = require('pg');
const { database } = require('./config');

console.log('=== DATABASE CONFIG CHECK ===');
console.log('Host:', database.host);
console.log('Port:', database.port);
console.log('User:', JSON.stringify(database.user));
console.log('Database:', database.database);
console.log('Password length:', database.password.length);
console.log('SSL:', !!database.ssl);

const pool = new Pool(database);

pool.on('error', (err) => {
  console.error('DATABASE POOL ERROR:', err.message);
});

module.exports = pool;
