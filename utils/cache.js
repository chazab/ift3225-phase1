// Cache mémoire générique à TTL, utilisé pour les routes de lecture
// fréquemment appelées. Jamais utilisé sur les routes d'écriture — celles-ci
// appellent invalidateCache() après une écriture réussie.
const store = new Map();

function getCache(key) {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCache(key, value, ttlMs) {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function invalidateCache(key) {
  store.delete(key);
}

// Clé partagée entre routes/ambiance.js (écrit le cache) et
// routes/measurements.js + routes/observations.js (l'invalident après écriture),
// pour éviter une chaîne dupliquée qui pourrait diverger silencieusement.
function currentAmbianceCacheKey(location) {
  return `ambiance:current:${location}`;
}

module.exports = { getCache, setCache, invalidateCache, currentAmbianceCacheKey };
