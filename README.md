# Cafe DoiKu

Panduan tambahan **CRUD Master Menu**, migrasi database, API, hasil pengujian, dan demo UAS tersedia di [docs/CRUD_MASTER.md](docs/CRUD_MASTER.md). Kategori menu terpisah dari kategori jenis pesanan yang sudah ada.

Website Cafe DoiKu dengan API Express dan PostgreSQL untuk autentikasi serta manajemen user admin.

Antarmuka beranda, login, dan admin menggunakan React dengan JSX, dibangun oleh Vite dari `frontend/src/main.jsx`, `frontend/src/LoginApp.jsx`, dan `frontend/src/AdminApp.jsx`. Seluruh aset dan halaman web berada di `frontend`; API Express, skrip database, dan pengujian berada di `backend`.

Struktur utama:

- `frontend/`: halaman HTML, aset CSS/JS/gambar, kode React, dan konfigurasi Vite.
- `backend/`: API Express, query/database, skrip, dan pengujian.
- `docs/`: dokumentasi proyek.

## Setup lokal untuk tim

1. Pastikan Node.js dan PostgreSQL tersedia.
2. Salin `.env.example` menjadi `.env`, lalu isi `DB_PASSWORD` dengan password PostgreSQL. Atur `DB_HOST`, `DB_PORT`, `DB_USER`, dan `DB_NAME` sesuai koneksi pgAdmin. Untuk demo lokal, kredensial seed pada contoh bisa dipakai; jangan gunakan di deployment.
3. Anda sudah membuat database `cafedoiku` di pgAdmin. Pilih database tersebut, buka **Tools → Query Tool**, lalu jalankan isi `backend/database/schema.sql`:

   File schema tidak membuat database baru; jalankan pada database `cafedoiku` yang dipilih.

4. Instal dependency dan masukkan 10 akun demo:

   ```sh
   npm install
   npm run seed
   ```

   Seed membuat dua admin dan delapan user. Password admin diambil dari `DEMO_ADMIN_PASSWORD`, password user dari `DEMO_USER_PASSWORD`. Seed aman dijalankan ulang: email yang sudah ada tidak diubah.
5. Jalankan API dan website di dua terminal:

   ```sh
   npm run dev:api
   npm run dev
   ```

   API berjalan di `http://localhost:3000`; website Vite di `http://localhost:5173`.

Login demo admin: `admin@cafedoiku.test` atau `admin2@cafedoiku.test`, dengan password dari `.env`. Akun user demo: `user1@cafedoiku.test` sampai `user8@cafedoiku.test`, dengan `DEMO_USER_PASSWORD`.

## Endpoint API

Semua endpoint mengembalikan JSON. Login menyimpan JWT pada cookie `HttpOnly`, bukan di local storage. Browser perlu mengirim request dengan credentials, misalnya `fetch('/api/auth/me', { credentials: 'include' })`.

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Publik | Daftar user baru; role selalu `user` |
| POST | `/api/auth/login` | Publik | Login dengan email dan password |
| POST | `/api/auth/magic-link` | Publik | Meminta tautan login email; hanya akun admin yang memenuhi syarat |
| POST | `/api/auth/magic-link/verify` | Publik | Memverifikasi sesi Supabase dan membuat cookie admin |
| POST | `/api/auth/logout` | Publik | Hapus cookie sesi |
| GET | `/api/auth/me` | Login | Profil user saat ini |
| GET | `/api/admin/users?page=1&limit=20` | Admin | Daftar user (maksimal 100 per halaman) |
| PATCH | `/api/admin/users/:id/role` | Admin | Body: `{"role":"admin"}` atau `{"role":"user"}` |
| DELETE | `/api/admin/users/:id` | Admin | Hapus user |
| GET | `/api/health` | Publik | Health check |

