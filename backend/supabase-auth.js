function createSupabaseAuth({ url, anonKey, fetchImpl = globalThis.fetch }) {
  const baseUrl = typeof url === 'string' ? url.replace(/\/+$/, '') : '';

  function authUrl(path) {
    if (!baseUrl || !anonKey) {
      throw new Error('Supabase Auth is not configured.');
    }

    return new URL(`${baseUrl}/auth/v1/${path}`);
  }

  function headers(accessToken) {
    return {
      apikey: anonKey,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      'Content-Type': 'application/json',
    };
  }

  return {
    async sendMagicLink(email, redirectTo) {
      const endpoint = authUrl('otp');
      endpoint.searchParams.set('redirect_to', redirectTo);
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ email, create_user: false }),
      });

      if (!response.ok) {
        const error = new Error('Supabase Auth could not send the login link.');
        error.status = response.status;
        throw error;
      }
    },

    async getUser(accessToken) {
      const response = await fetchImpl(authUrl('user'), {
        headers: headers(accessToken),
      });

      if (response.status === 401 || response.status === 403) {
        return null;
      }

      if (!response.ok) {
        const error = new Error('Supabase Auth could not verify the login link.');
        error.status = response.status;
        throw error;
      }

      return response.json();
    },
  };
}

module.exports = { createSupabaseAuth };
