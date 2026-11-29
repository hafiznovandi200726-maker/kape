const loginForm = document.querySelector('#login-form');
const registerForm = document.querySelector('#register-form');
const message = document.querySelector('#login-message');

async function submitAuthForm(form, endpoint) {
  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  try {
    const response = await fetch(`/api/auth/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const result = await response.json();

    if (!response.ok) {
      message.textContent = result.error || 'Permintaan gagal.';
      message.className = 'mt-4 min-h-6 text-sm text-red-400';
      return;
    }

    message.textContent = `Berhasil masuk sebagai ${result.user.role}. Membuka halaman admin...`;
    message.className = 'mt-4 min-h-6 text-sm text-green-400';
    window.location.assign('/admin.html');
  } catch {
    message.textContent = 'API tidak dapat dihubungi. Pastikan server backend berjalan.';
    message.className = 'mt-4 min-h-6 text-sm text-red-400';
  }
}

loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  submitAuthForm(loginForm, 'login');
});

registerForm.addEventListener('submit', (event) => {
  event.preventDefault();
  submitAuthForm(registerForm, 'register');
});