Percobaan endpoint admin tanpa login ditolak dengan HTTP 401; login sebagai user biasa ditolak dengan HTTP 403. Admin terakhir tidak dapat dihapus atau diturunkan rolenya, dan admin tidak dapat menghapus/menurunkan role akunnya sendiri.
Halaman demo tersedia di `/login.html` dan `/admin.html`. Untuk deployment satu server, jalankan `npm run build`, lalu `npm run start:api`; Express akan menyajikan file hasil build dan API pada port yang sama. Pastikan database dan tabel katalog sudah disiapkan sebelum menjalankan API. Jika frontend dihosting terpisah, arahkan/reverse-proxy path `/api` ke server Express.

Untuk memeriksa koneksi database secara baca-saja, jalankan `node backend/scripts/check-database.js`. Saat pengembangan lokal, jalankan API (`npm run dev:api`) dan Vite (`npm run dev`) di terminal terpisah, lalu buka `http://localhost:5173`. Jangan membuka halaman lewat Live Server atau file HTML langsung karena cara tersebut tidak meneruskan request `/api` ke backend.

### Deployment ke Vercel

Atur **Root Directory** proyek Vercel ke folder repository (bukan `backend` atau `frontend`). `vercel.json` membangun frontend Vite menjadi `dist` dan meneruskan endpoint `/api` ke Express sebagai fungsi serverless. Karena itu, API dan website memakai domain yang sama.

Tambahkan environment variables berikut di pengaturan proyek Vercel untuk setiap environment yang digunakan: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`, dan `JWT_SECRET` (nilai acak minimal 32 karakter). Gunakan kredensial pooler Supabase yang sesuai; jangan isi dengan kata `secret` dari `.env.example`. `DB_SSL_CA_FILE` boleh diisi `backend/certs/prod-ca-2021.crt` bila konfigurasi database memerlukannya. `WEB_ORIGIN` dapat diisi URL domain produksi jika API juga menerima request dari domain frontend lain. Untuk login magic link, tambahkan `SUPABASE_URL` dan `SUPABASE_ANON_KEY`, lalu izinkan URL `/login.html` domain Vercel pada konfigurasi redirect Supabase.

Setelah mengubah environment variables, redeploy proyek. Periksa `/api/health`: status `ok` dan database `connected` menandakan API sekaligus PostgreSQL berhasil dijangkau. Gambar lokal di frontend dibundel oleh Vite saat build; gambar menu yang disimpan di Supabase tetap memerlukan URL gambar HTTPS yang dapat diakses publik.

### Login admin dengan tautan email

Login passwordless memakai Supabase Auth untuk mengirim dan memverifikasi tautan email. Akun email harus sudah ada di Supabase Auth serta cocok dengan akun ber-role `admin` atau `owner` di `public.admins`. Tautan tidak membuat akun baru; setelah diverifikasi, API hanya menerbitkan sesi untuk akun admin tersebut.

Tambahkan `SUPABASE_URL` dan `SUPABASE_ANON_KEY` (URL project serta anon/publishable key, bukan service-role key) ke `.env`, lalu restart API. Di Supabase **Authentication → URL Configuration**, izinkan redirect `http://localhost:5173/login.html` untuk lokal dan URL login produksi. Template email login harus menggunakan `{{ .ConfirmationURL }}`.

## Basis data

- `backend/database/schema.sql`: tabel `users`, `customers`, dan `transactions`; enum PostgreSQL untuk role/status, email user unik, password disimpan sebagai bcrypt hash.
- `backend/database/queries.sql`: contoh SQL CRUD users, Q-F (lima pelanggan dengan total transaksi completed terbesar), dan Q-J (pelanggan baru per bulan).
- `backend/seed.js`: membuat 10 akun demo tanpa menyimpan password biasa di database.

Query aplikasi menggunakan parameter PostgreSQL (`$1`, `$2`, ...). Ganti `JWT_SECRET` dengan nilai acak minimal 32 karakter dan ubah kredensial demo sebelum deployment. API menolak start bila secret tidak valid atau koneksi PostgreSQL gagal.
