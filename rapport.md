---
Équipe :
- Chaza Boukhira — 20276819
- Ruotian Tang — 20090404

Cours : IFT3225 — Technologies Web
Remise : Phase 3 — Fonctionnalité, maintenabilité, tests, cache, déploiement
---

# 1. Fonctionnalité additionnelle

## Conception

La fonctionnalité ajoutée est une **tendance vs moyenne habituelle** : chaque réponse de `GET /ambiance/:location/current` compare désormais la moyenne actuelle des décibels à la moyenne historique du **même créneau horaire**, et retourne un champ `trend` qui indique si le lieu est actuellement plus calme, plus animé, ou dans sa moyenne habituelle.

Cette fonctionnalité s'appuie directement sur l'existant : la classification `calme`/`modéré`/`animé` (`utils/classify.js`) répond à « comment c'est maintenant, dans l'absolu », tandis que la tendance répond à « comment c'est maintenant, par rapport à d'habitude à cette heure-ci ». Un lieu à 50 dB un lundi midi est « modéré » dans l'absolu, mais si sa moyenne habituelle du midi est de 65 dB, il est en fait exceptionnellement calme ce jour-là — une information que la classification seule ne peut pas donner.

## Implémentation

`utils/trend.js` expose une fonction pure `computeTrend(currentAvg, baselineAvg, baselineCount)` :

- Seuil de signal : `|delta| < 3 dB` → *dans la moyenne* ; `delta ≥ 3 dB` → *plus animé que d'habitude* ; `delta ≤ -3 dB` → *plus calme que d'habitude*.
- **Garde-fou données insuffisantes** : `baselineCount < 3` → `trend: null` plutôt qu'un badge basé sur 1-2 points historiques, cohérent avec le pattern déjà utilisé par `classify(null) → null`.

Côté serveur (`routes/ambiance.js`), la baseline est calculée par une agrégation MongoDB filtrée sur le même `$hour` que l'instant courant (en UTC, pour rester cohérent avec `$hour` de Mongo qui n'utilise pas la timezone locale), sur les 30 derniers jours, en excluant la fenêtre de fraîcheur courante (120 min) pour ne pas biaiser la baseline avec les données qu'on est en train de comparer.

Côté client, aucun nouvel appel réseau : `trend` arrive dans la réponse déjà consommée par `MapView` (popup) et `LocationDetail` (`ClassificationBadge`).

**Validé en conditions réelles** (données de test insérées puis supprimées) : baseline calme à 38 dB (4 mesures sur 4 jours différents) vs mesure courante à 70 dB → `{ "label": "plus animé que d'habitude", "deltaDb": 32 }`.

---

# 2. Maintenabilité

## Backend : couche `services/`

`utils/classify.js` et `utils/validation.js` étaient déjà des fonctions pures isolées — l'audit n'a rien trouvé à y changer. Le problème réel était dans `routes/ambiance.js` : les trois handlers mélangeaient requêtes Mongoose et logique de classification/mise en forme dans le même bloc, ce qui les rendait impossibles à tester sans base de données.

**Avant/après** (extraction dans `services/ambianceService.js`) :

| | Avant | Après |
|---|---|---|
| `routes/ambiance.js` | 155 lignes (DB + logique métier mélangées) | 104 lignes (DB + dispatch uniquement) |
| `services/ambianceService.js` | — | 65 lignes, 100% pur, testable sans DB |
| Couverture de tests de la logique de classification/formatage | 0% (nécessitait un serveur + MongoDB) | 7 tests unitaires (`tests/ambianceService.test.js`), aucune dépendance externe |

## Frontend : audit `AuthContext` vs `authStore`

**Constat de l'audit** : pas de duplication fonctionnelle entre les deux fichiers — `authStore.js` définit uniquement le `Context` et le hook `useAuth`, `AuthContext.jsx` définit uniquement le composant `AuthProvider`. Une tentative de fusion des deux fichiers a été faite puis **annulée** : `oxlint` a immédiatement signalé une violation de la règle `react-refresh/only-export-components` (un fichier ne doit exporter que des composants React, ou que des non-composants, jamais les deux, sous peine de casser le Fast Refresh en développement). La séparation existante n'est donc pas un défaut de nommage mais une contrainte technique correcte — conclusion de l'audit : **aucun changement nécessaire**.

## Frontend : hook `useAsync`

`MapView.jsx`, `LocationDetail.jsx` et `AccountPage.jsx` répétaient exactement le même pattern : état `loading`/`error`, fonction `load` en `useCallback`, `useEffect` au montage, gardes `if (loading) return <LoadingSpinner/>` / `if (error) return <ErrorMessage onRetry={load}/>`. Ce pattern a été extrait dans `client/src/hooks/useAsync.js` (27 lignes), qui retourne `{ data, loading, error, reload }`.

**Avant/après** (voir commit `7900455`) : les 3 composants perdent 162 lignes de boilerplate d'état dupliqué, remplacées par un hook de 27 lignes réutilisé 3 fois — net -12 lignes tout en éliminant la duplication.

---

# 3. Tests

Vitest a été ajouté (`npm install -D vitest`, script `npm test`). Quatre fichiers dans `tests/`, uniquement sur la logique métier pure — zéro dépendance à MongoDB ou à un serveur démarré :

| Fichier | Cas couverts |
|---|---|
| `tests/classify.test.js` | < 45 dB (calme), = 45 dB (limite → modéré), = 65 dB (limite → animé), `null`/`undefined` |
| `tests/validation.test.js` | `isNonEmptyString` (valide, vide, espaces, non-string) ; `parseTimestamp` (undefined, ISO valide, invalide, non-string) |
| `tests/trend.test.js` | pas de moyenne courante, baseline insuffisante (<3), seuil haut, seuil bas, dans la moyenne |
| `tests/ambianceService.test.js` | `buildCurrentAmbiance` (avec/sans mesures, avec tendance), `buildQuietHours` (mixte, vide), `buildHistorySlots` (avec agrégat, vide) |

