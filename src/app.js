import nasiImage from '../img/1.jpg';
import kopiImage from '../img/2.jpg';
import ayamImage from '../img/3.jpg';
import placeholderImage from '../img/menu-placeholder.svg';

const menuImages = { 'nasi goreng': nasiImage, kopi: kopiImage, 'ayam bakar': ayamImage };
let catalogRequest;
function fetchCatalog(refresh = false) {
  if (!catalogRequest || refresh) {
    catalogRequest = Promise.all(['/api/catalog/items', '/api/catalog/categories'].map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Menu belum dapat dimuat. Silakan coba lagi.');
      return response.json();
    })).catch((error) => { catalogRequest = null; throw error; });
  }
  return catalogRequest;
}

document.addEventListener('alpine:init', () => {

  Alpine.data('products', () => ({
    items: [],
    categories: [],
    category: '',
    search: '',
    loading: true,
    error: '',
    init() { this.load(); },
    async load(refresh = false) {
      this.loading = true;
      this.error = '';
      try {
        const [menu, groups] = await fetchCatalog(refresh);
        this.items = menu.items.map((item) => ({ ...item, price: Number(item.price),
          image: menuImages[item.name.toLowerCase()] || placeholderImage }));
        this.categories = groups.categories;
        if (!this.categories.some((c) => String(c.id) === String(this.category))) this.category = '';
      } catch (error) { this.error = error.message; this.items = []; }
      finally { this.loading = false; }
    },
    get filteredItems() {
      return this.items.filter((item) => (!this.category || String(item.category_id) === String(this.category))
        && item.name.toLowerCase().includes(this.search.trim().toLowerCase()));
    },
  }));

  Alpine.store('cart', {
    items: [],
    total: 0,
    quantity: 0,

    add(newItem) {
      // cek apakah ada barang yang sama
      const cartItem = this.items.find((item) => item.id === newItem.id);

      // jika belum ada

      if(!cartItem){
        this.items.push({...newItem, quantity: 1, total: newItem.price});
        this.quantity++;
        this.total += newItem.price;

      } else{
        // JIKA BARANG DAH ADA 
        this.items = this.items.map((item) => {
          // jika barang berbeda 
          if(item.id != newItem.id) {
            return item;
          } else {
            // jika barang sudah ada,tambah jual dan tota;
            item.quantity++;
            item.total = item.price * item.quantity
            this.quantity++;
            this.total += item.price;
            return item;
          }
        })
      }
      
    },

    remove(id) {
      // ambil item yang mau di remove

      const cartItem = this.items.find((item) => item.id === id);
      // jika item lebih dari 1

      if(cartItem.quantity > 1){
        // telusuri satu satu
        this.items = this.items.map((item) => {
          // jika bukan barang yang did klik
          if(item.id !== id) {
            return item;
          } else {
            item.quantity--;
            item.total = item.price * item.quantity;
            this.quantity--;
            this.total -= item.price;
            return item;
          }
        })
      } else if (cartItem.quantity === 1){
        // jika barangnya sisa 1 
        this.items = this.items.filter((item) => item.id !== id);
        this.quantity--;
        this.total -= cartItem.price;
      }
    },

  });
});

// helper rupiah (WAJIB window)
window.rupiah = (number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(number);
};

// Muat Alpine setelah listener terdaftar; modul ini juga dibundel oleh Vite.
const alpineScript = document.createElement('script');
alpineScript.src = 'https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js';
document.head.append(alpineScript);
