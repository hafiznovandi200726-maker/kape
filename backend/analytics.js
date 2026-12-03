const fs = require('node:fs');
const path = require('node:path');
const { types } = require('pg');

// The supplied SQL remains the source of truth, including all ten calculations.
const queries = fs.readFileSync(path.join(__dirname, 'sql/business-analytics.sql'), 'utf8')
  .replace(/--[^\r\n]*/g, '').split(';').map((sql) => sql.trim()).filter(Boolean);
if (queries.length !== 10 || queries.some((sql) => !/^SELECT\b/i.test(sql))) {
  throw new Error('Expected exactly ten read-only analytics queries.');
}

async function readAnalytics(pool) {
  const connection = await pool.connect();
  try {
    // A consistent snapshot prevents totals from disagreeing during concurrent writes.
    await connection.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await connection.query("SET LOCAL statement_timeout = '8s'");
    await connection.query("SET LOCAL TIME ZONE 'Asia/Jakarta'");
    const reports = [];
    for (let index = 0; index < queries.length; index++) {
      const result = await connection.query({
        text: queries[index],
        types: { getTypeParser: (oid, format) => oid === 1082 ? (value) => value : types.getTypeParser(oid, format) },
      });
      reports.push({ id: index + 1, rows: result.rows });
    }
    const { rows } = await connection.query("SELECT CURRENT_DATE::text AS as_of_date");
    await connection.query('COMMIT');
    return { reports, updated_at: new Date().toISOString(), as_of_date: rows[0].as_of_date, timezone: 'Asia/Jakarta' };
  } catch (error) {
    await connection.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { readAnalytics, queries };
