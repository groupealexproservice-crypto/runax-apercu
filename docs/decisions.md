# Journal des choix techniques

Ce journal consigne les choix techniques faits pendant le développement, avec leur raison et la façon de revenir en
arrière. Il ne remplace pas les décisions qui appartiennent à RUNAX (prix, fournisseurs, domaine, nom, ouverture au
public) : celles-ci restent dans `docs/a-confirmer.md` et dans le dossier du lot A, et aucune n'est prise ici.

Les numéros D… renvoient au dossier du lot A (par exemple D4 : PostgreSQL géré, hébergé à Montréal ; D16 : envoi des
courriels depuis un sous-domaine dédié). Les portes G… sont les étapes qui demandent un accord écrit (G5 : migration
des données réelles).

## A2 · PostgreSQL local et en intégration continue

### Une interface de dépôts, deux adaptateurs (A2.1, A2.3)

- **Choix** : les règles métier passent par une interface de dépôts (`lib/serveur/depots/`). Deux adaptateurs la
  réalisent : le fichier JSON (par défaut) et PostgreSQL (`RUNAX_STOCKAGE=postgres`).
- **Raison** : les règles sont écrites une seule fois et les mêmes suites de tests tournent sur les deux stockages
  (`tests/partages/`). Le fichier reste le stockage par défaut tant que la porte G5 n'est pas franchie.
- **Retour arrière** : retirer `RUNAX_STOCKAGE=postgres`.

### Migrations en fichiers SQL, appliquées par un script du dépôt (A2.2)

- **Choix** : `db/migrations/NNNN_nom.sql`, appliqués par `scripts/db-migrer.mjs` : une transaction par migration, un
  verrou consultatif, une empreinte par fichier ; une migration modifiée après son application est refusée.
