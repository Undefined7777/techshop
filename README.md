# TechShop — E-commerce fullstack (React · Node.js · MongoDB · Stripe)

Boutique en ligne de matériel informatique : catalogue filtrable, panier persistant, paiement Stripe
(Payment Element + webhook), confirmation de commande, comptes utilisateurs JWT et historique des commandes.

| Couche      | Technologies                                                                  |
| ----------- | ----------------------------------------------------------------------------- |
| Frontend    | React 18, TypeScript, Vite, React Router 6, Axios, Stripe Elements            |
| Backend     | Node.js 20, Express 4, Mongoose 8, Stripe SDK, Zod, JWT, Helmet               |
| Données     | MongoDB Atlas (MongoDB 7 en local / Docker)                                   |
| Tests       | Jest, Supertest, mongodb-memory-server, Testing Library                       |
| DevOps      | Docker, docker-compose, GitHub Actions, Railway (API), Netlify (web)          |

---

## 1. Architecture

```
.
├── backend/                  API REST Express
│   ├── src/
│   │   ├── config/           env.js (lecture/validation des variables), db.js
│   │   ├── models/           Product, Cart, Order, User (Mongoose)
│   │   ├── validators/       schémas Zod des requêtes
│   │   ├── middleware/       auth (JWT), validate, errorHandler
│   │   ├── services/         stripeService, cartService, orderService (logique métier)
│   │   ├── controllers/      un contrôleur par ressource
│   │   ├── routes/           déclaration des routes
│   │   ├── seed/             catalogue de démo + compte admin
│   │   ├── app.js            construction de l'app (testable sans écouter de port)
│   │   └── server.js         connexion DB + démarrage HTTP
│   └── tests/                tests d'intégration (Supertest) et unitaires
├── frontend/                 SPA React + TypeScript
│   └── src/
│       ├── config/env.ts     seule lecture de import.meta.env
│       ├── services/         client Axios + un service par ressource
│       ├── context/          AuthContext, CartContext
│       ├── components/       ProductCard, PaymentForm, QuantityStepper…
│       ├── pages/            Catalogue, Détail, Panier, Paiement, Confirmation, Auth, Commandes
│       └── __tests__/        tests de composants et de services
├── .github/workflows/ci.yml  pipeline CI/CD
├── docker-compose.yml        stack locale complète
└── render.yaml               blueprint de déploiement de l'API
```

### Flux de paiement

```
 Navigateur                  API Express                      Stripe
     │  POST /checkout/payment-intent                            │
     │ ─────────────────────────▶ relit le panier + prix en base │
     │                            crée Order { status: pending } │
     │                            ─── paymentIntents.create ───▶ │
     │ ◀──── clientSecret, orderId ◀──────────────────────────── │
     │                                                           │
     │  stripe.confirmPayment (carte saisie dans l'iframe Stripe) │
     │ ─────────────────────────────────────────────────────────▶│
     │                                                           │
     │                            ◀── webhook payment_intent.succeeded (signé)
     │                            Order → paid, stock −=, panier vidé
     │  GET /orders/:id (polling) │                              │
     │ ─────────────────────────▶ │ (si encore pending : relit le PaymentIntent)
     │ ◀──── { status: "paid" }   │                              │
```

### Endpoints

| Méthode | Route                              | Accès           | Description                                       |
| ------- | ---------------------------------- | --------------- | ------------------------------------------------- |
| GET     | `/api/health`                      | public          | État de l'API, de la DB et de Stripe              |
| GET     | `/api/products`                    | public          | Liste paginée (`category`, `search`, `minPrice`, `maxPrice`, `inStock`, `sort`, `page`, `limit`) |
| GET     | `/api/products/categories`         | public          | Catégories et nombre de produits                  |
| GET     | `/api/products/:id`                | public          | Détail d'un produit                               |
| POST · PATCH · DELETE | `/api/products[/:id]`  | admin           | Gestion du catalogue (suppression logique)        |
| GET     | `/api/cart`                        | invité / compte | Panier courant                                    |
| POST    | `/api/cart/items`                  | invité / compte | Ajouter `{ productId, quantity }`                 |
| PATCH   | `/api/cart/items/:productId`       | invité / compte | Modifier la quantité (`0` = suppression)          |
| DELETE  | `/api/cart/items/:productId`       | invité / compte | Retirer un article                                |
| DELETE  | `/api/cart`                        | invité / compte | Vider le panier                                   |
| POST    | `/api/checkout/payment-intent`     | invité / compte | Créer la commande `pending` + le PaymentIntent    |
| POST    | `/api/webhooks/stripe`             | Stripe (signé)  | `succeeded` / `payment_failed` / `canceled`       |
| GET     | `/api/orders/:id`                  | propriétaire    | Détail d'une commande (voir règles d'accès)       |
| GET     | `/api/orders/mine`                 | compte          | Historique de l'utilisateur                       |
| GET     | `/api/orders`                      | admin           | Toutes les commandes                              |
| POST    | `/api/auth/register` · `/login`    | public          | Retourne `{ token, user }`                        |
| GET     | `/api/auth/me`                     | compte          | Utilisateur courant                               |

