import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import placeholderImage from '../img/menu-placeholder.svg';
import {apiRequest,rupiah,simpanPesanan} from './api';
import { menuImages, photoSources } from './menu-images';

function MenuImage({ item, className }) {
  return <img src={item.image} alt={item.name} className={className}
    loading="lazy" decoding="async" width="640" height="480"
    onError={(event) => {
      if (!event.currentTarget.dataset.fallback) {
        event.currentTarget.dataset.fallback = 'true';
        event.currentTarget.src = placeholderImage;
      }
    }} />;
}

function Icon({ name, className = 'h-6 w-6' }) {
  return (
    <svg className={className} aria-hidden="true" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <use href={`/img/feather-sprite.svg#${name}`} />
    </svg>
  );
}


function Navbar({
  cart,
  onAdd,
  onRemove,
  search,
  onSearch,
  onCheckout,
  checkoutLoading
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );

  const quantity = cart.reduce(
    (sum, item) => sum + item.quantity, 0
  );

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!event.target.closest('.navbar')) {
        setMenuOpen(false);
        setSearchOpen(false);
        setCartOpen(false);
      }
    }

    document.addEventListener('click', closeOnOutsideClick);

    return () => {
      document.removeEventListener('click', closeOnOutsideClick);
    };
  }, []);

  return (
    <nav className="navbar fixed inset-x-0 top-0 z-50 flex items-center justify-between border-b border-primary bg-black/80 px-[7%] py-5">

      <a href="#" className="text-2xl font-bold">
        Kafe Doi<span className="text-primary">KU</span>.
      </a>

      <div className={`absolute ${menuOpen ? 'right-0' : 'right-[-100%]'} top-full flex h-screen w-72 flex-col bg-white transition-all duration-300 md:static md:h-auto md:w-auto md:flex-row md:gap-8 md:bg-transparent`}>
        {[
          ['Home', '#home'],
          ['Tentang Kami', '#about'],
          ['Menu', '#menu'],
          ['Produk', '#products'],
          ['Kontak', '#contact'],
        ].map(([label, href]) => (
          <a
            key={href}
            className="m-6 text-xl text-surface hover:text-primary md:m-0 md:text-base md:text-white"
            href={href}
            onClick={() => setMenuOpen(false)}
          >
            {label}
          </a>
        ))}
      </div>

      <div className="flex items-center gap-4">

        <a className="rounded-md border border-primary px-3 py-1 text-sm hover:bg-primary" href="/login.html">
          Login
        </a>

        <button type="button" onClick={() => setSearchOpen(!searchOpen)}>
          <Icon name="search" />
        </button>

        <button type="button" onClick={() => setCartOpen(!cartOpen)}>
          <Icon name="shopping-cart" />
          {quantity > 0 && (
            <span className="absolute rounded-md bg-red-600 px-1.5 text-xs">
              {quantity}
            </span>
          )}
        </button>

        <button type="button" className="md:hidden" onClick={() => setMenuOpen(!menuOpen)}>
          <Icon name="menu" />
        </button>
      </div>

      <div className={`absolute right-[7%] top-full flex h-16 w-[90%] items-center bg-white md:w-[40rem] ${searchOpen ? 'scale-y-100' : 'scale-y-0'}`}>
        <input
          className="h-full w-full p-4 text-lg text-surface outline-none"
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Cari nama menu..."
        />
        <Icon name="search" className="mr-6 h-6 w-6 text-surface" />
      </div>

      <aside
        className={`absolute ${cartOpen ? 'right-0' : 'right-[-100%]'} top-full h-screen w-full overflow-y-auto bg-white px-6 text-surface transition-all duration-300 sm:w-[35rem]`}
      >

        {cart.map((item) => (
          <div key={item.id} className="my-8 flex items-center gap-6 border-b border-dashed border-gray-500 pb-4">
            <MenuImage item={item} className="h-16 w-16 rounded-full object-cover" />

            <div>
              <h3 className="pb-2 text-lg">{item.name}</h3>

              <div className="text-sm">
                {rupiah(item.price)} &times;

                <button
                  className="mx-2 bg-surface px-1.5 font-bold text-white"
                  type="button"
                  onClick={() => onRemove(item.id)}
                >
                  &minus;
                </button>

                {item.quantity}

                <button
                  className="mx-2 bg-surface px-1.5 font-bold text-white"
                  type="button"
                  onClick={() => onAdd(item)}
                >
                  &plus;
                </button>

                &equals; {rupiah(item.price * item.quantity)}
              </div>
            </div>
          </div>
        ))}

        {cart.length === 0
          ? <h4 className="mt-4 text-center text-xl">Cart is Empty</h4>
          : <h4 className="text-center text-xl">Total : {rupiah(total)}</h4>
        }

        {cart.length > 0 && (
          <div className="mt-4 flex w-full justify-center border-t border-dashed border-surface p-4">

            <form
              className="w-full text-center"
              onSubmit={async (event) => {
                event.preventDefault();

                const success = await onCheckout({
                  nama_pelanggan: customerName,
                  email: customerEmail,
                  nomor_telepon: customerPhone,
                  metode_pembayaran: paymentMethod
                });

                if (success) {
                  setCustomerName('');
                  setCustomerEmail('');
                  setCustomerPhone('');
                  setPaymentMethod('cash');
                  setCartOpen(false);
                }
              }}
            >

              <h5 className="text-base font-bold">
                Customer Detail
              </h5>

              <label className="my-4 flex items-center justify-between gap-2 text-left">
                Nama
                <input
                  className="w-3/4 rounded border border-gray-300 bg-white p-2 text-base"
                  type="text"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  placeholder="Masukkan nama"
                  maxLength={100}
                  required
                />
              </label>

              <label className="my-4 flex items-center justify-between gap-2 text-left">
                Email
                <input
                  className="w-3/4 rounded border border-gray-300 bg-white p-2 text-base"
                  type="email"
                  value={customerEmail}
                  onChange={(event) => setCustomerEmail(event.target.value)}
                  placeholder="Masukkan email"
                  maxLength={254}
                  required
                />
              </label>

              <label className="my-4 flex items-center justify-between gap-2 text-left">
                No. Telepon
                <input
                  className="w-3/4 rounded border border-gray-300 bg-white p-2 text-base"
                  type="tel"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  placeholder="Masukkan nomor telepon"
                  maxLength={30}
                  required
                />
              </label>

              <label className="my-4 flex items-center justify-between gap-2 text-left">
                Pembayaran
                <select
                  className="w-3/4 rounded border border-gray-300 bg-white p-2 text-base"
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  required
                >
                  <option value="cash">Cash</option>
                  <option value="transfer">Transfer</option>
                  <option value="qris">QRIS</option>
                </select>
              </label>

              <button
                className="my-4 rounded-full bg-primary px-4 py-2 text-base font-bold text-white disabled:opacity-50"
                type="submit"
                disabled={checkoutLoading}
              >
                {checkoutLoading ? 'Memproses...' : 'Bayar Sekarang'}
              </button>

            </form>
          </div>
        )}

      </aside>
    </nav>
  );
}

