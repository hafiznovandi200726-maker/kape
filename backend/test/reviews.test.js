const test = require('node:test');
const assert = require('node:assert/strict');
const { validateReviewPayload } = require('../validation');
const { listProductReviews, saveProductReview } = require('../routes/reviews');

test('validateReviewPayload accepts 1 to 5 stars and rejects invalid ratings or empty reviews', () => {
  for (const rating of [1, 2, 3, 4, 5]) {
    const valid = validateReviewPayload({
      product_id: 2,
      nama_pelanggan: ' Andi ',
      email: ' Andi@Example.com ',
      rating,
      comment: ' Kopinya mantap! ',
    });
    assert.equal(valid.error, undefined);
    assert.equal(valid.data.rating, rating);
    assert.equal(valid.data.nama_pelanggan, 'Andi');
    assert.equal(valid.data.email, 'andi@example.com');
    assert.equal(valid.data.comment, 'Kopinya mantap!');
  }

  assert.equal(validateReviewPayload({
    product_id: 2,
    nama_pelanggan: 'Andi',
    rating: 0,
    comment: 'Kurang',
  }).error, 'Rating harus berupa bintang 1 sampai 5.');

  assert.equal(validateReviewPayload({
    product_id: 2,
    nama_pelanggan: 'Andi',
    rating: 6,
    comment: 'Terlalu tinggi',
  }).error, 'Rating harus berupa bintang 1 sampai 5.');

  assert.equal(validateReviewPayload({
    product_id: 2,
    nama_pelanggan: 'Andi',
    rating: 4,
    comment: '   ',
  }).error, 'Ulasan wajib diisi (maksimal 500 karakter).');
});

test('saveProductReview inserts into public.reviews with is_published = TRUE', async () => {
  const queries = [];
  const client = {
    async query(sql, params) {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      queries.push({ sql: normalized, params });
      if (normalized.startsWith('SELECT id, name FROM public.products')) {
        return { rows: [{ id: '2', name: 'Kopi Susu' }] };
      }
      if (normalized.startsWith('SELECT id FROM public.customers')) {
        return { rows: [] };
      }
      if (normalized.startsWith('INSERT INTO public.customers')) {
        return { rows: [{ id: '30' }] };
      }
      if (normalized.startsWith('INSERT INTO public.reviews')) {
        return {
          rows: [{
            id: '17',
            customer_id: '30',
            product_id: '2',
            rating: 5,
            comment: 'Mantap sekali',
            is_published: true,
            created_at: '2026-12-06T13:25:00.000Z',
          }],
        };
      }
      return { rows: [] };
    },
  };

  const { data: validated } = validateReviewPayload({
    product_id: 2,
    nama_pelanggan: 'Budi',
    email: 'budi@example.com',
    rating: 5,
    comment: 'Mantap sekali',
  });

  const saved = await saveProductReview(client, validated);
  assert.equal(saved.id, '17');
  assert.equal(saved.rating, 5);
  assert.equal(saved.is_published, true);
  assert.equal(saved.customer_name, 'Budi');
  assert.equal(saved.product_name, 'Kopi Susu');
});

test('listProductReviews queries published reviews for a product', async () => {
  const sample = [{ id: '17', rating: 5, comment: 'Enak', customer_name: 'Budi' }];
  const client = {
    async query(sql, params) {
      assert.match(sql, /FROM public\.reviews r/);
      assert.match(sql, /r\.is_published = TRUE/);
      assert.deepEqual(params, ['2']);
      return { rows: sample };
    },
  };

  const rows = await listProductReviews(client, '2');
  assert.deepEqual(rows, sample);
});
