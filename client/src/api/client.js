const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Cache TTL manuel, uniquement pour les GET qui passent explicitement ttlMs.
// invalidateCache() est appelé après les écritures qui rendent une entrée
// obsolète (voir api/observations.js).
const cache = new Map();

export async function apiFetch(path, options = {}) {
  const { ttlMs = 0, ...fetchOptions } = options;
  const method = (fetchOptions.method || 'GET').toUpperCase();
  const cacheable = method === 'GET' && ttlMs > 0;

  if (cacheable) {
    const hit = cache.get(path);
    if (hit && Date.now() - hit.at < ttlMs) return hit.data;
  }

  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json', ...fetchOptions.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...fetchOptions, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || `Erreur HTTP ${res.status}`);
  }

  const data = await res.json();

  if (cacheable) {
    cache.set(path, { data, at: Date.now() });
  }

  return data;
}

export function invalidateCache(pathPrefix) {
  for (const key of cache.keys()) {
    if (key.startsWith(pathPrefix)) cache.delete(key);
  }
}
