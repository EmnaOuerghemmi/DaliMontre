# Architecture technique

Version 2.0, 25 décembre 2026. Ce document décrit le code tel qu'il existe.

Document lié : [Cahier des charges](01-cahier-des-charges.md)

## 1. Vue d'ensemble

```mermaid
flowchart LR
    N[Navigateur] -->|pages, /api, /uploads| F[Next.js<br/>boutique et /admin]
    F -->|relais des appels, lectures serveur| A[API NestJS]
    A --> P[Prisma] --> D[(PostgreSQL)]
    A -->|images| CL[Cloudinary]
    A -->|emails| R[Resend]
```

1. **Deux applications** dans un dépôt : `frontend/` et `backend/`, avec leurs propres dépendances.
2. **Le navigateur ne parle qu'à Next.js**, qui relaie `/api/v1` et `/uploads` vers l'API. Les cookies de session restent internes au site, quel que soit l'hébergement de l'API.
3. **Le backend fait autorité** sur les prix, le stock et les droits.
4. **Un monolithe modulaire** : un module par domaine métier.

## 2. Technologies

| Couche | Technologie | Usage |
|---|---|---|
| Frontend | Next.js, React, TypeScript strict | Rendu serveur pour le catalogue, client pour panier, compte et back-office |
| Interface | Tailwind CSS, shadcn/ui | Composants communs et thème |
| État | Zustand | Session, panier, favoris, notifications. Copie d'affichage de l'API, rien dans `localStorage` |
| Formulaires | React Hook Form, Zod | Contrôle avant envoi, toujours refait par l'API |
| Backend | NestJS | API REST, règles métier, tâches planifiées |
| Données | PostgreSQL, Prisma | Migrations, contraintes, transactions |
| Tests | Jest, Playwright | Règles, API, parcours |

## 3. Structure

```text
frontend/src/
├── app/
│   ├── (shop)/            Boutique. (listes)/ regroupe les pages avec écran de chargement
│   ├── (auth)/            Connexion, inscription, mot de passe
│   ├── (account)/compte/  Commandes, favoris, adresses, profil
│   └── admin/             Back-office
├── components/            ui (shadcn), shared, shop, admin
├── features/              Écrans et logique par domaine
├── stores/  hooks/  types/
└── lib/                   Client API navigateur, lecture serveur, formats, schémas
backend/
├── prisma/                Schéma, migrations, données initiales et de démonstration
├── src/config/            Variables d'environnement validées au démarrage
├── src/common/            Contrôles d'accès, erreurs, pagination
├── src/modules/           Un dossier par domaine
├── src/integrations/      Cloudinary, Resend et modèles d'emails
└── test/                  Tests d'intégration et démarrage des tests de bout en bout
```

L'écran de chargement ne couvre que `(listes)`. Sur une fiche produit, il enverrait un statut 200 avant de savoir si le produit existe, et masquerait la page 404 aux moteurs de recherche.

## 4. Modèle de données

```mermaid
erDiagram
    ROLE ||--o{ USER : attribue
    USER ||--o{ REFRESH_TOKEN : ouvre
    USER ||--o{ ADDRESS : possede
    USER |o--o| CART : remplit
    CART ||--o{ CART_ITEM : contient
    USER ||--o| WISHLIST : enregistre
    WISHLIST ||--o{ WISHLIST_ITEM : contient
    CATEGORY ||--o{ PRODUCT : classe
    BRAND ||--o{ PRODUCT : signe
    PRODUCT ||--o{ PRODUCT_VARIANT : decline
    PRODUCT ||--o{ PRODUCT_IMAGE : illustre
    USER |o--o{ ORDER : passe
    ORDER ||--|{ ORDER_ITEM : contient
    ORDER ||--|{ ORDER_STATUS_HISTORY : trace
    PRODUCT |o--o{ ORDER_ITEM : vendu
    USER ||--o{ REVIEW : redige
    PRODUCT ||--o{ REVIEW : recoit
    USER ||--o{ COMMUNITY_POST : publie
    COMMUNITY_POST ||--o{ COMMUNITY_COMMENT : recoit
    COMMUNITY_POST ||--o{ COMMUNITY_LIKE : recoit
    COMMUNITY_POST ||--o{ COMMUNITY_REPORT : signale
    USER ||--o{ NOTIFICATION : recoit
```

S'y ajoutent `PasswordResetToken`, `Upload`, `EmailLog`, `NewsletterSubscriber` et `StoreSettings`.

- **Montants** en décimal exact à trois chiffres, transmis en chaînes de caractères.
- **Commande figée** : nom, référence, prix, image et adresse sont copiés.
- **Contraintes en base** : stock jamais négatif, un avis par client et par produit, un statut atteint une seule fois par commande.
- **Panier** : lié au compte, ou à un jeton gardé dans un cookie `HttpOnly` pour un visiteur. Il est fusionné à la connexion, et celui d'un visiteur expire après 30 jours.

## 5. API REST

Préfixe `/api/v1`. Documentation complète : `/api/docs`.

| Domaine | Routes | Accès |
|---|---|---|
| Session | `/auth/register`, `login`, `refresh`, `logout`, `me`, `forgot-password`, `reset-password`, `change-password` | Public, sauf profil et mot de passe |
| Catalogue | `/products`, `/products/:slug`, `/categories`, `/brands`, `/settings` | Public |
| Panier et commande | `/cart`, `/orders`, `/orders/track` | Public |
| Compte | `/me/orders`, `/me/addresses`, `/wishlist`, `/notifications` | Client connecté |
| Avis et communauté | `/products/:slug/reviews`, `/community/posts` | Lecture publique, écriture connectée |
| Back-office | `/admin/dashboard`, `products`, `categories`, `brands`, `orders`, `customers`, `reviews`, `community`, `emails`, `newsletter`, `settings` | Administrateur |

