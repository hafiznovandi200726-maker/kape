const test = require('node:test');
const assert = require('node:assert/strict');
const { readAnalytics, queries } = require('../analytics');

test('all ten supplied queries run in one read-only snapshot and release the connection', async () => {
  const calls = [];
  let released = false;
  const client = {
    async query(statement) {
      calls.push(statement);
      if (typeof statement === 'object') {
        assert.equal(statement.types.getTypeParser(1082)('2026-12-03'), '2026-12-03');
        return { rows: [{ value: calls.length }] };
      }
      return { rows: [{ as_of_date: '2026-12-03' }] };
    },
    release() { released = true; },
  };
  const result = await readAnalytics({ connect: async () => client });
  assert.equal(calls[0], 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  assert.deepEqual(calls.filter((call) => typeof call === 'object').map((call) => call.text), queries);
  assert.equal(result.reports.length, 10);
  assert.deepEqual(result.reports.map((r) => r.id), [1,2,3,4,5,6,7,8,9,10]);
  assert.equal(calls.at(-1), 'COMMIT');
  assert(released);
});

test('query failure rolls back and never returns a partial report', async () => {
  const calls = [];
  let released = false;
  const client = {
    async query(statement) {
      calls.push(statement);
      if (typeof statement === 'object') throw new Error('database unavailable');
      return { rows: [] };
    },
    release() { released = true; },
  };
  await assert.rejects(readAnalytics({ connect: async () => client }), /database unavailable/);
  assert.equal(calls.at(-1), 'ROLLBACK');
  assert(!calls.includes('COMMIT'));
  assert(released);
});
