// Whitelist identifiers; environment values never become arbitrary SQL identifiers.
const source = process.env.AUTH_SOURCE || 'users';
if (!['users', 'admins'].includes(source)) throw new Error('AUTH_SOURCE must be users or admins.');
const accountTable = source === 'admins' ? 'public.admins' : 'public.users';
const isAdminRole = (role) => role === 'admin' || (source === 'admins' && role === 'owner');
module.exports = { source, accountTable, isAdminRole };