Les erreurs ont toujours la forme `{ "error": { "message": "...", "details": {...} } }`.

---

## 2. Choix techniques

**Dinar tunisien, montants en millimes (entiers).** La boutique vend en TND (`CURRENCY=tnd`). Le dinar a
3 décimales : tous les prix sont stockés et échangés en millimes (1 DT = 1000), donc sans erreur d'arrondi
flottant, et c'est directement le format attendu par Stripe. Pour les devises à 3 décimales, Stripe exige
que le dernier chiffre soit 0 : les prix sont donc validés par pas de 10 millimes, et un paiement doit
atteindre 2 DT au minimum (`utils/currency.js`). La conversion n'a lieu qu'à l'affichage (`formatPrice` :
`4599000` donne « 4 599 DT »). La règle s'adapte à la devise configurée : avec `CURRENCY=eur`, tout bascule
en centimes.

**Affiché en DT, débité en EUR.** Stripe n'opère pas en Tunisie, et un compte Stripe refuse le TND
(`Invalid currency: tnd`). Les prix restent donc affichés, stockés et commandés en dinars. Seul le paiement
est converti au moment du checkout, vers `CHARGE_CURRENCY` (par défaut `eur`) au taux fixe
`CHARGE_EXCHANGE_RATE` (par défaut 3,40 DT pour 1 €). Le bouton affiche les deux montants, par exemple
« Payer 1 728 DT (≈ 508,24 €) ». La commande conserve `totalAmount` en TND, ainsi que `chargeAmount`,
`chargeCurrency` et `exchangeRate`, ce qui garde la traçabilité. Si Stripe refuse une requête, l'API répond
502 avec un message lisible au lieu d'une erreur 500 opaque.

