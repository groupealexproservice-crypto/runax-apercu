# Cartographie et feuille de route BENEX ATHLETIC

_État vérifié le 26 décembre 2026 dans le dépôt `groupealexproservice-crypto/runax-apercu`, à partir du commit `e1f8cf9`
(branche `claude/runax-audit-dev-8k40nr`). Ce document sert de point de reprise pour tous les agents : il dit ce qui
existe, ce qui manque et dans quel ordre avancer. Il ne remplace ni `docs/architecture-benex.md` (les huit espaces), ni
`docs/mise-en-ligne.md` (ce qu'il faut acheter et configurer), ni `docs/a-confirmer.md` (les décisions d'Alexandre)._

## 1. Qui travaille où

GitHub est la seule source commune. Aucun agent ne parle directement à un autre : la coordination passe par les
branches, les commits, les demandes de fusion et ce document.

| Branche                            | Auteur des commits                          | Contenu                                                                                     | État                                                |
| ---------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `claude/runax-audit-dev-8k40nr`    | Claude (session « Audit et développement ») | Application réunie (Next.js) : la version de référence                                      | Active, CI verte au 24 déc.                         |
| `claude/benex-direction-technique` | Claude (direction technique, 26 déc.)       | Cette cartographie et les tâches de la section 5                                            | Nouvelle, partie de `e1f8cf9`                       |
| `feature/challenges-and-recap`     | Claude (25 déc.)                            | Challenges vérifiés de bout en bout, accessibilité au clavier ; 18 commits devant `e1f8cf9` | Active, non fusionnée                               |
| `cursor/benex-*-3ed8` (PR 13 à 19) | Cursor Agent (19 déc.)                      | Ancienne version : second facteur, paiement, moteur, interface, poste de pilotage           | Reprise dans la version réunie ; PR encore ouvertes |
| `codex/*` (PR 10, 11)              | compte du dépôt (19 déc.)                   | Sécurité des sessions, commandes à 35 $                                                     | Fusionnées dans `codex/benex-athletic-20261218`     |
| `plateforme-*`, PR 2 à 9           | compte du dépôt, Claude, Cursor (déc.)      | Anciens projets (thème Shopify, plateforme Astro)                                           | Hors de l'application actuelle                      |
| `main`                             | compte du dépôt                             | Marque et huit espaces (PR 12), à `f0ab6e4`                                                 | Aucune fusion sans l'accord écrit d'Alexandre       |

**Grok** : aucun commit, aucune branche et aucune demande de fusion ne portent son nom ni son adresse. Les commits
signés par le compte du dépôt peuvent venir de n'importe quel outil, Grok compris, sans qu'on puisse le dire. Pour que
son travail soit repérable, il lui suffit de signer ses commits (auteur « Grok ») ou de préfixer ses branches
(`grok/…`), et d'écrire ses décisions dans `docs/decisions.md`.

## 2. Outils réellement disponibles pour la direction technique

| Outil                                   | Disponible                      | Sert à                                                                 |
| --------------------------------------- | ------------------------------- | ---------------------------------------------------------------------- |
| GitHub (lecture, branches, envoi)       | Oui                             | Code, branches, CI ; pas de fusion dans `main` sans accord             |
| Node 22, Python, PostgreSQL 16 en local | Oui                             | Construire, tester, migrer une base de test                            |
| Navigateur de test (Playwright, Chrome) | Non : téléchargement refusé     | Les parcours et Lighthouse tournent dans la CI GitHub seulement        |
| Base hébergée, Railway, Supabase        | Non branchés au projet          | Choix du fournisseur après l'EFVP (`docs/mise-en-ligne.md`, point 1.6) |
| Stripe                                  | Code prêt, clés absentes, coupé | Paiement réel après l'accord d'Alexandre                               |
| API des montres (Garmin, COROS, …)      | Aucun accès développeur         | Demandes d'accès à faire par Alexandre au nom de l'entreprise          |
| Comptes Apple et Google développeur     | Aucun                           | Publication d'une application mobile                                   |

## 3. Cartographie par module

Règle de calcul : un élément compte comme **fait** quand une page ou une fonction serveur existe dans le dépôt **et**
qu'un test automatisé la couvre. « Partiel » compte pour un demi. Tout est en aperçu : rien n'est ouvert au public.

Statuts : **TERMINÉ ET TESTÉ** (construit, testé, dans la version de référence) · **EN DÉVELOPPEMENT** (branche
active) · **PRÉPARÉ** (code prêt mais coupé, ou document prêt) · **BLOQUÉ** (attend un accès, une clé ou une
décision) · **NON COMMENCÉ**.