Toute route demande une session, sauf si elle est déclarée publique. Les erreurs ont toutes la même forme : un code stable, un message affichable et le détail des champs.

## 6. Flux importants

### 6.1 Session

- Jeton d'accès (JWT) de 15 minutes et jeton de renouvellement de 30 jours pour un client, 12 heures pour un administrateur. Les deux sont dans des cookies `HttpOnly`.
- Le jeton de renouvellement change à chaque usage, et seule son empreinte est stockée. La réutilisation d'un ancien jeton, hors délai de 20 secondes prévu pour plusieurs onglets, ferme la session.

### 6.2 Commande

1. Le navigateur envoie l'adresse, une clé d'idempotence et le total affiché. Les articles viennent du panier en base.
2. Dans une transaction, l'API recalcule les prix et retire le stock avec une instruction qui échoue si la quantité manque.
3. Si le total a changé ou si un article manque, rien n'est enregistré et le client est averti.
4. Un double clic renvoie la commande déjà créée.

### 6.3 Changement de statut

Chaque étape est enregistrée dans l'historique, puis déclenche une notification et un email. Les notifications arrivent en direct par SSE. Une tâche reprend chaque minute les étapes dont l'envoi n'a pas abouti. Une annulation remet les articles en stock.

> **Limite.** Le flux en direct est gardé en mémoire par l'API : il suppose une seule instance. Avec plusieurs, il faudrait un relais commun, par exemple Redis. Les notifications resteraient enregistrées, mais n'arriveraient qu'au rechargement.

### 6.4 Emails

Chaque email est d'abord enregistré, puis envoyé, avec de nouvelles tentatives en cas d'échec. Sans clé Resend, il est marqué comme non envoyé. Son contenu est effacé après l'envoi, car il peut contenir un lien de réinitialisation.

### 6.5 Images

L'image passe par l'API, qui contrôle son format réel et sa taille, puis l'enregistre sur Cloudinary, ou sur le disque en développement. Le navigateur n'envoie ensuite qu'un identifiant, jamais une adresse.

### 6.6 Pas de cache des données

Les pages lisent l'API à chaque affichage. Un cache à durée fixe a été retiré : Next.js sert encore l'ancienne version au premier visiteur suivant l'expiration, donc un ancien prix ou un produit supprimé. Si le trafic l'exige, ajouter un cache vidé par l'API à chaque modification.

## 7. Sécurité

| Risque | Protection |
|---|---|
| Vol de mot de passe | Argon2id, 10 tentatives de connexion par minute et par adresse |
| Accès non autorisé | Rôle et état du compte relus en base à chaque requête, propriétaire vérifié sur chaque donnée de compte |
| Requête depuis un autre site | Cookies `SameSite=Lax` et contrôle de l'origine |
| Surcharge | 300 requêtes par minute et par adresse, moins sur les actions sensibles. Les lectures du serveur Next.js en sont exemptées par une clé partagée |
| Découverte de comptes | Même réponse, que l'email existe ou non |
| Fichier piégé | Format contrôlé sur le contenu, taille limitée |
| Fuite de secrets | Variables d'environnement, aucun cookie ni en-tête dans les journaux |

## 8. Tests

| Niveau | Cible |
|---|---|
| Unitaire | Totaux, statuts, dates, contrôles |
| Intégration, avec PostgreSQL | Droits, jetons, commandes simultanées, fusion de panier, avis, communauté |
| Bout en bout | Achat invité et connecté, traitement d'une commande, notification en direct, avis, annulation, produits, paramètres, communauté, droits, toutes les pages publiques et du back-office en trois tailles d'écran |

## 9. Mise en production

1. Créer la base PostgreSQL, les comptes Cloudinary et Resend, et vérifier le domaine d'envoi.
2. **API** : définir les variables de `backend/.env.example` avec `NODE_ENV=production`. Lancer `npm ci`, `npm run build`, `npm run db:deploy`, `npm run db:seed`, puis `npm start`.
3. **Site** : définir les variables de `frontend/.env.example`, y compris pendant `npm run build`, car l'adresse de l'API est figée dans la version compilée. Puis `npm start`, ou un déploiement Vercel.
4. Donner la même valeur à `INTERNAL_API_KEY` dans les deux applications.
5. Placer le site derrière un proxy qui transmet l'adresse du visiteur (`X-Forwarded-For`), ce que font Vercel et nginx. Régler `TRUST_PROXY` selon le nombre de proxys devant l'API, puis contrôler que deux connexions différentes ne partagent pas la même limite.
6. Ne pas lancer `db:seed:demo` : ses photos sont provisoires.
7. Activer la sauvegarde quotidienne de la base et tester une restauration. La route `/api/v1/health` sert à la surveillance.

### Hébergement et données personnelles

Vercel, Render, Cloudinary et Resend traitent des données hors de Tunisie. Un transfert à l'étranger demande une autorisation préalable de l'INPDP.

1. **Option retenue** : garder la stack et obtenir l'autorisation avant le lancement. En attendant, n'utiliser que des données fictives.
2. **Solution de repli** : héberger l'API et PostgreSQL en Tunisie. L'API ne dépend d'aucune fonction propre à Render. Les autres services étrangers resteraient à examiner, surtout Resend, qui reçoit les emails des clients.

Cloudinary contient les photos des produits, celles des paramètres et les images publiées par les clients dans la communauté. Ces dernières sont donc concernées par l'autorisation.
