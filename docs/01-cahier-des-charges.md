# Cahier des charges : boutique en ligne de montres et accessoires

Version 2.0, 25 décembre 2026. Marché : Tunisie, en dinar tunisien (TND). La colonne « État » de la section 4 indique ce qui est réellement développé.

Document lié : [Architecture technique](02-architecture.md)

## 1. Présentation

### 1.1 Objet

Créer un site e-commerce de vente de montres et d'accessoires pour femme et homme, composé de :

- **un front-office** : la boutique publique, où le client consulte, commande et suit ses achats ;
- **un back-office** : l'espace privé, où l'équipe gère le catalogue, le stock, les commandes et les clients.

### 1.2 Objectifs

1. Permettre un achat complet depuis un mobile, avec ou sans compte.
2. Rendre l'équipe autonome : aucune intervention d'un développeur pour gérer produits, prix, stock ou bannières.
3. Garantir un stock juste : ne jamais vendre un article indisponible.
4. Être bien référencé sur les moteurs de recherche.
5. Respecter les règles tunisiennes de vente en ligne (section 10).

### 1.3 Hors périmètre de la première version

Application mobile native, vente hors de Tunisie, place de marché multi-vendeurs, multi-devise, programme de fidélité, synchronisation avec un logiciel de caisse ou un ERP.

## 2. Utilisateurs et droits

| Rôle | Description |
|---|---|
| Visiteur | Non connecté. Consulte, remplit un panier et commande en invité. |
| Client | Possède un compte. Retrouve ses commandes, adresses et favoris. |
| Administrateur | Accès complet au back-office. Le premier compte est créé par un script. |

**Décidé** : deux rôles seulement, client et administrateur. L'inscription publique ne crée que des clients. Un rôle employé aux droits réduits pourra être ajouté plus tard.

## 3. Catalogue

### 3.1 Organisation

- **Montres** : classiques, sport, automatiques, connectées.
- **Accessoires** : bracelets de montre, bracelets bijoux, colliers, bagues, boucles d'oreilles, lunettes, ceintures, portefeuilles, coffrets cadeaux.

Cette liste est une proposition : les catégories sont modifiables dans le back-office. Le genre (**femme, homme, unisexe**) est une propriété du produit, pas une catégorie. Un article unisexe apparaît ainsi dans les deux univers sans être saisi deux fois.

### 3.2 Fiche produit

| Groupe | Informations |
|---|---|
| Tous les produits | Nom, description, marque, catégorie, genre, prix, prix promotionnel, référence (SKU), stock, photos, publié ou non |
| Variantes (facultatives) | Nom, couleur, référence, stock, supplément de prix |
| Caractéristiques | Liste libre, par exemple mouvement, diamètre du boîtier, verre, étanchéité |

Le stock est suivi sur le produit ou, s'il a des variantes, sur chacune d'elles.

## 4. Exigences fonctionnelles

Priorités : **P1** indispensable au lancement, **P2** juste après le lancement, **P3** évolution future.

### 4.1 Front-office

