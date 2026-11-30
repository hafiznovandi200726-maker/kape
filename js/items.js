// Bagian CRUD menu memakai sesi HttpOnly dan gaya halaman admin yang sudah ada.
const section = document.createElement('section');
section.id = 'items-section';
section.className = 'mt-10 hidden';
section.innerHTML = `
  <h2 class="mb-4 text-xl font-semibold">Master Menu</h2>
  <p id="items-message" class="my-3 min-h-6 text-sm" role="status" aria-live="polite"></p>
  <form id="items-filter" class="mb-4 flex flex-wrap gap-3">
    <label>Cari nama<input name="search" type="search" maxlength="100" class="mt-1 block rounded border border-neutral-600 bg-neutral-800 p-2"></label>
    <label>Kategori<select name="category_id" class="mt-1 block rounded border border-neutral-600 bg-neutral-800 p-2"><option value="">Semua kategori</option></select></label>
    <button class="self-end rounded border border-green-700 px-3 py-2" type="submit">Terapkan</button>
    <button id="items-refresh" class="self-end rounded border border-neutral-600 px-3 py-2" type="button">Muat ulang</button>
    <button id="items-add" class="self-end rounded bg-green-700 px-3 py-2" type="button">Tambah menu</button>
  </form>
  <div class="overflow-x-auto rounded-lg border border-neutral-700">
    <table class="w-full min-w-[700px] text-left text-sm" aria-label="Daftar master menu">
      <thead class="bg-neutral-800"><tr><th class="p-3">Nama / deskripsi</th><th class="p-3">Kategori</th><th class="p-3">Harga</th><th class="p-3">Tersedia</th><th class="p-3">Aksi</th></tr></thead>
      <tbody id="items-list" class="divide-y divide-neutral-800"></tbody>
    </table>
  </div>
  <dialog id="item-dialog" class="w-[calc(100%-2rem)] max-w-lg rounded-xl border border-neutral-600 bg-neutral-900 p-6 text-white backdrop:bg-black/70" aria-labelledby="item-title">
    <form id="item-form" class="space-y-4">
      <h3 id="item-title" class="text-xl font-semibold">Tambah menu</h3>
      <label class="block">Nama<input name="name" required maxlength="100" class="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-2"></label>
      <label class="block">Kategori<select name="category_id" required class="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-2"></select></label>
      <label class="block">Harga (Rp)<input name="price" type="number" required min="0" max="9999999999.99" step="0.01" class="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-2"></label>
      <label class="block">Deskripsi<textarea name="description" maxlength="1000" class="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-2"></textarea></label>
      <label class="block"><input name="is_available" type="checkbox" checked> Tersedia untuk dipesan</label>
      <p id="item-form-message" role="alert" class="text-sm text-red-300"></p>
      <div class="flex gap-3"><button type="submit" class="rounded bg-green-700 px-4 py-2 disabled:opacity-50">Simpan</button><button id="item-cancel" type="button" class="rounded border border-neutral-600 px-4 py-2">Batal</button></div>
    </form>
  </dialog>`;
document.querySelector('main').append(section);
const list = section.querySelector('#items-list');
const message = section.querySelector('#items-message');
const filters = section.querySelector('#items-filter');
const dialog = section.querySelector('#item-dialog');
const form = section.querySelector('#item-form');
const formMessage = section.querySelector('#item-form-message');
let editingId = null;
let requestVersion = 0;
let saving = false;

async function request(path, options = {}) {
  const response = await fetch(`/api/admin/items${path}`, { ...options, credentials: 'include' });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'Permintaan gagal.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function announce(text, error = false) {
  message.textContent = text;
  message.className = `my-3 min-h-6 text-sm ${error ? 'text-red-300' : 'text-green-400'}`;
}

function tableMessage(text) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = 5;
  cell.className = 'p-6 text-center text-neutral-300';
  cell.textContent = text;
  row.append(cell);
  list.replaceChildren(row);
}

