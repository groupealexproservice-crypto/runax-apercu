# Mettre RUNAX en ligne

**État : rien n'est en ligne.** Ce guide liste ce qu'il faut fournir et régler. Aucune clé ne doit
être écrite dans le code : tout passe par les variables d'environnement du serveur.

## 1. Hébergement et domaine

- Un serveur Node.js 22.13 ou plus récent, avec un disque persistant (base SQLite et photos).
  Exemples : un petit serveur virtuel, Render, Fly.io ou Railway avec volume. **Décision à prendre.**
- Un domaine en HTTPS, par exemple `app.runax.ca` (le domaine `runax.ca` apparaît dans le site
  actuel ; ne rien modifier sans décision de RUNAX). Le GPS d'un téléphone n'est accordé qu'en HTTPS.
- Commande de démarrage : `cd app && npm start`. Le serveur écoute sur `HOST:PORT`.
- Chez Hostinger : voir `HOSTINGER.md` (réglages exacts de l'application Node.js).
- Santé du serveur : `GET /api/sante` → `{"ok":true}` (pour la surveillance).
- Sauvegardes : copier régulièrement `RUNAX_DONNEES` (fichier `runax.sqlite` et dossier `photos/`).

## 2. Variables d'environnement

| Variable | Exemple | Rôle |
|---|---|---|
| `PORT`, `HOST` | `8080`, `0.0.0.0` | Écoute du serveur |
| `RUNAX_DONNEES` | `/var/lib/runax` | Base de données et photos |
| `RUNAX_ORIGINE` | `https://app.runax.ca` | Adresse utilisée dans les liens des courriels |
| `RUNAX_COOKIE_SECURE` | `1` | Obligatoire derrière HTTPS |
| `RUNAX_ADMINS` | `adresse@…` | Comptes de l'équipe RUNAX (Club, événements, défis, modération) |
| `RUNAX_COACHS` | `adresse@…` | Comptes coach. Un coach ne voit et ne valide que les athlètes de ses dossiers (assignés par l'équipe) |
| `RUNAX_COACH_NOM` | `Alex` | Nom affiché du coach humain (« Coaching avec Alex ») |
| `ANTHROPIC_API_KEY` | (secret) | Facultatif. Active l'« Assistant RUNAX · IA ». Sans clé, l'assistant fonctionne en mode règles |
| `RUNAX_IA_MODELE` | (identifiant du modèle Claude) | Modèle utilisé par l'assistant. L'assistant IA ne s'active qu'avec la clé **et** le modèle |
| `RUNAX_IA_EFFORT` | `medium` | `low`, `medium` ou `high` : profondeur de réflexion et coût par message |
| `RUNAX_DOMAINE_TEST` | `exemple.test` | Domaine des comptes de test, séparés des vrais comptes |
| `RUNAX_TUILES_URL` | voir §3 | Fournisseur du fond de carte |
| `RUNAX_TUILES_ATTRIBUTION` | voir §3 | Mention exigée par le fournisseur |
| `RUNAX_COURRIEL_MODE` | `resend` | `console` (essais seulement) ou `resend` |
| `RESEND_API_KEY` | (secret) | Clé du service d'envoi de courriels |
| `RUNAX_COURRIEL_EXPEDITEUR` | `RUNAX <no-reply@runax.ca>` | Adresse d'envoi vérifiée |
| `RUNAX_CONTACT` | `info@runax.ca` | Adresse affichée dans Aide et contact |
| `RUNAX_SHOPIFY_DOMAINE` | `xxxx.myshopify.com` | Boutique RUNAX (voir §5) |
| `RUNAX_SHOPIFY_JETON_STOREFRONT` | (jeton public Storefront) | Lecture des produits et création du panier |
| `RUNAX_STRAVA_CLUB` | `https://www.strava.com/clubs/…` | Lien vers le groupe Strava RUNAX, s'il existe |
| `RUNAX_ORIGINES_APP` | `capacitor://localhost` | Origines autorisées pour une application native embarquée |
| `RUNAX_SHOPIFY_WEBHOOK_SECRET` | (secret) | Secret de signature des webhooks de l'application Shopify (paiement du coaching). Sans lui, `/api/webhooks/shopify` refuse tout |
| `RUNAX_SKU_COACHING_1`, `RUNAX_SKU_COACHING_2` | SKU des produits | Formule 1 (109 $ CA/mois) et formule 2 (199 $ CA/mois) dans la boutique existante |
| `RUNAX_URL_COACHING_1`, `RUNAX_URL_COACHING_2` | `https://…/products/…` | Pages produit ouvertes par « Souscrire dans la boutique RUNAX » (navigateur seulement) |
| `RUNAX_COACH_COURRIEL` | `adresse@…` | Coach assigné par défaut après un paiement (doit être dans `RUNAX_COACHS`) |
| `RUNAX_RESEND_URL` | (vide) | Essais seulement : autre adresse du service d'envoi (faux service local) |
| `RUNAX_CHRONO_JETON` | (secret) | Jeton du chronométreur partenaire pour `POST /api/partenaires/chrono/:id/passages` |
| `RUNAX_CLE_CHIFFREMENT` | (secret, 32 octets base64) | Chiffre les jetons Strava et Google en base. Sans elle, aucune connexion n'est proposée |
| `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` | (application Strava) | Adresse de retour : `RUNAX_ORIGINE/api/connexions/strava/retour` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | (application Google) | Portée `calendar.freebusy` ; retour : `RUNAX_ORIGINE/api/connexions/google/retour` |
| `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` | (application Microsoft Entra) | Agenda Microsoft 365 : permission déléguée `Calendars.ReadBasic` ; retour : `RUNAX_ORIGINE/api/connexions/microsoft/retour` |
| `RUNAX_STRAVA_BASE`, `RUNAX_GOOGLE_BASE`, `RUNAX_MICROSOFT_BASE` | (vide) | Essais seulement : faux services locaux |
| `RUNAX_VAPID_PUBLIQUE`, `RUNAX_VAPID_PRIVEE` | (créées par `npm run cles-vapid`) | Notifications sur le téléphone (Web Push). La clé privée est un secret ; la changer oblige chaque appareil à se réabonner |
| `RUNAX_VAPID_CONTACT` | `mailto:equipe@runax.ca` | Contact transmis aux services d'envoi (Google, Apple, Mozilla, Microsoft) |
| `RUNAX_PUSH_ORIGINES_ESSAI` | (vide) | Essais seulement : faux service d'envoi local |
| `RUNAX_PROXY_CONFIANCE` | `1` | Derrière un proxy (Hostinger, Nginx) : lire l'adresse du visiteur dans `X-Forwarded-For` pour les limites anti-abus. Sans proxy, laisser vide |
| `RUNAX_SAUVEGARDES` | (vide) | `0` désactive la sauvegarde quotidienne de la base (activée par défaut) |
| `RUNAX_SAUVEGARDES_JOURS` | `14` | Nombre de copies quotidiennes gardées dans `RUNAX_DONNEES/sauvegardes` |

Le mode `console` des courriels n'envoie rien et affiche les liens (jetons compris) dans la sortie
du serveur : **il ne doit jamais rester actif en ligne.**

## 3. Fond de carte

Par défaut, les tuiles viennent des serveurs OpenStreetMap, dont la politique d'usage n'autorise pas
un service public à fort trafic. Avant la mise en ligne, choisir un fournisseur :

- **Stadia Maps** (recommandé) : authentification par domaine, aucune clé dans le code.
  `RUNAX_TUILES_URL=https://tiles.stadiamaps.com/tiles/outdoors/{z}/{x}/{y}{r}.png`
  `RUNAX_TUILES_ATTRIBUTION=© Stadia Maps © OpenMapTiles © OpenStreetMap`
  Le style « outdoors » montre rues et sentiers. Enregistrer le domaine dans le tableau de bord Stadia.
- **MapTiler** : clé publique visible dans le navigateur, à restreindre au domaine dans leur tableau de bord.

Vérifier les conditions commerciales et la mention exacte exigée. La politique de sécurité du
contenu (CSP) autorise automatiquement l'hôte des tuiles configuré.

## 4. Photos

Stockées sur le disque du serveur (`RUNAX_DONNEES/photos`), servies seulement aux personnes autorisées
à voir la sortie. Le navigateur réduit chaque photo à 1600 px et la réencode ; le serveur retire en plus
tout bloc de métadonnées (EXIF, dont la position). Limites : 6 photos par sortie, 6 Mo par envoi, JPEG
après conversion. Pour un fort volume, un stockage objet (S3, R2) serait à brancher.

## 5. Boutique Shopify

La boutique connectée à cette session de travail (« My Store 2 ») n'est **pas** la boutique RUNAX :
elle n'a pas été utilisée. Pour relier la vraie boutique RUNAX :

1. Indiquer son domaine dans `RUNAX_SHOPIFY_DOMAINE` : l'application affiche alors un lien vers la boutique.
2. Pour afficher produits et panier dans l'application : dans l'administration Shopify, installer le
   canal « Headless » (ou une application personnalisée avec l'API Storefront), activer les droits de
   lecture des produits et de gestion du panier, puis copier le **jeton d'accès public Storefront**
   dans `RUNAX_SHOPIFY_JETON_STOREFRONT`.

Le paiement se fait toujours sur la page de paiement Shopify (`checkoutUrl`). RUNAX ne modifie ni
les produits, ni les prix, ni les paiements, et n'envoie aucune donnée sportive à Shopify.

## 6. Notifications sur l'écran verrouillé

Non construites. Les notifications existent dans l'application (cloche). Pour les recevoir écran
verrouillé : notifications web (clés VAPID générées sur le serveur ; sur iPhone, seulement si
l'application est ajoutée à l'écran d'accueil, iOS 16.4 ou plus) ou notifications natives
(APNs et Firebase Cloud Messaging) avec l'application Capacitor.

## 7. Montres et santé

Aucune intégration active. Chacune demande un accès partenaire ou l'application native :
Apple Santé et Apple Watch (compte développeur Apple, capacité HealthKit), Health Connect (Android),
Garmin Connect Developer Program, COROS, Polar AccessLink, Suunto, Fitbit Web API, Strava API.
L'import et l'export GPX fonctionnent déjà.

## 8. Avant d'ouvrir au public

- Fournisseur de carte et de courriel configurés, `RUNAX_COOKIE_SECURE=1`, mode console désactivé.
- Textes légaux : politique de confidentialité (position, photos, ressentis), conditions d'utilisation,
  délai de conservation après suppression (aujourd'hui : suppression immédiate).
- Comptes de l'équipe (`RUNAX_ADMINS`) et coachs (`RUNAX_COACHS`) déclarés.
- Essais sur téléphones réels (voir `../mobile/README.md`).

## Paiement du coaching par la boutique Shopify (lot 4)

1. Créer dans la boutique RUNAX existante deux produits « coaching » aux prix déjà fixés (109 $ et
   199 $ CA par mois) avec un SKU chacun ; renseigner `RUNAX_SKU_COACHING_1` et `RUNAX_SKU_COACHING_2`.
2. Dans l'application Shopify de RUNAX, abonner l'adresse `RUNAX_ORIGINE/api/webhooks/shopify` aux
   sujets `orders/paid`, `orders/cancelled` et `refunds/create` ; copier le secret de signature dans
   `RUNAX_SHOPIFY_WEBHOOK_SECRET`.
3. Chaque paiement active le suivi 31 jours (ou le prolonge) ; sans renouvellement, il s'arrête à
   l'échéance. Le client doit utiliser l'adresse de son compte RUNAX, confirmée.
4. Faire un premier achat réel de test (puis le rembourser) et vérifier dans Équipe › Dossiers que le
   suivi s'active puis se termine.

## Essais sur téléphone

Voir `ESSAIS-TELEPHONE.md` : protocole, mode « Essai terrain » et seuils des verdicts.
