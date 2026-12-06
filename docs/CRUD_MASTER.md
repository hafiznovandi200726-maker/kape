# Laporan CRUD Master Cafe DoiKu

Tanggal pengerjaan: 30 November 2026. Implementasi dan pengujian menggunakan PostgreSQL 18 sementara, bukan database kelompok. Tidak ada commit, push, reset database, penghapusan histori, atau perubahan konfigurasi rahasia.

Pembaruan frontend (2 Desember 2026): setelah laporan ini dibuat, seluruh halaman antarmuka pelanggan, login, dan admin dipindahkan ke React JSX. Detail pada bagian analisis awal dan hasil build di bawah merekam kondisi saat laporan 30 November dibuat; backend Express dan API tidak berubah.

## 1. Analisis awal dan batas tanggung jawab

Git bersih sebelum pengerjaan. Tidak ditemukan AGENTS.md maupun PDF pembagian tugas di proyek/lampiran yang tersedia; lampiran hanya berisi permintaan tugas. Acuan pembagian peran sementara adalah permintaan tersebut dan komentar dalam kode. Seluruh source aplikasi, SQL, README, konfigurasi build, dan tes yang tersedia diperiksa.

- Frontend: HTML multipage dengan Vite; Tailwind CDN dengan warna hijau `#017c32`, latar gelap, tipografi sans-serif. Halaman pelanggan menggunakan Alpine untuk produk/keranjang serta React untuk interaksi navigasi. Halaman admin menggunakan modul JavaScript DOM biasa.
- Backend: Express 5, `pg`, cookie-parser, Helmet, CORS, rate limiter autentikasi. JWT disimpan di cookie HttpOnly; middleware mengambil role terbaru dari tabel users. Password menggunakan bcrypt.
- Database awal: users (PK id, email unik, role enum), customers (PK id, email unik), transactions (PK id, FK customer_id, total_amount DECIMAL(12,2), status enum pending/completed/cancelled), categories (PK id, nama unik case-insensitive), transactions.category_id FK ke categories.
- **categories berarti jenis pesanan**: Dine In, Take Away, Delivery. Bukan kategori makanan/minuman. Q-E lama pada queries_no5.sql menganalisis jenis pesanan berdasarkan jumlah transaksi; maknanya berbeda dari Q-E kategori menu yang diminta.
- Produk pelanggan masih berupa tiga objek statis di frontend/src/app.js, tanpa tabel menu, API menu, atau endpoint checkout. Keranjang hanya state browser. Tidak menganggap array tersebut sebagai data database.
- Admin user dan kategori jenis pesanan sudah memiliki CRUD di source. Kondisi awal belum dapat disebut teruji end-to-end karena dependency backend belum terpasang dan koneksi database belum disediakan.
- Tidak ada pustaka UI reusable terpisah. Modul menu mengikuti pola DOM, warna, tombol, tabel, notifikasi, dan autentikasi halaman admin yang sudah ada; tidak merefaktor modul anggota lain.
- Konfigurasi `.env`/`.env.example` tidak tersedia. DB_HOST, DB_USER, DB_NAME, JWT_SECRET juga tidak ada dalam environment saat analisis. Default DB_PORT di config.js adalah 3306; untuk PostgreSQL gunakan nilai eksplisit 5432 atau port instalasi Anda. File konfigurasi tersebut tidak diubah.
- migration_categories.sql lama memiliki UPDATE yang memberi kategori transaksi lama secara merata. File itu **tidak dijalankan** dalam pengerjaan ini karena bisa mengubah histori tanpa bukti.

## 2. Gap analysis dan keputusan integrasi

| Fitur | Kondisi awal | Tindakan / risiko integrasi |
| --- | --- | --- |
| Login dan otorisasi admin | Sudah tersedia, membutuhkan verifikasi runtime | Pakai middleware yang sama; uji 401/403 |
| CRUD user / jenis pesanan | Sudah tersedia | Dipertahankan; smoke test GET dan login |
| Master item, harga, kategori menu | Belum tersedia | Tambah master_items dan menu_categories |
| GET list/detail, search/filter, mutasi menu | Belum tersedia | Tambah satu router /api/admin/items |
| Admin menu | Belum tersedia | Tambah section dalam admin.html |
| Relasi item dengan transaksi | Belum tersedia; menyentuh integrasi anggota transaksi | Tambah transaction_details setelah persetujuan pengguna |
| Proteksi penghapusan histori | Belum ada relasi item | Lock item + pengecekan detail + FK RESTRICT |
| Seed menu / Q-E menu / Q-I | Belum tersedia | SQL khusus CRUD Master, tidak menimpa SQL anggota lain |
| Produk publik / checkout | Statis / belum terintegrasi | Di luar CRUD Master; tidak diubah |