| Réf. | Fonction | Détail | Priorité | État |
|---|---|---|:---:|---|
| FO-01 | Accueil | Bannières, univers femme et homme, nouveautés, meilleures ventes | P1 | Livré |
| FO-02 | Liste de produits | Pagination, tri par prix et nouveauté | P1 | Livré |
| FO-03 | Filtres | Genre, catégorie, marque, prix, couleur, disponibilité, mouvement et matière pour les montres | P1 | Livré : catégorie, marque, genre, prix, disponibilité, promotion, note |
| FO-04 | Recherche | Par nom, marque ou référence | P1 | Livré |
| FO-05 | Fiche produit | Galerie avec zoom, variantes, disponibilité, caractéristiques, produits similaires | P1 | Livré |
| FO-06 | Panier | Ajout, quantité, suppression, sous-total. Conservé sur l'appareil | P1 | Livré, enregistré en base et non sur l'appareil |
| FO-07 | Commande | Coordonnées, gouvernorat, livraison, puis récapitulatif modifiable avant validation. Possible en invité | P1 | Livré |
| FO-08 | Paiement à la livraison | Seul mode de paiement de la boutique. En espèces, au transporteur, avec le montant exact affiché avant validation | P1 | Livré |
| FO-09 | Confirmation | Page de confirmation et email | P1 | Livré, email à activer avec Resend |
| FO-10 | Compte | Inscription, connexion, vérification de l'email, mot de passe oublié | P1 | Livré, sans vérification de l'email |
| FO-11 | Espace client | Profil, adresses, historique et détail des commandes | P1 | Livré |
| FO-12 | Suivi en invité | Avec le numéro de commande et l'email | P1 | Livré |
| FO-13 | Pages d'information | À propos, contact, livraison, retours, CGV, mentions légales, confidentialité | P1 | Livré sauf « À propos ». Textes à faire relire par un juriste |
| FO-14 | Paiement en ligne | Non prévu. Évolution possible, sur nouvelle décision | P3 | Non prévu |
| FO-15 | Code promo | Saisi au moment de la commande | P2 | Non développé |
| FO-16 | Favoris | Réservés aux clients connectés | P2 | Livré |
| FO-17 | Avis | Note et commentaire, uniquement après achat livré | P2 | Livré |
| FO-18 | Panier multi-appareils | Panier enregistré dans le compte et relance des paniers abandonnés | P3 | Livré pour le panier, sans relance |
| FO-19 | Multilingue | Ajout d'autres langues | P3 | Non développé |
| FO-20 | Rétractation et retour | Demande en ligne, y compris en invité, avec suivi du remboursement | P1 | Page d'information seulement, demande par contact |
| FO-21 | Communauté | Publications avec images, commentaires, j'aime, profil d'auteur, signalement | P1 | Livré |
| FO-22 | Notifications | En direct dans le site, à chaque étape d'une commande | P1 | Livré |
| FO-23 | Newsletter | Inscription | P2 | Inscription livrée, sans outil d'envoi |

### 4.2 Back-office

| Réf. | Fonction | Détail | Priorité | État |
|---|---|---|:---:|---|
| BO-01 | Connexion | Accès réservé aux administrateurs | P1 | Livré, administrateurs seulement |
| BO-02 | Tableau de bord | Ventes, commandes à traiter, stock faible, meilleures ventes | P1 | Livré |
| BO-03 | Produits | Création, modification, archivage, variantes, photos | P1 | Livré, publication ou retrait au lieu de l'archivage |
| BO-04 | Catégories et marques | Création, modification, ordre d'affichage | P1 | Livré |
| BO-05 | Stock | Entrées, corrections avec motif, historique, seuil d'alerte | P1 | Quantités et alertes, sans historique des mouvements |
| BO-06 | Commandes | Liste filtrable, détail, changement de statut, numéro de suivi, note interne | P1 | Livré, avec historique, sans numéro de suivi |
| BO-07 | Clients | Liste, fiche, historique d'achat, blocage | P1 | Livré |
| BO-08 | Contenu | Bannières d'accueil et pages d'information | P1 | Texte et image d'accueil. Pages d'information dans le code |
| BO-09 | Livraison | Modes, tarifs, seuil de livraison gratuite | P1 | Tarif unique et seuil de gratuité |
| BO-10 | Équipe | Création des comptes employés, rôles, désactivation | P1 | Non développé : un seul rôle d'équipe |
| BO-11 | Paramètres | Coordonnées de la boutique, seuils | P1 | Livré |
| BO-12 | Journal d'activité | Qui a modifié quoi, et quand | P1 | Historique des commandes seulement |
| BO-13 | Promotions | Pourcentage ou montant, dates, minimum d'achat, limite d'utilisation | P2 | Prix promotionnel par produit |
| BO-14 | Avis | Approuver ou refuser avant publication | P2 | Livré : publication immédiate, puis masquage ou suppression |
| BO-15 | Export | Export CSV des commandes et des ventes | P2 | Non développé |
| BO-16 | Retours et remboursements | Réception, contrôle, remboursement, alerte avant la date limite | P1 | Non développé |
| BO-17 | Factures | Facture PDF numérotée sans interruption, avoir en cas de remboursement, bon de livraison | P1 | Non développé |
| BO-18 | Facture électronique | Transmission à la plateforme El Fatoora, si la boutique est concernée | P2 | Non développé |
| BO-19 | Encaissements | Suivi des montants à recevoir et reçus de chaque transporteur, avec les écarts | P1 | Non développé |
| BO-20 | Communauté | Masquer ou supprimer publications et commentaires, traiter les signalements | P1 | Livré |
| BO-21 | Emails | Journal des envois, nouvelle tentative | P1 | Livré |

## 5. Règles de gestion

Les règles marquées **(à venir)** ne sont pas dans le code actuel.

