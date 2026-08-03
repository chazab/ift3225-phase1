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

`utils/trend.js` expose une fonction pure `computeTrend(currentAvg, baselineAvg, baselineCount)`, avec deux seuils dont le choix est justifié ci-dessous plutôt que posé arbitrairement.

**Seuil de signal `DELTA_THRESHOLD_DB = 3`** : `|delta| < 3 dB` → *dans la moyenne* ; `delta ≥ 3 dB` → *plus animé que d'habitude* ; `delta ≤ -3 dB` → *plus calme que d'habitude*. Le décibel est une échelle logarithmique : une variation de 3 dB correspond approximativement à un doublement de l'intensité sonore, un repère courant en acoustique pour une différence perceptible à l'oreille (par opposition à une variation de mesure ou un bruit statistique). Ce seuil est délibérément fin par rapport aux bandes de 20-25 dB de la classification `calme`/`modéré`/`animé` (`utils/classify.js`) : la tendance doit pouvoir signaler « plus bruyant que d'habitude » à l'intérieur d'une même classification, sans attendre qu'un changement de bande ait lieu.

**Garde-fou `MIN_BASELINE_COUNT = 3`** : sous ce seuil, `trend: null` plutôt qu'un badge basé sur la baseline. Avec 1 ou 2 mesures historiques, la « moyenne habituelle » n'est en réalité qu'un ou deux points isolés — potentiellement un pic ponctuel (groupe bruyant de passage) plutôt qu'un vrai profil récurrent du lieu. À partir de 3 mesures, idéalement prises à des jours différents, un point aberrant pèse moins sur la moyenne. Le seuil est volontairement bas (et non, par exemple, 10) car le projet est encore en phase de collecte : un seuil plus élevé empêcherait toute tendance de s'afficher avant plusieurs semaines. Ce même principe « pas de donnée suffisante → `null` plutôt qu'un chiffre trompeur » est déjà celui de `classify(null) → null`.

Côté serveur (`routes/ambiance.js`), la baseline est calculée par une agrégation MongoDB filtrée sur le même `$hour` que l'instant courant (en UTC, pour rester cohérent avec l'opérateur `$hour` de Mongo qui n'utilise pas la timezone locale du serveur), sur les 30 derniers jours, en excluant la fenêtre de fraîcheur courante (120 min) pour ne pas biaiser la baseline avec les données qu'on est justement en train de comparer.

Côté client, aucun nouvel appel réseau : `trend` arrive dans la réponse déjà consommée par `MapView` (popup) et `LocationDetail` (`ClassificationBadge`).

**Validé en conditions réelles**, avec des données de test insérées directement en base puis supprimées après vérification (script Node ponctuel, hors code livré) : 4 mesures calmes (38 dB) insérées à la même heure UTC sur 4 jours distincts pour simuler une baseline, puis 1 mesure bruyante (70 dB) dans la fenêtre de fraîcheur courante → réponse `{ "label": "plus animé que d'habitude", "deltaDb": 32 }`.