**Résultat réel** (`npm test`) :

```
Test Files  4 passed (4)
     Tests  25 passed (25)
  Duration  ~200ms
```

---

# 4. Cache

Stratégie retenue : **TTL en mémoire des deux côtés + invalidation explicite sur écriture**. Un TTL seul (ex. 30s) aurait laissé l'interface visiblement obsolète juste après l'ajout d'une mesure ou d'une observation — trompeur pour une donnée présentée comme quasi temps réel.

| Côté | Route/clé | Fichier | TTL | Invalidation |
|---|---|---|---|---|
| Backend | `GET /ambiance/:location/current` | `routes/ambiance.js` via `utils/cache.js` | 30 s | `POST /measurements` et `POST /observations` invalident la clé du lieu concerné |
| Backend | `GET /locations` | `routes/locations.js` via `utils/cache.js` | 5 min | `POST /locations` invalide la clé |
| Frontend | `getCurrentAmbiance(location)` | `client/src/api/ambiance.js` via `api/client.js` | 30 s | `submitObservation` invalide le chemin du lieu concerné |
| Frontend | `getLocations()` | `client/src/api/locations.js` via `api/client.js` | 5 min | — (pas d'écriture de lieux exposée côté client) |

**Jamais caché** : tous les POST/PUT/DELETE (mesures, observations, devices, favoris, authentification) — lecture seule uniquement.

**Mesures avant/après** (réelles, prises pendant l'implémentation) :

- **Latence backend**, `GET /ambiance/bib-udem/current` (`curl -w "%{time_total}"`) : **0.100 s** (cache froid, requête Mongo) → **0.0012 s** (cache chaud) — environ **82× plus rapide**.
- **Invalidation vérifiée** : après un `POST /measurements` sur `bib-udem`, l'appel suivant à `/ambiance/bib-udem/current` reflète immédiatement `measurementCount: 1` (au lieu de rester à `0` jusqu'à expiration du TTL de 30 s) — confirmé par test manuel avec nettoyage des données ensuite.
- **Requêtes réseau frontend** : vérifié dans Chrome (onglet réseau) — en naviguant de la carte vers la fiche d'un lieu déjà chargé, **0 nouvelle requête** vers `/ambiance/:location/current` (la donnée vient du cache du module `api/client.js`), contre 1 requête par navigation sans cache.

---

# 5. Déploiement (Render)

`render.yaml` définit deux services :

| Service | Type | Racine | Build | Start |
|---|---|---|---|---|
| `ift3225-api` | Web (Node) | `.` | `npm install` | `npm start` |
| `ift3225-client` | Static site | `client/` | `npm install && npm run build` | sert `dist/` |

**Variables d'environnement** (non commitées, `sync: false`) :
- `ift3225-api` : `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (URL du client déployé, pour CORS — `index.js` l'utilise déjà via `process.env.CLIENT_URL`).
- `ift3225-client` : `VITE_API_URL` (URL de l'API déployée — Vite l'inline au build, donc doit être défini avant le premier déploiement).

**Checklist vérifiée** :
- **CORS** : déjà géré par `index.js` (`cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' })`), aucun changement de code nécessaire.
- **Routage SPA** : règle de réécriture `/* → /index.html` ajoutée dans `render.yaml`, indispensable pour que `react-router-dom` fonctionne au rechargement direct d'une URL comme `/lieux/bib-udem`.
- **MongoDB Atlas** : le plan gratuit de Render n'a pas d'IP sortante fixe → Network Access doit autoriser `0.0.0.0/0`.
- **HTTPS** : géré automatiquement par Render (certificats gérés) des deux côtés, aucune configuration requise.
- **`.env.example`** : présent et à jour des deux côtés (racine et `client/`), vérifié pendant l'implémentation.
- **`.gitignore`** : `.DS_Store` ajouté au `.gitignore` racine (il n'y était pas, contrairement à celui de `client/`).
- **`engines.node`** : ajouté dans `package.json` racine (`>=18.0.0`) pour fixer une version Node minimale reproductible.

---

# 6. Bilan et répartition du travail

## Répartition

| Tâche | Responsable |
|---|---|
| 1. Fonctionnalité (tendance) | Chaza Boukhira |
| 2. Maintenabilité (services/, audit auth, hook useAsync) | Chaza Boukhira |
| 3. Tests Vitest | Chaza Boukhira |
| 4. Cache (backend + frontend) | Chaza Boukhira |
| 5. Déploiement Render | Chaza Boukhira |
| 6. Documentation (ce rapport) | Chaza Boukhira |

*Note : la répartition détaillée du travail de Ruotian Tang sur cette phase (le cas échéant) est à compléter par l'équipe avant la remise finale — cette section reflète l'implémentation technique réalisée dans cette session.*

## Mesures avant/après consolidées

| Indicateur | Avant | Après |
|---|---|---|
| Logique métier testable sans DB | 0 fonction | 4 modules purs (`classify`, `validation`, `trend`, `ambianceService`), 25 tests |
| `routes/ambiance.js` | 155 lignes (DB + logique mélangées) | 104 lignes (DB uniquement) + 65 lignes pures extraites |
| Boilerplate état async dupliqué (frontend) | 3× ~55 lignes par composant | 1 hook de 27 lignes, réutilisé 3× |
| Latence `GET /ambiance/:location/current` (cache chaud) | 0.100 s | 0.0012 s |
| Endpoints avec cache TTL + invalidation | 0 | 2 côté serveur, 2 côté client |
| Services Render configurés | 0 | 2 (`render.yaml`) |