### 5.1 Prix et commande

1. Le serveur recalcule toujours prix, remises et livraison. Les montants envoyés par le navigateur ne sont jamais utilisés.
2. La commande conserve une copie du nom, de la référence, du prix et de l'adresse. Une modification ultérieure du produit ne change pas les anciennes commandes.
3. Si un prix ou un stock a changé depuis l'ajout au panier, le client est averti avant de valider.
4. Un double clic sur « Commander » ne crée qu'une seule commande.
5. **(à venir)** Un seul code promo est accepté par commande.
6. Les prix sont saisis et affichés toutes taxes comprises, avec trois décimales, par exemple `129,900 DT`.
7. **(à venir)** La TVA est calculée à partir du prix TTC. Son taux est propre à chaque produit, avec 19 % par défaut, et il est copié dans la commande.
8. **(à venir)** Le droit de timbre de la facture, 1 DT par défaut, est réglable dans les paramètres. S'il est facturé au client, il apparaît sur une ligne séparée avant la validation.
9. La commande conserve la date d'acceptation des CGV, car la preuve de l'information du client incombe au vendeur.

### 5.2 Stock

1. Le stock est retiré à la validation de la commande, pas à l'ajout au panier.
2. Si deux clients valident le dernier article en même temps, un seul obtient la commande.
3. L'annulation remet les articles en stock.
4. **(à venir)** Chaque variation de stock est historisée avec son motif.

### 5.3 Statuts d'une commande

| Statut | Signification | Statuts suivants possibles |
|---|---|---|
| En attente | Commande reçue | Confirmée, Annulée |
| Confirmée | Validée par l'équipe, après appel du client si nécessaire | En préparation, Annulée |
| En préparation | Colis en cours | Expédiée, Annulée |
| Expédiée | Remise au transporteur | Livrée, Annulée |
| Livrée | Reçue et payée par le client | Aucun |
| Annulée | Fin de parcours, avec un motif | Aucun |

Seul l'administrateur change le statut. Une commande expédiée puis refusée par le client passe à « Annulée ».

### 5.4 Paiement à la livraison

1. Toutes les commandes sont payées en espèces à la livraison. Le site ne demande jamais de carte bancaire.
2. L'équipe confirme la commande, par téléphone si nécessaire, avant toute préparation. Cela limite les fausses commandes et les colis refusés.
3. Une commande livrée est considérée comme payée, puisque les espèces sont remises au livreur.
4. **(à venir)** Suivi des sommes reversées par chaque transporteur.

### 5.5 Emails automatiques

Bienvenue, réinitialisation du mot de passe, et chaque étape de la commande : reçue, confirmée, en préparation, expédiée, livrée, annulée. Chaque envoi est journalisé, et un échec est retenté automatiquement.

### 5.6 Suppressions

Une commande garde le nom, la référence et le prix de ses articles, même si le produit est ensuite supprimé. Un compte client peut être désactivé. **(à venir)** Suppression et anonymisation d'un compte à la demande du client.

### 5.7 Rétractation et remboursement

Ces règles s'appliquent dès l'ouverture. Le site les affiche, mais leur traitement se fait pour l'instant hors du site.

1. Le client peut se rétracter dans les **10 jours ouvrables** suivant la réception, sans avoir à se justifier.
2. Le remboursement est effectué dans les **10 jours ouvrables** suivant le retour des articles.
3. Les frais de retour sont à la charge du client, sauf décision commerciale plus favorable. En cas de produit non conforme ou de livraison en retard, le vendeur rembourse aussi les frais engagés.
4. Un retour peut porter sur une partie de la commande. Ses étapes sont : demandé, reçu, remboursé ou refusé avec motif.
5. Une commande payée en espèces est remboursée par virement bancaire ou postal. Le client fournit ses coordonnées de compte uniquement au moment du retour.
6. Les articles personnalisés, par exemple gravés, sont exclus de la rétractation. Le client en est averti avant l'achat.
7. Si un article commandé est indisponible, le client est prévenu au plus tard 24 heures avant la livraison prévue, et intégralement remboursé.
8. Les week-ends et jours fériés ne sont pas comptés. Les jours fériés sont saisis dans les paramètres.

### 5.8 Livraison en Tunisie

L'adresse comprend le gouvernorat (liste des 24), la ville ou délégation, un code postal facultatif et une consigne facultative pour le livreur. Le téléphone est obligatoire, au format tunisien à 8 chiffres (+216). Le tarif de livraison est unique, avec un seuil de gratuité facultatif.

