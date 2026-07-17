# Client React - Ambiance UdeM

Application cliente de la phase 2. Elle consomme l'API Express/MongoDB de la
phase 1 et affiche les lieux, leur ambiance courante, l'historique sonore, les
creneaux calmes et les actions protegees par authentification.

## Prerequis

- L'API doit etre lancee a la racine du projet.
- Le fichier `client/.env` doit definir `VITE_API_URL`, par exemple :

```sh
VITE_API_URL=http://localhost:3000
```

## Installation et lancement

```sh
cd client
npm install
npm run dev
```

Le client est ensuite disponible sur `http://localhost:5173`.

## Verifications techniques

```sh
npm run build
npm run lint
```

`npm run build` verifie que l'application React compile pour la production.
`npm run lint` verifie les problemes React courants.

## Tests manuels phase 2

1. Carte publique : ouvrir `/`, verifier que les trois lieux sont visibles et
   que chaque marqueur porte une couleur selon la classification retournee par
   l'API. Un lieu sans mesure recente doit rester gris.
2. Portrait d'un lieu : cliquer sur un marqueur, puis verifier le badge
   d'ambiance, le graphe d'historique et les creneaux calmes.
3. Authentification : aller sur `/connexion`, creer un compte ou se connecter,
   puis verifier que le courriel apparait dans la barre de navigation.
4. Observation protegee : depuis une page lieu ou `/compte`, soumettre une
   observation. Elle doit apparaitre dans les observations recentes et dans
   "Mes observations".
5. Espace compte : verifier le recapitulatif, "Mes lieux", les favoris et la
   deconnexion.

