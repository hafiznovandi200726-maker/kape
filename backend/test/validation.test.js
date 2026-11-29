const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidLogin, isValidRegistration } = require('../validation');

test('registration requires a valid name, email, and bcrypt-compatible password', () => {
  assert.equal(isValidRegistration({
    name: 'Cafe User',
    email: 'user@example.test',
    password: 'password123',
  }), true);
  assert.equal(isValidRegistration({ name: 'A', email: 'bad-email', password: 'short' }), false);
  assert.equal(isValidRegistration({ name: 'Cafe User', email: 'user@example.test', password: 'é'.repeat(37) }), false);
});

test('login validates email and rejects passwords exceeding bcrypt byte limit', () => {
  assert.equal(isValidLogin({ email: 'user@example.test', password: 'password123' }), true);
  assert.equal(isValidLogin({ email: 'bad-email', password: 'password123' }), false);
  assert.equal(isValidLogin({ email: 'user@example.test', password: 'é'.repeat(37) }), false);
});