- **Raison** : le besoin est simple (appliquer des fichiers dans l'ordre, une seule fois) et ne justifie pas une
  dépendance de plus. Le SQL reste lisible tel qu'il est exécuté.
- **Retour arrière** : aucune migration descendante n'est écrite. Avant une migration en production, un instantané de
  la base est une étape bloquante (A3).

### Conventions du schéma (A2.2)

- **Choix** : identifiants en texte (ceux du fichier JSON, repris tels quels), colonne `ordre` pour garder l'ordre
  d'insertion, suppression en cascade des données d'un compte (la trace d'équipe reste), unicités et contraintes
  partielles dans la base (courriel, pseudo normalisé, une affectation ouverte par athlète, un signalement ouvert par
  personne et par contenu).
- **Raison** : la migration des données copie les identifiants sans les transformer, et les pages gardent le même
  ordre d'affichage sur les deux stockages. Les règles d'unicité tiennent même sous écritures simultanées.

### Niveaux d'isolation (A2.3, A2.4)

- **Choix** : une écriture est une transaction READ COMMITTED avec `SELECT … FOR UPDATE` là où une règle relit avant
  d'écrire, rejouée au plus trois fois sur conflit de sérialisation ou interblocage ; une lecture est une transaction
  REPEATABLE READ en lecture seule.
- **Raison** : les verrous de ligne protègent exactement les règles qui en ont besoin (limite de plans, affectation
  ouverte, comptes en double, versions de programme, signalements en double). Les tests d'écritures simultanées
  échouent si l'on retire un de ces verrous.

### Refus de démarrer sur une base qui n'est pas à jour (A2.3)

- **Choix** : avec PostgreSQL, le serveur vérifie au démarrage que la base répond et que son schéma est à la version
  du code (`VERSION_SCHEMA`) ; sinon il s'arrête avant la première requête. La chaîne de connexion n'est jamais
  affichée.
- **Raison** : une erreur de configuration se voit au déploiement, pas chez une personne qui utilise la plateforme.

### Verrou optimiste des programmes (A2.4)

- **Choix** : une modification de programme transmet la version lue avec la page ; si le programme a changé entre-temps,
  l'écriture est refusée et le texte saisi reste affiché.
- **Raison** : le coach publie ce qu'il a vu, même avec deux onglets ou deux appareils.

### Outil de migration des données (A2.5)

- **Choix** : `lib/serveur/migration/` et `npm run donnees:migrer` : analyse complète avant import, import tout ou rien
  dans une base vide, relecture et comparaison d'empreintes SHA-256 avant validation, export vers un nouveau fichier
  sans écrasement. Mode d'emploi : `docs/migration-donnees.md`.
- **Garde-fou** : seules passent les données dont tous les comptes sont marqués comme fictifs (courriel en
  `@example.test`, pseudo en `test-`). Le lever demande l'accord écrit de la porte G5 et une modification du code,
  relue.
- **Raison** : une donnée que PostgreSQL refuserait ou modifierait en silence (caractère nul, demi-paire de
  substitution, date impossible, précision au-delà de la milliseconde, nombre infini) est signalée avant l'import, sans
  afficher sa valeur.
- **Exécution des scripts TypeScript** : `scripts/chargeur-ts.mjs` et la suppression des types intégrée à Node 22,
  plutôt qu'une dépendance comme tsx. `erasableSyntaxOnly` dans `tsconfig.json` interdit la syntaxe que Node ne sait
  pas supprimer (propriétés de paramètre, enums) ; une classe existante (`ErreurEnvoiCourriel`) a été réécrite pour
  s'y conformer, sans changement de comportement.

### Intégration continue (A2.2 à A2.5)

- **Choix** : un job `postgres` avec un PostgreSQL 16 jetable. Les tests qui demandent une base y sont obligatoires
  (`RUNAX_EXIGER_POSTGRES=1`) ; en local, sans `RUNAX_TEST_DATABASE_URL`, ils sont sautés. Le job applique les
  migrations deux fois, lance les tests, répète la migration des données deux fois, puis fait tourner la plateforme
  construite et les parcours navigateur sur PostgreSQL.
- **Raison** : un test sauté en CI passerait pour un test réussi.

## Domaine du site (13 décembre 2026)

### Le nom reste RUNAX ; seul le domaine est réglable

- **Décision de RUNAX** (13 décembre 2026) : le nom reste RUNAX. Seule l'extension du domaine changera
  (`runax.<extension>`), choisie à la mise en ligne. Une première version rendait aussi le nom configurable ; elle a
  été retirée avant tout commit, à la demande de RUNAX.
- **Choix** : l'adresse publique vient de `NEXT_PUBLIC_SITE_URL`, comme avant ; `lib/plateforme.ts` en déduit le domaine
  principal (hôte sans `www.`), ou le lit dans `RUNAX_DOMAINE_PRINCIPAL` quand le site est servi depuis un autre
  sous-domaine. Aucune extension n'est imposée : le contrôle porte sur la forme (https, nom de domaine), pas sur le nom.
- **Raison** : une seule variable à renseigner le jour de la mise en ligne, et aucun domaine à chercher dans le code.
- **Retour arrière** : aucun ; sans variable, le comportement hors production est inchangé (`http://localhost:3000`).

### Règle D16 vérifiée de façon générique

- **Choix** : en production, l'expéditeur des courriels doit être sur un sous-domaine strict du domaine principal, et
  ni sur le domaine principal ni sur l'hôte du site (`www.` compris). Avant, le contrôle comparait à une valeur écrite
  en dur (`courriel.runax.ca`).
- **Raison** : la règle D16 reste la même (réputation d'envoi isolée du domaine principal) quel que soit le domaine
  choisi. Un domaine qui imite la fin du nom (`fauxrunax.example`) est refusé, comme un domaine sans rapport.
- **Retour arrière** : revenir à une constante ; les tests de `tests/unit/courriel.test.ts` décrivent les cas refusés.

### Adresse publique lue au démarrage, jamais figée au build

- **Choix** : `robots.txt` et `sitemap.xml` sont rendus à la demande (`dynamic = 'force-dynamic'`), comme toutes les
  pages. `proxy.ts` lit l'adresse dans `lib/config.ts` (lecture au démarrage) au lieu de `process.env.NEXT_PUBLIC_…`
  écrit en toutes lettres, que Next.js remplace par sa valeur au moment du build.
- **Raison** : sans cela, un build fait avant de connaître le domaine aurait gardé `localhost` dans le sitemap, le
  robots.txt et la politique de sécurité. Un changement de domaine ne demande qu'un redémarrage.
- **Retour arrière** : retirer `dynamic` ; il faudrait alors refaire le build à chaque changement d'adresse.
- **Contrôle au démarrage** : en production, une adresse absente, en http ou sans nom de domaine arrête le serveur.
  Tous les refus (adresse, courriels, stockage) sont écrits dans le journal avant l'arrêt, pour tout corriger en une
  seule relance.

## Comptes autonomes (A1, 2e partie, 13 décembre 2026)

### File d'envoi en base, sans adresse, sans texte et sans jeton

- **Choix** : une table `courriels` reçoit chaque message à envoyer, écrit dans la même transaction que la modification
  qui le motive (inscription, demande de lien, changement de mot de passe). Elle ne garde que le modèle, le compte, les
  dates, le statut, le nombre d'essais et un code d'erreur court. L'adresse, la langue et le pseudo sont relus dans le
  compte au moment de l'envoi ; le texte est composé à ce moment-là.
- **Raison** : un message n'est jamais perdu si le serveur s'arrête, et la file ne devient pas une seconde copie des
  données personnelles. Un compte supprimé emporte ses messages (suppression en cascade).
- **Retour arrière** : la migration 0002 ajoute deux tables et deux colonnes, sans toucher aux données existantes ; les
  retirer ne casse que les fonctions de cette étape.

### Jeton créé à l'envoi, transmis dans le fragment de l'adresse

- **Choix** : le jeton d'un lien est créé par la tâche d'envoi, au dernier moment, et seule son empreinte SHA-256 est
  écrite. Le lien porte le jeton après `#` (`/compte/reinitialiser#jeton=…`) ; la page le lit, le retire de la barre
  d'adresse et l'envoie dans le corps du formulaire.
- **Raison** : la base ne contient jamais de jeton utilisable ; le fragment n'est envoyé ni au serveur ni dans l'en-tête
  Referer, donc il n'apparaît dans aucun journal d'accès, chez l'hébergeur comme chez un intermédiaire.
- **Conséquence** : ces deux pages demandent JavaScript (un message l'explique s'il est désactivé).

### Au moins une fois, jamais depuis une transaction

- **Choix** : réservation, envoi et bilan en trois temps ; reprise d'un message bloqué « en-cours » après 10 minutes.
- **Raison** : une transaction PostgreSQL peut être rejouée (interblocage) ; un envoi fait depuis une transaction
  pourrait partir deux fois ou partir pour une écriture annulée. La reprise accepte, rarement, un double envoi plutôt
  qu'une perte silencieuse ; un double lien reste sans danger (chacun sert une fois, le premier utilisé invalide l'autre).

### Même réponse et même durée pour une adresse inconnue

- **Choix** : la demande de lien rend le même message, après une seconde au moins, que l'adresse ait un compte ou non.
  Les limites par IP et par courriel valent pour toute adresse ; la limite par compte (trois liens par heure) ignore la
  demande sans le dire.
- **Raison** : ne pas permettre de vérifier si une adresse a un compte RUNAX (énumération), ni par le texte ni par le
  temps de réponse. La seconde couvre largement le travail fait pour une adresse connue (quelques requêtes, aucun
  envoi : l'envoi est différé).

### Adresse confirmée pour partager et commenter

- **Choix** : partager une sortie avec les membres et commenter exigent une adresse confirmée. Le journal privé, l'export
  et la suppression du compte restent accessibles sans confirmation.
- **Raison** : limiter les comptes jetables dans la communauté sans priver quiconque de ses propres données.
- **Retour arrière** : retirer l'appel à `exigerAdresseConfirmee` dans `lib/serveur/journal.ts` et
  `lib/serveur/communaute.ts`.

### Tâches planifiées dans le processus de l'application

- **Choix** : `instrumentation.ts` démarre un minuteur (60 secondes par défaut) qui traite la file puis purge les
  données expirées. `RUNAX_TACHES_INTERVALLE_S=0` les arrête sur une instance.
- **Raison** : aucun service externe à créer ni à payer ; le verrou `FOR UPDATE SKIP LOCKED` permet plusieurs instances
  sans double traitement. Si l'hébergeur retenu propose un planificateur, la même fonction (`tourDeTaches`) pourra y
  être branchée.

### Stockage fichier : une file d'écriture pour tout le processus

- **Constat** (parcours navigateur de cette étape) : Next.js compile `lib/serveur/stockage.ts` en plusieurs exemplaires ;
  les tâches planifiées (démarrées par `instrumentation.ts`) avaient leur propre file d'écriture, distincte de celle des
  pages et des actions. Une transaction des tâches pouvait relire le fichier avant une écriture de l'application, puis
  le réécrire après elle : l'écriture de l'application était perdue (une adresse confirmée, une copie de plan).
- **Choix** : la file est rangée sur l'objet global du processus, une par fichier ; une transaction qui ne change rien ne
  réécrit plus le fichier. Un test unitaire reproduit le défaut avec deux magasins sur le même dossier : il échoue sur
  l'ancien code et passe sur le nouveau.
- **PostgreSQL** n'est pas concerné : la base sérialise elle-même les écritures.
