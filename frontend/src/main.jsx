import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import aboutImage from '../img/about.jpg';
import emailIcon from '../img/icon email.png';
import featherSprite from '../img/feather-sprite.svg';
import heroImage from '../img/Hero.png';
import placeholderImage from '../img/menu-placeholder.svg';
import phoneIcon from '../img/icon telepon.png';
import { ambilUlasanMenu, apiRequest, kirimUlasanMenu, rupiah, simpanPesanan } from './api';
import { menuImages, photoSources } from './menu-images';

const CATEGORY_ORDER = ['camilan', 'makanan', 'dessert', 'minuman'];
const categoryRank = (slugOrName) => {
  const index = CATEGORY_ORDER.indexOf(String(slugOrName || '').toLowerCase());
  return index === -1 ? CATEGORY_ORDER.length : index;
};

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
      <use href={`${featherSprite}#${name}`} />
    </svg>
  );
}


function Navbar({
  cart,
  onAdd,
  onRemove,
  onCheckout,
  checkoutLoading
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('#home');
  const [scrolled, setScrolled] = useState(false);
  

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
    const sections = ['#home', '#about', '#menu', '#contact'];

    function onScroll() {
      setScrolled(window.scrollY > 40);
      const scrollPos = window.scrollY + 140;
      for (let i = sections.length - 1; i >= 0; i -= 1) {
        const el = document.querySelector(sections[i]);
        if (el && el.offsetTop <= scrollPos) {
          setActiveSection(sections[i]);
          break;
        }
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handleNavClick(event, href) {
    event.preventDefault();
    setMenuOpen(false);
    setActiveSection(href);
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <nav
      className={`navbar fixed inset-x-0 top-0 z-50 flex items-center justify-between border-b border-primary/40 px-[7%] text-white backdrop-blur-md transition-all duration-300 ${
      scrolled ? 'bg-black/90 py-3.5 shadow-lg' : 'bg-black/70 py-5'
      }`}
    >
      <a href="#home" onClick={(event) => handleNavClick(event, '#home')} className="text-2xl font-bold">
        Kafe Doi<span className="text-primary">KU</span>.
      </a>

      <div className={`absolute ${menuOpen ? 'right-0' : 'right-[-100%]'} top-full flex h-screen w-72 flex-col bg-white transition-all duration-300 md:static md:h-auto md:w-auto md:flex-row md:gap-8 md:bg-transparent`}>
        {[
          ['Home', '#home'],
          ['Tentang Kami', '#about'],
          ['Menu', '#menu'],
          ['Kontak', '#hubungi'],
        ].map(([label, href]) => (
          <a
            key={href}
            href={href}
            onClick={(event) => handleNavClick(event, href)}
            className={`m-6 text-xl transition-colors duration-200 md:m-0 md:text-base ${
              activeSection === href
                ? 'font-semibold text-green-400 md:border-b-2 md:border-green-400 md:pb-1'
                : 'text-espresso/80 hover:text-primary'
            }`}
          >
            {label}
          </a>
        ))}
      </div>

      <div className="flex items-center gap-4">

        <a className="rounded-md border border-primary px-3 py-1 text-sm hover:bg-primary" href="/login.html">
          Masuk
        </a>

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
                  +
                </button>

                = {rupiah(item.price * item.quantity)}
              </div>
            </div>
          </div>
        ))}

        {cart.length === 0
          ? <h4 className="mt-4 text-center text-xl">Keranjang kosong</h4>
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

function ProductCard({ item, onAdd, onReview }) {
  const reviewCount = Number(item.review_count || 0);
  const averageRating = item.average_rating !== null && item.average_rating !== undefined
    ? Number(item.average_rating)
    : null;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-neutral-800 bg-neutral-900/60 p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-primary/70 hover:shadow-xl hover:shadow-primary/10">
      <div>
        <div className="flex justify-end">
          <button
            className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-700 bg-surface/80 text-white transition-colors duration-200 enabled:hover:border-primary enabled:hover:bg-primary disabled:cursor-not-allowed disabled:opacity-40"
            type="button"
            disabled={!item.is_available}
            aria-label={item.is_available ? `Tambah ${item.name} ke keranjang` : `${item.name} tidak tersedia`}
            onClick={() => onAdd(item)}
          >
            <Icon name="shopping-cart" className="h-5 w-5" />
          </button>
        </div>
        <div className="py-4">
          <MenuImage
            item={item}
            className="mx-auto aspect-square h-52 w-52 rounded-full object-cover ring-2 ring-neutral-800 transition-transform duration-300 group-hover:scale-105 group-hover:ring-primary/60"
          />
        </div>
        <h3 className="text-xl font-semibold">{item.name}</h3>
        <div className="mt-2.5 flex flex-wrap justify-center gap-2 text-xs">
          {item.is_featured && <span className="rounded-full bg-primary/90 px-3 py-1 font-medium">Menu Andalan</span>}
          <span className={`rounded-full border px-3 py-1 ${item.is_available ? 'border-green-500/30 bg-green-500/10 text-green-400' : 'border-red-500/30 bg-red-500/10 text-red-300'}`}>
            {item.is_available ? 'Tersedia' : 'Tidak tersedia'}
          </span>
        </div>
        <p className="mt-2 text-xs font-medium uppercase tracking-wider text-green-400">{item.category_name}</p>
        <p className="mt-2 text-sm text-neutral-400">{item.description}</p>
        <div className="mt-3 text-sm text-amber-400">
          {reviewCount > 0 && averageRating !== null
            ? <span>&#9733; {averageRating.toFixed(1)} / 5 ({reviewCount} ulasan)</span>
            : <span className="text-neutral-400">Belum ada ulasan</span>}
        </div>
      </div>
      <div className="mt-5 flex flex-col items-center gap-3">
        <div className="text-lg font-bold text-white">{rupiah(item.price)}</div>
        <button
          type="button"
          onClick={() => onReview(item)}
          className="rounded-full border border-amber-400/50 px-4 py-1.5 text-xs font-medium text-amber-300 transition-colors hover:bg-amber-400/15"
        >
          Rating &amp; Ulasan
        </button>
      </div>
    </article>
  );
}

const RATING_LABELS = {
  1: 'Sangat Kurang',
  2: 'Kurang',
  3: 'Cukup',
  4: 'Enak',
  5: 'Sangat Enak',
};

function ReviewModal({ item, onClose, onSubmitted }) {
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackError, setFeedbackError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingReviews(true);
    ambilUlasanMenu(item.id)
      .then((res) => {
        if (active) setReviews(res.reviews || []);
      })
      .catch(() => {
        if (active) setReviews([]);
      })
      .finally(() => {
        if (active) setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [item.id]);

  async function handleSubmit(event) {
    event.preventDefault();
    const nama = customerName.trim();
    const ulasan = comment.trim();
    const email = customerEmail.trim();

    if (!nama || !ulasan) {
      setFeedback('Nama dan ulasan wajib diisi.');
      setFeedbackError(true);
      return;
    }

    setSubmitting(true);
    setFeedback('');
    setFeedbackError(false);

    try {
      const result = await kirimUlasanMenu({
        product_id: item.id,
        nama_pelanggan: nama,
        email: email || undefined,
        rating,
        comment: ulasan,
      });
      setReviews((current) => [result.data, ...current]);
      setCustomerName('');
      setCustomerEmail('');
      setRating(5);
      setComment('');
      setFeedback('Terima kasih! Rating dan ulasan kamu sudah tersimpan.');
      setFeedbackError(false);
      onSubmitted();
    } catch (error) {
      setFeedback(error.message || 'Gagal menyimpan ulasan.');
      setFeedbackError(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-neutral-700 bg-neutral-900 p-6 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-800 pb-4">
          <div>
            <h3 id="review-modal-title" className="text-xl font-bold">{item.name}</h3>
            <p className="text-sm text-neutral-400">Berikan rating bintang 1 sampai 5 dan ulasanmu</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-neutral-700 px-3 py-1 text-sm text-neutral-300 hover:bg-neutral-800"
          >
            Tutup
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <span className="block text-sm font-medium text-neutral-200">Pilih Rating</span>
            <div className="mt-2 flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} bintang`}
                  aria-pressed={rating === star}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg border text-xl transition-colors ${
                    star <= rating
                      ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                      : 'border-neutral-700 bg-neutral-800 text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  &#9733;
                </button>
              ))}
              <span className="ml-2 text-sm text-amber-300">{rating}/5 &mdash; {RATING_LABELS[rating]}</span>
            </div>
          </div>

          <label className="block text-sm">
            <span className="text-neutral-200">Nama</span>
            <input
              type="text"
              required
              maxLength={100}
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              placeholder="Masukkan nama kamu"
              className="mt-1 w-full rounded-lg border border-neutral-700 bg-neutral-800 p-2.5 text-white outline-none focus:border-primary"
            />
          </label>

          <label className="block text-sm">
            <span className="text-neutral-200">Email (opsional)</span>
            <input
              type="email"
              maxLength={254}
              value={customerEmail}
              onChange={(event) => setCustomerEmail(event.target.value)}
              placeholder="nama@email.com"
              className="mt-1 w-full rounded-lg border border-neutral-700 bg-neutral-800 p-2.5 text-white outline-none focus:border-primary"
            />
          </label>

          <label className="block text-sm">
            <span className="text-neutral-200">Ulasan</span>
            <textarea
              required
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder="Tulis pendapatmu tentang menu ini..."
              className="mt-1 w-full rounded-lg border border-neutral-700 bg-neutral-800 p-2.5 text-white outline-none focus:border-primary"
            />
          </label>

          {feedback && (
            <p role="status" className={`text-sm ${feedbackError ? 'text-red-400' : 'text-green-400'}`}>
              {feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-primary px-4 py-2.5 font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Menyimpan...' : 'Kirim Rating & Ulasan'}
          </button>
        </form>

        <div className="mt-6 border-t border-neutral-800 pt-4">
          <h4 className="text-sm font-semibold text-neutral-200">
            Ulasan Pelanggan ({reviews.length})
          </h4>
          {loadingReviews ? (
            <p className="mt-2 text-sm text-neutral-400">Memuat ulasan...</p>
          ) : reviews.length === 0 ? (
            <p className="mt-2 text-sm text-neutral-400">Belum ada ulasan untuk menu ini.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {reviews.map((review) => (
                <li key={review.id} className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{review.customer_name}</span>
                    <span className="text-amber-300">
                      {'★'.repeat(Number(review.rating))}{'☆'.repeat(5 - Number(review.rating))} ({review.rating}/5)
                    </span>
                  </div>
                  <p className="mt-1 text-neutral-300">{review.comment}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function App() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [reload, setReload] = useState(0);
  const [category, setCategory] = useState('');
  const [cart, setCart] = useState([]);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [reviewItem, setReviewItem] = useState(null);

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
      }).sort((a, b) => {
        const rankDiff = categoryRank(a.category_slug || a.category_name) - categoryRank(b.category_slug || b.category_name);
        return rankDiff !== 0 ? rankDiff : a.name.localeCompare(b.name, 'id');
      });
      const sortedCategories = [...groups.categories].sort(
        (a, b) => categoryRank(a.slug || a.name) - categoryRank(b.slug || b.name),
      );
      setItems(updated);
      setCategories(sortedCategories);
      setCategory((selected) => sortedCategories.some((group) => String(group.id) === String(selected)) ? selected : '');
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

  const filteredItems = useMemo(
  () => items.filter((item) => !category || String(item.category_id) === String(category)),
  [items, category], );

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
    <div className="bg-surface text-espresso">
      <Navbar
        cart={cart}
        onAdd={addToCart}
        onRemove={removeFromCart}
        onCheckout={handleCheckout}
        checkoutLoading={checkoutLoading}
      />
      <section
        id="home"
        className="relative flex min-h-screen items-center bg-cover bg-center bg-no-repeat before:absolute before:inset-0 before:bg-black/35 after:absolute after:bottom-0 after:block after:h-1/3 after:w-full after:bg-gradient-to-t after:from-surface after:to-transparent"
        style={{ backgroundImage: `url("${heroImage}")` }}
      >
        <main className="relative z-10 max-w-4xl px-[7%] text-white">
          <h1 className="text-5xl font-bold leading-tight drop-shadow-lg md:text-7xl">Malming bareng <span className="text-green-400">Doi</span> gas di Doi<span className="text-green-400">Ku</span></h1>
          <p className="mt-4 text-xl leading-relaxed drop-shadow-lg md:text-2xl">Cafe Doiku menghadirkan hidangan hangat dan kebahagiaan keluarga</p>
          <a href="#products" className="mt-4 inline-block rounded-lg bg-primary px-10 py-4 text-xl text-white shadow-lg transition-transform duration-300 hover:scale-105 active:scale-95">Order Sekarang</a>
        </main>
      </section>

      <section id="about" className="px-[7%] py-24 scroll-mt-16">
        <h2 className="mb-12 text-center text-4xl"><span className="text-primary">Tentang</span> Kami</h2>
        <div className="flex flex-wrap">
          <div className="w-full md:flex-[1_1_45rem]"><img className="mx-auto h-auto w-full max-w-4xl rounded-lg" src={aboutImage} alt="Tentang Kami" /></div>
          <div className="w-full px-0 pt-5 md:flex-[1_1_35rem] md:px-4">
            <h3 className="mb-4 mt-10 text-2xl">Kenapa Wajib DoiKu</h3>
            <p className="mb-4 text-lg font-light leading-relaxed">Cafe Doiku pilihan tepat buat makan bareng doi, suasana hangat, menu enak, bikin momen dekat.</p>
            <p className="mb-4 text-lg font-light leading-relaxed">ditemani cahaya hangat, tatapan saling jatuh, kopi perlahan dingin, hati menghangat, menciptakan momen romantis sederhana tak terlupakan selamanya bersama</p>
          </div>
        </div>
      </section>

      <section id="menu" className="px-[7%] py-24 scroll-mt-16">
        <h2 className="mb-8 text-center text-4xl"><span className="text-primary">Menu</span> Andalan Kami</h2>
        <p className="mx-auto max-w-lg text-center text-lg font-light leading-relaxed">Standar Rasa Terbaik Kami.
Setiap porsi kami racik dari bahan tersegar, bumbu khas, dan sentuhan penuh perhatian agar selalu layak jadi favoritmu.</p>
        <div className="mt-6 text-center">
          <a
            href="#products"
            className="inline-block rounded-full border border-primary bg-primary/15 px-6 py-2.5 text-sm font-medium text-green-400 shadow-md transition-all duration-300 hover:scale-105 hover:bg-primary hover:text-white"
          >
            Lihat semua menu dan kategori
          </a>
        </div>
        {loading && <p className="mt-6 text-center" role="status">Memuat menu...</p>}
        {catalogError && <p className="mt-6 text-center text-red-300" role="alert">{catalogError}</p>}
        <div className="mt-12 flex flex-wrap justify-center gap-8">
          {items.filter((item) => item.is_featured).map((item) => (
           <a
              key={item.id}
              href="#products"
              className="group w-56 rounded-2xl border border-transparent p-4 text-center transition-all duration-300 hover:border-primary/40 hover:bg-neutral-900/50"
            >
              <MenuImage
                item={item}
                className="mx-auto h-40 w-40 rounded-full object-cover ring-2 ring-primary/30 transition-transform duration-300 group-hover:scale-105 group-hover:ring-primary"
              />
              <h3 className="mt-4 font-bold">{item.name}</h3>
              <p className="text-sm text-green-400">{item.category_name}</p>
              <p className="mb-2 mt-1 font-medium">{rupiah(item.price)}</p>
            </a>
          ))}
        </div>
      </section>

      <section id="products" className="px-[7%] py-24 scroll-mt-16">
        <h2 className="mb-8 text-center text-4xl"><span className="text-primary">Semua Produk</span> Kami</h2>
        <p className="mb-6 text-center text-sm text-neutral-300">Foto referensi menu; penyajian di kafe dapat berbeda.</p>
        <div className="mx-auto flex max-w-md flex-wrap justify-center gap-4">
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
          {filteredItems.map((item) => <ProductCard key={item.id} item={item} onAdd={addToCart} onReview={setReviewItem} />)}
        </div>
      </section>

      {reviewItem && (
        <ReviewModal
          item={reviewItem}
          onClose={() => setReviewItem(null)}
          onSubmitted={() => setReload((value) => value + 1)}
        />
      )}

      <section id="hubungi" className="px-[7%] py-24 scroll-mt-16">
        <h2 className="mb-8 text-center text-4xl"><span className="text-primary">Hubungi</span> Kami</h2>
        <p className="mx-auto max-w-lg text-center text-lg font-light leading-relaxed">Ada pertanyaan atau mau reservasi? Jangan ragu untuk menghubungi kami</p>
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/70 shadow-xl">
          <form className="w-full p-8 text-center md:flex-[1_1_45rem]" action="https://formspree.io/f/mykkydnq" method="POST">
            <label className="rounded-xl mt-8 flex items-center border border-gray-200 bg-surface pl-8"><Icon name="user" /><input className="w-full bg-transparent p-5 text-lg outline-none" type="text" name="Name" placeholder="Nama" /></label>
            <label className="rounded-xl mt-8 flex items-center border border-gray-200 bg-surface pl-8"><Icon name="mail" /><input className="w-full bg-transparent p-5 text-lg outline-none" type="email" name="email" placeholder="Email" /></label>
            <label className="rounded-xl mt-8 flex items-center border border-gray-200 bg-surface pl-8"><Icon name="send" /><input className="w-full bg-transparent p-5 text-lg outline-none" type="text" name="message" placeholder="Pesan" /></label>
            <button type="submit" className="rounded-xl mt-12 inline-block cursor-pointer bg-primary px-10 py-4 text-xl text-white">Kirim Pesan</button>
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
            <li className="flex items-center gap-2 pb-4"><img src={emailIcon} className="h-6 w-6" alt="" /><span>kafedoiku123@gmail.com</span></li>
            <li className="flex items-center gap-2"><img src={phoneIcon} className="h-6 w-6" alt="" /><span>+62 812-345-6789</span></li>
          </ul></div>
          <div><h3 className="mt-1 px-4 font-bold">Alamat</h3><p className="px-4 py-3 text-sm">Jl. Jamin Ginting No. 1, Kel. Padang Bulan Kec. Medan Baru, Prov. Sumatera Utara</p></div>
        </div>
        <div className="mt-6 border-t border-gray-600 pt-6 text-center"><div className="text-xs text-gray-400"><p>Created By <a className="font-bold text-white transition-colors hover:text-primary" href="#">Kelompok LAB PemWeb</a> | &copy; 2026</p></div></div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
