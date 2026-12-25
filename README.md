# DaliStore, boutique en ligne de montres et accessoires

Site e-commerce femme et homme pour la Tunisie : prix en dinars, paiement à la livraison. La boutique et le back-office (`/admin`) partagent le même site.

| Dossier | Contenu |
|---|---|
| [frontend/](frontend/) | Next.js, TypeScript, Tailwind, shadcn/ui : boutique et back-office |
| [backend/](backend/) | NestJS, Prisma, PostgreSQL : API REST |
| [docs/](docs/) | [Cahier des charges](docs/01-cahier-des-charges.md) et [architecture](docs/02-architecture.md) |

## Installation

Il faut Node.js 22 ou plus récent et Docker.

1. Démarrer PostgreSQL, à la racine : `docker compose up -d`
2. Copier `backend/.env.example` vers `backend/.env`. Renseigner `JWT_ACCESS_SECRET`, `ADMIN_EMAIL` et `ADMIN_PASSWORD` (12 caractères au moins).
3. Copier `frontend/.env.example` vers `frontend/.env.local`.
4. Dans `backend` : `npm install`, `npm run db:generate`, `npm run db:deploy`, puis `npm run db:seed` (rôles, paramètres et compte administrateur).
5. Facultatif, produits de démonstration : `npm run db:seed:demo`.
6. Dans `frontend` : `npm install`.

### Base Neon

`.env.local`, à la racine, est écrit par `neon env pull` et passe avant `DATABASE_URL` de `backend/.env`. L'API utilise alors la connexion groupée, et les migrations la connexion directe. Pour revenir à la base Docker, renommer ce fichier.

Ne pas lancer `npm run db:migrate` sur la branche `production` : cette commande peut proposer d'effacer la base. Pour modifier le schéma, créer d'abord une branche avec `neon checkout dev --create`. Les tests automatiques n'utilisent jamais Neon par défaut.

## Lancement en développement

Lancer `npm run dev` dans `backend`, puis dans `frontend`.

| Adresse | Contenu |
|---|---|
| http://localhost:3000 | Boutique |
| http://localhost:3000/admin | Back-office, avec le compte défini dans `backend/.env` |
| http://localhost:4000/api/docs | Documentation Swagger de l'API |

## Nom et logo

Le nom se change dans Back-office > Paramètres, où l'on peut aussi remplacer le logo par une image. Le logo dessiné pour le site est dans `frontend/src/components/shared/logo.tsx` ; ses fichiers à partager sont dans `frontend/public/brand`. Les icônes et l'image de partage sont dans `frontend/src/app` (`icon.svg`, `apple-icon.png`, `opengraph-image.png`) et ne suivent pas un changement de nom.

## Services externes

| Service | Sans clé | Pour l'activer |
|---|---|---|
| Resend (emails) | Aucun email ne part. Chaque message est enregistré comme « non envoyé », visible dans Back-office > Emails | `RESEND_API_KEY` et `EMAIL_FROM`, avec un domaine vérifié chez Resend |
| Cloudinary (images) | Images enregistrées dans `backend/uploads`, en développement seulement | Les trois variables `CLOUDINARY_*`. L'API refuse de démarrer en production sans elles |

## Tests

| Commande | Dossier | Contenu |
|---|---|---|
| `npm test` | `backend` | Règles métier |
| `npm run test:int` | `backend` | API complète sur la base `montres_test` |
| `npm run build`, puis `npm run build:e2e` et `npm run test:e2e` | `backend` pour la première, `frontend` pour les autres | Parcours dans un navigateur, sur la base `montres_e2e` et les ports 3100 et 4100 |

`npm run lint` et `npm run typecheck` existent dans les deux dossiers. Les bases de test sont remises à zéro à chaque exécution. La base de développement `montres` n'est jamais touchée.

La mise en production est décrite dans [l'architecture, section 9](docs/02-architecture.md#9-mise-en-production), et l'hébergement gratuit pas à pas dans [le guide](docs/03-hebergement.md).
