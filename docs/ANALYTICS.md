# Analisis bisnis admin

## Alur dan cakupan

`frontend/src/AdminApp.jsx` memverifikasi sesi lewat `/api/auth/me`, lalu memasang
`frontend/src/AnalyticsDashboard.jsx`. Komponen ini membaca `GET /api/admin/analytics`.
Router memakai `authenticate` dan `requireAdmin` yang sama dengan fitur admin
lain. `backend/analytics.js` meminjam satu koneksi dari pool `backend/db.js`;
tidak ada pool, kredensial frontend, dependency, atau koneksi Realtime tambahan.

`backend/sql/business-analytics.sql` adalah salinan file 10 query pengguna.
Komentar HASIL di file itu adalah simulasi, bukan data untuk tampilan. Server
mengeksekusi seluruh SELECT asli pada setiap request; tidak menyimpan hasil
statis atau mengubah filter, agregasi, batas lima pelanggan, maupun urutan query.
Rating mengikuti semua ulasan seperti SQL asli, tanpa filter is_published tambahan.

Seluruh query dijalankan dalam satu transaksi REPEATABLE READ READ ONLY.
Zona waktu transaksi Asia/Jakarta (WIB) memastikan bulan berjalan mengikuti
waktu operasional kafe, bukan UTC bawaan database. Query 1–3 bulan berjalan,
query 4–10 seluruh riwayat. DATE dikirim sebagai YYYY-MM-DD agar tidak bergeser
sehari saat diformat browser. AVG tanpa transaksi tetap null dan tampil sebagai
`—`, bukan angka buatan. Setiap query dibatasi statement_timeout 8 detik.

## Pembaruan otomatis

Polling dijalankan 15 detik setelah request sebelumnya selesai, sehingga tidak
ada request bertumpuk. Perubahan order, order_items, pembayaran, ulasan, menu,
kategori, pelanggan, termasuk DELETE, terbaca pada siklus berikutnya. Ini
pembaruan berkala, bukan push seketika. Tombol manual juga tersedia.

Polling berhenti saat tab tersembunyi dan dilanjutkan ketika tab kembali aktif.
Unmount membersihkan timer, listener visibilitychange, dan membatalkan fetch.
Respons 401/403 menghentikan polling dan menghapus laporan yang tampil. Error
sementara mempertahankan data terakhir dengan pemberitahuan dan waktu pembaruan;
server tidak mengirim hasil parsial atau detail SQL/kredensial ke browser.
Respons menggunakan Cache-Control: no-store. Rate limit: 30 request/menit/IP.

## Autentikasi dan kompatibilitas

`AUTH_SOURCE=admins` di `.env` menggunakan tabel public.admins yang sudah ada
di Supabase. Role admin dan owner berhak mengakses analisis. Login tetap bcrypt
dan cookie JWT HttpOnly. JWT baru mencantumkan account_source agar ID yang sama
di tabel users dan admins tidak saling mengambil alih sesi. Pendaftaran publik
tidak dapat membuat akun admin. Akun dummy tidak diubah.

Tanpa AUTH_SOURCE, sumber tetap users (mode lama); role admin, pendaftaran user,
dan panel CRUD lama tetap tersedia. Dalam mode admins, dashboard menampilkan
analisis, bukan panel users/master_items/transactions yang tabelnya tidak ada di
skema Supabase ini. Route CRUD lama tidak diubah menjadi mutasi tabel bisnis baru.

Akun owner dummy yang diperiksa memiliki password_hash berformat tidak didukung,
bukan bcrypt. Login normal memerlukan akun admin/owner dengan hash bcrypt valid;
jangan mengubah dummy tanpa izin. Integrasi ini tidak membuat akun otomatis.

## Menjalankan dan menguji

Jalankan `npm run dev:api` dan `npm run dev`, lalu buka `/admin.html` setelah login.
Konfigurasi DB dan sertifikat tetap di `.env`; jangan commit file tersebut.

`npm test` memeriksa autentikasi (401/403, kedaluwarsa, sumber akun), transaksi
read-only, rollback dan pelepasan koneksi, serta regresi unit test yang ada.
Tes CRUD PostgreSQL lama bersifat opt-in dan memerlukan database fixture terpisah.
`npm run build` memeriksa kompilasi frontend.

Verifikasi Supabase 3 Desember 2026: sepuluh query berhasil; omzet bulan berjalan
Rp482.000, 8 pesanan selesai, rata-rata Rp60.250. Endpoint telah diuji dengan
sesi uji owner bertanda tangan di memori dan menolak request anonim. Pemeriksaan
ini tidak mengubah data. Angka tersebut catatan verifikasi, tidak dipakai aplikasi.