**Le serveur calcule le montant.** Le client n'envoie jamais de prix : à la création du PaymentIntent,
l'API relit le panier et les prix en base et vérifie le stock. Un montant envoyé par le client est ignoré
(c'est testé).

**Panier persisté en base, identifié par un jeton opaque.** Un panier invité est désigné par un UUID
aléatoire (`X-Cart-Token`, stocké dans le `localStorage`), pas par son `_id` MongoDB, qui est partiellement
prévisible. Un index TTL supprime les paniers inactifs après `CART_TTL_DAYS` jours. À la connexion, le panier
invité est fusionné dans celui du compte. Avantages par rapport à une session : pas de cookie cross-domain
entre Netlify et Railway, et le panier survit au redémarrage du serveur.

**Le serveur est la seule source de vérité du panier.** Chaque mutation renvoie le panier complet (lignes,
totaux) que le `CartContext` remplace tel quel. Aucun total n'est recalculé côté client, il ne peut donc
pas diverger du backend. React Context suffit ici : l'état est petit et ne change que par des actions réseau.

**Commandes figées.** Une commande copie le nom et le prix unitaire de chaque article : l'historique reste
juste si le catalogue change. Les produits sont supprimés logiquement (`isActive: false`).

**Webhook idempotent.** Stripe peut livrer un même événement plusieurs fois. Le passage `pending → paid`
se fait par un `findOneAndUpdate` conditionnel : seule la première transition décrémente le stock
(protégé en plus par le drapeau `stockDecremented`) et vide le panier. Le stock ne descend jamais sous zéro
(pipeline `$max`).

**Filet de sécurité si le webhook tarde.** `GET /orders/:id` interroge Stripe quand une commande est encore
`pending`. La page de confirmation interroge l'API toutes les 2 s (10 tentatives au maximum). Le parcours
fonctionne donc même si le webhook n'est pas encore arrivé, ou n'est pas configuré en local.

**Réutilisation du PaymentIntent.** Revenir sur la page de paiement met à jour la commande `pending` et son
PaymentIntent au lieu de créer des doublons.

**Accès aux commandes.** Une commande liée à un compte n'est visible que par son propriétaire (ou un admin).
Une commande invité exige le jeton du panier d'origine ou l'identifiant du PaymentIntent, que Stripe ajoute à
l'URL de retour. Dans tous les autres cas l'API répond 404, pour ne pas révéler qu'elle existe.

**Sécurité.** Helmet, CORS limité aux origines `CLIENT_URL`, validation Zod de toutes les entrées, mots de
passe hachés (bcrypt), limitation du débit sur `/auth`, corps JSON limités à 100 ko, signature des webhooks
vérifiée sur le corps brut (`express.raw` monté avant `express.json`), recherche protégée contre l'injection
de regex, message générique sur les erreurs de connexion, en production aucun détail sur les erreurs 500.
La configuration refuse de démarrer en production si une variable critique manque.

**Façade Stripe.** Tout le code passe par `services/stripeService.js`. Les tests mockent cette couche, ou le
SDK lui-même dans les tests unitaires. Les tests du webhook utilisent la vraie vérification de signature
(`generateTestHeaderString`), sans réseau.

---

## 3. Installation locale

Prérequis : Node.js ≥ 20, npm ≥ 10, un cluster MongoDB Atlas (ou MongoDB local / Docker), un compte Stripe
en mode test, et la [Stripe CLI](https://docs.stripe.com/stripe-cli) pour les webhooks.

```bash
git clone <url-du-depot> techshop && cd techshop
npm install                                  # installe les deux workspaces

cp backend/.env.example backend/.env         # MONGODB_URI, STRIPE_SECRET_KEY, JWT_SECRET…
cp frontend/.env.example frontend/.env       # VITE_STRIPE_PUBLISHABLE_KEY

npm run seed                                 # 16 produits + admin@techshop.local / Admin12345!
npm run dev                                  # API :5000 + web :5173 en parallèle
```

En développement, Vite relaie `/api` vers `http://localhost:5000` : aucune configuration CORS n'est
nécessaire.

### Variables d'environnement

| Fichier         | Variable                     | Description                                             |
| --------------- | ---------------------------- | ------------------------------------------------------- |
| `backend/.env`  | `MONGODB_URI`                | Chaîne de connexion Atlas                               |
|                 | `STRIPE_SECRET_KEY`          | `sk_test_…`                                             |
|                 | `STRIPE_WEBHOOK_SECRET`      | `whsec_…` (Stripe CLI en local, dashboard en production) |
|                 | `JWT_SECRET`                 | Longue chaîne aléatoire                                 |
|                 | `CLIENT_URL`                 | Origines autorisées par CORS, séparées par des virgules  |
|                 | `PORT`, `CURRENCY`, `JWT_EXPIRES_IN`, `CART_TTL_DAYS` | Valeurs par défaut : `5000`, `tnd`, `7d`, `7` |
| `frontend/.env` | `VITE_API_URL`               | `/api` en local, URL complète de l'API en production     |
|                 | `VITE_CURRENCY`              | Devise d'affichage, `tnd` par défaut (identique à `CURRENCY`) |
|                 | `VITE_STRIPE_PUBLISHABLE_KEY`| `pk_test_…` (jamais la clé secrète)                      |

### Tester les webhooks Stripe en local

```bash
stripe login
npm run stripe:listen        # = stripe listen --forward-to localhost:5000/api/webhooks/stripe
# Copier le "whsec_…" affiché dans STRIPE_WEBHOOK_SECRET, puis redémarrer l'API.
```

Cartes de test : `4242 4242 4242 4242` (succès), `4000 0025 0000 3155` (3-D Secure),
`4000 0000 0000 9995` (refus, fonds insuffisants). Date future, CVC quelconque.

Vous pouvez aussi déclencher un événement à la main : `stripe trigger payment_intent.succeeded`. Il n'est
rattaché à aucune commande, et l'API l'acquitte simplement.

---

## 4. Tests

```bash
npm test                     # backend puis frontend
npm run test:backend         # 70 tests : Jest + Supertest + MongoDB en mémoire
npm run test:frontend        # 44 tests : Jest + Testing Library (jsdom)
npm run test:coverage -w backend
```

**Backend.** Chaque fichier de test démarre sa propre base MongoDB en mémoire, vidée après chaque test.
Stripe est mocké, sauf la signature des webhooks qui est réellement vérifiée.

| Fichier                 | Couverture                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------ |
| `products.test.js`      | pagination, filtres, tri, recherche, 404/400, droits admin, validation des prix      |
| `cart.test.js`          | création par jeton, cumul des quantités, stock, suppression, isolation, fusion à la connexion |
| `checkout.test.js`      | montant calculé côté serveur, liaison au compte, réutilisation, stock, échec Stripe  |
| `webhook.test.js`       | signature, paid/failed/canceled, idempotence, stock jamais négatif                   |
| `orders.test.js`        | règles d'accès, synchronisation avec Stripe, Stripe indisponible, routes `mine` et admin |
| `auth.test.js`          | inscription, hachage, connexion, JWT invalide, health check, 404, JSON mal formé     |
| `stripeService.test.js` | SDK mocké : paramètres, montants invalides, vérification de signature                |
| `currency.test.js`      | décimales par devise, pas de 10 millimes (TND), minimum de paiement Stripe           |

**Frontend.** `import.meta.env` est remplacé par un module de test (`moduleNameMapper`), et Stripe
Elements par des doublures.

| Fichier                     | Couverture                                                                |
| --------------------------- | ------------------------------------------------------------------------- |
| `ProductCard.test.tsx`      | rendu, prix formaté, rupture, stock faible, clic sur « Ajouter »           |
| `ProductsPage.test.tsx`     | chargement, liste, catégories, ajout au panier, recherche, état vide, erreur et nouvel essai |
| `CartPage.test.tsx`         | panier vide, totaux, stepper, limite de stock, suppression, blocage du paiement |
| `PaymentForm.test.tsx`      | Stripe pas encore chargé, erreur de carte, redirection après succès        |
| `ConfirmationPage.test.tsx` | commande payée, polling (minuteries simulées), abandon, échec, 404         |
| `api.test.ts`               | intercepteurs (JWT, jeton de panier), messages d'erreur, routes appelées   |
| `format.test.ts`            | affichage des prix en DT (millimes) et en devises à 2 décimales            |

> **Windows :** au premier lancement, `mongodb-memory-server` télécharge un binaire MongoDB (environ
> 500 Mo). Si vous interrompez ce téléchargement, il peut rester un verrou dans `~/.cache/mongodb-binaries`
> et les tests attendent indéfiniment. Supprimez alors le fichier `.lock`, ou indiquez un binaire existant
> avec `MONGOMS_SYSTEM_BINARY=<chemin vers mongod.exe>`.

---

## 5. Docker

```bash
cp backend/.env.example backend/.env           # clés Stripe (MONGODB_URI est forcée vers le conteneur mongo)
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_xxx docker compose up --build
# → http://localhost:8080  (nginx sert la SPA et relaie /api vers le backend)
docker compose exec backend node src/seed/seed.js
```

Les deux images se construisent depuis la racine, pour utiliser le `package-lock.json`. L'image de l'API
tourne avec l'utilisateur `node`, sans dépendances de développement, et inclut un `HEALTHCHECK`. L'image du
frontend se construit en plusieurs étapes et finit sur `nginx:alpine`, avec un fallback SPA et un cache long
sur les assets.

---

## 6. CI/CD (GitHub Actions)

`.github/workflows/ci.yml` s'exécute à chaque push et à chaque pull request :

1. **backend** : `npm ci`, tests avec couverture (binaire MongoDB mis en cache), rapport archivé.
2. **frontend** : vérification des types, tests avec couverture, build de production.
3. **docker** : construction des deux images, si les deux jobs précédents réussissent.
4. **deploy** : uniquement sur `main`, après les trois jobs précédents. Déploie le frontend avec
   `netlify deploy --build --prod` et, si vous utilisez Render, déclenche son deploy hook. Une étape
   est ignorée si son secret est absent.

Le backend sur **Railway** se déploie depuis GitHub, avec l'option *Wait for CI* : Railway attend que ce
pipeline soit au vert. Aucun secret n'est donc nécessaire pour lui.

Secrets facultatifs dans *Settings → Secrets and variables → Actions* :
`NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` et `RENDER_DEPLOY_HOOK_URL` (Render uniquement).

---

## 7. Déploiement

### MongoDB Atlas
1. Créez un cluster M0, puis un utilisateur de base de données.
2. Dans *Network Access*, autorisez `0.0.0.0/0` : l'hébergeur de l'API n'a pas d'adresse IP fixe.
3. Copiez la chaîne `mongodb+srv://…/techshop`.

### Backend sur Railway (choix retenu)
1. *New Project → Deploy from GitHub repo*, puis choisissez le dépôt.
2. Dans le service, ouvrez *Settings* :
   - **Root Directory** : `/backend`
   - **Config file path** : `/backend/railway.json`. Ce fichier fixe la commande `npm start`, le health check
     `/api/health` et le redémarrage automatique en cas d'erreur.
   - **Wait for CI** : activé. Railway ne déploie alors un push qu'une fois GitHub Actions au vert.
   - *Networking → Generate Domain* donne l'URL publique, par exemple `https://techshop-production.up.railway.app`.
3. Dans *Variables*, renseignez `NODE_ENV=production`, `CURRENCY=tnd`, `MONGODB_URI`, `STRIPE_SECRET_KEY`,
   `STRIPE_WEBHOOK_SECRET`, `JWT_SECRET` (longue chaîne aléatoire) et `CLIENT_URL` (l'URL Netlify).
   Railway fournit `PORT` lui-même : ne le définissez pas.
4. Alimentez la base une fois : `MONGODB_URI=<atlas> npm run seed`, depuis votre poste.

Railway n'a pas d'offre gratuite permanente : un essai de 30 jours avec 5 $ de crédit, puis le plan
Hobby à 5 $/mois pour un service toujours actif.

**Alternative gratuite, Render :** *New → Blueprint* détecte `render.yaml` (racine `backend`, health check,
`JWT_SECRET` généré automatiquement). Renseignez les mêmes variables, et ajoutez l'URL de *Settings → Deploy
Hook* dans le secret GitHub `RENDER_DEPLOY_HOOK_URL`. Le service s'endort après 15 minutes d'inactivité.

### Frontend sur Netlify (choix retenu)
1. *Add new site → Import an existing project → GitHub*, puis choisissez le dépôt.
2. Réglages de build :
   - **Base directory** : `frontend`
   - **Build command** et **Publish directory** sont lus depuis `frontend/netlify.toml` (`npm run build`,
     `dist`). Ce fichier fixe aussi Node 20, le cache long des assets et le fallback SPA vers `index.html`.
3. Variables (*Site configuration → Environment variables*) : `VITE_API_URL=https://<api>/api`,
   `VITE_STRIPE_PUBLISHABLE_KEY=pk_test_…` et `VITE_CURRENCY=tnd`. Ces valeurs sont figées au build : après
   une modification, relancez un déploiement.
4. Netlify redéploie automatiquement à chaque push. Pour que ce soit la CI qui déploie, ajoutez les secrets
   GitHub `NETLIFY_AUTH_TOKEN` (*User settings → Applications → Personal access tokens*) et `NETLIFY_SITE_ID`
   (*Site configuration → Site details*), puis désactivez *Builds* dans Netlify pour éviter un double déploiement.

**Alternative, Vercel :** Root Directory `frontend`, mêmes variables. `frontend/vercel.json` fournit la
réécriture SPA.

### Webhook Stripe en production
*Dashboard Stripe (mode test) → Developers → Webhooks → Add endpoint*
- URL : `https://<api>/api/webhooks/stripe`
- Événements : `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`
- Copiez le *Signing secret* dans la variable `STRIPE_WEBHOOK_SECRET` du backend (Railway ou Render).

### Vérification de bout en bout
1. `GET https://<api>/api/health` répond `{"status":"ok","db":"connected","stripe":true}`.
2. Sur le site : catalogue, ajout au panier, paiement avec `4242 4242 4242 4242`, puis page « Commande confirmée ».
3. Le dashboard Stripe affiche le paiement et un webhook livré avec le code `200`.
4. Le stock du produit a diminué et le panier est vide.

---

## 8. Design et visuels

Thème sombre « graphite » avec un accent rouge (`--accent: #ff1f45`). Titres en Archivo élargi, texte en
Manrope, détails techniques en IBM Plex Mono. Toutes les couleurs sont des variables CSS en tête de
`frontend/src/index.css`. La mise en page est responsive : elle a été vérifiée de 360 px à 1440 px de large,
et sur mobile les liens d'en-tête passent en icônes seules.

Les photos produit (Unsplash et PAKUTASO, libres de droits) sont servies par le frontend depuis
`frontend/public/products/`. Le champ `image` des produits contient un chemin relatif (`/products/…`).
Les sources sont listées dans [`frontend/public/products/CREDITS.md`](frontend/public/products/CREDITS.md).

## 9. Fonctionnalités bonus réalisées

- Décrémentation du stock après paiement (idempotente, jamais négative)
- Authentification JWT, avec fusion du panier invité dans le panier du compte à la connexion
- Page « Mes commandes » (suivi des statuts)
- API d'administration du catalogue (rôle `admin`)
- Filet de sécurité : synchronisation avec Stripe quand le webhook n'est pas encore arrivé

Pistes d'amélioration : interface d'administration, e-mails transactionnels, remboursements
(`charge.refunded`), réservation du stock pendant le paiement, tests end-to-end (Playwright).

Voir aussi le [retour d'expérience](RETOUR_EXPERIENCE.md).
