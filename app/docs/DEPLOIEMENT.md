# Mettre RUNAX en ligne

**État : rien n'est en ligne.** Ce guide liste ce qu'il faut fournir et régler. Aucune clé ne doit
être écrite dans le code : tout passe par les variables d'environnement du serveur.

## 1. Hébergement et domaine

- Un serveur Node.js 22.13 ou plus récent, avec un disque persistant (base SQLite et photos).
  Exemples : un petit serveur virtuel, Render, Fly.io ou Railway avec volume. **Décision à prendre.**
- Un domaine en HTTPS, par exemple `app.runax.ca` (le domaine `runax.ca` apparaît dans le site
  actuel ; ne rien modifier sans décision de RUNAX). Le GPS d'un téléphone n'est accordé qu'en HTTPS.
- Commande de démarrage : `cd app && npm start`. Le serveur écoute sur `HOST:PORT`.
- Sauvegardes : copier régulièrement `RUNAX_DONNEES` (fichier `runax.sqlite` et dossier `photos/`).

## 2. Variables d'environnement

| Variable | Exemple | Rôle |
|---|---|---|
| `PORT`, `HOST` | `8080`, `0.0.0.0` | Écoute du serveur |
| `RUNAX_DONNEES` | `/var/lib/runax` | Base de données et photos |
| `RUNAX_ORIGINE` | `https://app.runax.ca` | Adresse utilisée dans les liens des courriels |
| `RUNAX_COOKIE_SECURE` | `1` | Obligatoire derrière HTTPS ; active aussi l'en-tête HSTS |
| `RUNAX_CLE_CHIFFREMENT_ANCIENNE` | (vide) | Seulement pendant une rotation de clé : voir « Rotation de la clé » ci-dessous |
| `RUNAX_INSCRIPTION_DISCRETE` | `0` | `1` : l'inscription ne révèle pas si une adresse existe (l'interface doit gérer l'écran de vérification) |
| `RUNAX_PROXY_DE_CONFIANCE` | `1` | Derrière le proxy de l'hébergeur : l'adresse IP du client est lue dans `X-Forwarded-For` (sinon toutes les limites s'appliqueraient au proxy) |
| `RUNAX_LIMITE_INSCRIPTIONS_HEURE`, `RUNAX_LIMITE_ECHECS_IP`, `RUNAX_LIMITE_OUBLIS_HEURE` | `20`, `30`, `10` | Limites par adresse IP : comptes créés par heure, échecs de connexion sur 15 min, demandes « mot de passe oublié » par heure |
| `RUNAX_ADMINS` | `adresse@…` | Comptes de l'équipe RUNAX (Club, événements, défis, modération) |
| `RUNAX_COACHS` | `adresse@…` | Comptes coach. Un coach ne voit et ne valide que les athlètes de ses dossiers (assignés par l'équipe) |
| `RUNAX_COACH_NOM` | `Coach RUNAX` | Nom affiché du coach humain de l'offre payante. Alex est l'assistant IA : un nom contenant « Alex » est refusé (repli « Coach RUNAX ») |
| `ANTHROPIC_API_KEY` | (secret) | Facultatif. Active l'« Assistant RUNAX · IA ». Sans clé, l'assistant fonctionne en mode règles |
| `RUNAX_IA_MODELE` | (identifiant du modèle Claude) | Modèle utilisé par l'assistant. L'assistant IA ne s'active qu'avec la clé **et** le modèle |
| `RUNAX_IA_EFFORT` | `medium` | `low`, `medium` ou `high` : profondeur de réflexion et coût par message |
| `RUNAX_DOMAINE_TEST` | `exemple.test` | Domaine des comptes de test, séparés des vrais comptes |
| `RUNAX_TUILES_URL` | voir §3 | Fournisseur du fond de carte |
| `RUNAX_TUILES_ATTRIBUTION` | voir §3 | Mention exigée par le fournisseur |
| `RUNAX_COURRIEL_MODE` | `resend` | `console` (essais seulement) ou `resend` |
| `RESEND_API_KEY` | (secret) | Clé du service d'envoi de courriels |
| `RUNAX_COURRIEL_EXPEDITEUR` | `RUNAX <no-reply@runax.ca>` | Adresse d'envoi vérifiée |
| `RUNAX_CONTACT` | `contact@runax.ca` | Adresse affichée dans Aide et contact |
| `RUNAX_SHOPIFY_DOMAINE` | `xxxx.myshopify.com` | Boutique RUNAX (voir §5) |
| `RUNAX_SHOPIFY_JETON_STOREFRONT` | (jeton public Storefront) | Lecture des produits et création du panier |
| `RUNAX_STRAVA_CLUB` | `https://www.strava.com/clubs/…` | Lien vers le groupe Strava RUNAX, s'il existe |
| `RUNAX_ORIGINES_APP` | `capacitor://localhost` | Origines autorisées pour une application native embarquée |
| `RUNAX_SHOPIFY_WEBHOOK_SECRET` | (secret) | Secret de signature des webhooks de l'application Shopify (paiement du coaching). Sans lui, `/api/webhooks/shopify` refuse tout |
| `RUNAX_SKU_COACHING_PLAN`, `RUNAX_SKU_COACHING_SUIVI`, `RUNAX_SKU_COACHING_COMPLET` | SKU des produits | Plan (49 $ CA/mois), Suivi avancé (109 $ CA/mois), Complet (199 $ CA/mois), taxes applicables en sus. Anciens noms encore lus : `RUNAX_SKU_COACHING_1` = Suivi avancé, `_2` = Complet |
| `RUNAX_URL_COACHING_PLAN`, `_SUIVI`, `_COMPLET` (anciens : `_1`, `_2`) | `https://…/products/…` | Pages produit ouvertes par « Souscrire dans la boutique RUNAX » (navigateur seulement) |
| `RUNAX_COACH_COURRIEL` | `adresse@…` | Coach assigné par défaut après un paiement (doit être dans `RUNAX_COACHS`) |
| `RUNAX_RESEND_URL` | (vide) | Essais seulement : autre adresse du service d'envoi (faux service local) |
| `RUNAX_CHRONO_JETON` | (secret) | Jeton du chronométreur partenaire pour `POST /api/partenaires/chrono/:id/passages` |
| `RUNAX_CLE_CHIFFREMENT` | (secret, 32 octets base64) | Chiffre les jetons Strava et Google en base. Sans elle, aucune connexion n'est proposée |
| `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` | (application Strava) | Adresse de retour : `RUNAX_ORIGINE/api/connexions/strava/retour` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | (application Google) | Portée `calendar.freebusy` ; retour : `RUNAX_ORIGINE/api/connexions/google/retour` |
| `RUNAX_STRAVA_BASE`, `RUNAX_GOOGLE_BASE` | (vide) | Essais seulement : faux services locaux |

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

## Garde de démarrage et sauvegarde (revue de sécurité, lot A)

- **Refus de démarrer** : si `RUNAX_ORIGINE` commence par `https://` (ou si `RUNAX_ENV=production`), le serveur
  exige `RUNAX_COOKIE_SECURE=1` **et** `RUNAX_COURRIEL_MODE=resend`. Le mode console écrit les liens de compte
  (donc des jetons) dans les journaux : il reste réservé au développement local.
- **Sauvegarde cohérente** (base en mode WAL et photos, sans arrêter le serveur) :
  `node --disable-warning=ExperimentalWarning scripts/sauvegarde.mjs <dossier vide> [dossier de données]`.
  Le script affiche le résultat du contrôle d'intégrité et les décomptes (comptes, sorties, photos).
- **Restauration** : arrêter le serveur, remettre `runax.sqlite` et `photos/` dans le dossier de données,
  redémarrer, puis `scripts/sauvegarde.mjs --verifier <dossier>`. **Un exercice de restauration sur un
  environnement isolé, daté et consigné, reste à faire par une personne** : le test automatique ne couvre
  que la copie et sa lecture sur la machine de développement. Les clés (`RUNAX_CLE_CHIFFREMENT`, secrets)
  ne sont pas dans la sauvegarde : les conserver séparément.

## Limites anti-abus

Les quotas (connexion, inscription, mot de passe oublié, messages) sont **persistants** : ils sont dans la base
(`limites_evenements`, clés hachées) et survivent à un redémarrage. Ils sont donc aussi dans les sauvegardes. Derrière
un proxy d'hébergeur, régler `RUNAX_PROXY_DE_CONFIANCE=1` seulement si le proxy **remplace** `X-Forwarded-For`.

## Plafond de coût de l'assistant IA

- **1 $ US par mois pour toute l'application** (`RUNAX_IA_PLAFOND_USD`, mois en heure de Toronto) et 4 réponses IA
  par membre et par mois (`RUNAX_IA_MAX_APPELS_MEMBRE_MOIS`). Avant chaque appel, le serveur **réserve le coût maximal
  possible** (entrée estimée prudemment, sortie à 800 jetons, 3 itérations au plus) ; si le plafond serait dépassé,
  l'appel n'a pas lieu et le mode règles répond. Après l'appel, le coût réel (jetons rapportés par le fournisseur)
  remplace la réservation ; en cas d'échec sans rapport d'usage, le maximum réservé est compté.
- **À faire avant l'ouverture** : renseigner `RUNAX_IA_PRIX_ENTREE_USD_MTOK` et `RUNAX_IA_PRIX_SORTIE_USD_MTOK` avec le
  tarif réel du modèle choisi. Sans eux, des tarifs **majorants par hypothèse** (15 et 75 $ par million de jetons ; ce ne
  sont pas des tarifs publiés) sont utilisés : le plafond est alors atteint trop tôt, jamais trop tard.
- Le suivi du mois est lisible par un administrateur : `GET /api/admin/ia`. Limite connue : `fallbacks: 'default'` laisse
  le fournisseur répondre avec un autre modèle en cas de panne ; si ce modèle coûte plus cher que les tarifs configurés,
  le plafond n'est plus garanti : à vérifier avec le fournisseur ou à retirer.

## Paiement du coaching par la boutique Shopify (lot 4)

1. Créer dans la boutique RUNAX existante trois produits « coaching » aux prix du site runax.ca
   (Plan 49 $, Suivi avancé 109 $, Complet 199 $ CA par mois, taxes applicables en sus) avec un SKU chacun ;
   renseigner `RUNAX_SKU_COACHING_PLAN`, `RUNAX_SKU_COACHING_SUIVI` et `RUNAX_SKU_COACHING_COMPLET`.
   **Décision du propriétaire requise** : aucun produit n'est créé par l'application.
2. Dans l'application Shopify de RUNAX, abonner l'adresse `RUNAX_ORIGINE/api/webhooks/shopify` aux
   sujets `orders/paid`, `orders/cancelled` et `refunds/create` ; copier le secret de signature dans
   `RUNAX_SHOPIFY_WEBHOOK_SECRET` (variable d'environnement du serveur, jamais dans un fichier du dépôt).
3. Chaque paiement active le suivi 31 jours (ou le prolonge) ; sans renouvellement, il s'arrête à
   l'échéance. Le client doit utiliser l'adresse de son compte RUNAX, confirmée. Un panier qui contient
   plusieurs formules active la plus complète (Complet, puis Suivi avancé, puis Plan).
4. Vérification : **aucun achat réel**. Utiliser uniquement une commande de test (passerelle de test de
   Shopify, sans carte réelle) ou les appels signés de `tests/paiement.test.mjs`, puis vérifier dans
   Équipe › Dossiers que le suivi s'active puis se termine.

## Essais sur téléphone

Voir `ESSAIS-TELEPHONE.md` : protocole, mode « Essai terrain » et seuils des verdicts.

## Rotation de la clé de chiffrement des jetons de connexion
1. Faire une sauvegarde (`scripts/sauvegarde.mjs`) et la vérifier.
2. Générer une nouvelle clé (32 octets aléatoires, base64) **hors du dépôt** ; la placer dans `RUNAX_CLE_CHIFFREMENT`, et mettre l'ancienne dans `RUNAX_CLE_CHIFFREMENT_ANCIENNE`. Redémarrer : les anciennes valeurs restent lisibles.
3. `node --disable-warning=ExperimentalWarning scripts/rotation-cle.mjs` (à blanc : affiche des comptes seulement), puis `... --appliquer`.
4. Quand le bilan indique 0 à rechiffrer et 0 illisible, retirer `RUNAX_CLE_CHIFFREMENT_ANCIENNE` et redémarrer. Une valeur illisible interrompt tout (rien n'est écrit).
Jamais de clé dans le dépôt, un message ou un journal. Cet exercice n'a été mené que sur des bases de test.
