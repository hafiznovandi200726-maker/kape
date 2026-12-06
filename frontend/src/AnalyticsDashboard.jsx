import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, rupiah } from './api';

const reports = [
  ['Total omzet bulan ini', [['total_omzet', 'Total omzet', 'money']]],
  ['Jumlah pesanan selesai bulan ini', [['jumlah_pesanan', 'Jumlah pesanan', 'number']]],
  ['Rata-rata nilai transaksi bulan ini', [['rata_rata_transaksi', 'Rata-rata transaksi', 'money']]],
  ['Tren omzet penjualan harian', [['tanggal', 'Tanggal', 'date'], ['omzet', 'Omzet', 'money']]],
  ['Kategori menu paling laris', [['nama_kategori', 'Kategori'], ['jumlah_terjual', 'Jumlah terjual', 'number']]],
  ['Lima pelanggan paling sering memesan', [['nama_pelanggan', 'Pelanggan'], ['jumlah_pesanan', 'Jumlah pesanan', 'number']]],
  ['Pesanan belum selesai lebih dari 2 hari', [['id', 'ID', 'number'], ['order_code', 'Kode Pesanan'], ['status', 'Status', 'label'], ['created_at', 'Waktu Pesanan', 'datetime'], ['hari_tertahan', 'Hari Tertahan', 'decimal']]],
  ['Distribusi pesanan per status', [['status', 'Status', 'label'], ['jumlah_pesanan', 'Jumlah pesanan', 'number']]],
  ['Metode pembayaran paling populer', [['metode_pembayaran', 'Metode pembayaran', 'label'], ['jumlah_pembayaran', 'Jumlah pembayaran', 'number']]],
  ['Menu dengan rating tertinggi', [['nama_menu', 'Menu'], ['rata_rata_rating', 'Rata-rata rating', 'rating'], ['jumlah_ulasan', 'Jumlah ulasan', 'number']]],
];
const labels = { completed: 'Selesai', pending: 'Menunggu', processing: 'Diproses', cancelled: 'Dibatalkan', dine_in: 'Makan di tempat', takeaway: 'Bawa pulang', qris: 'QRIS', transfer: 'Transfer', cash: 'Tunai' };
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });
const timeFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Jakarta' });
function format(value, type) {
  if (value === null || value === undefined) return '—';
  if (type === 'money') return rupiah(value);
  if (type === 'number') return new Intl.NumberFormat('id-ID').format(Number(value));
  if (type === 'rating') return Number(value).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (type === 'decimal') return `${Number(value).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hari`;
  if (type === 'date') return dateFormat.format(new Date(`${value}T12:00:00+07:00`));
  if (type === 'datetime') return `${timeFormat.format(new Date(value))} WIB`;
  if (type === 'label') return labels[value] || value;
  return value;
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [denied, setDenied] = useState(false);
  const refresh = useRef(() => {});

  useEffect(() => {
    let disposed = false;
    let stopped = false;
    let inFlight = false;
    let timer;
    let controller;
    async function load() {
      if (disposed || stopped || inFlight || document.hidden) return;
      clearTimeout(timer);
      inFlight = true;
      controller = new AbortController();
      setBusy(true);
      try {
        const result = await apiRequest('/api/admin/analytics', { signal: controller.signal, cache: 'no-store' });
        if (disposed) return;
        if (!Array.isArray(result.reports) || result.reports.length !== 10) throw new Error('Respons analisis tidak lengkap.');
        setData(result);
        setError('');
      } catch (failure) {
        if (disposed) return;
        if (failure.status === 401 || failure.status === 403) {
          stopped = true;
          setDenied(true);
          setData(null);
          setError('Sesi berakhir atau akses admin tidak tersedia. Silakan login kembali.');
        } else {
          setError('Pembaruan gagal. Data yang sudah tampil adalah hasil terakhir; sistem akan mencoba lagi.');
        }
      } finally {
        inFlight = false;
        if (!disposed) {
          setBusy(false);
          if (!stopped && !document.hidden) timer = setTimeout(load, 15000);
        }
      }
    }
    const visibility = () => {
      clearTimeout(timer);
      if (!document.hidden) load();
    };
    refresh.current = load;
    document.addEventListener('visibilitychange', visibility);
    load();
    return () => {
      disposed = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', visibility);
      refresh.current = () => {};
    };
  }, []);

  return <section className="mt-8" aria-labelledby="analytics-title">
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 id="analytics-title" className="text-2xl font-semibold">Analisis Bisnis</h2>
        <p className="mt-2 text-sm text-neutral-300">Diperbarui otomatis setiap 15 detik saat halaman aktif. Waktu laporan menggunakan WIB.</p>
        <p className="mt-1 text-sm text-neutral-400">Omzet adalah total pesanan selesai, bukan laba. Analisis 1–3 untuk bulan berjalan; analisis 4–10 untuk seluruh riwayat.</p>
        {data && <p className="mt-2 text-sm text-green-400">Terakhir diperbarui: {timeFormat.format(new Date(data.updated_at))} WIB</p>}
      </div>
      <button type="button" disabled={busy || denied} onClick={() => refresh.current()} className="rounded border border-green-700 px-4 py-2 hover:bg-green-900 disabled:opacity-50">{busy ? 'Memperbarui...' : 'Perbarui sekarang'}</button>
    </div>
    {error && <p role="alert" className="mb-4 rounded border border-red-800 p-3 text-red-300">{error} {denied && <a className="underline" href="/login.html">Login</a>}</p>}
    {!data && !error && <p role="status" className="mb-4 text-neutral-300">Memuat analisis dari database...</p>}
    {!denied && <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {reports.map(([title, columns], index) => {
        const rows = data?.reports.find((report) => report.id === index + 1)?.rows;
        return <section key={title} className="min-w-0 overflow-hidden rounded-lg border border-neutral-700 bg-neutral-900">
          <h3 id={`report-${index + 1}`} className="border-b border-neutral-700 p-4 text-lg font-semibold">{index + 1}. {title}</h3>
          <div className="max-h-96 overflow-auto" tabIndex="0" role="region" aria-labelledby={`report-${index + 1}`}>
            <table className="w-full text-left text-sm" aria-labelledby={`report-${index + 1}`}>
              <thead className="sticky top-0 bg-neutral-800 text-neutral-200"><tr>{columns.map(([key, label]) => <th scope="col" key={key} className="whitespace-nowrap p-3">{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-neutral-800">
                {rows?.map((row, rowIndex) => <tr key={rowIndex}>{columns.map(([key, , type]) => <td key={key} className={`p-3 ${['money', 'number', 'rating', 'decimal'].includes(type) ? 'whitespace-nowrap tabular-nums' : ''}`}>{format(row[key], type)}</td>)}</tr>)}
                {(!rows || rows.length === 0) && <tr><td colSpan={columns.length} className="p-4 text-neutral-400">{rows ? 'Belum ada data untuk analisis ini.' : error ? 'Data belum tersedia.' : 'Memuat...'}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>;
      })}
    </div>}
  </section>;
}