Pengguna menyetujui penambahan menu_categories, master_items, transaction_details dengan FK ke transactions, sambil mempertahankan categories jenis pesanan. Alternatif memakai categories yang sama ditolak karena akan mencampur dua makna dan memengaruhi filter/laporan anggota lain. Tidak mengganti nama tabel atau endpoint yang ada.

Risiko integrasi yang tersisa: modul transaksi anggota kelompok perlu menulis setiap item pesanan ke transaction_details dalam transaksi SQL yang sama dengan header transaksi. Item lama tidak boleh ditebak dari total_amount. Histori tanpa detail belum dapat dihitung dalam laporan menu. Skema baru tidak otomatis menyinkronkan total_amount dan jumlah detail; pemilik fitur transaksi harus menjaga aturan tersebut. FK baru juga menolak penghapusan header transaksi yang memiliki detail, untuk menjaga histori.

## 3. File dan alasan perubahan

File dimodifikasi:

| File | Alasan |
| --- | --- |
| backend/server.js | Import dan mount router /api/admin/items sebelum router admin umum |
| admin.html | Satu script modul menu tambahan |
| .gitignore | Abaikan cluster PostgreSQL dan file tes lokal .tmp-crud |
| README.md | Tautan panduan CRUD Master |

File baru:

- backend/database/migration_master_items.sql: tiga tabel, PK/FK/CHECK, NUMERIC, indeks.
- backend/database/seed_master_items.sql: seed 10 menu dalam tiga kategori, idempoten.
- backend/database/queries_master_items.sql: SQL INSERT, list, detail, filter, search, kombinasi, UPDATE, DELETE.
- backend/database/analytics_master_items.sql: Q-E Category dan Q-I beserta manfaat bisnis.
- backend/database/verify_master_items.sql: SELECT untuk demo data dan struktur.
- backend/item-validation.js: validasi payload, batas harga dan ID INTEGER PostgreSQL.
- backend/routes/items.js: endpoint CRUD, query parameter, proteksi penghapusan.
- frontend/js/items.js: tabel, form, notifikasi, filter, pencarian, modal, konfirmasi hapus.
- backend/test/items-validation.test.js: batas dan input tidak valid.
- backend/test/items-integration.test.js: HTTP aktual + PostgreSQL aktual pada cluster khusus tes.
- backend/scripts/test-crud.ps1: menjalankan tes integrasi terisolasi dan menghentikan cluster.
- docs/CRUD_MASTER.md: laporan ini.

Instalasi dependency diperlukan untuk verifikasi. node_modules ternyata dilacak Git; perubahan pada file dependency yang dilacak akibat instalasi dikembalikan ke kondisi awal. package.json dan package-lock.json tidak diubah. Dependency backend yang semula belum tersedia telah terpasang lokal.

## 4. Struktur dan relasi database

```text
menu_categories 1 ─── N master_items 1 ─── N transaction_details N ─── 1 transactions
                                                                        │
                                                     customers 1 ─── N ─┘
                                                     categories 1 ─── N (jenis pesanan)
```

menu_categories: id INTEGER identity PK; name VARCHAR(50) NOT NULL, CHECK tidak kosong, indeks unik lower(name).

master_items: id INTEGER identity PK; category_id INTEGER NOT NULL FK RESTRICT; name VARCHAR(100) NOT NULL CHECK trim tidak kosong; price NUMERIC(12,2) NOT NULL CHECK non-negatif dan bukan NaN; description VARCHAR(1000) NOT NULL default kosong; is_available BOOLEAN NOT NULL default true; created_at/updated_at TIMESTAMPTZ NOT NULL. Timestamp updated_at diperbarui API/SQL contoh saat edit.

transaction_details: id INTEGER identity PK; transaction_id/item_id INTEGER NOT NULL FK dengan ON DELETE RESTRICT; quantity INTEGER NOT NULL CHECK > 0; unit_price NUMERIC(12,2) NOT NULL CHECK >= 0 dan bukan NaN. unit_price adalah harga saat dipesan sehingga edit harga menu tidak mengubah histori harga. Semua FK memiliki indeks untuk pencarian.

