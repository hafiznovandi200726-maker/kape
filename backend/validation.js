const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidRegistration({ name, email, password }) {
  return typeof name === 'string'
    && name.trim().length >= 2
    && name.trim().length <= 100
    && typeof email === 'string'
    && email.length <= 254
    && emailPattern.test(email.trim())
    && typeof password === 'string'
    && Buffer.byteLength(password, 'utf8') >= 8
    && Buffer.byteLength(password, 'utf8') <= 72;
}

function isValidLogin({ email, password }) {
  return typeof email === 'string'
    && emailPattern.test(email.trim())
    && typeof password === 'string'
    && password.length > 0
    && Buffer.byteLength(password, 'utf8') <= 72;
}

module.exports = { isValidLogin, isValidRegistration };