**Limite connue, assumée** : le jeu de données réel actuel du projet (~24-25 mesures par lieu, collectées sur une seule session d'environ 24h plutôt que sur plusieurs jours distincts) ne fournit pas 3 mesures historiques à un même créneau horaire sur des jours différents. En pratique, `GET /ambiance/:location/current` renverra donc `trend: null` sur les données actuellement en base — ce n'est pas un bug mais le garde-fou qui fonctionne comme prévu. Le champ redeviendra visible naturellement à mesure que la collecte s'étale sur plusieurs jours ; en attendant, la fonctionnalité est couverte par les tests unitaires (section 3) et a été validée manuellement comme décrit ci-dessus.

---

# 2. Maintenabilité

## Backend : couche `services/`

`utils/classify.js` et `utils/validation.js` étaient déjà des fonctions pures isolées — l'audit n'a rien trouvé à y changer. Le problème réel était dans `routes/ambiance.js` : les trois handlers mélangeaient requêtes Mongoose et logique de classification/mise en forme dans le même bloc, ce qui les rendait impossibles à tester sans base de données.

**Avant/après** (mesuré avec `wc -l`, commit `61f3340` avant vs commit `9c53437` juste après l'extraction) :

| | Avant | Après extraction |
|---|---|---|
| `routes/ambiance.js` | 155 lignes (DB + logique métier mélangées) | 104 lignes (DB + dispatch uniquement) |
| `services/ambianceService.js` | — | 65 lignes, 100% pur, testable sans DB |
| Couverture de tests de la logique de classification/formatage | 0% (nécessitait un serveur + MongoDB) | 7 tests unitaires (`tests/ambianceService.test.js`), aucune dépendance externe |

*Ces deux fichiers ont ensuite grossi légèrement avec l'ajout légitime de logique (tâche 1 : requête de baseline pour la tendance ; tâche 4 : vérification du cache) — au moment de la remise, `routes/ambiance.js` fait 131 lignes et `services/ambianceService.js` 68 lignes. Le gain de maintenabilité mesuré ici (l'extraction elle-même) reste intact ; ces ajouts postérieurs sont documentés dans leurs sections respectives.*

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

**Résultat réel** (`npm test`, exécuté localement, aucune connexion réseau ni MongoDB requise) :

```
Test Files  4 passed (4)
     Tests  25 passed (25)
  Duration  ~200ms
```

Durée mesurée sur plusieurs exécutions locales successives : entre 190 ms et 220 ms — la variation vient du démarrage de Vitest lui-même (transform/import), pas des tests (qui s'exécutent en ~15 ms). Aucun test n'a besoin d'un serveur démarré ni d'accès réseau, ce qui explique la rapidité et la stabilité du résultat.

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

**Mesures avant/après** (réelles, prises pendant l'implémentation, sur l'environnement de développement local avec le serveur API tournant en local et MongoDB sur Atlas — donc avec un aller-retour réseau réel vers le cluster) :

- **Latence backend**, `GET /ambiance/bib-udem/current` (`curl -s -o /dev/null -w "%{time_total}"`, mesure ponctuelle, non moyennée sur plusieurs runs) : **0.100 s** au premier appel (cache froid, la requête traverse Express → Mongoose → Atlas, d'où le coût dominé par la latence réseau vers le cluster distant plutôt que par le calcul) → **0.0012 s** au second appel dans la même fenêtre de 30 s (cache chaud, réponse servie depuis la `Map` en mémoire sans toucher Mongo) — environ **82× plus rapide**.
- **Invalidation vérifiée** : après un `POST /measurements` sur `bib-udem` (donc pendant que le cache de 30 s pour ce lieu était encore valide), l'appel suivant à `/ambiance/bib-udem/current` reflète immédiatement `measurementCount: 1` au lieu de rester à `0` jusqu'à l'expiration naturelle du TTL — confirmé par un test manuel (mesure insérée via curl authentifié, vérifiée, puis supprimée de la base pour ne pas polluer les données réelles).
- **Requêtes réseau frontend** : vérifié dans Chrome DevTools (onglet réseau), sur ce dépôt une fois le cache implémenté — en naviguant de la carte vers la fiche d'un lieu déjà affiché sur la carte, dans la même session et sous 30 s, **0 nouvelle requête HTTP** n'est émise vers `/ambiance/:location/current` (la donnée vient du cache du module `api/client.js`). Avant l'ajout du cache, `getCurrentAmbiance()` déclenchait systématiquement un appel réseau à chaque composant qui l'invoque (aucune mise en cache n'existait dans le code précédent) : cette navigation aurait donc généré une requête additionnelle avec l'ancien code.

---

# 5. Déploiement (Render)

`render.yaml` définit deux services :

| Service | Type / runtime | Racine | Build | Start |
|---|---|---|---|---|
| `ift3225-api` | `web` / `node` | `.` | `npm install` | `npm start` |
| `ift3225-client` | `web` / `static` | `client/` | `npm install && npm run build` | sert `dist/` (pas de `startCommand`) |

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

**Adresses déployées**
- API : https://ift3225-api-ubdw.onrender.com
- Client : https://ift3225-client-ubdw.onrender.com

**Validation post-déploiement** (`curl`, depuis l'extérieur de Render) :
- `GET /locations` → `200`, 3 lieux retournés (0.36 s, cold start Render inclus).
- `GET /ambiance/bib-udem/current` → `200`, forme JSON correcte (`trend: null`, cohérent avec la limite documentée en section 1 : pas encore assez d'historique multi-jours).
- CORS : `Access-Control-Allow-Origin` reflète exactement `https://ift3225-client-ubdw.onrender.com` sur le preflight et la requête réelle, et ne s'ouvre pas à une origine arbitraire (testé avec une origine bidon, toujours restreint à l'URL du client) — confirme que `CLIENT_URL` est bien configuré côté API.
- **Restant à valider manuellement** (impossible depuis un terminal) : recharger directement `https://ift3225-client-ubdw.onrender.com/lieux/bib-udem` dans le navigateur (pas de clic depuis la carte) doit afficher la page sans 404 — c'est le test de la règle de réécriture SPA (`routes` dans `render.yaml`).

---

# 6. Bilan et répartition du travail

## Répartition

| Tâche | Responsable |
|---|---|
| 1. Fonctionnalité additionnelle (tendance vs moyenne habituelle) | Chaza Boukhira |
| 2. Maintenabilité — backend (extraction de `services/ambianceService.js`) et frontend (audit `AuthContext`/`authStore`, hook `useAsync`) | Chaza Boukhira |
| 3. Tests unitaires Vitest | Chaza Boukhira |
| 4. Stratégie de cache — implémentation backend et frontend (TTL + invalidation) | Chaza Boukhira |
| 5a. Préparation de la configuration de déploiement (`render.yaml`) | Chaza Boukhira |
| 5b. Déploiement sur Render — configuration des deux services à partir de `render.yaml`, variables d'environnement, vérification de l'accès réseau MongoDB Atlas | Ruotian Tang |
| 5c. Vérification post-déploiement — routes API et parcours utilisateur sur l'application en ligne (rechargement direct sur les routes internes, favoris, soumission d'observation) | Ruotian Tang |
| 6. Rédaction du rapport (sections 1 à 4 et 6) | Chaza Boukhira |

Cette répartition poursuit la logique établie en phase 2 : infrastructure/données et implémentation technique côté Chaza, mise en production et validation de l'expérience utilisateur finale côté Ruotian.

## Mesures avant/après consolidées

| Indicateur | Avant | Après |
|---|---|---|
| Logique métier testable sans DB | 0 fonction | 4 modules purs (`classify`, `validation`, `trend`, `ambianceService`), 25 tests |
| `routes/ambiance.js` + `services/ambianceService.js` | 155 lignes mélangées dans un seul fichier | 131 + 68 lignes séparées (DB vs logique pure), dont 65-68 entièrement testables sans DB |
| Boilerplate état async dupliqué (frontend) | 3× ~55 lignes par composant | 1 hook de 27 lignes, réutilisé 3× |
| Latence `GET /ambiance/:location/current` (cache froid vs chaud) | 0.100 s | 0.0012 s |
| Endpoints avec cache TTL + invalidation | 0 | 2 côté serveur, 2 côté client |
| Services Render configurés | 0 | 2 (`render.yaml`) |
