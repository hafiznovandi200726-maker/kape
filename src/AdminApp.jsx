import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { apiRequest, rupiah } from './api';
import AnalyticsDashboard from './AnalyticsDashboard';

const emptyItem = {
  name: '',
  category_id: '',
  price: '',
  description: '',
  is_available: true,
};

function StatusMessage({ message, error = false }) {
  return <p className={`my-4 min-h-6 text-sm ${error ? 'text-red-400' : 'text-green-400'}`} role="status" aria-live="polite">{message}</p>;
}

function UsersPanel({ users, currentUserId, onUpdateRole, onDelete }) {
  return (
    <section className="overflow-x-auto rounded-lg border border-neutral-700">
      <h2 className="sr-only">Manajemen user</h2>
      <table className="w-full min-w-[600px] text-left text-sm">
        <thead className="bg-neutral-800 text-neutral-200"><tr><th className="p-3">Nama</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Aksi</th></tr></thead>
        <tbody className="divide-y divide-neutral-800">
          {users.map((user) => <UserRow key={user.id} user={user} currentUserId={currentUserId} onUpdateRole={onUpdateRole} onDelete={onDelete} />)}
        </tbody>
      </table>
    </section>
  );
}

function UserRow({ user, currentUserId, onUpdateRole, onDelete }) {
  const [role, setRole] = useState(user.role);
  return (
    <tr>
      <td className="p-3">{user.name}</td>
      <td className="p-3">{user.email}</td>
      <td className="p-3"><select className="rounded border border-neutral-600 bg-neutral-800 p-2" aria-label={`Role ${user.email}`} value={role} onChange={(event) => setRole(event.target.value)}>
        {['admin', 'user'].map((value) => <option key={value} value={value}>{value}</option>)}
      </select></td>
      <td className="p-3">
        <button type="button" className="mr-2 rounded border border-green-700 px-3 py-2 hover:bg-green-900" onClick={() => onUpdateRole(user, role)}>Simpan role</button>
        <button type="button" disabled={user.id === currentUserId} className="rounded border border-red-800 px-3 py-2 text-red-300 enabled:hover:bg-red-950 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => onDelete(user)}>Hapus</button>
      </td>
    </tr>
  );
}

function CategoriesPanel({ categories, onAdd, onUpdate, onDelete }) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  async function submit(event) {
    event.preventDefault();
    try {
      await onAdd(name);
      setName('');
      setMessage('Kategori berhasil ditambahkan.');
      setError(false);
    } catch (requestError) {
      setMessage(requestError.message);
      setError(true);
    }
  }

  return (
    <section className="mt-10">
      <h2 className="mb-4 text-xl font-semibold">Kategori (Jenis Pesanan)</h2>
      <form className="mb-2 flex gap-2" onSubmit={submit}>
        <input type="text" maxLength="50" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Nama kategori baru" aria-label="Nama kategori baru" className="rounded border border-neutral-600 bg-neutral-800 p-2" />
        <button className="rounded border border-green-700 px-3 py-2 hover:bg-green-900" type="submit">Tambah</button>
      </form>
      <StatusMessage message={message} error={error} />
      <div className="overflow-x-auto rounded-lg border border-neutral-700">
        <table className="w-full text-left text-sm">
          <thead className="bg-neutral-800"><tr><th className="p-3">Nama</th><th className="p-3">Jumlah transaksi</th><th className="p-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-neutral-800">{categories.map((category) => <CategoryRow key={category.id} category={category} onUpdate={onUpdate} onDelete={onDelete} />)}</tbody>
        </table>
      </div>
    </section>
  );
}

function CategoryRow({ category, onUpdate, onDelete }) {
  const [name, setName] = useState(category.name);
  return (
    <tr>
      <td className="p-3"><input type="text" maxLength="50" value={name} aria-label={`Nama kategori ${category.name}`} onChange={(event) => setName(event.target.value)} className="rounded border border-neutral-600 bg-neutral-800 p-2" /></td>
      <td className="p-3">{category.transaction_count}</td>
      <td className="p-3 whitespace-nowrap">
        <button type="button" className="mr-2 rounded border border-green-700 px-3 py-2 hover:bg-green-900" onClick={() => onUpdate(category, name)}>Simpan</button>
        <button type="button" className="rounded border border-red-800 px-3 py-2 text-red-300 hover:bg-red-950" onClick={() => onDelete(category)}>Hapus</button>
      </td>
    </tr>
  );
}