## 6. Exigences non fonctionnelles

| Domaine | Exigence |
|---|---|
| Performance | Affichage du contenu principal en moins de 2,5 s sur mobile. Réponse de l'API sous 500 ms pour 95 % des lectures. |
| Mobile | Conception mobile d'abord. Back-office utilisable sur tablette et ordinateur. |
| Sécurité | HTTPS, mots de passe hachés, droits contrôlés par le serveur, limitation des tentatives de connexion. |
| Données bancaires | Le site ne collecte aucune donnée bancaire. |
| Données personnelles | Collecte limitée au nécessaire, droit d'accès et de suppression, conformité à la loi organique 2004-63 et aux formalités de l'INPDP. |
| Accessibilité | Niveau visé WCAG 2.1 AA : contraste, clavier, textes alternatifs. |
| SEO | URL lisibles, métadonnées par page, sitemap, données structurées produit. |
| Compatibilité | Deux dernières versions de Chrome, Safari, Firefox et Edge. |
| Sauvegarde | Sauvegarde quotidienne de la base, avec un test de restauration avant le lancement. |

## 7. Étapes de réalisation

Les durées sont à fixer selon la taille de l'équipe. L'ordre respecte les dépendances.

| Étape | Contenu | Terminé quand |
|---|---|---|
| 0. Cadrage | Validation de ce document, charte graphique, maquettes, dossier INPDP | Les décisions de la section 9 sont prises et le dossier INPDP est déposé |
| 1. Fondations | Initialisation des projets, base de données, déploiement continu | Une page et une route API sont en ligne en préproduction |
| 2. Comptes | Authentification, rôles, accès au back-office | Chaque rôle n'accède qu'à ses écrans et à ses routes |
| 3. Catalogue | Gestion dans le back-office, puis affichage en boutique | Un produit créé par l'équipe est visible en boutique |
| 4. Commande | Panier, commande, stock, emails | Un achat complet réussit, y compris en invité |
| 5. Gestion | Commandes, retours, factures, clients, tableau de bord, contenu | L'équipe traite une commande de bout en bout |
| 6. Lancement | Tests, sécurité, SEO, contenu réel, sauvegardes | Les critères de la section 8 sont remplis |
| 7. Évolutions | Fonctions P2, puis P3 | Selon les priorités |

## 8. Critères d'acceptation du lancement

- Toutes les fonctions P1 sont livrées et validées.
- Un achat complet fonctionne sur mobile et ordinateur, en invité et avec un compte.
- Le test de deux commandes simultanées sur le dernier article ne produit qu'une vente.
- Un client ne peut pas accéder aux fonctions d'administrateur, même en appelant l'API directement.
- Les emails arrivent en boîte de réception depuis le domaine de la boutique.
- Une sauvegarde a été restaurée avec succès.
- Les CGV, les mentions légales et la politique de confidentialité sont publiées, après relecture par un juriste.
- Un expert-comptable a validé la TVA, le timbre et le modèle de facture.
- Une rétractation a été testée de la demande au remboursement.
- Les formalités INPDP, y compris l'autorisation de transfert à l'étranger si elle s'applique, sont obtenues avant toute collecte de données réelles.

## 9. Décisions à prendre

| N° | Question | Hypothèse retenue en attendant | Impact |
|:---:|---|---|---|
| 1 | Pays et devise | **Décidé : Tunisie, TND** | Appliqué dans ce document |
| 2 | Mode de paiement | **Décidé : paiement à la livraison uniquement** | Appliqué dans ce document |
| 3 | Quels transporteurs et quels tarifs ? | Tarifs fixes saisis dans le back-office | Calcul des frais |
| 4 | Faut-il l'arabe en plus du français ? | Français uniquement | L'ajout tardif d'une langue, surtout de droite à gauche, coûte cher |
| 5 | La boutique est-elle assujettie à la TVA, et le timbre est-il facturé au client ? | Assujettie, prix TTC, timbre facturé | À confirmer avec l'expert-comptable |
| 6 | Accorde-t-on plus que le minimum légal pour les retours ? | 10 jours ouvrables, frais de retour au client | CGV et gestion des retours |
| 7 | Quels sont le nom, le logo et le domaine ? | À fournir | Maquettes, emails, connexion |
| 8 | Combien de produits au lancement ? | Moins de 2 000 | Recherche et import en masse |
| 9 | Où héberger les données personnelles ? | Vercel et Render, avec autorisation préalable de l'INPDP | Sans autorisation, héberger l'API et la base en Tunisie |
| 10 | Vend-on des bijoux en or ou en argent ? | Non, bijoux fantaisie uniquement | Une réglementation propre aux métaux précieux est à vérifier |