Les neuf modules de la directive du 26 décembre se rangent dans les huit espaces existants, sans les remplacer.

### Espace Athlète (espace Athlète, `/mon-espace`) — 7,5 sur 8

| Élément                   | Statut           | Preuve                                                                 |
| ------------------------- | ---------------- | ---------------------------------------------------------------------- |
| Tableau de bord           | TERMINÉ ET TESTÉ | `/mon-espace`                                                          |
| Profil sportif            | TERMINÉ ET TESTÉ | `/mon-espace/onboarding`, `lib/domain/onboarding.ts`                   |
| Historique des activités  | TERMINÉ ET TESTÉ | `/mon-espace/sorties`, import GPX, TCX, FIT, suivi en direct           |
| Analyse des performances  | TERMINÉ ET TESTÉ | `/mon-espace/performance` (sommes et comparaisons, pas de physiologie) |
| Objectifs et compétitions | Partiel          | Objectif dans le profil ; aucun calendrier de compétitions             |
| Calendrier d'entraînement | TERMINÉ ET TESTÉ | `/mon-espace/plans/[id]/calendrier`                                    |
| Suivi de progression      | TERMINÉ ET TESTÉ | `lib/domain/fenetres.ts`, `lib/domain/prevu-realise.ts`                |
| Records personnels        | TERMINÉ ET TESTÉ | `lib/domain/records.ts`                                                |

### BENEX AI COACH (espace Aide au plan, `/entrainement/plans`) — 3,5 sur 9

| Élément                          | Statut           | Preuve ou manque                                                                  |
| -------------------------------- | ---------------- | --------------------------------------------------------------------------------- |
| Intelligence artificielle        | NON COMMENCÉ     | L'assistant « Alex » est coupé par défaut (règles seulement) ; PR 3 non fusionnée |
| Plans personnalisés              | Partiel          | Générateur par règles, présenté comme « exemple » (`lib/domain/plan.ts`)          |
| Adaptation dynamique des séances | NON COMMENCÉ     | —                                                                                 |
| Analyse de la charge             | TERMINÉ ET TESTÉ | `lib/domain/charge.ts`, monotonie et rapport aigu/chronique                       |
| Analyse de la récupération       | TERMINÉ ET TESTÉ | Bilans sous accord exprès (`lib/domain/recuperation.ts`)                          |
| Ajustement des intensités        | NON COMMENCÉ     | —                                                                                 |
| Préparation aux compétitions     | NON COMMENCÉ     | —                                                                                 |
| Recommandations expliquées       | Partiel          | Les alertes disent leur raison ; pas de recommandation de séance                  |
| Prévention de la surcharge       | TERMINÉ ET TESTÉ | Alertes au coach, validées par une personne (`lib/serveur/pilotage.ts`)           |

### BENEX PERFORMANCE LAB (espace Charge, `/mon-espace/performance`) — 3,5 sur 9

| Élément                        | Statut           | Preuve ou manque                                                      |
| ------------------------------ | ---------------- | --------------------------------------------------------------------- |
| Analyse physiologique          | NON COMMENCÉ     | —                                                                     |
| Estimation de la VO2 max       | NON COMMENCÉ     | —                                                                     |
| Seuils                         | NON COMMENCÉ     | —                                                                     |
| Zones cardiaques               | NON COMMENCÉ     | La fréquence cardiaque n'est gardée que sous accord « santé »         |
| Allures                        | TERMINÉ ET TESTÉ | `lib/domain/allures.ts`, calculateur d'allure                         |
| Variabilité cardiaque          | BLOQUÉ           | Aucune montre connectée : aucune donnée de variabilité                |
| Indicateurs de fatigue         | TERMINÉ ET TESTÉ | `lib/domain/fenetres.ts`, `lib/domain/charge.ts`                      |
| Prédictions de performance     | TERMINÉ ET TESTÉ | Formule de Riegel, affichée comme estimation (`lib/domain/riegel.ts`) |
| Modélisation de la progression | Partiel          | Tendances du journal, sans modèle                                     |

### BENEX COACHING (espace Entraîneurs, `/mon-espace/coach`) — 6,5 sur 7

| Élément                    | Statut           | Preuve                                                       |
| -------------------------- | ---------------- | ------------------------------------------------------------ |
| Espace entraîneur          | TERMINÉ ET TESTÉ | `/mon-espace/coach`, `/mon-espace/pilotage`                  |
| Gestion des athlètes       | TERMINÉ ET TESTÉ | Affectations proposées par l'équipe, acceptées par l'athlète |
| Communication              | TERMINÉ ET TESTÉ | `/mon-espace/messages`, journal des accès de l'équipe        |
| Création de programmes     | TERMINÉ ET TESTÉ | `lib/serveur/coaching.ts`                                    |
| Suivi des performances     | TERMINÉ ET TESTÉ | Poste de pilotage et alertes                                 |
| Gestion des abonnements    | PRÉPARÉ          | Stripe Checkout, webhook et portail branchés, paiement coupé |
| Coaching humain à distance | TERMINÉ ET TESTÉ | Ensemble des éléments ci-dessus                              |

