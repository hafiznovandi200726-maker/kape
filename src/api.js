export async function apiRequest(path, options = {}) {
  const response = await fetch(path, { ...options, credentials: 'include' });
  const contentType = response.headers.get('content-type') || '';
  const result = response.status === 204
    ? {}
    : contentType.includes('application/json')
      ? await response.json()
      : {};

  if (!response.ok) {
    const error = new Error(result.error || `Permintaan gagal (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }

  if (response.status !== 204 && !contentType.includes('application/json')) {
    throw new Error('API mengembalikan respons dengan format yang tidak valid.');
  }

  return result;
}

export function rupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(value);
}