function ProductCard({ item, onAdd }) {
  return (
    <article className="border border-gray-500 p-8 text-center">
      <div className="flex justify-center">
        <button className="m-1 flex h-16 w-16 items-center justify-center rounded-full border border-gray-500 enabled:hover:border-primary enabled:hover:bg-primary disabled:cursor-not-allowed disabled:opacity-40" type="button" disabled={!item.is_available} aria-label={item.is_available ? `Tambah ${item.name} ke keranjang` : `${item.name} tidak tersedia`} onClick={() => onAdd(item)}>
          <Icon name="shopping-cart" />
        </button>
      </div>
      <div className="py-4"><MenuImage item={item} className="mx-auto aspect-square h-auto w-64 max-w-full rounded-full object-cover" /></div>
      <h3 className="text-2xl">{item.name}</h3>
      <div className="mt-3 flex flex-wrap justify-center gap-2 text-sm">
        {item.is_featured && <span className="rounded-full bg-primary px-3 py-1">Menu Andalan</span>}
        <span className={item.is_available ? 'text-green-400' : 'text-red-300'}>{item.is_available ? 'Tersedia' : 'Tidak tersedia'}</span>
      </div>
      <p className="mt-2 text-sm text-green-400">{item.category_name}</p>
      <p className="mt-2 text-sm text-neutral-300">{item.description}</p>
      <div className="mt-4 text-lg font-bold">{rupiah(item.price)}</div>
    </article>
  );
}