Migrasi bersifat tambahan dan menggunakan IF NOT EXISTS. Untuk database yang sudah memiliki tabel dengan nama sama tetapi struktur berbeda, inspeksi dahulu: IF NOT EXISTS bukan alat rekonsiliasi skema berbeda.

Seed tidak mengubah item yang ada. Jika jumlah sudah >=10 dan tersebar >=3 kategori, seed berhenti. Jika belum, seed memasukkan contoh realistis yang belum ada berdasarkan kategori/nama; penguncian tabel mencegah duplikasi dari dua seed bersamaan. Tidak ada seed transaksi di database proyek.

## 5. API dan alur data

Semua endpoint baru wajib login **admin**, memakai cookie sesi existing. Response konsisten memakai objek JSON, error berbentuk `{ "error": "pesan" }`.

| Method | Path | Hasil |
| --- | --- | --- |
| GET | /api/admin/items/categories | `{categories, total}` dari menu_categories |
| GET | /api/admin/items | `{items, total}`; kategori join dari DB |
| GET | /api/admin/items?category_id=1&search=nasi | Filter opsional + pencarian nama literal case-insensitive |
| GET | /api/admin/items/:id | `{item}` termasuk category_name |
| POST | /api/admin/items | 201 `{item}` |
| PUT | /api/admin/items/:id | 200 `{item}` |
| DELETE | /api/admin/items/:id | 200 `{message}` atau 409 bila dipakai |

Contoh body POST/PUT (gunakan ID kategori yang benar dari endpoint kategori):

```json
{"name":"Menu Demo UAS","category_id":1,"price":"15000.00","description":"Menu untuk demonstrasi","is_available":true}
```

Harga boleh angka JSON atau string desimal, rentang 0–9999999999.99, maksimal dua desimal. Kosong, negatif, boolean, notasi ilmiah string, NaN, kategori tidak ada, dan ID tidak valid ditolak. PUT merupakan penggantian atribut editable; description/is_available yang tidak disertakan mendapat default kosong/true. ID valid tetapi item tidak ada menghasilkan 404. Data kategori tidak ada menghasilkan 400 dari FK database. HTTP 401/403 berasal dari middleware existing; 500 ditangani middleware global existing. Detail database tidak dikirim ke browser.

Browser → fetch dengan credentials → middleware JWT dan role admin → validasi → query pg dengan parameter `$1` dst. → PostgreSQL → JSON → pembaruan tabel. Nama/deskripsi dari DB dirender lewat textContent, bukan HTML dinamis. Search memakai strpos sehingga karakter `%` dan `_` dianggap literal.

DELETE membuka transaksi, mengunci item FOR UPDATE, memeriksa transaction_details, lalu menghapus hanya jika belum dipakai. FK tetap menjadi perlindungan terakhir untuk operasi bersamaan atau SQL langsung. SQLSTATE 23503 maupun 23001 (RESTRICT pada PostgreSQL 18) dipetakan menjadi HTTP 409. Riwayat pending/cancelled juga melarang penghapusan.

## 6. Query bisnis

Jalankan backend/database/analytics_master_items.sql di Query Tool. Q-E JOIN transactions → transaction_details → master_items → menu_categories; SUM(quantity), GROUP BY kategori, urut penjualan tertinggi. Hanya status completed dihitung sebagai penjualan. Hasil: category_id, category_name, total_items_sold. Membantu prioritas stok, kapasitas dapur, dan promosi. Kategori tanpa penjualan tidak muncul.

Q-I memakai LEFT JOIN master_items ke transaction_details dan WHERE d.id IS NULL; menghasilkan item_id, item_name, category_name, price. Semua status diperhitungkan untuk arti “belum pernah tercatat”. Membantu mengevaluasi menu yang belum diminati. Jika transaksi lama tidak punya detail, hasil hanya mencerminkan detail yang tersedia. Perubahan kategori menu akan memengaruhi pengelompokan histori karena kategori dibaca dari master saat ini.

SQL CRUD lengkap tersedia di backend/database/queries_master_items.sql. Placeholder `$1` dst. ditujukan untuk driver pg atau PREPARE/EXECUTE; file tersebut bukan skrip batch untuk dijalankan mentah di pgAdmin tanpa parameter. Gunakan Query Tool SELECT dari verify_master_items.sql untuk demonstrasi aman.

## 7. Menjalankan proyek

