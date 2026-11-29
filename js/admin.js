const statusMessage = document.querySelector('#status-message');
const usersSection = document.querySelector('#users-section');
const usersList = document.querySelector('#users-list');
const currentUserLabel = document.querySelector('#current-user');

async function apiRequest(path, options = {}) {
  const response = await fetch(path, { ...options, credentials: 'include' });
  const result = response.status === 204 ? {} : await response.json();

  if (!response.ok) {
    const error = new Error(result.error || 'Permintaan gagal.');
    error.status = response.status;
    throw error;
  }

  return result;
}

function showStatus(text, isError = false) {
  statusMessage.textContent = text;
  statusMessage.className = `my-5 min-h-6 text-sm ${isError ? 'text-red-400' : 'text-green-400'}`;
}

function makeCell(text) {
  const cell = document.createElement('td');
  cell.className = 'p-3';
  cell.textContent = text;
  return cell;
}

function renderUsers(users, currentUserId) {
  usersList.replaceChildren();

  for (const user of users) {
    const row = document.createElement('tr');
    const roleCell = document.createElement('td');
    const actionsCell = document.createElement('td');
    const roleSelect = document.createElement('select');
    const updateButton = document.createElement('button');
    const deleteButton = document.createElement('button');

    row.append(makeCell(user.name), makeCell(user.email));
    roleSelect.className = 'rounded border border-neutral-600 bg-neutral-800 p-2';
    roleSelect.setAttribute('aria-label', `Role ${user.email}`);
    for (const role of ['admin', 'user']) {
      const option = document.createElement('option');
      option.value = role;
      option.textContent = role;
      option.selected = role === user.role;
      roleSelect.append(option);
    }
    roleCell.className = 'p-3';
    roleCell.append(roleSelect);

    updateButton.type = 'button';
    updateButton.textContent = 'Simpan role';
    updateButton.className = 'mr-2 rounded border border-green-700 px-3 py-2 hover:bg-green-900';
    updateButton.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/admin/users/${user.id}/role`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: roleSelect.value }),
        });
        showStatus(`Role ${user.email} berhasil diperbarui.`);
        await loadUsers();
      } catch (error) {
        showStatus(error.message, true);
      }
    });

    deleteButton.type = 'button';
    deleteButton.textContent = 'Hapus';
    deleteButton.disabled = user.id === currentUserId;
    deleteButton.className = 'rounded border border-red-800 px-3 py-2 text-red-300 enabled:hover:bg-red-950 disabled:cursor-not-allowed disabled:opacity-40';
    deleteButton.addEventListener('click', async () => {
      if (!window.confirm(`Hapus akun ${user.email}?`)) return;
      try {
        await apiRequest(`/api/admin/users/${user.id}`, { method: 'DELETE' });
        showStatus(`Akun ${user.email} berhasil dihapus.`);
        await loadUsers();
      } catch (error) {
        showStatus(error.message, true);
      }
    });

    actionsCell.className = 'p-3';
    actionsCell.append(updateButton, deleteButton);
    row.append(roleCell, actionsCell);
    usersList.append(row);
  }

  usersSection.classList.remove('hidden');
}

let currentUserId;

async function loadUsers() {
  try {
    const result = await apiRequest('/api/admin/users');
    renderUsers(result.users, currentUserId);
    showStatus(`${result.total} user terdaftar.`);
  } catch (error) {
    showStatus(
      error.status === 403
        ? 'Akses ditolak: akun ini bukan admin.'
        : error.status === 401
          ? 'Silakan login untuk mengakses halaman ini.'
          : error.message,
      true,
    );
    if (error.status === 401) window.location.assign('/login.html');
  }
}

document.querySelector('#logout-button').addEventListener('click', async () => {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    window.location.assign('/login.html');
  } catch (error) {
    showStatus(error.message, true);
  }
});

apiRequest('/api/auth/me')
  .then(({ user }) => {
    currentUserId = user.id;
    currentUserLabel.textContent = `Masuk sebagai ${user.name} (${user.role})`;
    return loadUsers();
  })
  .catch((error) => {
    showStatus(error.status === 401 ? 'Silakan login untuk mengakses halaman ini.' : error.message, true);
    if (error.status === 401) window.location.assign('/login.html');
  });
