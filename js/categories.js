// CRUD Kategori (jenis pesanan) untuk halaman admin.
// Bagian ini dibuat sendiri di DOM, jadi admin.html cukup menambah satu tag <script>.

const usersSection = document.querySelector('#users-section');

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

const section = document.createElement('section');
const heading = document.createElement('h2');
const addForm = document.createElement('form');
const addInput = document.createElement('input');
const addButton = document.createElement('button');
const message = document.createElement('p');
const table = document.createElement('table');
const thead = document.createElement('thead');
const headRow = document.createElement('tr');
const list = document.createElement('tbody');

section.id = 'categories-section';
section.className = 'mt-10 hidden';
heading.textContent = 'Kategori (Jenis Pesanan)';
heading.className = 'mb-4 text-xl font-semibold';

addForm.className = 'mb-2 flex gap-2';
addInput.type = 'text';
addInput.maxLength = 50;
addInput.required = true;
addInput.placeholder = 'Nama kategori baru';
addInput.setAttribute('aria-label', 'Nama kategori baru');
addInput.className = 'rounded border border-neutral-600 bg-neutral-800 p-2';
addButton.type = 'submit';
addButton.textContent = 'Tambah';
addButton.className = 'rounded border border-green-700 px-3 py-2 hover:bg-green-900';
addForm.append(addInput, addButton);

message.className = 'my-3 min-h-6 text-sm';

table.className = 'w-full text-left text-sm';
for (const label of ['Nama', 'Jumlah transaksi', 'Aksi']) {
  const th = document.createElement('th');
  th.className = 'p-3';
  th.textContent = label;
  headRow.append(th);
}
thead.append(headRow);
table.append(thead, list);
section.append(heading, addForm, message, table);

if (usersSection) usersSection.after(section);
else document.body.append(section);

function showMessage(text, isError = false) {
  message.textContent = text;
  message.className = `my-3 min-h-6 text-sm ${isError ? 'text-red-400' : 'text-green-400'}`;
}

function renderCategories(categories) {
  list.replaceChildren();

  for (const category of categories) {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td');
    const countCell = document.createElement('td');
    const actionsCell = document.createElement('td');
    const nameInput = document.createElement('input');
    const saveButton = document.createElement('button');
    const deleteButton = document.createElement('button');

    nameInput.type = 'text';
    nameInput.maxLength = 50;
    nameInput.value = category.name;
    nameInput.setAttribute('aria-label', `Nama kategori ${category.name}`);
    nameInput.className = 'rounded border border-neutral-600 bg-neutral-800 p-2';
    nameCell.className = 'p-3';
    nameCell.append(nameInput);

    countCell.className = 'p-3';
    countCell.textContent = String(category.transaction_count);

    saveButton.type = 'button';
    saveButton.textContent = 'Simpan';
    saveButton.className = 'mr-2 rounded border border-green-700 px-3 py-2 hover:bg-green-900';
    saveButton.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/admin/categories/${category.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: nameInput.value }),
        });
        showMessage(`Kategori "${nameInput.value.trim()}" berhasil diperbarui.`);
        await loadCategories(false);
      } catch (error) {
        showMessage(error.message, true);
      }
    });

    deleteButton.type = 'button';
    deleteButton.textContent = 'Hapus';
    deleteButton.className = 'rounded border border-red-800 px-3 py-2 text-red-300 hover:bg-red-950';
    deleteButton.addEventListener('click', async () => {
      if (!window.confirm(`Hapus kategori "${category.name}"?`)) return;
      try {
        await apiRequest(`/api/admin/categories/${category.id}`, { method: 'DELETE' });
        showMessage(`Kategori "${category.name}" berhasil dihapus.`);
        await loadCategories(false);
      } catch (error) {
        showMessage(error.message, true);
      }
    });

    actionsCell.className = 'p-3';
    actionsCell.append(saveButton, deleteButton);
    row.append(nameCell, countCell, actionsCell);
    list.append(row);
  }

  section.classList.remove('hidden');
}

async function loadCategories(announce = true) {
  try {
    const result = await apiRequest('/api/admin/categories');
    renderCategories(result.categories);
    if (announce) showMessage(`${result.total} kategori terdaftar.`);
  } catch (error) {
    // 401/403: bukan admin atau belum login, bagian ini tetap tersembunyi.
    if (error.status !== 401 && error.status !== 403) {
      section.classList.remove('hidden');
      showMessage(error.message, true);
    }
  }
}

addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await apiRequest('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: addInput.value }),
    });
    showMessage(`Kategori "${addInput.value.trim()}" berhasil ditambahkan.`);
    addInput.value = '';
    await loadCategories(false);
  } catch (error) {
    showMessage(error.message, true);
  }
});

loadCategories();