1. Siapkan PostgreSQL dan database proyek sesuai README existing. Isi konfigurasi lokal sendiri: DB_HOST, DB_PORT (biasanya 5432), DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET minimal 32 karakter; WEB_ORIGIN sesuai origin Vite. Jangan membagikan nilai rahasia.
2. Jika database baru, jalankan backend/database/schema.sql. Untuk database existing, periksa tabel yang tersedia terlebih dahulu; jangan mengulang migrasi kategori yang memodifikasi histori.
3. Jalankan backend/database/migration_master_items.sql, lalu backend/database/seed_master_items.sql pada database yang sudah dipilih di pgAdmin. Migrasi/seed proyek belum dijalankan oleh agen karena koneksi proyek tidak disediakan.
4. `npm install` untuk dependency existing. Akun admin existing tetap digunakan. Untuk database demo baru saja, konfigurasi DEMO_ADMIN_PASSWORD/DEMO_USER_PASSWORD lalu `npm run seed` sesuai README existing.
5. Terminal pertama `npm run dev:api`; terminal kedua `npm run dev`. Buka http://localhost:5173/login.html, login admin, lalu bagian **Master Menu** di /admin.html.
6. `npm test` dan `npm run build`. Tidak ada script lint pada package.json.

Tes integrasi Windows dengan PostgreSQL 18:

```powershell
.\scripts\test-crud.ps1
# Jika PostgreSQL berada di lokasi berbeda:
.\scripts\test-crud.ps1 -PgBin 'C:\lokasi\PostgreSQL\bin'
```

Runner membuat cluster khusus di .tmp-crud/pgdata, memakai user crud_test, port 55439 dan API port 55440. Tidak memakai .env untuk koneksi tes. Cluster hanya bind loopback; mode trust khusus fixture lokal sementara, bukan konfigurasi database aplikasi. Test memverifikasi user dan lokasi cluster sebelum menulis. Data fixture dibiarkan di cluster tes; server dihentikan sesudah tes. Jangan memakai runner untuk database kelompok. Tes integrasi otomatis skip pada `npm test` biasa.

## 8. Hasil pengujian yang benar-benar dilakukan

| Pemeriksaan | Hasil |
| --- | --- |
| Baseline npm test | 2 tes autentikasi/validasi lulus |
| Baseline build | Gagal: React belum terpasang |
| npm test setelah perubahan | 5 lulus; 1 suite integrasi skip secara sengaja |
| Suite integrasi opt-in PostgreSQL 18 | 9 subtes + parent lulus (10 laporan Node test) |
| GET list/detail, kategori, search dan kombinasi | Lulus HTTP aktual + database |
| POST/PUT dan persistensi harga desimal | Lulus; SELECT database diverifikasi |
| DELETE tanpa transaksi | Lulus; row benar-benar tidak ada |
| DELETE dengan transaksi | 409; SQL langsung juga ditolak FK; detail tetap ada |
| Input kosong/negatif/kategori salah/ID salah | 400; ID valid tidak ditemukan 404 |
| Anonymous / non-admin | 401 / 403 untuk seluruh endpoint menu |
| SQL injection pada search | Tidak mengembalikan seluruh data; parameterized query |
| Migrasi/seed dijalankan ulang | Tidak menggandakan item; >=10 item, >=3 kategori |
| CHECK / FK / tipe harga | Terverifikasi langsung PostgreSQL |
| Q-E / Q-I | Hasil terverifikasi memakai fixture transaksi dengan quantity=3 |
| Regresi terbatas | Login, auth/me, health, GET admin/users, GET admin/categories lulus |
| Browser desktop | Tambah, filter+search, prefilling edit, edit harga, validasi nama spasi, batal hapus, hapus, empty state lulus |
| Browser mobile 390×844 | Form, filter membungkus, tabel scroll horizontal diperiksa visual |
| Loading state | Terlihat saat pembukaan tabel melalui browser |
| Build akhir Vite 8.3.4 | Lulus, dengan peringatan existing frontend/src/app.js non-module |
| Pemeriksaan sintaks JS dan git diff --check | Lulus |

Tidak mengklaim regresi penuh checkout atau deployment: checkout tidak memiliki backend pada source awal. Tidak ada verifikasi database kelompok, PDF pembagian resmi, UI failure seluruh kemungkinan jaringan, atau semua mutasi CRUD anggota lain. Peringatan frontend/src/app.js berarti aset Alpine halaman pelanggan perlu pemeriksaan pemilik frontend sebelum deployment; tidak diperbaiki di luar lingkup tanpa persetujuan.

