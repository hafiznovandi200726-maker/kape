import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

function LoginApp() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = fragment.get('access_token');
    const magicLink = fragment.get('type') === 'magiclink';
    const linkError = fragment.get('error_description');

    if (!magicLink && !linkError) return;
    window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);

    if (!accessToken || !magicLink) {
      setIsError(true);
      setMessage('Tautan login tidak valid atau kedaluwarsa. Minta tautan baru.');
      return;
    }

    setLoading(true);
    fetch('/api/auth/magic-link/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ access_token: accessToken }),
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Tautan login gagal diverifikasi.');
      setIsError(false);
      setMessage(`Berhasil masuk sebagai ${result.user.role}. Membuka halaman admin...`);
      window.location.assign('/admin.html');
    }).catch((error) => {
      setIsError(true);
      setMessage(error.message || 'Tautan login gagal diverifikasi.');
    }).finally(() => setLoading(false));
  }, []);

  async function submit(event, endpoint) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage('');
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form));

    try {
      const response = await fetch(`/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        setIsError(true);
        setMessage(result.error || 'Permintaan gagal.');
        return;
      }

      setIsError(false);
      setMessage(`Berhasil masuk sebagai ${result.user.role}. Membuka halaman admin...`);
      window.location.assign('/admin.html');
    } catch {
      setIsError(true);
      setMessage('API tidak dapat dihubungi. Pastikan server backend berjalan.');
    } finally {
      setLoading(false);
    }
  }

  async function requestMagicLink() {
    if (loading) return;
    const emailInput = document.getElementById('login-email');
    if (!emailInput.reportValidity()) return;

    setLoading(true);
    setMessage('');
    try {
      const response = await fetch('/api/auth/magic-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim() }),
      });
      const result = await response.json();
      if (!response.ok) {
        setIsError(true);
        setMessage(result.error || 'Permintaan tautan login gagal.');
        return;
      }

      setIsError(false);
      setMessage(result.message || 'Jika email admin terdaftar, tautan login akan dikirim.');
    } catch {
      setIsError(true);
      setMessage('API tidak dapat dihubungi. Pastikan server backend berjalan.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto mt-16 max-w-md rounded-xl border border-neutral-700 bg-neutral-900 p-8">
      <a className="text-sm text-green-400 hover:underline" href="/">← Kembali ke Cafe DoiKu</a>
      <h1 className="mt-6 text-3xl font-bold">Masuk</h1>
      <p className="mt-2 text-sm text-neutral-300"></p>
      <form className="mt-6 space-y-4" onSubmit={(event) => submit(event, 'login')}>
        <label className="block text-sm" htmlFor="login-email">Email
          <input id="login-email" name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-3 text-white" />
        </label>
        <label className="block text-sm" htmlFor="login-password">Password
          <input id="login-password" name="password" type="password" autoComplete="current-password" required className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-3 text-white" />
        </label>
        <button className="w-full rounded bg-green-700 p-3 font-semibold hover:bg-green-600 disabled:opacity-50" type="submit" disabled={loading}>Login</button>
        <button className="w-full rounded border border-green-600 p-3 font-semibold hover:bg-green-900 disabled:opacity-50" type="button" onClick={requestMagicLink} disabled={loading}>Kirim tautan login via email</button>
      </form>
      <p className={`mt-4 min-h-6 text-sm ${isError ? 'text-red-400' : 'text-green-400'}`} role="status" aria-live="polite">{message}</p>
      <details className="mt-6 border-t border-neutral-700 pt-4">
        <summary className="cursor-pointer text-sm text-green-400">Belum punya akun? Daftar</summary>
        <form className="mt-4 space-y-4" onSubmit={(event) => submit(event, 'register')}>
          <label className="block text-sm" htmlFor="register-name">Nama
            <input id="register-name" name="name" type="text" minLength="2" maxLength="100" required className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-3 text-white" />
          </label>
          <label className="block text-sm" htmlFor="register-email">Email
            <input id="register-email" name="email" type="email" maxLength="254" required className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-3 text-white" />
          </label>
          <label className="block text-sm" htmlFor="register-password">Password (minimal 8 karakter)
            <input id="register-password" name="password" type="password" minLength="8" required className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-3 text-white" />
          </label>
          <button className="w-full rounded border border-green-600 p-3 font-semibold hover:bg-green-900 disabled:opacity-50" type="submit" disabled={loading}>Buat akun user</button>
        </form>
      </details>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<LoginApp />);
