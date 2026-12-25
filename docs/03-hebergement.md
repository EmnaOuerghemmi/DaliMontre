# Hébergement gratuit

| Partie | Service | Offre gratuite, vérifiée le 25 décembre 2026 |
|---|---|---|
| Base | Neon, projet `DaliMontre`, Francfort | 1 Go, 100 CU-heures par mois, mise en veille après 5 minutes |
| API | Render, région Frankfurt | 750 heures par mois, mise en veille après 15 minutes sans visite, réveil en une minute environ |
| Site | Vercel | Plan Hobby |
| Images | Cloudinary | Obligatoire : le disque de Render est effacé à chaque redémarrage |

**Pour une démonstration seulement.** Les conditions de Vercel réservent le plan Hobby à un usage personnel ou non commercial, et Render déconseille son offre gratuite en production. Avant de vendre réellement, passer au plan Pro de Vercel ou héberger le site ailleurs, et prendre une instance payante chez Render.

## 1. Base Neon

Les tables sont créées par `npm run db:deploy`. Il reste les rôles, les paramètres et l'administrateur :

1. Dans `backend/.env`, mettre une vraie adresse dans `ADMIN_EMAIL` et un mot de passe d'au moins 12 caractères, jamais utilisé ailleurs, dans `ADMIN_PASSWORD`.
2. Dans `backend` : `npm run db:seed`.
3. Facultatif, produits de démonstration : `npm run db:seed:demo`. Leurs photos sont provisoires.

## 2. Cloudinary

Créer un compte, puis relever dans le tableau de bord le nom du cloud, la clé et le secret.

## 3. API sur Render

**New > Web Service**, choisir le dépôt GitHub, puis :

| Champ | Valeur |
|---|---|
| Branch | `main` |
| Region | `Frankfurt` |
| Root Directory | `backend` |
| Build Command | `npm ci --include=dev && npm run build && npm run db:deploy` |
| Start Command | `npm start` |
| Instance Type | `Free` |
| Health Check Path | `/api/v1/auth/me` |

`--include=dev` est nécessaire : avec `NODE_ENV=production`, npm n'installerait pas l'outil de compilation. Le contrôle vise `/auth/me` et non `/health`, qui interroge la base et l'empêcherait de se mettre en veille.

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `24` |
| `DATABASE_URL` | Celle de `.env.local`, à la racine (avec `-pooler`) |
| `DATABASE_URL_UNPOOLED` | Celle de `.env.local`, à la racine |
| `JWT_ACCESS_SECRET` | Une nouvelle valeur aléatoire |
| `INTERNAL_API_KEY` | Une autre valeur aléatoire, à redonner à Vercel |
| `FRONTEND_URL` | L'adresse Vercel, connue à l'étape 4 |
| `TRUST_PROXY` | `2` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Étape 2 |
| `RESEND_API_KEY`, `EMAIL_FROM` | Facultatif. Sans elles, aucun email ne part |

Une valeur aléatoire : `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

Avant de connaître l'adresse Vercel, mettre `https://dalistore.vercel.app` dans `FRONTEND_URL`, puis la corriger.

## 4. Site sur Vercel

**Add New > Project**, importer le même dépôt, puis choisir `frontend` comme **Root Directory**. Next.js est reconnu.

| Variable | Valeur |
|---|---|
| `API_URL` | L'adresse Render, sans `/` final, par exemple `https://dalistore-api.onrender.com` |
| `INTERNAL_API_KEY` | La même valeur que sur Render |
| `NEXT_PUBLIC_SITE_URL` | L'adresse Vercel |

`API_URL` est figée pendant la compilation : après l'avoir changée, relancer un déploiement.

## 5. Relier les deux

1. Copier l'adresse exacte donnée par Vercel dans `FRONTEND_URL` sur Render, sans `/` final. Une différence bloque les connexions et les commandes, car l'API contrôle l'origine.
2. Corriger `NEXT_PUBLIC_SITE_URL` sur Vercel si besoin, puis redéployer.

## 6. Contrôler

1. `https://<api>/api/v1/health` répond.
2. L'accueil s'affiche, l'inscription fonctionne.
3. `/admin` accepte l'administrateur, une image envoyée s'affiche encore après un redéploiement de Render.
4. Une commande arrive dans le back-office.

## Éviter la première visite très lente

Une API en veille met environ une minute à répondre, et le site affiche alors « La boutique ne répond pas pour le moment ». Un service de surveillance gratuit peut appeler `https://<api>/api/v1/auth/me` toutes les 10 minutes. Ne pas utiliser `/health` : la base resterait éveillée et ses 100 CU-heures seraient épuisées avant la fin du mois.