## 9. Panduan demo UAS

Gunakan database demo terpisah atau database pengujian yang sudah diisi fixture. Jangan membuat transaksi palsu pada database kelompok untuk sekadar memancing 409. Sesuaikan konfigurasi API demo secara lokal; jangan memakai secret uji pada deployment.

1. Login admin, buka /admin.html dan bagian Master Menu.
2. Tampilkan daftar menu dan jelaskan datanya diambil melalui GET API dari PostgreSQL.
3. Cari “Nasi”; klik Terapkan.
4. Pilih kategori Makanan; klik Terapkan untuk menunjukkan kombinasi. Kosongkan filter sebelum demo penambahan.
5. Klik Tambah menu, isi Menu Demo UAS, kategori, harga 15000, deskripsi, ketersediaan; Simpan.
6. Tunjukkan notifikasi dan baris baru pada tabel.
7. Di pgAdmin jalankan `SELECT id,name,price FROM master_items WHERE name='Menu Demo UAS';` Catat ID hasil.
8. Klik Edit; tunjukkan data lama, ubah harga menjadi 17000, Simpan.
9. Ulang SELECT berdasarkan ID yang dicatat; tunjukkan nilai 17000.00.
10. Klik Hapus pada item demo; tunjukkan dialog, coba Batal dahulu, lalu ulang dan setujui.
11. SELECT ID yang sama menghasilkan nol baris.
12. Jalankan query “item yang sudah dipakai” dalam verify_master_items.sql; pilih salah satu hasil di admin dan coba Hapus.
13. Tunjukkan pesan penolakan `(HTTP 409)`. DevTools Network → DELETE → Status 409 memperlihatkan respons asli. SELECT detail memastikan histori tetap ada.
14. Jalankan Q-E Category di analytics_master_items.sql dan jelaskan SUM(quantity), bukan COUNT baris.
15. Jalankan Q-I, jelaskan LEFT JOIN dan IS NULL.
16. Jalankan query constraint/kolom di verify_master_items.sql: PK, FK RESTRICT, CHECK, NUMERIC(12,2).
17. Jalankan query count: minimal 10 menu dan 3 kategori menu. Jenis pesanan terpisah tetap Dine In/Take Away/Delivery.

Jika Q-E kosong atau tidak ada item terpakai pada database demo, jalankan suite tes pada cluster khusus untuk memperoleh fixture, atau minta pemilik modul transaksi mengisi pesanan demo yang valid. Tidak menebak detail transaksi dari histori lama.

## 10. Checklist terverifikasi

Tanda centang di bawah berlaku pada source implementasi dan database/browser pengujian sementara. Bukan klaim migrasi database kelompok sudah selesai.

**PEMWEB**

- [x] GET list
- [x] Filter kategori
- [x] Pencarian item
- [x] GET detail
- [x] POST
- [x] PUT
- [x] DELETE
- [x] Otorisasi admin
- [x] Tabel admin
- [x] Form tambah
- [x] Form edit
- [x] Konfirmasi hapus
- [x] Validasi frontend
- [x] Validasi backend
- [x] HTTP 409 untuk item yang digunakan dalam transaksi
- [x] Perubahan langsung pada database terverifikasi melalui SELECT dalam tes
- [ ] Demonstrasi presentasi langsung pada database kelompok (panduan tersedia)

**BASIS DATA**

- [x] Tabel master_item atau tabel ekuivalen: master_items
- [x] Primary Key
- [x] Foreign Key ke kategori menu
- [x] Harga menggunakan DECIMAL/NUMERIC
- [x] Constraint
- [x] Minimal 10 data master pada database tes
- [x] Minimal 3 kategori pada database tes
- [x] SQL CRUD master_item
- [x] Query Q-E Category menggunakan JOIN
- [x] Query Q-I menggunakan LEFT JOIN dan IS NULL

**Integrasi yang masih perlu diselesaikan bersama tim**

- [ ] Jalankan migrasi dan seed pada database kelompok setelah konfigurasi tersedia.
- [ ] Cocokkan pembagian tugas dengan PDF resmi yang belum dilampirkan.
- [ ] Modul transaksi menulis transaction_details secara atomik bersama transaksi.
- [ ] Integrasikan katalog publik/checkout jika diminta pemilik bagian tersebut.
- [ ] Uji regresi menyeluruh dan deployment bersama anggota lain.
