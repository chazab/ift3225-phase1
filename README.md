# Équipe
| Nom | Matricule |
|-----|-----------|
| Chaza Boukhira | 20276819 |
| Ruotian Tang | 20090404 |

---

# IFT3225 — Phases 1 & 2 : Ambiance UdeM

## Description

Système de collecte et de visualisation de données d'ambiance sonore pour les lieux de la **bibliothèque UdeM**.  
Pipeline complet : **Phyphox → bridge.js → API Express/MongoDB → client React**.

- Les capteurs (téléphones avec Phyphox) envoient des mesures audio en dB via `bridge.js`
- L'API REST classe chaque lieu (`calme` / `modéré` / `animé`) côté serveur
- Le client React affiche une carte interactive, les portraits de lieux, et gère l'authentification JWT

---

## Prérequis

- Node.js 18+
- Compte MongoDB Atlas (cluster M0 gratuit suffisant)
- Application [Phyphox](https://phyphox.org/) sur téléphone — expérience **"Acoustics"**

---

## Installation

### API (Phase 1 — dossier racine)

```sh
# 1. Cloner le dépôt
git clone https://github.com/chazab/ift3225-phase1.git
cd ift3225-phase1

# 2. Installer les dépendances
npm install

# 3. Configurer l'environnement
cp .env.example .env
# → éditer .env avec les vraies valeurs

# 4. Peupler la base (3 lieux géolocalisés, 60 mesures, 5 observations)
npm run seed

# 5. Lancer le serveur
npm start
# → http://localhost:3000
```

### Client React (Phase 2 — dossier /client)

```sh
cd client

# 1. Installer les dépendances
npm install

# 2. Configurer l'URL de l'API
cp .env.example .env
# → vérifier que VITE_API_URL pointe sur le serveur

# 3. Lancer le client
npm run dev
# → http://localhost:5173
```

---

## Variables d'environnement

### API (`/.env`)

| Variable | Obligatoire | Description |
|---|---|---|
| `MONGODB_URI` | Oui | URI de connexion MongoDB Atlas |
| `JWT_SECRET` | Oui | Clé secrète JWT (chaîne longue et aléatoire) |
| `PORT` | Non | Port du serveur (défaut : 3000) |
| `CLIENT_URL` | Non | URL du client React pour CORS (défaut : `http://localhost:5173`) |
| `PHYPHOX_URL` | Pour bridge | URL HTTP du téléphone Phyphox |
| `API_KEY` | Pour bridge | Clé API utilisée par le bridge |
| `LOCATION` | Non | Identifiant du lieu pour bridge (défaut : `bib-udem`) |

### Client (`/client/.env`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | URL de l'API (défaut : `http://localhost:3000`) |

---

## Endpoints de l'API

### Publics

| Méthode | Endpoint | Description |
|---|---|---|
| `GET` | `/locations` | Liste tous les lieux avec coordonnées |
| `GET` | `/locations/:name` | Détail d'un lieu |
| `POST` | `/locations` | Créer un lieu (name, displayName, latitude, longitude) |
| `GET` | `/devices` | Liste les devices |
| `POST` | `/devices` | Créer un device |
| `GET` | `/observations` | Liste les observations (`?location=bib-udem`) |
| `GET` | `/ambiance/:location/current` | Ambiance actuelle avec classification et échelles |
| `GET` | `/ambiance/:location/quiet-hours` | Créneaux calmes par heure (24h) |
| `GET` | `/ambiance/:location/history` | Historique par slots de 30 min (`?last=3h`) |

### Auth device (`x-api-key`)

| Méthode | Endpoint | Description |
|---|---|---|
| `POST` | `/measurements` | Enregistrer une mesure audio |

### Auth JWT (`Authorization: Bearer <token>`)

| Méthode | Endpoint | Description |
|---|---|---|
| `POST` | `/users/register` | Inscription (retourne un JWT) |
| `POST` | `/users/login` | Connexion (retourne un JWT) |
| `GET` | `/users/me` | Profil de l'utilisateur connecté |
| `GET` | `/users/me/observations` | Mes observations |
| `GET` | `/users/me/favorites` | Mes lieux favoris |
| `POST` | `/users/me/favorites/:location` | Ajouter un favori |
| `DELETE` | `/users/me/favorites/:location` | Retirer un favori |
| `POST` | `/observations` | Soumettre une observation (liée à l'auteur) |

---

## Tester les actions protégées

### 1. Inscription

```sh
curl -s -X POST http://localhost:3000/users/register \
  -H "Content-Type: application/json" \
  -d '{"email": "test@exemple.com", "password": "motdepasse123"}' | jq
# → { "token": "...", "user": { "id": "...", "email": "..." } }
```

### 2. Connexion

```sh
TOKEN=$(curl -s -X POST http://localhost:3000/users/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@exemple.com", "password": "motdepasse123"}' | jq -r '.token')
```

### 3. Soumettre une observation (JWT requis)

```sh
curl -s -X POST http://localhost:3000/observations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "location": "bib-udem",
    "proximity": "proche",
    "vibe": "calme",
    "notes": "Très silencieux ce matin"
  }' | jq
```

### 4. Mes observations

```sh
curl -s http://localhost:3000/users/me/observations \
  -H "Authorization: Bearer $TOKEN" | jq
```

### 5. Ambiance avec classification

```sh
curl -s http://localhost:3000/ambiance/bib-udem/current | jq
# → { "classification": "calme", "scale": { "label": "calme", "range": "< 45 dB", ... }, "isFresh": true, ... }
```

### 6. Measurements (auth device)

```sh
curl -s -X POST http://localhost:3000/measurements \
  -H "x-api-key: seed-api-key-001" \
  -H "Content-Type: application/json" \
  -d '{"value": 52.3, "location": "bib-udem", "timestamp": "2026-07-14T10:00:00Z"}' | jq
```

---

## Classification de l'ambiance

| Classification | Seuil | Description |
|---|---|---|
| `calme` | < 45 dB | Silence et murmures, idéal pour la concentration |
| `modéré` | 45–65 dB | Conversations normales, ambiance de bureau |
| `animé` | ≥ 65 dB | Ambiance bruyante, conversations actives |

La carte affiche un **marqueur gris** si aucune mesure n'a été reçue dans les **120 dernières minutes**.

---

## Lancer le bridge Phyphox

```sh
# Configurer PHYPHOX_URL, API_KEY et LOCATION dans .env, puis :
npm run bridge
```

---

## Tests

```sh
npm test
```

Lance la suite Vitest sur la logique métier pure (`utils/classify.js`, `utils/validation.js`, `utils/trend.js`, `services/ambianceService.js`) — aucune dépendance à MongoDB ni au serveur.

---

## Déploiement (Render)

Le dépôt inclut un `render.yaml` (Blueprint) qui déploie deux services :

| Service | Type / runtime | Racine | Build | Start |
|---|---|---|---|---|
| `ift3225-api` | `web` / `node` | `.` | `npm install` | `npm start` |
| `ift3225-client` | `web` / `static` | `client/` | `npm install && npm run build` | — (sert `dist/`) |

1. Sur [render.com](https://render.com), New → Blueprint, sélectionner ce dépôt.
2. Renseigner les variables d'environnement demandées (non commitées, `sync: false` dans `render.yaml`) :
   - `ift3225-api` : `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (l'URL du service `ift3225-client` une fois connu).
   - `ift3225-client` : `VITE_API_URL` (l'URL du service `ift3225-api`) — doit être défini **avant** le premier build, Vite l'inline au build.
3. MongoDB Atlas : Network Access doit autoriser `0.0.0.0/0` (Render n'a pas d'IP sortante fixe sur le plan gratuit).
4. HTTPS est géré automatiquement par Render des deux côtés.

Le site statique inclut une règle de réécriture (`/* → /index.html`) indispensable pour que les routes `react-router-dom` (`/lieux/:name`, `/compte`, `/connexion`) fonctionnent au rechargement direct.

### Adresses déployées

- **Client** : https://ift3225-client-ubdw.onrender.com
- **API** : https://ift3225-api-ubdw.onrender.com

---

## Structure du projet

```
ift3225-phase1/
├── index.js              # Serveur Express + CORS + routes
├── bridge.js             # Polling Phyphox → POST /measurements
├── seed.js               # 3 lieux, 60 mesures, 5 observations
├── render.yaml           # Déploiement Render (API + client)
├── .env.example          # Modèle de configuration
│
├── models/
│   ├── User.js           # email, passwordHash, favorites
│   ├── Location.js       # name, displayName, latitude, longitude
│   ├── Device.js         # name, location, apiKey
│   ├── Measurement.js    # value (dB), location, timestamp
│   └── Observation.js    # location, proximity, vibe, notes, author
│
├── routes/
│   ├── users.js          # register, login, me, favorites
│   ├── locations.js      # CRUD lieux géolocalisés (cache 5 min)
│   ├── devices.js        # CRUD devices
│   ├── measurements.js   # POST (auth device)
│   ├── observations.js   # GET + POST (auth JWT)
│   └── ambiance.js       # current (+ tendance), quiet-hours, history (cache 30s)
│
├── services/
│   └── ambianceService.js # Mise en forme JSON pure, extraite des routes ambiance
│
├── middlewares/
│   ├── auth.js           # Auth device (x-api-key)
│   └── jwtAuth.js        # Auth utilisateur (Bearer JWT)
│
├── utils/
│   ├── classify.js       # Classification calme/modéré/animé + échelles
│   ├── validation.js     # Helpers de validation
│   ├── trend.js          # Tendance vs moyenne habituelle
│   └── cache.js          # Cache mémoire TTL + invalidation
│
├── tests/                # Tests Vitest (npm test) — fonctions pures uniquement
│
└── client/               # Client React (Phase 2 & 3)
    ├── src/
    │   ├── api/          # Couche API isolée (cache TTL sur locations/ambiance)
    │   ├── contexts/     # AuthContext + authStore (JWT)
    │   ├── hooks/        # useAsync (loading/error/reload partagé)
    │   └── components/
    │       ├── Map/      # Carte react-leaflet avec marqueurs colorés
    │       ├── Location/ # Vue détaillée, badge (+ tendance), graphe, créneaux
    │       ├── Auth/     # Inscription / connexion
    │       ├── Account/  # Espace compte, favoris, contributions
    │       ├── Observation/ # Formulaire de soumission
    │       └── UI/       # Spinner, erreur, vide, navbar
    └── .env.example      # VITE_API_URL
```