function ItemEditor({ item, categories, busy, onClose, onSave }) {
  const [form, setForm] = useState(item);
  const [error, setError] = useState('');

  function updateField(event) {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  }

  async function submit(event) {
    event.preventDefault();
    const normalizedName = form.name.trim();
    if (!normalizedName || /[\u0000-\u001f\u007f]/.test(normalizedName) || !/^\d{1,10}(\.\d{1,2})?$/.test(form.price)) {
      setError('Nama wajib diisi dan harga harus non-negatif dengan maksimal dua desimal.');
      return;
    }
    try {
      await onSave({ ...form, name: normalizedName, category_id: Number(form.category_id), price: Number(form.price) });
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="item-title" className="w-full max-w-lg rounded-xl border border-neutral-600 bg-neutral-900 p-6 text-white">
        <form className="space-y-4" onSubmit={submit}>
          <h3 id="item-title" className="text-xl font-semibold">{item.id ? 'Edit menu' : 'Tambah menu'}</h3>
          <label className="block">Nama<input name="name" required maxLength="100" value={form.name} onChange={updateField} className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-2" /></label>
          <label className="block">Kategori<select name="category_id" required value={form.category_id} onChange={updateField} className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-2">
            <option value="">Pilih kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select></label>
          <label className="block">Harga (Rp)<input name="price" type="number" required min="0" max="9999999999.99" step="0.01" value={form.price} onChange={updateField} className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-2" /></label>
          <label className="block">Deskripsi<textarea name="description" maxLength="1000" value={form.description || ''} onChange={updateField} className="mt-1 w-full rounded border border-neutral-600 bg-neutral-800 p-2" /></label>
          <label className="block"><input name="is_available" type="checkbox" checked={form.is_available} onChange={updateField} /> Tersedia untuk dipesan</label>
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          <div className="flex gap-3"><button type="submit" disabled={busy} className="rounded bg-green-700 px-4 py-2 disabled:opacity-50">Simpan</button><button type="button" disabled={busy} onClick={onClose} className="rounded border border-neutral-600 px-4 py-2">Batal</button></div>
        </form>
      </section>
    </div>
  );
}

function ItemsPanel({ items, categories, onRefresh, onOpen, onDelete, filter, setFilter }) {
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-xl font-semibold">Master Menu</h2>
      <form className="mb-4 flex flex-wrap gap-3" onSubmit={(event) => { event.preventDefault(); onRefresh(); }}>
        <label>Cari nama<input name="search" type="search" maxLength="100" value={filter.search} onChange={(event) => setFilter((current) => ({ ...current, search: event.target.value }))} className="mt-1 block rounded border border-neutral-600 bg-neutral-800 p-2" /></label>
        <label>Kategori<select name="category_id" value={filter.category_id} onChange={(event) => setFilter((current) => ({ ...current, category_id: event.target.value }))} className="mt-1 block rounded border border-neutral-600 bg-neutral-800 p-2"><option value="">Semua kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <button className="self-end rounded border border-green-700 px-3 py-2" type="submit">Terapkan</button>
        <button className="self-end rounded border border-neutral-600 px-3 py-2" type="button" onClick={onRefresh}>Muat ulang</button>
        <button className="self-end rounded bg-green-700 px-3 py-2" type="button" disabled={!categories.length} onClick={() => onOpen()}>Tambah menu</button>
      </form>
      <div className="overflow-x-auto rounded-lg border border-neutral-700">
        <table className="w-full min-w-[700px] text-left text-sm" aria-label="Daftar master menu">
          <thead className="bg-neutral-800"><tr><th className="p-3">Nama / deskripsi</th><th className="p-3">Kategori</th><th className="p-3">Harga</th><th className="p-3">Tersedia</th><th className="p-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-neutral-800">{items.map((item) => <tr key={item.id}>
            <td className="break-words p-3">{item.name}{item.description ? ` — ${item.description}` : ''}</td><td className="p-3">{item.category_name}</td><td className="p-3">{rupiah(item.price)}</td><td className="p-3">{item.is_available ? 'Ya' : 'Tidak'}</td>
            <td className="whitespace-nowrap p-3"><button type="button" aria-label={`Edit ${item.name}`} className="mr-2 rounded border border-neutral-600 px-3 py-2 hover:bg-neutral-800" onClick={() => onOpen(item)}>Edit</button><button type="button" aria-label={`Hapus ${item.name}`} className="rounded border border-red-800 px-3 py-2 text-red-300 hover:bg-red-950" onClick={() => onDelete(item)}>Hapus</button></td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function AdminApp() {
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [menuCategories, setMenuCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('Memuat akun...');
  const [statusError, setStatusError] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [itemEditor, setItemEditor] = useState(null);
  const [itemBusy, setItemBusy] = useState(false);
  const [filter, setFilter] = useState({ search: '', category_id: '' });

  useEffect(() => {
    let active = true;
    apiRequest('/api/auth/me')
      .then(async ({ user }) => {
        if (!active) return;
        setCurrentUser(user);
        if (!(user.can_access_admin ?? user.role === 'admin')) {
          setStatus('Akses ditolak: akun ini bukan admin.');
          setStatusError(true);
          return;
        }
        setAuthorized(true);
        setStatus('Akses admin terverifikasi.');
        if (user.management_schema === 'supabase') return;
        const [userResult, categoryResult, menuCategoryResult, itemResult] = await Promise.all([
          apiRequest('/api/admin/users'),
          apiRequest('/api/admin/categories'),
          apiRequest('/api/admin/items/categories'),
          apiRequest('/api/admin/items'),
        ]);
        if (!active) return;
        setUsers(userResult.users);
        setCategories(categoryResult.categories);
        setMenuCategories(menuCategoryResult.categories);
        setItems(itemResult.items);
        setAuthorized(true);
        setStatus(`${userResult.total} user terdaftar.`);
      })
      .catch((error) => {
        if (!active) return;
        setStatus(error.status === 401 ? 'Silakan login untuk mengakses halaman ini.' : error.message);
        setStatusError(true);
        if (error.status === 401) window.location.assign('/login.html');
      });
    return () => { active = false; };
  }, []);

  async function updateRole(user, role) {
    try {
      await apiRequest(`/api/admin/users/${user.id}/role`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }) });
      setStatus(`Role ${user.email} berhasil diperbarui.`);
      setStatusError(false);
      const result = await apiRequest('/api/admin/users');
      setUsers(result.users);
    } catch (error) {
      setStatus(error.message);
      setStatusError(true);
    }
  }

  async function deleteUser(user) {
    if (!window.confirm(`Hapus akun ${user.email}?`)) return;
    try {
      await apiRequest(`/api/admin/users/${user.id}`, { method: 'DELETE' });
      setStatus(`Akun ${user.email} berhasil dihapus.`);
      setStatusError(false);
      setUsers((current) => current.filter((entry) => entry.id !== user.id));
    } catch (error) {
      setStatus(error.message);
      setStatusError(true);
    }
  }

  async function refreshCategories() {
    const result = await apiRequest('/api/admin/categories');
    setCategories(result.categories);
  }

  async function addCategory(name) {
    await apiRequest('/api/admin/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    await refreshCategories();
  }

  async function updateCategory(category, name) {
    try {
      await apiRequest(`/api/admin/categories/${category.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
      setStatus(`Kategori "${name.trim()}" berhasil diperbarui.`);
      setStatusError(false);
      await refreshCategories();
    } catch (error) {
      setStatus(error.message);
      setStatusError(true);
    }
  }

  async function deleteCategory(category) {
    if (!window.confirm(`Hapus kategori "${category.name}"?`)) return;
    try {
      await apiRequest(`/api/admin/categories/${category.id}`, { method: 'DELETE' });
      setStatus(`Kategori "${category.name}" berhasil dihapus.`);
      setStatusError(false);
      await refreshCategories();
    } catch (error) {
      setStatus(error.message);
      setStatusError(true);
    }
  }

  async function refreshItems() {
    const params = new URLSearchParams();
    if (filter.search.trim()) params.set('search', filter.search.trim());
    if (filter.category_id) params.set('category_id', filter.category_id);
    const result = await apiRequest(`/api/admin/items?${params}`);
    setItems(result.items);
  }

  async function openItemEditor(item = null) {
    try {
      const result = item ? await apiRequest(`/api/admin/items/${item.id}`) : null;
      setItemEditor(result ? { ...result.item, price: String(result.item.price) } : { ...emptyItem });
    } catch (error) {
      setStatus(error.message);
      setStatusError(true);
    }
  }

  async function saveItem(item) {
    setItemBusy(true);
    try {
      await apiRequest(item.id ? `/api/admin/items/${item.id}` : '/api/admin/items', {
        method: item.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      setItemEditor(null);
      setStatus('Menu berhasil disimpan. Daftar mengikuti filter yang aktif.');
      setStatusError(false);
      await refreshItems();
    } finally {
      setItemBusy(false);
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Hapus menu "${item.name}"? Item yang sudah digunakan dalam transaksi tidak dapat dihapus.`)) return;
    try {
      const result = await apiRequest(`/api/admin/items/${item.id}`, { method: 'DELETE' });
      setStatus(result.message);
      setStatusError(false);
      await refreshItems();
    } catch (error) {
      setStatus(error.message);
      setStatusError(true);
    }
  }

  async function logout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
      window.location.assign('/login.html');
    } catch (error) {
      setStatus(error.message);
      setStatusError(true);
    }
  }

  return (
    <main className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-700 pb-5">
        <div><a className="text-sm text-green-400 hover:underline" href="/">Cafe DoiKu</a><h1 className="mt-2 text-3xl font-bold">Dashboard Admin</h1>{currentUser && <p className="mt-1 text-sm text-neutral-300">Masuk sebagai {currentUser.name} ({currentUser.role})</p>}</div>
        <button type="button" onClick={logout} className="rounded border border-neutral-500 px-4 py-2 hover:bg-neutral-800">Logout</button>
      </header>
      <StatusMessage message={status} error={statusError} />
      {authorized && <>
        <AnalyticsDashboard />
        {currentUser.management_schema !== 'supabase' && <>
        <UsersPanel users={users} currentUserId={currentUser?.id} onUpdateRole={updateRole} onDelete={deleteUser} />
        <CategoriesPanel categories={categories} onAdd={addCategory} onUpdate={updateCategory} onDelete={deleteCategory} />
        <ItemsPanel items={items} categories={menuCategories} onRefresh={() => refreshItems().catch((error) => { setStatus(error.message); setStatusError(true); })} onOpen={openItemEditor} onDelete={deleteItem} filter={filter} setFilter={setFilter} />
        </>}
      </>}
      {itemEditor && <ItemEditor item={itemEditor} categories={menuCategories} busy={itemBusy} onClose={() => setItemEditor(null)} onSave={saveItem} />}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<AdminApp />);