### BENEX HEALTH & RECOVERY (espaces Athlète et Académie) — 4 sur 8

| Élément              | Statut           | Preuve ou manque                                                       |
| -------------------- | ---------------- | ---------------------------------------------------------------------- |
| Sommeil              | TERMINÉ ET TESTÉ | Bilans de récupération                                                 |
| Récupération         | TERMINÉ ET TESTÉ | Bilans et alertes, accord exprès                                       |
| Nutrition            | NON COMMENCÉ     | —                                                                      |
| Hydratation          | NON COMMENCÉ     | —                                                                      |
| Mobilité             | Partiel          | Fiches Santé (information générale, à valider par un kinésithérapeute) |
| Renforcement         | Partiel          | Fiches et vidéothèque (vidéos « à produire »)                          |
| Suivi du bien-être   | TERMINÉ ET TESTÉ | Fatigue dans les bilans                                                |
| Alertes de surcharge | TERMINÉ ET TESTÉ | Poste de pilotage                                                      |

### BENEX COMMUNITY (espace Communauté, `/communaute`) — 6,5 sur 7

| Élément                   | Statut                                    | Preuve                                                    |
| ------------------------- | ----------------------------------------- | --------------------------------------------------------- |
| Communauté internationale | Partiel                                   | Français et anglais construits, anglais éteint par défaut |
| Clubs et groupes          | TERMINÉ ET TESTÉ                          | `/communaute/clubs`                                       |
| Challenges                | TERMINÉ ET TESTÉ (suite en développement) | `/communaute/challenges` ; `feature/challenges-and-recap` |
| Classements               | TERMINÉ ET TESTÉ                          | Sorties partagées, Strava écarté                          |
| Partage d'activités       | TERMINÉ ET TESTÉ                          | Fil, bravos, commentaires                                 |
| Interactions sociales     | TERMINÉ ET TESTÉ                          | Commentaires, blocages, signalements, modération motivée  |
| Événements                | TERMINÉ ET TESTÉ                          | `/communaute/evenements`                                  |

### BENEX CONNECT (`/mon-espace/connexions`) — 1,5 sur 5

| Élément                     | Statut           | Preuve ou manque                                                 |
| --------------------------- | ---------------- | ---------------------------------------------------------------- |
| Synchronisation des montres | BLOQUÉ           | Aucun accès développeur ; l'écran montre « aucune connexion »    |
| Import des activités        | TERMINÉ ET TESTÉ | GPX, TCX, FIT lus dans le navigateur, sans envoyer les positions |
| Applications partenaires    | BLOQUÉ           | Strava : règles écrites (`docs/conformite.md`), aucun accès      |
| Gestion des autorisations   | Partiel          | Accords exprès et écran des connexions ; pas encore d'OAuth      |
| Centralisation des données  | NON COMMENCÉ     | Dépend des connexions                                            |

### BENEX BUSINESS & ADMINISTRATION (espace Pilotage, `/administration`) — 5,5 sur 9

| Élément                   | Statut           | Preuve ou manque                                                     |
| ------------------------- | ---------------- | -------------------------------------------------------------------- |
| Administration générale   | TERMINÉ ET TESTÉ | `/administration`, journal des décisions                             |
| Utilisateurs              | TERMINÉ ET TESTÉ | `/administration/comptes`                                            |
| Entraîneurs               | TERMINÉ ET TESTÉ | `/administration/coachs`                                             |
| Abonnements et paiements  | PRÉPARÉ          | `/administration/abonnements`, Stripe coupé                          |
| Statistiques commerciales | NON COMMENCÉ     | —                                                                    |
| Support client            | Partiel          | Adresse de contact ; aucun outil de suivi des demandes               |
| Partenaires               | NON COMMENCÉ     | —                                                                    |
| Supervision technique     | TERMINÉ ET TESTÉ | `/api/sante`, sauvegardes contrôlées, démarrage contrôlé             |
| Sécurité et conformité    | TERMINÉ ET TESTÉ | Second facteur chiffré, limites, export, registre, EFVP en brouillon |