function App() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [reload, setReload] = useState(0);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setCatalogError('');
    Promise.all([
      apiRequest('/api/catalog/items', { signal: controller.signal }),
      apiRequest('/api/catalog/categories', { signal: controller.signal }),
    ]).then(([menu, groups]) => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(menu.items) || !Array.isArray(groups.categories)) {
        throw new Error('Format katalog tidak valid.');
      }
      const updated = menu.items.map((item) => {
        const imageKey = `${item.category_slug}-${item.name.toLowerCase().replaceAll(' ', '-')}`;
        const photo = photoSources.find((source) => source.name.toLowerCase() === item.name.toLowerCase());
        const databaseImage = typeof item.image_url === 'string' && /^https:\/\//i.test(item.image_url) ? item.image_url : null;
        return { ...item, price: Number(item.price), image: databaseImage || menuImages[imageKey] || menuImages[photo?.id] || placeholderImage };
      });
      setItems(updated);
      setCategories(groups.categories);
      setCategory((selected) => groups.categories.some((group) => String(group.id) === String(selected)) ? selected : '');
      setCart((current) => current.flatMap((entry) => {
        const fresh = updated.find((item) => item.id === entry.id && item.is_available);
        return fresh ? [{ ...fresh, quantity: entry.quantity }] : [];
      }));
    }).catch(() => {
      if (!controller.signal.aborted) {
        setItems([]);
        setCart([]);
        setCatalogError('Menu belum bisa dimuat. Silakan coba lagi.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    const elements = document.querySelectorAll('.reveal');
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('show');
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  const filteredItems = useMemo(() => items.filter((item) =>
    (!category || String(item.category_id) === String(category))
    && item.name.toLowerCase().includes(search.trim().toLowerCase())), [items, category, search]);

  function addToCart(newItem) {
    if (!newItem.is_available) return;
    setCart((current) => {
      const existing = current.find((item) => item.id === newItem.id);
      if (!existing) return [...current, { ...newItem, quantity: 1 }];
      return current.map((item) => item.id === newItem.id ? { ...item, quantity: item.quantity + 1 } : item);
    });
  }

  function removeFromCart(id) {
    setCart((current) => current.flatMap((item) => {
      if (item.id !== id) return [item];
      return item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : [];
    }));
  }


async function handleCheckout(customer) {
    if (cart.length === 0) {
        alert('Keranjang masih kosong!');
        return false;
    }

    const nama = (customer.nama_pelanggan || '').trim();
    const email = (customer.email || '').trim();
    const telepon = (customer.nomor_telepon || '').trim();
    const metode = (customer.metode_pembayaran || '').trim().toLowerCase();

    if (!nama) {
        alert('Nama pelanggan wajib diisi!');
        return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        alert('Email pelanggan tidak valid!');
        return false;
    }

    if (!/^[+\d\s()-]{8,30}$/.test(telepon) || telepon.replace(/\D/g, '').length < 8) {
        alert('Nomor telepon tidak valid!');
        return false;
    }

    if (!['cash', 'transfer', 'qris'].includes(metode)) {
        alert('Metode pembayaran harus cash, transfer, atau qris!');
        return false;
    }

    setCheckoutLoading(true);

    try {
        const dataPesanan = {
            nama_pelanggan: nama,
            email,
            nomor_telepon: telepon,
            metode_pembayaran: metode,

            items: cart.map(item => ({
                id_menu: item.id,
                jumlah: item.quantity
            }))
        };

        const hasil = await simpanPesanan(dataPesanan);

        alert(
            'Pesanan berhasil disimpan!\n' +
            'ID Pesanan: ' + hasil.data.id_pesanan + '\n' +
            'Metode: ' + hasil.data.metode_pembayaran.toUpperCase() + '\n' +
            'Total: ' + rupiah(hasil.data.total_harga)
        );

        setCart([]);
        return true;

    } catch (error) {
        console.error('Checkout gagal:', error);
        alert(error.message || 'Gagal menyimpan pesanan!');
        return false;
    } finally {
        setCheckoutLoading(false);
    }
}


  return (
    <div className="bg-surface text-white">
      <Navbar
  cart={cart}
  onAdd={addToCart}
  onRemove={removeFromCart}
  search={search}
  onSearch={(value) => {
    setSearch(value);
    document.getElementById('products')?.scrollIntoView();
  }}
  onCheckout={handleCheckout}
  checkoutLoading={checkoutLoading}
/>
      <section id="home" className="relative flex min-h-screen items-center bg-[url('/img/Hero.png')] bg-cover bg-center bg-no-repeat after:absolute after:bottom-0 after:block after:h-1/3 after:w-full after:bg-gradient-to-t after:from-surface after:to-transparent">
        <main className="relative z-10 max-w-4xl px-[7%]">
          <h1 className="text-5xl font-bold leading-tight drop-shadow-lg md:text-7xl">Malming bareng <span className="text-primary">Doi</span> gas di Doi<span className="text-primary">Ku</span></h1>
          <p className="mt-4 text-xl leading-relaxed drop-shadow-lg md:text-2xl">Cafe Doiku menghadirkan hidangan hangat dan kebahagiaan keluarga</p>
          <a href="#products" className="mt-4 inline-block rounded-lg bg-primary px-10 py-4 text-xl text-white shadow-lg transition-transform duration-300 hover:scale-105 active:scale-95">Order Sekarang</a>
        </main>
      </section>

      <section id="about" className="px-[7%] pb-6 pt-40">
        <h2 className="mb-12 text-center text-4xl"><span className="text-primary">Tentang</span> Kami</h2>
        <div className="flex flex-wrap">
          <div className="w-full md:flex-[1_1_45rem]"><img className="mx-auto h-auto w-full max-w-4xl rounded-lg" src="/img/about.jpg" alt="Tentang Kami" /></div>
          <div className="w-full px-0 pt-5 md:flex-[1_1_35rem] md:px-4">
            <h3 className="mb-4 mt-10 text-2xl">Kenapa Wajib DoiKu</h3>
            <p className="mb-4 text-lg font-light leading-relaxed">Cafe Doiku pilihan tepat buat makan bareng doi, suasana hangat, menu enak, bikin momen dekat.</p>
            <p className="mb-4 text-lg font-light leading-relaxed">ditemani cahaya hangat, tatapan saling jatuh, kopi perlahan dingin, hati menghangat, menciptakan momen romantis sederhana tak terlupakan selamanya bersama</p>
          </div>
        </div>
      </section>

      <section id="menu" className="px-[7%] pb-6 pt-40">
        <h2 className="mb-8 text-center text-4xl"><span className="text-primary">Menu</span> Andalan Kami</h2>
        <p className="mx-auto max-w-lg text-center text-lg font-light leading-relaxed">Menu andalan kami dibuat dari bahan terbaik, bercita rasa khas, disajikan hangat, lezat, penuh cinta, dan selalu bikin pelanggan ingin kembali lagi</p>
        {loading && <p className="mt-6 text-center" role="status">Memuat menu...</p>}
        {catalogError && <p className="mt-6 text-center text-red-300" role="alert">{catalogError}</p>}
        <div className="mt-12 flex flex-wrap justify-center gap-8">
          {items.filter((item) => item.is_featured).map((item) => (
            <a key={item.id} href="#products" className="w-56 text-center">
              <MenuImage item={item} className="mx-auto h-40 w-40 rounded-full object-cover" />
              <h3 className="mt-4 font-bold">{item.name}</h3>
              <p className="text-sm text-green-400">{item.category_name}</p>
              <p className="mb-4 mt-1">{rupiah(item.price)}</p>
            </a>
          ))}
        </div>
        <a href="#products" className="mt-6 block text-center text-green-400 hover:underline">Lihat semua menu dan kategori</a>
      </section>

      <section id="products" className="px-[7%] pb-6 pt-40">
        <h2 className="mb-8 text-center text-4xl"><span className="text-primary">Semua Produk</span> Kami</h2>
        <p className="mb-6 text-center text-sm text-neutral-300">Foto referensi menu; penyajian di kafe dapat berbeda.</p>
        <div className="mx-auto flex max-w-3xl flex-wrap justify-center gap-4">
          <label className="min-w-48 flex-1">Cari menu<input type="search" maxLength="100" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nama menu..." className="mt-2 block w-full rounded-lg border border-gray-500 bg-neutral-900 p-3" /></label>
          <label className="min-w-48 flex-1">Kategori menu<select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-2 block w-full rounded-lg border border-gray-500 bg-neutral-900 p-3">
            <option value="">Semua kategori</option>
            {categories.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select></label>
        </div>
        <div className="mt-4 text-center"><button type="button" disabled={loading} onClick={() => setReload((value) => value + 1)} className="rounded-lg border border-primary px-4 py-2 disabled:opacity-50">Muat ulang menu</button></div>
        {loading && <p className="mt-8 text-center" role="status">Memuat menu...</p>}
        {catalogError && <p className="mt-8 text-center text-red-300" role="alert">{catalogError}</p>}
        {!loading && !catalogError && filteredItems.length === 0 && <p className="mt-8 text-center text-neutral-300" role="status">Tidak ada menu yang sesuai.</p>}
        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => <ProductCard key={item.id} item={item} onAdd={addToCart} />)}
        </div>
      </section>

      <section id="hubungi" className="px-[7%] pb-6 pt-40">
        <h2 className="mb-8 text-center text-4xl"><span className="text-primary">Hubungi</span> Kami</h2>
        <p className="mx-auto max-w-lg text-center text-lg font-light leading-relaxed">Ada pertanyaan atau mau reservasi? Jangan ragu untuk menghubungi kami</p>
        <div className="mt-8 flex flex-wrap bg-[#222]">
          <iframe title="Peta lokasi Cafe DoiKu" src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3982.360582468843!2d98.69533477394447!3d3.5037434508727117!2m3!1f0!2f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x30313b99ba7f877b%3A0x4715b3d8f83ab36e!2sDoi%20ku!5e0!3m2!1sid!2sid!4v1767273937562!5m2!1sid!2sid" allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="min-h-80 w-full object-cover md:flex-[1_1_45rem]" />
          <form className="w-full p-8 text-center md:flex-[1_1_45rem]" action="https://formspree.io/f/mykkydnq" method="POST">
            <label className="mt-8 flex items-center border border-gray-200 bg-surface pl-8"><Icon name="user" /><input className="w-full bg-transparent p-5 text-lg outline-none" type="text" name="Name" placeholder="Nama" /></label>
            <label className="mt-8 flex items-center border border-gray-200 bg-surface pl-8"><Icon name="mail" /><input className="w-full bg-transparent p-5 text-lg outline-none" type="email" name="email" placeholder="Email" /></label>
            <label className="mt-8 flex items-center border border-gray-200 bg-surface pl-8"><Icon name="send" /><input className="w-full bg-transparent p-5 text-lg outline-none" type="text" name="message" placeholder="Pesan" /></label>
            <button type="submit" className="mt-12 inline-block cursor-pointer bg-primary px-10 py-4 text-xl text-white">Kirim Pesan</button>
          </form>
        </div>
      </section>

      <footer id="contact" className="mt-12 bg-gray-800 px-0 py-4 pb-12">
        <div className="mx-4 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div><p className="text-2xl font-bold">Kafe Doi<span className="text-primary">KU</span>.</p><p className="py-3 text-sm">Kafe DoiKU adalah tempat terbaik untuk menikmati makanan dan minuman yang lezat, serta suasana yang nyaman</p></div>
          <div><h3 className="mt-1 px-4 font-bold">Navigasi</h3><ul className="py-3 text-sm">
            {[['Home', '#home'], ['Tentang Kami', '#about'], ['Menu', '#menu'], ['Contact', '#contact']].map(([label, href]) => <li key={href} className="pb-1"><a className="px-4 text-white hover:text-surface" href={href}>{label}</a></li>)}
          </ul></div>
          <div><h3 className="mt-1 px-4 font-bold">Kontak</h3><ul className="px-4 py-3">
            <li className="flex items-center gap-2 pb-4"><img src="/img/icon email.png" className="h-6 w-6" alt="" /><span>kafedoiku123@gmail.com</span></li>
            <li className="flex items-center gap-2"><img src="/img/icon telepon.png" className="h-6 w-6" alt="" /><span>+62 812-345-6789</span></li>
          </ul></div>
          <div><h3 className="mt-1 px-4 font-bold">Alamat</h3><p className="px-4 py-3 text-sm">Jl. Jamin Ginting No. 1, Kel. Padang Bulan Kec. Medan Baru, Prov. Sumatera Utara</p></div>
        </div>
        <div className="mt-6 border-t border-gray-600 pt-6 text-center"><div className="text-xs text-gray-400"><p>Created By <a className="font-bold text-white transition-colors hover:text-primary" href="#">Kelompok LAB PemWeb</a> | &copy; 2026</p></div></div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
