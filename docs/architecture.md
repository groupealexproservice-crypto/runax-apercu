# Architecture

## Pile

- **Next.js 16** (App Router), **React 19**, **TypeScript 6** en mode strict (`noUncheckedIndexedAccess`).
- Les pages de contenu sont rendues à la requête. Les outils fonctionnent dans le navigateur. Les comptes, le journal et la
  communauté utilisent un stockage local (voir ci-dessous).
- Tests : **Vitest** (unitaires), **Playwright** et **axe-core** (bout en bout, accessibilité). La CI lance les deux à
  chaque envoi (jobs `qualite` et `parcours` de `.github/workflows/plateforme-ci.yml`), ainsi que le contrôle de démarrage
  du serveur construit (`npm run verif:demarrage`).
- Qualité : ESLint 9 (règles Next.js), Prettier, script de vérification de marque.

## Rendu

Toutes les routes sont rendues à la requête (`connection()` dans `app/layout.tsx`). Ce choix est imposé par le nonce du
CSP : un nonce n'existe qu'au rendu dynamique.

## Sécurité

- `proxy.ts` : nonce unique par requête, CSP stricte (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`).
- `next.config.ts` : HSTS, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, sans `X-Powered-By`.
- Les clés restent côté serveur. Aucune clé n'est dans le dépôt.
- Mots de passe : scrypt (N=16384, r=8, p=1) avec sel aléatoire. Une connexion à un courriel inconnu effectue le même calcul,
  pour ne pas révéler si un compte existe.
- Sessions : jeton aléatoire de 32 octets dans le témoin `runax-session` (httpOnly, `secure` en production, `sameSite=lax`,
  30 jours). Le serveur ne garde que l'empreinte SHA-256 du jeton.
- Limitation des tentatives : fenêtres glissantes en mémoire, par adresse (dernier saut de `X-Forwarded-For`) et, pour la
  connexion, par courriel. Elles repartent de zéro au redémarrage.
- Chaque action serveur (`lib/actions/*`) vérifie l'identité et les droits elle-même : une action peut être appelée
  directement, en dehors du formulaire.

## Comptes, journal et communauté

- **Stockage** : un fichier JSON, dans `RUNAX_DATA_DIR` (`lib/serveur/stockage.ts`). Écriture atomique (fichier temporaire
  puis renommage), permissions restrictives, transactions sérialisées dans le processus. Un fichier illisible n'est jamais
  écrasé : l'erreur est signalée.
- **Dépôts** (`lib/serveur/depots/`) : les règles métier ne lisent plus le fichier directement. Elles passent par une
  interface de dépôts, un par ensemble de données (comptes, sessions, sorties, blocages, signalements, journal d'équipe,
  plans, coachs, affectations, programmes), dans une lecture (`lire`) ou une transaction (`transaction`). Les règles sont
  écrites une seule fois. Deux adaptateurs : le fichier JSON (`depots/json.ts`, par défaut), qui applique les mêmes refus
  d'unicité que les contraintes de la base, et PostgreSQL (`depots/postgres.ts`), choisi par `RUNAX_STOCKAGE=postgres`
  (`depots/configuration.ts`). Avec PostgreSQL, une écriture est une transaction READ COMMITTED avec verrous de ligne
  (`SELECT … FOR UPDATE`) là où une règle relit avant d'écrire, rejouée au plus trois fois sur interblocage ; une lecture
  est une transaction REPEATABLE READ en lecture seule. Les deux adaptateurs passent les mêmes suites de tests
  (`tests/partages/` : contrat des dépôts, coaching, plans enregistrés, écritures simultanées), et les parcours navigateur
  tournent sur les deux. Les écritures simultanées (limite de plans, une affectation ouverte par athlète, comptes en
  double, versions de programme, signalements en double) sont réellement parallèles sur PostgreSQL : retirer un verrou
  de ligne fait échouer ces tests.
- **Démarrage** (`lib/serveur/demarrage.ts`, `instrumentation.ts`) : un stockage inconnu ou incomplet arrête le serveur ;
  avec PostgreSQL, une base qui ne répond pas ou dont le schéma n'est pas à la version du code (`VERSION_SCHEMA`) aussi,
  avant la première requête. La chaîne de connexion n'est jamais affichée.
- **Schéma PostgreSQL** (`db/migrations/`) : une table par ensemble du fichier, identifiants en texte, colonne `ordre`
  pour garder l'ordre d'insertion, suppression en cascade des données d'un compte (la trace d'équipe reste). Les
  unicités sont des contraintes : courriel, pseudo normalisé, une affectation ouverte par athlète, un signalement ouvert
  par personne et par contenu. `scripts/db-migrer.mjs` applique chaque migration une seule fois, dans une transaction,
  sous verrou consultatif, et refuse une migration modifiée après son application. Il ne sert qu'en local et dans
  l'intégration continue : aucune base hébergée n'existe.
- **Retour au fichier** : tant que la porte G5 n'est pas franchie, le fichier JSON reste le stockage par défaut ; revenir
  en arrière consiste à retirer `RUNAX_STOCKAGE=postgres`, ou, après de nouvelles écritures dans la base, à exporter la
  base vers un nouveau fichier (`docs/migration-donnees.md`).
- **Migration des données** (`lib/serveur/migration/`, `scripts/migrer-donnees.ts`) : analyse du fichier (forme, types,
  textes et dates que PostgreSQL refuserait ou altérerait, unicités, références, contraintes partielles), import tout
  ou rien dans une base migrée et vide, relecture et comparaison des empreintes SHA-256 avant validation, export vers
  un nouveau fichier sans écrasement. Les rapports ne citent aucune valeur. Seules les données fictives passent
  (comptes `test-…@example.test`) : lever ce garde-fou demande l'accord écrit de la porte G5 et une modification du
  code. La CI répète la migration complète deux fois (`npm run donnees:repetition`).
- **Limite assumée** : un seul processus, un dossier local persistant. Ce stockage ne convient pas à un hébergement sans
  état (fonctions serverless) ni à plusieurs instances. La cible décidée (D4) est un PostgreSQL géré, hébergé à Montréal ;
  le fournisseur sera choisi après l'évaluation des facteurs relatifs à la vie privée (EFVP). Aucune base hébergée n'existe
  et aucune donnée réelle n'a été migrée.
- **Droits de lecture** (`lib/serveur/vue.ts`, `lib/domain/communaute.ts`) : une sortie privée n'est visible que de son
  auteur. Une sortie partagée est visible des membres connectés, sauf blocage. L'équipe ne voit une sortie privée que si elle
  fait l'objet d'un signalement ouvert.
- **Export et suppression** : export JSON (plans enregistrés inclus), sans mot de passe ni empreinte de session. La suppression
  retire le compte, ses sessions, ses sorties avec leurs commentaires et bravos, ses blocages, ses plans enregistrés et ses
  signalements ; les signalements visant son
  contenu sont conservés sans ce contenu. La suppression laisse une entrée « compte supprimé » dans le journal d'audit, sans courriel ni pseudo.
- **Journal d'audit** (`lib/serveur/audit.ts`) : trace des décisions de modération et des suppressions de compte. Chaque entrée est écrite dans la même transaction que l'action, et ne contient aucun texte saisi. La page `/administration/journal` le présente à l'équipe.
- **Plans enregistrés** (`lib/serveur/plans-enregistres.ts`) : une liste par compte, au plus 10. Le serveur régénère chaque plan à partir de paramètres vérifiés ; le navigateur ne fournit jamais les séances. Une personne ne voit et ne supprime que ses plans (`/mon-espace/plans`). Elle peut modifier les paramètres d'un plan (le contenu est régénéré, l'identifiant et la date de création sont gardés), en copier un (la copie compte dans la limite) et le placer dans un calendrier (`/mon-espace/plans/[id]/calendrier`) : le calendrier ne stocke aucune date et n'envoie aucun rappel.
- **Rôle coach et suivi** (`lib/serveur/coaching.ts`, `lib/actions/coaching.ts`) : l'équipe accorde le rôle et propose une affectation ; l'athlète accepte ou refuse ; le coach rédige, puis publie. Les règles sont vérifiées côté serveur à chaque action, à partir de la session. Les décisions de l'équipe sont inscrites dans le journal d'audit. Les avis affichés après une décision viennent d'une liste fixe (`lib/domain/coaching.ts`), jamais d'un texte présent dans l'adresse.
- **Versions des programmes** (verrou optimiste) : une modification ou un changement de statut transmet la version lue avec la page (date de modification du programme). Si le programme a changé entre-temps, dans un autre onglet ou sur un autre appareil, l'écriture est refusée au lieu d'écraser la version la plus récente, et le texte saisi reste affiché. Le coach publie donc ce qu'il a vu. Chaque écriture change la version, même deux écritures dans la même milliseconde.
- **Données structurées** (`lib/donnees-structurees.ts`, `components/seo/DonneesStructurees.tsx`) : organisation et site sur l'accueil, fiche de cours sur chaque cours. Aucune note, aucun avis, aucune offre, aucun logo : le dépôt ne contient qu'une version SVG du logo. Le script porte le nonce du CSP.
- **Données de test** : `.donnees-e2e/`, vidé avant chaque série Playwright.

## Courriels (couche d'envoi)

Construite pour A1 (1re partie), selon les décisions D3 et D16 du 12 décembre 2026. **Aucune fonction de l'application
n'envoie encore de courriel** : la file d'envoi, la réinitialisation et le changement du mot de passe, la vérification de
l'adresse et les gabarits relèvent de la 2e partie d'A1, qui n'est pas construite.

- **Port** (`lib/serveur/courriel/`) : le code appelle `envoiCourriel().envoyer({ a, sujet, texte, html })` et ne connaît
  pas le fournisseur. L'envoi rend un identifiant.
- **Adaptateurs** : console (développement : n'affiche que le domaine du destinataire, le sujet et la longueur du texte,
  jamais l'adresse ni le contenu), mémoire (tests) et SMTP (nodemailer : TLS 1.2 au minimum, délais de 10 à 20 s, accès
  aux fichiers et aux URL désactivés). Une erreur SMTP est rapportée avec son code, sans la réponse du serveur ni
  l'adresse.
- **Contrôles communs** (`controles.ts`) : une seule adresse valide par message, sujet de 200 caractères au plus sans saut
  de ligne, texte obligatoire. Hors production, un destinataire hors de la liste blanche
  (`RUNAX_COURRIEL_DOMAINES_AUTORISES`) est refusé avant tout envoi.
- **Configuration** (`configuration.ts`, variables `RUNAX_COURRIEL_*` et `RUNAX_SMTP_*` décrites dans `.env.example`) :
  - hors production : mode console par défaut ; le mode smtp exige la liste blanche, pour qu'aucun essai n'atteigne une
    vraie personne ;
  - en production (`RUNAX_ENVIRONNEMENT=production`) : mode smtp, vers Amazon SES dans la région ca-central-1 seulement
    (D3), connexion chiffrée (starttls ou tls) et authentifiée, sans liste blanche, expéditeur sur un sous-domaine dédié
    du domaine principal, ni le domaine principal ni l'hôte du site (D16, vérifié par `lib/plateforme.ts`).
- **Contrôle au démarrage** (`instrumentation.ts`, `lib/serveur/demarrage.ts`) : une configuration refusée arrête le
  serveur (code 1) avant la première requête. Le message nomme la variable en cause, jamais sa valeur. Aucune variable
  ne permet de sauter ce contrôle. Sans `RUNAX_ENVIRONNEMENT=production`, un serveur construit démarre en mode console et
  affiche un avertissement : aucun message ne part.
- **Tests** : `tests/unit/courriel.test.ts` vérifie la configuration, les contrôles, l'adaptateur console et l'envoi SMTP
  vers un capteur local (`smtp-server`, sur 127.0.0.1, démarré par le test lui-même : aucun service externe, dans la CI
  comme en local). `npm run verif:demarrage` démarre le serveur construit avec quinze configurations différentes
  (treize sans base PostgreSQL ; identifiants fictifs, aucun envoi).
- **Hors du dépôt, non fait** : compte Amazon SES, enregistrements DNS du sous-domaine d'envoi (SPF, DKIM, DMARC). Ils
  demandent une autorisation : création de compte et modification du DNS sont interdites sans accord écrit.

## Domaine du site

Le nom reste RUNAX ; seule l'extension du domaine changera, choisie à la mise en ligne. `lib/plateforme.ts` lit
l'adresse publique (`NEXT_PUBLIC_SITE_URL`) et le domaine principal (déduit, ou `RUNAX_DOMAINE_PRINCIPAL`). En
production, une adresse absente, en http ou sans nom de domaine arrête le serveur au démarrage. Toutes les pages, y
compris `robots.txt` et `sitemap.xml`, sont rendues à la demande : l'adresse n'est jamais figée au build. Détails et
marche à suivre : `docs/deploiement.md`, section « Domaine ».

## Domaine pur

`lib/domain/` ne dépend ni du DOM ni de l'horloge : les horodatages sont fournis par l'appelant. Les fonctions sont testées
dans `tests/unit/`. Les interfaces (`components/`) n'y ajoutent que l'affichage.

| Module                        | Rôle                                                                   |
| ----------------------------- | ---------------------------------------------------------------------- |
| `temps.ts`                    | Lecture et affichage des temps et allures                              |
| `riegel.ts`                   | Estimation de temps sur une autre distance (estimation, pas promesse)  |
| `intervalles.ts`, `chrono.ts` | Minuteur d'efforts et chronomètre à horodatages                        |
| `taxes.ts`                    | TPS 5 % et TVQ 9,975 % (Québec), montants en cents                     |
| `plan.ts`                     | Générateur de plan d'exemple, validé et testé                          |
| `plans-enregistres.ts`        | Champs d'un plan enregistré, titre, limite par compte                  |
| `calendrier-plan.ts`          | Séances d'un plan placées dans des semaines, à partir d'un lundi (UTC) |
| `videotheque.ts`              | Filtres, recherche et tri, sans accents ni casse                       |
| `traces.ts`, `fit.ts`         | Lecture GPX, TCX et FIT, résumé de sortie, profil d'altitude           |
| `validation.ts`               | Champs de formulaire, dates du jour à Montréal                         |
| `comptes.ts`                  | Pseudo, courriel, mot de passe, âge minimal, version de la politique   |
| `sorties.ts`                  | Types de sortie, saisie validée, allure et vitesse calculées           |
| `coaching.ts`                 | Rôle coach, affectations, statuts et visibilité des programmes         |
| `communaute.ts`               | Visibilité, bravos, commentaires, signalements, pagination             |

## Contenu

- `lib/contenu/` : pages de contenu (types dans `types.ts`), registre dans `index.ts`.
- `lib/navigation.ts` : carte du site utilisée par l'en-tête, le pied, le plan du site, le sitemap et la recherche d'Alex.
- `lib/seo.ts` : chemins hors indexation (espace personnel, administration, profils et sorties des membres), utilisés par
  `robots.txt` et le plan du site.
- `messages/fr.json` : libellés d'interface. La version anglaise n'est pas publiée (`publishedLocales`).

## À venir (non construit)

Base de données PostgreSQL gérée, hébergée à Montréal (D4, fournisseur choisi après l'EFVP), pour remplacer le stockage
local : l'adaptateur existe et tourne en local et en CI, mais aucune base hébergée n'existe et aucune donnée n'a été
migrée ; fonctions qui envoient des courriels
(réinitialisation du mot de passe, vérification de l'adresse, notifications : la couche d'envoi existe, mais aucune fonction
ne l'utilise et aucun fournisseur n'est configuré), abonnements (Stripe, mode test), vidéos (fournisseur à choisir : la variable `VIDEO_PROVIDER` accepte local, cloudflare ou mux, mais aucune intégration n'est construite)
connecteurs de montres (aucun n'est actif). Voir `docs/feuille-de-route.md`.