**Espaces Stages et Académie** : le moteur de places et de liste d'attente des stages est testé, mais le catalogue est
vide ; l'Académie a ses modules et le profil de coureur. Ils ne figurent pas comme modules dans la directive et restent
en place.

## 4. Feuille de route priorisée

Ordre fixé par les dépendances. Chaque ligne marquée **(Alexandre)** attend une décision ou un accord écrit.

### P0 — Avant d'ouvrir les comptes au public

1. Choisir l'adresse du site, nommer la personne responsable des renseignements personnels, terminer et signer l'EFVP
   **(Alexandre)** ; voir `docs/mise-en-ligne.md`, sections 1 et 2.
2. Fusionner les travaux en cours dans une seule branche de référence : `feature/challenges-and-recap` dans
   `claude/runax-audit-dev-8k40nr`, puis cette branche ; ensuite seulement `main` **(Alexandre)**.
3. Fournisseurs hébergés (application, PostgreSQL à Montréal, courriels SES, coffre des clés dont
   `RUNAX_CLE_SECOND_FACTEUR`) **(Alexandre)**.
4. Relecture juridique et validation du palmarès et des contenus de santé **(Alexandre)**.

### P1 — Modèle économique

5. **Formules d'abonnement (décision Alexandre)** : la directive du 26 décembre propose FREE, PLUS à 14,99 $,
   PERFORMANCE à 29,99 $ et HUMAN COACHING à 35 $ ; le code n'a aujourd'hui qu'une formule, le coaching à 35 $
   (décision du 22 décembre). Avant de coder des droits par formule, il faut décider ce que contient chaque formule
   payante, car PLUS et PERFORMANCE n'ont pas encore de fonction réservée qui les justifie.
6. Une fois les formules décidées : table des droits par formule, changement de formule, résiliation, taxes par
   province (ou Stripe Tax), devises. Paiement réel seulement après l'accord écrit.
7. Étude de viabilité : coût d'une heure de coaching humain par athlète et par mois, coût d'un appel d'IA par athlète,
   seuil de rentabilité de chaque formule. À faire avec les chiffres réels d'Alexandre.

### P2 — Performance Lab et AI Coach, par étapes vérifiables

8. Zones d'allure : déjà faites à partir d'une sortie réelle du journal (`lib/domain/allures.ts`) ; reste à les
   relier aux séances du plan, toujours comme estimations.
9. Zones cardiaques à partir d'une fréquence maximale déclarée, sous l'accord « santé », marquées « déclaratif ».
10. Estimation de la VO2 max à partir d'une course (formules publiées, référence citée), marquée « estimation ».
11. Adaptation des séances par règles explicables (charge, récupération, séances manquées), validées par le coach pour
    les athlètes suivis ; une IA générative ne vient qu'ensuite, sans données Strava, avec supervision humaine.

### P3 — Connexions (études d'abord, rien n'est présenté comme fonctionnel)

12. Pour Garmin, COROS, Polar, Suunto, Fitbit, Apple Health, Android Health Connect et Strava : disponibilité de
    l'API, conditions d'accès, droit commercial, OAuth, limites, coûts, confidentialité, révocation. Les demandes
    d'accès se font au nom de l'entreprise **(Alexandre)**.
13. Apple Health et Health Connect demandent une application mobile : décider la technologie avant **(Alexandre)**.

### P4 — Étude de marché

14. Forces et faiblesses de Strava, Runna, TrainingPeaks, Garmin Connect, WHOOP, Nike Run Club, Apple Fitness, COROS
    Training Hub et Final Surge, à partir de sources publiques citées, sans copier interfaces ni contenus.

### Toujours

- Chaque fonction : code, tests, documentation, puis CI verte avant de dire « fait ».
- Aucune donnée fictive présentée comme réelle ; aucune estimation présentée comme un diagnostic.

## 5. Tâches faites le 26 décembre sur `claude/benex-direction-technique`

| Tâche                                    | Statut           | Preuve                                                                       |
| ---------------------------------------- | ---------------- | ---------------------------------------------------------------------------- |
| Secret du second facteur chiffré         | TERMINÉ ET TESTÉ | `lib/serveur/chiffrement-secret.ts`, `tests/unit/chiffrement-secret.test.ts` |
| Délai maximal des appels à Stripe (10 s) | TERMINÉ ET TESTÉ | `lib/serveur/stripe-http.ts`, `tests/unit/stripe-delai.test.ts`              |
| Cette cartographie et feuille de route   | TERMINÉ          | `docs/cartographie-benex.md`                                                 |

Prochaines tâches techniques possibles sans décision : zones cardiaques déclaratives (point 9), puis allures du plan
reliées aux zones (point 8), chacune avec ses tests.
