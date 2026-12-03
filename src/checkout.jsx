
import { useState } from 'react';
import { simpanPesanan } from './api';

function Checkout({ keranjang, namaPelanggan }) {
    const [loading, setLoading] = useState(false);

    async function handleBayar() {
        if (!keranjang || keranjang.length === 0) {
            alert('Keranjang masih kosong!');
            return;
        }

        setLoading(true);

        try {
            const hasil = await simpanPesanan({
                nama_pelanggan: namaPelanggan,
                metode_pembayaran: 'qris',

                items: keranjang.map(item => ({
                    id_menu: item.id_menu,
                    jumlah: item.jumlah
                }))
            });

            alert(
                `Pesanan berhasil disimpan!\nID: ${hasil.data.id_pesanan}`
            );

            console.log(hasil.data);

        } catch (error) {
            alert(error.message);
            console.error(error);

        } finally {
            setLoading(false);
        }
    }

    return (
        <button
            onClick={handleBayar}
            disabled={loading}
        >
            {loading ? 'Memproses...' : 'Bayar Sekarang'}
        </button>
    );
}

export default Checkout;