## 10. Cadre réglementaire tunisien

Synthèse de travail au 24 décembre 2026. Elle ne remplace pas l'avis d'un juriste et d'un expert-comptable.

### 10.1 Vente en ligne : loi n° 2000-83 du 9 août 2000

| Article | Obligation | Réponse dans le site |
|:---:|---|---|
| 25 | Informer avant l'achat : identité, adresse et téléphone du vendeur, étapes de la commande, caractéristiques et prix, livraison et taxes, durée de validité du prix, garantie et service après-vente, paiement, délais, rétractation, retour et remboursement | Fiche produit, commande, CGV et mentions légales, accessibles à toutes les étapes |
| 26 | Ne jamais réclamer le paiement d'un produit non commandé | Colis limité aux articles de la commande |
| 27 | Permettre de récapituler, modifier et confirmer ses choix | Récapitulatif avant validation (FO-07) |
| 29 | Fournir, à la demande du client et dans les 10 jours, un document reprenant la vente | Email de confirmation. Facture à établir hors du site |
| 30 | Rétractation : 10 jours ouvrables après réception, remboursement sous 10 jours ouvrables après retour | Règles 5.7 |
| 31 | Non-conformité ou retard : retour sous 10 jours ouvrables, remboursement du prix et des frais | Règles 5.7 |
| 32 | Exceptions à la rétractation, dont les produits personnalisés | Mention sur la fiche produit |
| 35 | Indisponibilité : prévenir au plus tard 24 heures avant la livraison prévue et rembourser | Règles 5.7 |
| 36 | La preuve de l'information et du consentement incombe au vendeur | Date d'acceptation conservée |

### 10.2 Contenu des pages légales

- **Mentions légales** : raison sociale, forme juridique, adresse, téléphone, email, matricule fiscal, numéro au Registre national des entreprises (RNE), hébergeur.
- **CGV** : tous les points de l'article 25, procédure de rétractation, garantie, traitement des réclamations.
- **Confidentialité** : données collectées, finalités, durée de conservation, destinataires, hébergement à l'étranger, droits du client, références INPDP.

### 10.3 Fiscalité

| Sujet | Règle retenue | Fiabilité |
|---|---|---|
| TVA | Taux normal de 19 % | Confirmé par PwC. À valider pour chaque type de produit |
| Droit de timbre | 1 DT par facture | Sources secondaires concordantes. Cas du ticket de vente à vérifier |
| Facture électronique | Obligation étendue par la loi de finances 2026. Sanctions reportées au 1er janvier 2028 par la loi de finances 2027 | Sources secondaires. Son application à la vente de biens à des particuliers reste à confirmer |

Ces valeurs sont des paramètres modifiables, et non des constantes du programme.

### 10.4 Données personnelles : loi organique n° 2004-63

- Une déclaration préalable auprès de l'INPDP est requise avant de traiter des données personnelles.
- Le transfert de données à l'étranger demande une **autorisation préalable de l'INPDP**. Vercel, Render, Cloudinary et Resend sont des services étrangers : la stack choisie est donc directement concernée.
- Ces points proviennent de sources secondaires et sont à confirmer auprès de l'INPDP.

### 10.5 Sources

- [Loi n° 2000-83, texte publié par le CMF](https://www.cmf.tn/sites/default/files/pdfs/reglementation/textes-reference/loi_2000-83_090800_fr.pdf)
- [PwC, impôts indirects en Tunisie](https://taxsummaries.pwc.com/tunisia/corporate/other-taxes)
- [Gesty, timbre fiscal sur les factures](https://gesty.tn/blog/timbre-fiscal-facture-tunisie)
- [Babnet, dispositions de la loi de finances 2027](https://www.babnet.net/rttdetail-341630.asp)
- [El-facture, guide de la facturation électronique](https://el-facture.com/guides/facturation-electronique-tunisie/)
- [Novahoster, loi 2004-63 pour l'entreprise](https://www.novahoster.tn/blog/protection-donnees-personnelles-entreprise-tunisienne/)