async function loadItems() {
  const version = ++requestVersion;
  tableMessage('Memuat menu...');
  list.setAttribute('aria-busy', 'true');
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(filters)) if (value.trim()) params.set(key, value.trim());
  try {
    const { items } = await request(`?${params}`);
    if (version !== requestVersion) return;
    list.replaceChildren();
    if (!items.length) tableMessage('Tidak ada menu yang sesuai.');
    for (const item of items) {
      const row = document.createElement('tr');
      for (const text of [item.name + (item.description ? ` — ${item.description}` : ''), item.category_name,
        new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(item.price), item.is_available ? 'Ya' : 'Tidak']) {
        const cell = document.createElement('td');
        cell.className = 'p-3 break-words';
        cell.textContent = text;
        row.append(cell);
      }
      const actions = document.createElement('td');
      actions.className = 'p-3 whitespace-nowrap';
      for (const [label, handler] of [['Edit', () => openEditor(item.id)], ['Hapus', () => deleteItem(item)]]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.setAttribute('aria-label', `${label} ${item.name}`);
        button.className = 'mr-2 rounded border border-neutral-600 px-3 py-2 hover:bg-neutral-800';
        button.addEventListener('click', async () => {
          button.disabled = true;
          try { await handler(); } finally { button.disabled = false; }
        });
        actions.append(button);
      }
      row.append(actions);
      list.append(row);
    }
  } catch (error) {
    if (version !== requestVersion) return;
    tableMessage('Menu gagal dimuat. Gunakan tombol Muat ulang.');
    announce(error.message, true);
  } finally {
    if (version === requestVersion) list.setAttribute('aria-busy', 'false');
  }
}

async function openEditor(id = null) {
  try {
    const item = id ? (await request(`/${id}`)).item : null;
    editingId = id;
    form.reset();
    formMessage.textContent = '';
    section.querySelector('#item-title').textContent = id ? 'Edit menu' : 'Tambah menu';
    if (item) {
      for (const key of ['name', 'category_id', 'price', 'description']) form.elements[key].value = item[key];
      form.elements.is_available.checked = item.is_available;
    }
    dialog.showModal();
  } catch (error) { announce(error.message, true); }
}

async function deleteItem(item) {
  if (!window.confirm(`Hapus menu "${item.name}"? Item yang sudah digunakan dalam transaksi tidak dapat dihapus.`)) return;
  try {
    const result = await request(`/${item.id}`, { method: 'DELETE' });
    announce(result.message);
    await loadItems();
  } catch (error) { announce(`${error.message}${error.status ? ` (HTTP ${error.status})` : ''}`, true); }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (saving) return;
  const payload = Object.fromEntries(new FormData(form));
  payload.name = payload.name.trim();
  payload.is_available = form.elements.is_available.checked;
  if (!payload.name || /[\u0000-\u001f\u007f]/.test(payload.name) || !/^\d{1,10}(\.\d{1,2})?$/.test(payload.price)) {
    formMessage.textContent = 'Nama wajib diisi dan harga harus non-negatif dengan maksimal dua desimal.';
    return;
  }
  saving = true;
  const saveButton = form.querySelector('[type="submit"]');
  saveButton.disabled = true;
  try {
    await request(editingId ? `/${editingId}` : '', {
      method: editingId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    dialog.close();
    announce('Menu berhasil disimpan. Daftar mengikuti filter yang aktif.');
    await loadItems();
  } catch (error) { formMessage.textContent = error.message; }
  finally { saving = false; saveButton.disabled = false; }
});
dialog.addEventListener('cancel', (event) => { if (saving) event.preventDefault(); });
section.querySelector('#item-cancel').addEventListener('click', () => { if (!saving) dialog.close(); });
section.querySelector('#items-add').addEventListener('click', () => openEditor());
filters.addEventListener('submit', (event) => { event.preventDefault(); loadItems(); });
section.querySelector('#items-refresh').addEventListener('click', initialize);

async function initialize() {
  try {
    const { categories } = await request('/categories');
    const selected = filters.elements.category_id.value;
    filters.elements.category_id.replaceChildren(new Option('Semua kategori', ''));
    form.elements.category_id.replaceChildren(new Option('Pilih kategori', ''));
    for (const category of categories) {
      filters.elements.category_id.add(new Option(category.name, category.id));
      form.elements.category_id.add(new Option(category.name, category.id));
    }
    filters.elements.category_id.value = selected;
    section.classList.remove('hidden');
    section.querySelector('#items-add').disabled = !categories.length;
    announce(categories.length ? 'Kelola menu restoran.' : 'Kategori menu belum tersedia. Jalankan seed master menu.');
    await loadItems();
  } catch (error) {
    if (error.status === 401 || error.status === 403) return;
    section.classList.remove('hidden');
    announce(error.message, true);
    tableMessage('Data belum tersedia. Periksa koneksi API dan migrasi database.');
  }
}
initialize();
