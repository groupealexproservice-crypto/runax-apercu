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
- **Retour arrière** : aucune migration descendante n'est écrite. Avant une migration en production, une sauvegarde
  chiffrée est une étape bloquante (A3, section « Sauvegardes chiffrées et restauration »).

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

## Sauvegardes chiffrées et restauration (A3, 13 décembre 2026)

Politique, procédure et mesures : `docs/sauvegardes.md`.

### Sauvegarde logique dans un instantané partagé

- **Choix** : `pg_dump` au format personnalisé, lancé avec l'instantané exporté d'une transaction REPEATABLE READ en
  lecture seule, dans laquelle les empreintes du manifeste (nombre de lignes et SHA-256 par table) sont aussi calculées.
- **Raison** : le fichier et le manifeste décrivent les mêmes données, même sous écritures, donc une restauration peut
  être vérifiée table par table. Une sauvegarde logique se restaure chez n'importe quel fournisseur, ce que ne permet
  pas l'instantané d'un fournisseur ; elle complète les sauvegardes du fournisseur (14 jours), sans les remplacer.
- **Retour arrière** : les commandes `npm run sauvegarde:*` sont indépendantes de l'application ; ne pas les planifier
  suffit à les désactiver.

### Chiffrement AES-256-GCM avec le module crypto de Node

- **Choix** : chiffrement en flux, sans dépendance ni binaire externe (ni `gpg`, ni `age`). L'en-tête (format,
  identifiant de clé, vecteur aléatoire) est authentifié avec le contenu. La clé (32 octets) vient de
  `RUNAX_SAUVEGARDE_CLE` ; les anciennes clés, de `RUNAX_SAUVEGARDE_CLES_PRECEDENTES`, choisies d'après l'identifiant
  écrit dans l'en-tête.
- **Raison** : rien à installer chez l'hébergeur, une seule clé à garder, et toute altération est détectée avant
  qu'un octet déchiffré ne soit gardé. La rotation n'oblige pas à rechiffrer les anciennes sauvegardes.
- **Limite** : 32 Gio par fichier (marge sous la limite d'AES-GCM).

### Manifeste en clair, sans donnée personnelle

- **Choix** : un manifeste JSON à côté de chaque fichier chiffré : empreinte SHA-256 du fichier, identifiant de la clé,
  versions, migrations, nombre de lignes et empreinte de chaque table.
- **Raison** : le contrôle horaire vérifie l'âge et l'intégrité des sauvegardes sans avoir besoin de la clé ; seule la
  restauration la demande.

### Restauration dans une base vierge seulement

- **Choix** : la base visée vient de `RUNAX_RESTAURATION_DATABASE_URL` (jamais de `RUNAX_DATABASE_URL`), son nom doit
  être retapé (`--base`), et elle doit être vide. La restauration se fait en une seule transaction, puis chaque table
  est comparée au manifeste.
- **Raison** : aucune commande ne peut écraser la base en service par erreur, et une restauration incomplète ou
  différente se voit tout de suite.
- **Séquences** : PostgreSQL ne les fige pas dans un instantané ; la valeur notée est une borne inférieure que la base
  restaurée doit atteindre. Le test des écritures pendant la sauvegarde a montré qu'une égalité stricte échouait à tort.

### Outils de la même version majeure que le serveur

- **Choix** : `pg_dump` doit avoir la version majeure du serveur ; `pg_restore` et le serveur cible, une version au
  moins égale à celle de la sauvegarde. `RUNAX_SAUVEGARDE_PG_BIN` désigne le dossier des outils si le `PATH` ne
  convient pas. La CI installe les outils 16 depuis le dépôt officiel de PostgreSQL (apt.postgresql.org) : l'image
  Ubuntu 26.04 des exécuteurs ne fournit que la version 18, ce qu'a révélé le premier passage de cette étape.
- **Raison** : un `pg_dump` plus récent écrit des réglages inconnus d'un serveur plus ancien. Le refus arrive avant
  toute écriture plutôt qu'au milieu d'une restauration.

### Sauvegarde obligatoire avant une migration en production

- **Choix** : `npm run db:migrer` lance `npm run sauvegarde:creer -- --raison avant-migration` juste avant d'appliquer des
  migrations en attente sur une base qui en a déjà. En production, un échec arrête tout et `--sans-sauvegarde` est
  refusé ; hors production, la sauvegarde est faite si elle est configurée.
- **Raison** : c'est l'étape bloquante prévue par le plan ; aucune migration descendante n'est écrite (A2.2).

### Alerte par la couche d'envoi existante et par le code de sortie

- **Choix** : `npm run sauvegarde:controler -- --alerter` envoie l'alerte par la couche des courriels et se termine avec
  le code 1 ; un échec de `creer` est noté dans `etat.json` et alerte aussi.
- **Raison** : aucun service de surveillance à créer. Le code de sortie reste un signal si le courriel ne peut pas
  partir (mode console, fournisseur indisponible).

## Application installable (A5, 13 décembre 2026)

Règles et procédure : `docs/application-installable.md`.

### Aucune page dans les caches

- **Choix** : le service worker laisse toutes les navigations au réseau et ne garde que la page hors ligne, sa feuille
  de style, le logo officiel et les fichiers construits de Next.js (`/_next/static/`).
- **Raison** : les pages sont personnalisées (connexion, Mon espace, communauté, données de santé déclarées). Garder des
  pages exposerait des renseignements personnels sur un appareil partagé ou perdu, et obligerait à vider les caches à
  la déconnexion sans garantie. Le prix : aucune page n'est lisible hors ligne.
- **Retour en arrière** : `RUNAX_PWA_DESACTIVEE=true` retire le service worker et ses caches chez les visiteurs, sans
  nouveau build.

### Service worker écrit à la main, sans bibliothèque

- **Choix** : `public/sw.js`, une centaine de lignes, testé tel quel dans un contexte isolé (`tests/unit/service-worker.test.ts`).
- **Raison** : les règles tiennent en quatre cas ; une bibliothèque (Workbox, Serwist) ajouterait une dépendance, une
  étape de build et des stratégies de cache que nous n'utilisons pas. Le fichier reste lisible par un relecteur.
- **Retour en arrière** : remplacer `public/sw.js` ; le composant d'enregistrement ne change pas.

### Icônes produites depuis le logo officiel

- **Choix** : `npm run icones` (`scripts/generer-icones.mjs`, avec `sharp`, déjà installé par Next.js) extrait le
  symbole du logo officiel après en avoir vérifié l'empreinte, puis écrit les PNG ; `npm run verif` contrôle leurs
  tailles et la liste fermée des fichiers de `public/`.
- **Raison** : aucune image dessinée à la main ni inventée ; la règle « `public/` ne contient que des fichiers
  approuvés » reste vérifiée automatiquement.

### Interrupteur de secours lu au démarrage

- **Choix** : `RUNAX_PWA_DESACTIVEE` est lu à l'exécution (toutes les pages sont rendues à la demande), comme
  l'adresse publique.
- **Raison** : un problème de cache chez les visiteurs doit pouvoir être coupé par un simple redémarrage.

## Conformité dans le code, première partie (C1, 13 décembre 2026)

Ce qui est en place et ce qui reste à valider : `docs/conformite.md` et `docs/a-confirmer.md`.

### Âge vérifié par la date de naissance, jamais gardée

- **Choix** : l'inscription demande le pays ou la région de résidence et la date de naissance. Le serveur calcule l'âge
  révolu (un 29 février prend un an le 1er mars les années communes) et le compare au minimum du pays. Seuls le pays
  et l'âge minimal appliqué sont gardés ; la date de naissance n'est ni enregistrée, ni journalisée, ni renvoyée au
  formulaire après un refus.
- **Raison** : une case « j'ai au moins 14 ans » ne permet pas d'appliquer un âge qui change selon le pays, et suggère
  la réponse attendue. Un filtre neutre ne dit pas d'avance quel âge est demandé. Garder la date de naissance n'est
  pas nécessaire à cette vérification (minimisation).
- **Remplace** la constante `AGE_MINIMUM` (14 ans) de `lib/domain/comptes.ts`, retirée : l'âge vient désormais de la
  configuration par pays. Le message d'erreur du champ d'âge visait un champ qui n'existait pas dans le formulaire ;
  il est corrigé au passage. Les comptes créés avant C1 reçoivent 14 ans (`AGE_COMPTES_ANTERIEURS`), l'âge qu'ils
  avaient déclaré.

### Âge minimal réglable par pays, de 13 à 16 ans

- **Choix** : une table par défaut dans le code (`lib/domain/age.ts`), remplaçable pays par pays par
  `RUNAX_AGE_MINIMUM_PAR_PAYS` et `RUNAX_AGE_MINIMUM_AUTRES`. Un code inconnu ou un âge hors de 13 à 16 ans empêche le
  serveur de démarrer (`verifierDemarrage`, deux cas ajoutés à `npm run verif:demarrage`).
- **Raison** : la plateforme est internationale et les âges peuvent changer après l'avis du juriste sans nouveau
  build. Refuser de démarrer évite qu'une faute de frappe ouvre l'inscription à un âge non prévu.

### Registre des consentements, sans effacement au retrait

- **Choix** : une table `consentements` (migration `0003_conformite.sql`) : type, version du texte, date d'accord,
  date de retrait. Le retrait date la ligne au lieu de la supprimer ; un index unique partiel garantit un seul accord
  actif par personne et par type. Un texte modifié change de version, et l'accord précédent ne compte plus.
- **Raison** : il faut pouvoir prouver qu'un accord a été donné, sur quel texte et jusqu'à quand. La ligne disparaît
  avec le compte (suppression en cascade).

### Fréquence cardiaque gardée seulement avec l'accord « sante »

- **Choix** : deux colonnes sur la sortie (`fc_moyenne`, `fc_max`, 25 à 250 bpm, maximum au moins égal à la moyenne).
  Elles ne sont remplies que pour un fichier importé, si l'accord en cours est relu dans la transaction d'écriture.
  Retirer l'accord efface ces colonnes dans la même transaction. Aucune vue d'un autre membre, du coach ou de l'équipe
  ne les lit ; un test parcourt chaque vue pour le vérifier.
- **Raison** : c'est une donnée de santé (catégorie particulière du RGPD, renseignement sensible de la Loi 25). Le
  formulaire ne l'envoie pas sans accord, et le serveur ne s'y fie pas : il vérifie lui-même. Les autres mesures de
  la montre (cadence, puissance, température) ne sont ni lues ni gardées.

### Avertissement du coaching accepté avec le suivi

- **Choix** : accepter une proposition de coaching exige la case « J'ai lu cet avertissement et je l'accepte ». Le
  serveur refuse sinon ; l'accord est inscrit au registre (« avertissement-coaching ») dans la même transaction que
  l'activation du suivi. Refuser une proposition ne demande rien.
- **Raison** : la preuve que l'avertissement a été lu doit exister dès que le suivi commence, et pas avant.

### Choix des témoins daté et versionné

- **Choix** : le bandeau garde `{ choix, version, date }` dans le navigateur ; le choix est redemandé après six mois ou
  quand la version du bandeau change. Il n'est jamais envoyé au serveur.
- **Raison** : RUNAX n'a aujourd'hui aucun témoin soumis à consentement ; la date et la version suffisent à prouver le
  choix et à le redemander quand un outil s'ajoute. Six mois suit la recommandation de la CNIL, à confirmer.

## Modération motivée (C2, 13 décembre 2026)

### Une décision de retrait gardée à part, avec son exposé des motifs

- **Choix** : une table `decisions_moderation` (migration `0004_moderation.sql`) plutôt que des colonnes sur le
  signalement. Une ligne par retrait d'une sortie ou d'un commentaire : règle, explication, date, état, puis
  contestation et réponse. Le signalement d'origine est une simple référence, sans clé étrangère.
- **Raison** : plusieurs signalements peuvent viser le même contenu, et un seul retrait les ferme tous. La décision
  appartient à l'auteur du contenu : elle doit rester lisible si la personne qui a signalé supprime son compte, et
  disparaître avec le compte de l'auteur (suppression en cascade).

### Règle et explication exigées pour masquer, et seulement pour masquer

- **Choix** : « Masquer le contenu » exige l'une des six règles de la communauté et une explication de 10 à 1000
  caractères. « Classer sans suite » et « Rétablir » n'en demandent pas. Le serveur valide, pas seulement le formulaire.
- **Raison** : c'est le contenu minimal d'un exposé des motifs (DSA, article 17). Classer ne restreint rien ; rétablir
  lève la décision existante.

### Une contestation par décision, pendant 183 jours

- **Choix** : l'auteur conteste une fois, tant que la décision est en vigueur, que le contenu existe et dans les
  183 jours qui suivent la décision. L'équipe accepte (le contenu revient, la décision est levée) ou rejette, avec une
  réponse écrite obligatoire. La page de l'équipe conseille de confier la contestation à une autre personne que celle
  qui a décidé ; le code ne l'impose pas, faute de savoir combien de personnes composeront l'équipe.
- **Raison** : six mois est le minimum de l'article 20 du DSA, que RUNAX applique sans y être tenue (article 19). Une
  seule contestation évite une boucle sans fin ; la réponse écrite sert de motif à son tour.

### Un avis par courriel sans détail, la décision dans Mon espace

- **Choix** : le modèle de courriel « moderation » dit seulement qu'une décision concerne le compte et renvoie à
  Mon espace › Modération. Au plus un avis par heure et par personne (limite de la file) ; le lien expire après
  30 jours.
- **Raison** : un courriel peut être lu par d'autres ou transféré ; le détail reste derrière la connexion. Tant que
  l'envoi réel n'est pas autorisé, la page suffit à informer l'auteur.

### La personne qui a signalé voit la suite, pas les motifs

- **Choix** : un libellé par état du signalement, plus « rétabli après réexamen » quand le contenu retiré revient. Ni
  l'explication adressée à l'auteur, ni la contestation, ni la réponse ne lui sont montrées.
- **Raison** : l'article 16 du DSA demande d'informer la personne qui signale de la décision ; l'exposé des motifs
  est destiné à l'auteur et peut le concerner personnellement.

### Date de fermeture des signalements

- **Choix** : colonne `ferme_le`, remplie à la fermeture ; la base exige qu'un signalement soit fermé si et seulement
  s'il a cette date. Les signalements déjà fermés prennent leur date de création.
- **Raison** : sans date, impossible de mesurer les délais de traitement ni de fixer une durée de conservation. La date
  réelle des anciens signalements n'a pas été gardée ; aucune donnée réelle n'existe encore.

## Durées de conservation et réapplication des suppressions (C3, 13 décembre 2026)

### Un seul module pour les durées

- **Choix** : `lib/domain/conservation.ts` décrit chaque catégorie (données, durée écrite, jours, mode d'application).
  La purge planifiée lit les jours ; la politique de confidentialité génère sa liste à partir des mêmes lignes. Les
  durées techniques restent à leur place (session, liens, rotation, témoins) ; un test vérifie qu'elles concordent.
- **Raison** : une durée écrite dans la politique et une durée appliquée par le serveur ne doivent pas pouvoir diverger.
  L'ancienne constante `CONSERVATION_MS` de `lib/serveur/taches.ts`, qui ne couvrait que les courriels, est retirée :
  sa seule durée (30 jours) est reprise dans le module.

### Durées proposées, à confirmer

- **Choix** : signalements fermés et décisions levées 1 an ; journal de l'équipe 2 ans ; traces de courriels 30 jours ;
  compte et contenus tant que le compte existe. Aucune purge des comptes inactifs.
- **Raison** : 1 an laisse le temps de traiter une plainte ou une demande d'accès sur une décision de modération ;
  2 ans pour le journal dépasse toute sauvegarde restaurable et couvre la preuve des suppressions. Une purge des comptes
  inactifs demande un préavis par courriel, donc l'envoi réel (D3-b) et une décision de RUNAX sur le délai : elle n'est
  pas construite. Ces durées sont des propositions ; le juriste les fixe.

### Garder une décision levée tant que sa contestation attend

- **Choix** : la purge ne retire pas une décision levée dont la contestation est encore ouverte (l'équipe peut rétablir
  un contenu pendant qu'une contestation attend sa réponse).
- **Raison** : la réponse à une contestation doit pouvoir être donnée et lue ; la décision part un an après, une fois la
  contestation fermée.

### Une ligne par suppression dans le journal du serveur

- **Choix** : après la validation de la suppression d'un compte, le serveur écrit sur sa sortie standard
  `runax:suppression-compte evenement=… compte=… le=…` : identifiants internes et date, sans pseudo, courriel ni
  guillemet. La ligne reprend l'entrée « compte.supprimer » du journal de l'équipe (même identifiant, même date).
- **Raison** : le cas le plus courant de restauration est la perte de la base ; son journal est alors perdu avec elle.
  Les journaux de l'hébergeur survivent à la base. Sans guillemet, la ligne reste lisible même enveloppée dans le JSON
  d'un hébergeur. Écrite après la validation, elle ne trace jamais une suppression annulée.

### Réapplication idempotente, compte par compte

- **Choix** : `npm run sauvegarde:suppressions` fusionne les sources (journaux du serveur, ancien journal de l'équipe),
  supprime chaque compte encore présent dans sa propre transaction avec le même enchaînement que la suppression normale
  (`retirerCompte`), puis réinscrit l'entrée d'origine. Un compte absent est compté, pas retraité. `--essai` n'écrit
  rien ; la base visée doit être renommée (`--base`) comme pour la restauration ; un dossier JSON sans données est
  refusé.
- **Raison** : une interruption laisse les comptes déjà traités supprimés, et la commande peut être relancée. Réinscrire
  l'entrée d'origine garde la preuve de la suppression dans la base restaurée, à sa vraie date.

## Positions GPS à l'import (C4, 13 décembre 2026)

### Un choix exprès gardé dans le navigateur

- **Choix** : avant tout import, la personne choisit « Ne pas utiliser les positions » ou « Utiliser les positions » ;
  rien n'est coché d'avance et le champ du fichier reste désactivé avant le choix. Le choix est gardé dans le
  navigateur (`localStorage`) et se change à tout moment ; il n'est pas inscrit au registre des accords du serveur.
- **Raison** : le fichier brut et les positions restent sur l'appareil ; le site ne les reçoit pas, il n'a donc rien à
  prouver. Si la personne enregistre la sortie après avoir choisi d'utiliser les positions, seul un dessin sans latitude
  ni longitude part, fait dans le navigateur (22 décembre 2026, « Réunion des deux versions »). Le registre des accords
  (C1) reste réservé à ce que le serveur garde (fréquence cardiaque, avertissement du coaching). Un choix gardé évite de
  redemander à chaque fichier, sans rien décider à la place de la personne.

### Positions ignorées plutôt qu'effacées à la lecture

- **Choix** : le fichier est lu en entier dans le navigateur ; sans accord, `chiffresImport` n'utilise aucune latitude
  ni longitude (durée, date, dénivelé, fréquence cardiaque et totaux de la montre seulement). Un test vérifie que les
  chiffres sont les mêmes où que la trace se trouve.
- **Raison** : changer d'avis ne demande pas de choisir de nouveau le fichier. La garantie qui compte (sans accord,
  aucune position dans un calcul ou un affichage ; dans tous les cas, aucune dans un envoi) est vérifiée par les tests
  unitaires et le parcours navigateur.

### Zones créées depuis le fichier, sans carte ni adresse

- **Choix** : une zone se crée autour du départ ou de l'arrivée du fichier importé, avec un rayon de 200 m à 1,6 km ; son
  centre est décalé au hasard (générateur cryptographique du navigateur) d'au plus la moitié du rayon. Pas de saisie
  d'adresse, pas de fond de carte.
- **Raison** : chercher une adresse ou charger des tuiles de carte enverrait le lieu à protéger à un service tiers. Le
  décalage empêche de retrouver le lieu au centre du cercle masqué, tout en le gardant masqué avec une marge d'au moins
  la moitié du rayon. Le départ ou l'arrivée d'une sortie est presque toujours le lieu à cacher.

### Début et fin masqués par défaut, chiffres inchangés

- **Choix** : 200 m masqués au début et à la fin du tracé par défaut (réglable jusqu'à 1 km, ou rien) ; les zones et ce
  masque ne touchent que le tracé, pas la distance ni la durée.
- **Raison** : réglage le plus protecteur par défaut sans intervention (Loi 25, article 9.1), comme les grandes
  applications de course ; des chiffres amputés de quelques centaines de mètres fausseraient le journal et les plans.

### Totaux des fichiers TCX et saisie des valeurs manquantes

- **Choix** : sans les positions, la distance vient des totaux de la montre : session FIT (déjà lue) et, nouveau, somme
  des tours d'un TCX (`totauxTcx`). Un GPX n'a pas de totaux : la distance reste à saisir. Le formulaire du journal
  s'affiche avec les valeurs connues et demande de compléter les autres, au lieu de refuser l'enregistrement.
- **Raison** : ne pas utiliser les positions ne doit pas empêcher de garder sa sortie ; la personne déclare elle-même la
  distance qu'elle connaît.

### Profil d'altitude en bandeau

- **Choix** : le profil d'altitude de l'import est affiché en 3:1 (il était carré, sur toute la largeur).
- **Raison** : sur ordinateur, il occupait plus de 700 pixels de haut pour une courbe lisible sur 250 ; vu en vérifiant
  l'écran de C4.

## Brouillons juridiques (13 décembre 2026)

### Écrits à partir du code, pas d'un modèle

- **Choix** : chaque phrase des brouillons (`docs/juridique/`) décrit ce que fait le code, vérifié dans les fichiers
  cités en fin de document. Ce qui n'existe pas est marqué « à compléter », « à décider » ou « à construire », et les
  points de droit portent une « Note pour le juriste ».
- **Raison** : une politique générique promettrait des fonctions absentes (suspension de compte, formulaire de
  contact, droits « en un clic » qui n'existent pas) ou en tairait d'autres ; le juriste doit relire ce que le service
  fait vraiment.

### Les éléments chiffrés viennent du code et sont vérifiés par un test

- **Choix** : durées de conservation, âge par pays, règles de la communauté, textes et versions des accords et prix de
  l'abonnement sont repris mot pour mot ; `tests/unit/juridique.test.ts` le vérifie, ainsi que l'existence des fichiers
  cités. Les durées ont une version anglaise dans `lib/domain/conservation.ts` (`lignesConservation('en')`).
- **Raison** : une durée changée dans le code sans changer les textes, ou l'inverse, rendrait la politique fausse sans
  que personne le voie. La version anglaise vit à côté de la française pour la même raison, et servira au site anglais.
- **Limite** : les textes des accords n'existent qu'en français dans le code ; pour l'anglais, le test vérifie leurs
  versions, pas leur traduction. Les règles de la communauté ont une version anglaise depuis le 15 décembre 2026
  (`REGLES_COMMUNAUTE_EN`, `lib/domain/moderation.ts`), reprise mot pour mot par le brouillon anglais (vérifié).

### Français d'abord, anglais traduit

- **Choix** : les deux langues ont la même structure, section par section ; la version française prévaut (Charte de la
  langue française pour le Québec), l'anglais est une traduction pour la relecture et le futur site en anglais.
- **Raison** : le site est en français ; le juriste relit une seule version de référence.

### Termes interdits vérifiés aussi dans les brouillons, en anglais compris

- **Choix** : `npm run verif` analyse `docs/juridique` (fichiers `.md`) et cherche aussi « founder », « olympic »,
  « mediterranean » et « 20 times champion ».
- **Raison** : ces textes seront publiés ; la consigne éditoriale (« athlète et coach », jamais « fondateur ») vaut dans
  les deux langues.

### Les manques sont dits plutôt que comblés à la hâte

- **Choix** : les brouillons signalent, sans les construire dans cette étape, la suspension d'un compte, la
  suppression par l'équipe du compte d'un enfant, le signalement ouvert aux personnes sans compte, et une règle propre
  aux mineurs (« 18 ans ou plus ? »).
- **Raison** : ce sont des choix de RUNAX et du juriste (motifs, préavis, contestation, données gardées) ; les
  construire avant la décision risquerait de les construire mal. Ils sont listés dans `docs/a-confirmer.md`.

## Outils de l'équipe (13 décembre 2026)

Les procédures écrites ont montré deux manques que l'équipe ne pouvait pas contourner : supprimer le compte d'un enfant
sous l'âge minimal, ou d'une personne qui ne peut plus se connecter, et fermer toutes les sessions après une fuite
possible. Les deux sont construits ; la suspension d'un compte reste une décision de RUNAX.

### Recherche exacte, sans adresse affichée

- **Choix** : `/administration/comptes` cherche un compte par son pseudo ou son adresse courriel complets (majuscules
  ignorées). La page ne liste jamais les comptes et n'affiche jamais l'adresse.
- **Raison** : l'équipe part d'une demande précise ; une recherche partielle ou une liste exposerait les comptes des
  autres, et la personne qui écrit connaît déjà l'adresse.

### Même suppression que celle de la personne, au nom de l'équipe

- **Choix** : la suppression appelle `retirerCompte`, comme celle que fait la personne, et laisse la même trace : une
  entrée « Compte supprimé » au journal des décisions, au nom de « Équipe RUNAX », et la ligne
  `runax:suppression-compte` du journal du serveur.
- **Raison** : une seule liste de données à effacer, déjà testée sur les deux stockages ; la réapplication après une
  restauration (`npm run sauvegarde:suppressions`) reprend ces suppressions sans changement.

### Pseudo retapé et registre coché ; le motif reste hors de la plateforme

- **Choix** : il faut retaper le pseudo et cocher « La demande et son motif … sont consignés dans le registre des
  demandes ». Le motif n'est pas enregistré dans la plateforme.
- **Raison** : l'effet est immédiat et définitif ; retaper le pseudo évite de supprimer le mauvais compte. Le journal
  des décisions ne contient aucun texte saisi, et un motif comme l'âge d'un enfant est un renseignement sur la personne
  dont le compte vient d'être supprimé : il reste dans le registre, à accès limité.

### Ni son propre compte, ni un compte de l'équipe

- **Choix** : la suppression est refusée pour le compte connecté et pour tout compte dont l'adresse figure dans
  `RUNAX_ADMIN_EMAILS`.
- **Raison** : son propre compte se supprime depuis Mon espace, avec son mot de confirmation ; un membre de l'équipe ne
  doit pas pouvoir en écarter un autre sans changer la configuration du serveur.

### Aucun avis envoyé par la plateforme

- **Choix** : aucun courriel n'est envoyé après la suppression ; l'équipe répond elle-même à la personne ou au parent.
- **Raison** : l'adresse disparaît avec le compte ; la garder pour envoyer un avis contredirait la suppression, et la
  réponse dépend du cas (enfant, parent, personne sans accès).

### Révocation de toutes les sessions en ligne de commande

- **Choix** : `npm run sessions:revoquer -- --toutes`, lancée sur le serveur ; sans `--toutes`, la commande refuse
  d'agir. Aucun bouton dans l'administration.
- **Raison** : elle sert pendant un incident, quand l'administration elle-même peut être en cause, et déconnecte tout
  le monde, équipe comprise. Avec le fichier JSON, le serveur doit être arrêté pendant la commande, faute de verrou
  entre processus.

## Route de santé (13 décembre 2026)

### Une lecture minimale, pas un état détaillé

- **Choix** : `/api/sante` lit un compte par un identifiant vide (il n'existe jamais) et répond seulement « ok » (200)
  ou « indisponible » (503).
- **Raison** : la surveillance de l'hébergeur a besoin d'un oui ou d'un non. Une réponse détaillée (version, nombre de
  comptes, état de la file) renseignerait n'importe qui sur la plateforme ; la cause d'un échec va dans le journal du
  serveur, réduite au nom et au code de l'erreur, car un message du pilote PostgreSQL peut citer l'hôte de la base.

### Délai de 3 s et résultat gardé 5 s

- **Choix** : au-delà de 3 s, le stockage est déclaré indisponible ; un résultat, bon ou mauvais, est réutilisé 5 s.
- **Raison** : une base bloquée ne doit pas bloquer la surveillance, et la route étant publique, des appels répétés ne
  doivent pas multiplier les lectures : une seule par période, quel que soit le nombre d'appels.

### Ni schéma ni file des courriels

- **Choix** : la route ne vérifie ni la version du schéma ni la file des courriels.
- **Raison** : le schéma est vérifié au démarrage, et le serveur refuse de démarrer s'il n'est pas à jour ; la file a
  ses propres traces. Les ajouter rendrait la route plus lente sans dire mieux si le service répond.

## Nouvel accord à la politique (13 décembre 2026)

### Un compte sur une version antérieure garde sa session, mais Mon espace lui reste fermé

- **Choix** : quand `POLITIQUE_VERSION` change, un compte qui avait accepté une autre version reste connecté. Toutes
  les pages de Mon espace le renvoient vers `/compte/politique`, qui montre ce qui change (`POLITIQUE_CHANGEMENTS`), le
  lien vers la politique complète et la même case qu'à l'inscription. Les actions des membres le traitent comme une
  personne non connectée tant qu'il n'a pas accepté ; un avis en haut de chaque page le lui explique.
- **Raison** : l'accord enregistré à l'inscription porte sur un texte daté. Laisser utiliser le compte sous un texte
  que la personne n'a pas vu reviendrait à appliquer la nouvelle version sans son accord. La déconnecter, au contraire,
  l'empêcherait d'exercer ses droits si elle refuse.

### Les droits restent ouverts sans le nouvel accord

- **Choix** : restent possibles sans accepter : l'export (`/mon-espace/export`), la page Confidentialité et données
  (retrait d'un accord, suppression du compte) et la déconnexion. Un nouvel accord particulier (fréquence cardiaque)
  attend, lui, l'accord à la politique en vigueur.
- **Raison** : refuser la nouvelle version ne doit coûter ni l'accès à ses données ni la possibilité de partir ; retirer
  un accord doit rester aussi simple que le donner. Accorder un nouvel accès à ses données de santé sous un texte non
  accepté n'aurait pas de sens.

### Deux fonctions d'identification plutôt qu'un contrôle dans chaque page

- **Choix** : `usagerCourant()` ne reconnaît plus un compte sur une version antérieure ; `usagerConnecte()` le reconnaît
  et ne sert qu'aux pages et actions qui doivent rester ouvertes. `exigerUsager(suite, { memeSansAccord })` applique la
  règle pure `renvoiPagePrivee` (`lib/domain/comptes.ts`).
- **Raison** : les pages et actions existantes (40 appels à `usagerCourant()`, 16 pages par `exigerUsager`) appliquent
  la règle sans être modifiées ; une page oubliée reste fermée plutôt qu'ouverte. Les exceptions sont peu nombreuses et
  nommées (9 appels à `usagerConnecte()`).

### La version et la date remplacent les précédentes

- **Choix** : le nouvel accord remplace `politiqueVersion` et `consentementLe` du compte ; aucune table ni migration.
  La version envoyée par la page doit être celle en vigueur, sinon la page est à relire.
- **Raison** : le compte doit prouver l'accord au texte en vigueur ; le texte de chaque version reste dans l'historique
  du dépôt de code. Garder l'historique des versions acceptées par compte demanderait une migration : à décider avec le
  juriste (`docs/a-confirmer.md`).

### Parcours navigateur sur PostgreSQL seulement

- **Choix** : le parcours `tests/e2e/politique.spec.ts` remet un compte sur une version antérieure directement dans la
  base, puis vérifie le renvoi, les droits ouverts et l'accord. Il est sauté sur le fichier JSON ; la CI le joue sur
  PostgreSQL.
- **Raison** : le fichier JSON est partagé par les parcours qui tournent en parallèle : une écriture extérieure au
  serveur pourrait effacer celle d'un autre parcours. Aucune porte dérobée de test n'est ajoutée au code de la
  plateforme. La règle elle-même est testée sur les deux stockages (tests unitaires et PostgreSQL).

## Fiche des codes visuels (13 décembre 2026)

### Fiche hors du dépôt public

- **Choix** : la fiche des codes visuels préparée pour le passage de design et d'animation est un document privé, que
  RUNAX transmet. Le dépôt n'en garde que le résumé public de `docs/directive-internationale.md` (section 9 bis).
- **Raison** : la fiche cite des brouillons internes non validés et des points encore à l'étude. Le dépôt est public :
  un brouillon publié ici pourrait passer pour une décision.

### Ce qui fait foi

- **Choix** : les consignes de construction priment, puis la maquette validée (branche `plateforme-v1-theme`, dossier
  `reference/`). Le code suit ces deux sources ; un écart est corrigé ou justifié par écrit, comme `--muted-2` à
  `#8e8c86` au lieu de `#77756f`, pour tenir le contraste de 4,5:1.
- **Raison** : c'est l'ordre que fixent les consignes elles-mêmes. Les brouillons marketing restent des propositions
  tant que RUNAX ne les a pas validés par écrit.

## Passage de design, partie décidée (13 décembre 2026)

### Ce qui est aligné sur la maquette

- **Choix** : en-tête à 84 px (64 px sur mobile), logo à 146 px (118 px sur mobile), menu à 13,5 px avec 28 px
  d'écart ; boutons de 52 px de haut à 14 px ; surtitres, chapô à 18 px et badges aux tailles de la maquette ; cartes
  au rayon de 18 px, bordées d'orange au survol sans se soulever ; panneaux au rayon de 20 px ; puces qui passent en
  craie au survol ; en-têtes de page sur fond graphite uni, sans halo orange ; titres en graisse 700, 800 pour le seul
  titre de l'accueil ; pied de page avec le logo à 170 px et la signature à 24 px ; bouton du menu mobile sans contour.
- **Raison** : la maquette validée tranche ces valeurs (`docs/directive-internationale.md`, section 9 bis). Sur
  l'accueil, le surtitre était un badge qui sortait de l'écran sur mobile ; il devient un surtitre, comme dans la
  maquette.

### En-tête aux largeurs que la maquette ne montre pas

- **Choix** : la maquette dessine l'en-tête à 1440 px et sur mobile seulement. Entre 1181 et 1439 px, et à toute
  largeur pour une personne connectée (« Mon espace » et « Se déconnecter » à droite), le menu se resserre : texte à
  13 px, écarts réduits, logo de 112 à 140 px. Mesuré de 320 à 1920 px, en visiteur et connecté : rien ne déborde de
  l'écran, rien ne sort des marges, aucun lien ne passe sur deux lignes (46 cas sur 46).
- **Raison** : aux tailles de la maquette, le menu débordait de l'écran de 84 px à 1181 px ; pour une personne
  connectée, les liens de droite sortaient de la marge de 33 à 40 px, même à 1920 px. Garder la navigation visible
  vaut mieux que la cacher plus tôt derrière le bouton du menu.
- **Remplacé le 22 décembre 2026** : avec le nom BENEX ATHLETIC et les entrées de la version réunie, la barre ne tient
  plus à ces largeurs. Le menu passe derrière son bouton sous 1240 px en visiteur et sous 1360 px en étant connecté ;
  l'entrée « Coaching » quitte la barre, où le bouton voisin mène à la même page, et reste dans le menu du téléphone.
  Mesuré à chaque parcours par `tests/e2e/entete.spec.ts` (« Réunion des deux versions »).

### Espacements corrigés pendant la comparaison

- **Choix** : la signature du pied de page prend sa taille (une règle plus précise la ramenait à 14 px en gris) ; 18 px
  séparent le chapô des pages de leur badge d'état ; une ligne sépare les titres de section de leur contenu dans les
  pages de contenu et sur l'abonnement.
- **Raison** : défauts visibles sur les captures côte à côte, présents avant ce passage.

### Ce qui reste volontairement en l'état

- **Choix** : les durées et courbes d'animation (150, 260 et 520 ms) ; le titre de l'accueil ; la composition de
  l'accueil (recherche, « À la une », rail de catégories, vidéo), la mise en page de l'abonnement (section claire, carte
  de prix à onglets), le bandeau de navigation mobile et les filtres de l'académie ; le bouton du menu mobile à 44 px
  et les puces à 40 px, au lieu de 40 et 38 px dans la maquette.
- **Raison** : l'énergie du mouvement et le titre de l'accueil restent à décider par RUNAX (section 9 bis de la
  directive) ; ces compositions demandent des contenus ou des fonctions qui n'existent pas encore, et les construire
  vides ferait passer une maquette pour une fonction réelle. Les cibles tactiles restent un peu plus grandes que dans la
  maquette pour le confort au toucher : WCAG 2.2 demande au moins 24 px (critère 2.5.8) et conseille 44 px (2.5.5).

## Changement de l'adresse courriel (14 décembre 2026)

### Demande et confirmation

- **Choix** : depuis Mon espace › Sécurité, la nouvelle adresse et le mot de passe actuel. La réponse est la même que
  l'adresse soit libre ou non. Un lien valable 24 heures part vers la nouvelle adresse ; le compte ne la prend qu'au clic
  sur « Confirmer ma nouvelle adresse ». La confirmation remplace et confirme l'adresse, rend inutilisables les liens de
  mot de passe, de confirmation et de changement encore en attente, et met en file un avis vers l'ancienne adresse. Les
  sessions restent ouvertes : le mot de passe n'a pas changé.
- **Raison** : le mot de passe exigé empêche une session restée ouverte sur un appareil partagé de détourner le compte ;
  la réponse uniforme ne révèle pas quelles adresses ont un compte ; le lien prouve que la personne reçoit la nouvelle
  adresse, et le clic évite qu'un logiciel qui inspecte les liens d'un courriel confirme à sa place. Les liens en
  attente ont pu partir vers l'ancienne adresse : ils ne doivent plus rien changer.

### Pas de double confirmation : un lien « Ce n'était pas moi »

- **Choix** : l'ancienne adresse n'a pas à approuver le changement. Elle reçoit un avis avec un lien valable 7 jours
  qui la rétablit, avec un nouveau mot de passe, et ferme toutes les sessions. L'adresse remplacée reçoit alors un avis
  sans lien, qui ne contient ni l'adresse rétablie ni aucun mot de passe.
- **Raison** : sans double authentification, l'OWASP conseille de confirmer aussi le changement depuis l'ancienne
  adresse. Mais perdre l'accès à l'ancienne boîte est l'une des premières raisons de changer d'adresse : la personne
  serait bloquée. Le lien de rétablissement couvre le vol du mot de passe, que le seul avis ne couvrait pas : l'auteur
  du changement aurait gardé le compte, puisque « mot de passe oublié » écrit à l'adresse du compte, devenue la sienne.
  C'est la pratique des grands services, qui joignent un lien d'annulation à l'avis de changement.
- **Risque accepté** : si l'ancienne boîte est elle-même compromise, la personne qui la lit peut rétablir l'ancienne
  adresse pendant 7 jours. Le formulaire du changement annonce ce lien.

### Réserve de l'ancienne adresse et ordre des liens

- **Choix** : tant que l'avis attend son envoi ou que son lien vaut, l'ancienne adresse reste réservée au compte :
  l'inscription la refuse avec le message habituel, et un autre compte ne peut pas la prendre par un changement. Après
  plusieurs changements, l'adresse la plus ancienne a le dernier mot : son lien rend inutilisables les liens de
  rétablissement plus récents, pas l'inverse. Une réinitialisation ou un changement du mot de passe ne retirent pas ce
  lien.
- **Raison** : sans réserve, l'auteur du changement pourrait créer un compte avec l'ancienne adresse pour bloquer le
  rétablissement ; sans ordre, il pourrait enchaîner deux changements et reprendre le compte avec le lien reçu à sa
  première adresse. Il connaît le mot de passe : le changer ne doit pas lui permettre d'annuler le lien.
- **Cas restant** : si l'ancienne adresse appartient malgré tout à un autre compte (sauvegarde restaurée), le
  rétablissement est refusé sans rien changer, et la page demande d'écrire à l'équipe. Passé les 7 jours, l'équipe n'a
  pas d'outil pour rendre l'adresse (`docs/mise-en-ligne.md`, section 8).

### Garde de l'ancienne adresse

- **Choix** : l'ancienne adresse n'est pas une colonne du compte, comme le proposait la conception du 13 décembre. Elle
  vit dans l'avis en file (`courriels.destinataire`), effacée dès l'envoi, puis dans le lien de rétablissement
  (`jetons.courriel_a_retablir`), retiré 7 jours plus tard. La catégorie « Adresse quittée » de
  `lib/domain/conservation.ts` le dit, dans la politique et le registre. Une nouvelle adresse jamais confirmée est
  retirée après 2 jours. Les types et gabarits s'appellent `changement-adresse`, `adresse-modifiee`,
  `retablissement-adresse` et `adresse-retablie` (migration 0005).
- **Raison** : chaque adresse est gardée là où elle sert, pour la durée de ce qu'elle sert, et rien ne reste dans le
  compte. Le lien a besoin de l'adresse qu'il rétablit.

### Droits de l'équipe

- **Choix** : l'administration exige une adresse de `RUNAX_ADMIN_EMAILS` **confirmée** (`estAdministrateur`,
  `lib/serveur/vue.ts` ; `faitPartieDeLEquipe`, `lib/serveur/equipe.ts`).
- **Raison** : défaut antérieur, trouvé pendant ce travail : quelqu'un qui créait un compte avec l'adresse d'une
  personne de l'équipe, sans en recevoir les courriels, obtenait l'administration. Un compte de l'équipe qui change
  d'adresse perd aussi l'administration tant que la nouvelle n'est pas dans la variable.

### Verrous

- **Choix** : chaque transaction verrouille le compte avant le lien.
- **Raison** : le même ordre partout évite que la confirmation, le rétablissement et la file d'envoi s'attendent
  mutuellement sur PostgreSQL.
- **Retour arrière** : retirer le formulaire de Sécurité et les pages `/compte/changer-adresse` et
  `/compte/retablir-adresse` ; la migration 0005 n'ajoute que des colonnes, des index et des contraintes, qui peuvent
  rester.

## Avis d'incident de confidentialité (14 décembre 2026)

Outil de l'étape « Aviser les personnes » de la procédure des incidents (`docs/procedures/incidents-confidentialite.md`,
section 3.4), qui manquait à la liste de mise en ligne (section 8). Repères suivis, à relire par un juriste : Loi 25 et
règlement sur les incidents de confidentialité (contenu de l'avis à la personne), RGPD, articles 33.3 et 34.

### Un texte écrit une fois, en six rubriques, dans les deux langues

- **Choix** : l'équipe écrit le texte une fois, en français et en anglais, dans six rubriques obligatoires : ce qui
  s'est passé ; date ou période ; renseignements touchés ; conséquences possibles ; ce que RUNAX a fait ou va faire ; ce
  que la personne peut faire. Les coordonnées ne s'écrivent pas : le gabarit ajoute la personne responsable de la
  protection des renseignements personnels (`PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`), sinon l'adresse de
  contact. Chaque compte reçoit la langue de ses courriels.
- **Raison** : les rubriques suivent ce que la loi demande dans l'avis ; un champ vide bloque la préparation, ce qui
  évite un avis incomplet. Un texte unique, sans champ propre à chaque personne, ne peut pas révéler les
  renseignements d'une personne à une autre ; le formulaire le rappelle. Les coordonnées tirées de la configuration
  restent justes même quand la personne responsable change.

### Aucun lien dans le courriel

- **Choix** : le courriel ne contient ni lien de connexion, ni bouton ; il rappelle que RUNAX ne demande jamais le mot
  de passe. Seule exception : sans adresse de contact configurée, il renvoie à la page de contact du site.
- **Raison** : après un incident, les messages qui imitent l'organisation touchée sont courants ; un avis sans lien est
  plus facile à distinguer d'un faux et n'habitue pas les personnes à cliquer.

### Préparer, relire, puis confirmer

- **Choix** : la préparation ne fait rien partir. La page de l'avis montre le courriel tel qu'il partira dans chaque
  langue (le même gabarit que la file d'envoi) et le nombre de comptes qui le recevraient maintenant. L'envoi exige une
  case (« inscrit au registre des incidents, risque de préjudice sérieux ») et le mot `ENVOYER`. Une version préparée
  s'envoie dans les 7 jours, puis elle est retirée ; un avis envoyé ne se modifie plus : une correction passe par un
  nouvel avis.
- **Raison** : un envoi à tous les comptes ne se rattrape pas ; la relecture du texte exact et une confirmation écrite
  évitent l'envoi par mégarde ou d'une version incomplète. La case rappelle les deux conditions de l'avis sans que la
  plateforme garde l'évaluation, qui reste dans le registre. Une version de plus de 7 jours risque de ne plus décrire la
  situation.

### Comptes visés : tous, ou une liste exacte

- **Choix** : tous les comptes, ou une liste de pseudos ou d'adresses exactes (1 000 au plus), normalisés comme à la
  connexion ; une ligne qui ne correspond à aucun compte bloque la préparation, et le message cite les lignes en cause.
  La liste ne sert que jusqu'à l'envoi : elle est alors vidée, et chaque compte a son message dans la file. Un compte
  supprimé depuis la préparation ne reçoit rien et ne compte plus. Les comptes dont l'adresse n'est pas confirmée
  reçoivent aussi l'avis.
- **Raison** : une ligne ignorée en silence laisserait une personne sans avis. Garder la liste après l'envoi
  doublerait l'information que la file garde déjà, compte par compte. L'adresse non confirmée est la seule que RUNAX
  ait pour joindre la personne ; le message ne révèle que le pseudo, déjà présent dans le courriel de confirmation
  envoyé à la même adresse.

### La file relit le texte ; les durées

- **Choix** : la file garde un message par compte (`modele = 'avis-incident'`, `avis_id`), sans texte ni adresse, et
  compose le courriel au moment de l'envoi à partir de l'avis, dans la langue du compte ; un message dont l'avis n'est
  plus « envoyé » est annulé. Les messages se périment après 30 jours. Le texte de l'avis est gardé 60 jours après
  l'envoi, puis retiré avec ses messages (`ON DELETE CASCADE`). L'export des données d'un compte avisé reprend le texte
  reçu. Le journal de l'équipe note « Avis d'incident envoyé », sans texte ; le journal du serveur, un nombre.
- **Raison** : 60 jours couvrent la péremption des messages (30 jours) puis la trace des messages traités (30 jours) :
  le texte reste disponible tant qu'un message peut exister, pour l'export et pour le suivi de l'équipe (envoyés, en
  échec, annulés). La copie durable va dans le registre des incidents, hors de la plateforme : la page le rappelle. Un
  test vérifie cette cohérence (`tests/unit/conservation.test.ts`).
- **Retour arrière** : retirer les pages `/administration/avis` ; la migration 0006 ajoute une table, une colonne, des
  index et des contraintes, qui peuvent rester.

## Mesures sur un profil signalé (14 décembre 2026)

Suite donnée à un profil signalé, qui manquait à la liste de mise en ligne (section 8) : jusqu'ici, l'équipe pouvait
seulement classer le signalement d'un profil. Même cadre que les contenus masqués (décision motivée, avis, contestation,
articles 16, 17 et 20 du DSA), à relire par un juriste (`docs/a-confirmer.md`).

### Deux mesures, sans toucher au compte

- **Choix** : l'équipe choisit une mesure ou les deux : remplacer le pseudo par un pseudo neutre (`membre-` et six
  caractères hexadécimaux tirés au hasard, parmi les pseudos libres et non retirés, en 8 essais au plus), retirer la
  présentation. La visibilité du profil, les sorties, les commentaires et le compte ne changent pas. La décision cite
  une règle et une explication, comme pour un contenu ; une case vide ou aucune mesure cochée bloque la décision. La
  personne visée lit la décision dans Mon espace › Modération et reçoit un avis sans détail par courriel. La personne
  qui a signalé lit « mesure prise sur le profil ».
- **Raison** : le pseudo et la présentation sont les seuls textes libres d'un profil, donc ce qu'un signalement de
  profil vise. Masquer tout le profil ou fermer le compte reviendrait à une suspension, que RUNAX n'a pas encore décidée
  (`docs/a-confirmer.md`, point 6). Le pseudo neutre ne dit rien de la décision ni de la personne, et chaque pseudo
  reste unique.

### Le pseudo retiré reste indisponible tant que la décision est en vigueur

- **Choix** : la décision garde le pseudo retiré, et personne ne peut le prendre, même la personne visée : l'inscription
  refuse avec le message habituel, Mon espace › Profil répond « Ce pseudo n'est pas disponible ». La personne peut
  aussitôt choisir un autre pseudo ou écrire une autre présentation. Le pseudo retiré redevient libre quand la décision
  est levée ou quand le compte est supprimé : la décision part avec le compte.
- **Raison** : sans ce blocage, la personne reprendrait le pseudo aussitôt, ou un autre compte le prendrait pour se
  faire passer pour elle. Garder une liste de pseudos interdits après la suppression du compte garderait une donnée
  d'une personne partie : à trancher par RUNAX avec le juriste.

### La présentation retirée est gardée le temps de la contestation

- **Choix** : le texte retiré reste dans la décision pour pouvoir le rendre. Il est effacé quand l'équipe rejette la
  contestation, rendu quand elle l'accepte, ou effacé par la purge planifiée 183 jours après la décision s'il n'y a pas
  eu de contestation (`CONSERVATION.profilRetire`). L'export des données de la personne contient le pseudo et la
  présentation retirés tant qu'ils sont gardés ; le journal de l'équipe note « Mesure prise sur un profil »
  (`profil.moderer`) sans aucun des deux.
- **Raison** : une décision annulée ne doit pas obliger la personne à réécrire sa présentation ; au-delà du délai de
  contestation, rien ne justifie de garder le texte.

### Contestation acceptée : ce qui est rendu

- **Choix** : le pseudo d'origine revient seulement si la personne porte encore le pseudo neutre et que personne n'a
  pris l'ancien entre-temps ; la présentation revient seulement si la personne n'en a pas écrit une autre. La décision
  est levée et ne garde plus aucun des deux textes. « Rétablir » ne s'applique pas à un profil : la mesure se lève par
  la contestation.
- **Raison** : la contestation ne doit ni écraser ce que la personne a choisi pendant la mesure, ni prendre le pseudo
  d'un autre membre.

### Plusieurs décisions sur un même profil

- **Choix** : un profil peut porter plusieurs décisions en vigueur, par exemple une présentation retirée, puis un
  nouveau pseudo remplacé. L'index « une décision en vigueur par contenu » ne vaut plus que pour les sorties et les
  commentaires. Chaque décision se lit et se conteste séparément ; Mon espace compte les mesures sur le profil à part
  des contenus masqués.
- **Raison** : chaque décision vise ce que le profil montrait à un moment donné ; les fusionner ferait perdre le motif
  de chacune.
- **Retour arrière** : retirer les mesures du formulaire de décision des signalements de profil ; la migration 0007
  ajoute des colonnes, un index et des contraintes, qui peuvent rester. Le code antérieur ne sait pas lire une décision
  sur un profil : un retour arrière se fait avant la première.

## Limitation des tentatives partagée (14 décembre 2026)

Dernier manque technique de la liste de mise en ligne (section 8) qui ne dépend d'aucune décision de RUNAX : la
limitation des tentatives était gardée dans la mémoire de chaque processus. Avec plusieurs instances, chacune comptait
à part (trois instances laissaient passer trois fois la limite), et un redémarrage remettait tout à zéro.

### Compter dans la base avec PostgreSQL, en mémoire avec le fichier JSON

- **Choix** : la limitation passe par les dépôts (`d.limitation`), comme le reste des données. Avec PostgreSQL, chaque
  tentative acceptée est une ligne de la table `limitation_tentatives` (migration 0008) ; avec le fichier JSON, une
  entrée d'une table en mémoire, propre au fichier de données et partagée par les exemplaires du module que Next.js
  compile. Les mêmes tests passent sur les deux (`tests/partages/limitation.ts`).
- **Raison** : PostgreSQL est la seule base partagée prévue (D4) ; ajouter un service de cache (Redis ou autre) serait un
  compte et un coût de plus. Le fichier JSON ne sert de toute façon qu'un seul processus.

### Un verrou consultatif par clé

- **Choix** : compter puis écrire se fait sous `pg_advisory_xact_lock(726120261, hashtext(empreinte))`, libéré à la fin
  de la transaction. L'espace de verrous à deux entiers ne croise pas celui des migrations (un seul entier).
- **Raison** : en READ COMMITTED, deux transactions qui comptent en même temps verraient le même nombre et
  écriraient toutes deux : la limite serait dépassée sous une rafale. Le verrou ne bloque que les tentatives sur la
  même clé. Testé : 30 tentatives simultanées sur trois instances, maximum 5, exactement 5 acceptées ; sans le verrou,
  ce test échoue.

### Empreinte de la clé, table non journalisée, une heure au plus

- **Choix** : seule l'empreinte SHA-256 de la clé (adresse IP, courriel saisi ou identifiant du compte, préfixés par le
  formulaire) est écrite ; la table refuse autre chose qu'une empreinte. Elle est non journalisée (`UNLOGGED`) : son
  contenu n'est ni copié vers un serveur de secours, ni gardé après un arrêt brutal de PostgreSQL, ni sauvegardé
  (`pg_dump --no-unlogged-table-data` ; la vérification d'une restauration ne compare que les tables permanentes). La
  fenêtre d'une limite est bornée à une heure, et la tâche planifiée efface chaque minute les tentatives plus anciennes.
- **Raison** : une empreinte sans secret n'est pas anonyme (une adresse IPv4 se retrouve par essais en peu de temps) ;
  la protection tient donc à la durée courte et à l'absence de copie. Une empreinte avec une clé secrète (HMAC)
  résisterait mieux à la fuite de la seule base, mais ajouterait une clé à garder et à renouveler ; pour des lignes qui
  vivent une heure et ne sont dans aucune copie, le gain est faible. À revoir si le juriste le demande. Perdre le
  compte après un arrêt brutal ou un basculement laisse au pire passer une limite de plus : c'est acceptable pour un
  compteur d'une heure. La table grossit au plus d'une heure de tentatives acceptées ; la table en mémoire du fichier
  JSON garde son ancienne borne (vidée au-delà de 10 000 clés).

### Une tentative refusée n'est pas comptée

- **Choix** : comme avant, seule une tentative acceptée s'inscrit. Une personne bloquée retrouve un essai dès que la
  plus ancienne tentative sort de la fenêtre.
- **Raison** : compter les refus prolongerait le blocage sans fin sous une attaque, y compris pour la personne dont
  l'adresse est visée, et ferait grossir la table au rythme de l'attaque.
- **Retour arrière** : remettre l'ancienne limitation en mémoire dans `lib/serveur/limitation.ts` ; la table peut rester
  (elle se vide seule en une heure). La politique de confidentialité publiée ne parle pas de cette limitation : le
  changement ne demande pas de nouvel accord (`POLITIQUE_VERSION` inchangée). Les brouillons juridiques, eux, sont
  corrigés : ils promettaient « jamais écrites sur disque ».

## Interface en anglais : mécanisme (14 décembre 2026)

Publier l'anglais au lancement est une décision de RUNAX (D7, `docs/directive-internationale.md` : « Décider selon le
marché visé »). Ce lot construit le mécanisme et traduit la mise en page commune (en-tête, pied de page, bandeau de
témoins, assistant, avis de politique, page introuvable) et l'accueil. L'anglais reste éteint par défaut : rien n'est servi
en anglais tant que RUNAX ne l'a pas décidé et que les textes n'ont pas été relus.

### L'anglais ne s'allume que par la configuration

- **Choix** : `RUNAX_LANGUES`, lu au démarrage (`lib/config.ts`), liste les langues servies ; le français l'est
  toujours. Vide ou `fr` : `/en` répond 404, en français, et rien ne mène à l'anglais (ni lien, ni `hreflang`, ni entrée
  du plan du site) ; le sélecteur garde son affichage d'attente « FR · EN ». `fr,en` : l'anglais est servi pour les
  pages traduites. Une valeur inconnue (par exemple `fr,eng`) empêche le serveur de démarrer.
- **Raison** : comme le domaine, l'interrupteur se change sans nouveau build ; une faute de frappe ne doit pas laisser
  croire qu'une langue est publiée. La constante `publishedLocales` (`lib/i18n/locales.ts`), qui disait « français
  seulement » sans être lue nulle part, est retirée : la configuration la remplace.

### Le français sans préfixe, l'anglais sous « /en »

- **Choix** : les adresses françaises ne changent pas. Une page anglaise vit sous `/en/…` (`/en` pour l'accueil). Pas
  de détection de la langue du navigateur (`Accept-Language`) ni de témoin de langue : l'adresse porte la langue.
- **Raison** : aucune adresse existante ne bouge (liens, partages, plan du site). Une adresse donne toujours la même
  page, ce que demandent les liens `hreflang` des moteurs de recherche, et aucun témoin de plus n'est à déclarer. Une
  redirection selon le navigateur enverrait des visiteurs vers des pages pas encore traduites.

### Une réécriture dans le proxy plutôt qu'un dossier « app/[lang] »

- **Choix** : `proxy.ts` réécrit `/en/x` vers la route `x` d'une page traduite et pose la langue dans un en-tête de
  requête (`x-runax-langue`). Il la pose toujours, d'après l'adresse : une valeur envoyée par le navigateur est
  écrasée. Le serveur la lit avec `langueDeLaRequete()`, les composants du navigateur dans le contexte posé par la mise
  en page (`useLangue()`). Le proxy s'exécute aussi sur les préchargements de `next/link` des pages anglaises, qui
  doivent être réécrits comme la page ; ceux des pages françaises restent hors du proxy, comme avant (vérifié avec
  `unstable_doesMiddlewareMatch`, `tests/unit/proxy.test.ts`).
- **Raison** : le guide de Next.js propose un segment `app/[lang]`. Il aurait fallu déplacer les 45 pages, les routes
  de métadonnées et les invalidations, et réécrire de toute façon les adresses françaises sans préfixe. La réécriture
  ne coûte rien aux pages françaises et une page passe en anglais quand sa traduction est prête. `next/root-params`
  (lire `[lang]` dans la mise en page) ne s'utilise pas dans les actions serveur, qui ont besoin de la langue pour
  leurs redirections.
- **Limite et parades** : une navigation côté client (`next/link`, `router.push`, `history.pushState`) ne rend pas de
  nouveau la mise en page racine. Vers une page d'une autre langue, l'en-tête, le pied de page et l'attribut `lang`
  resteraient dans l'ancienne langue (constaté : lien `next/link` de `/en` vers `/apprendre`, `lang` resté `en-CA`).
  D'où deux parades : (1) tout lien qui change de langue est une balise `a`, qui recharge la page (sélecteur de langue,
  lien vers une page non traduite, avec `Lien`) ; (2) un filet de sécurité, `GardienLangue`, recharge la page une fois
  si la langue de l'adresse du navigateur diffère de celle de la mise en page. Les erreurs volontaires l'ont montré :
  sans l'une ou sans l'autre, le lien vers une page non traduite mène encore à une page entièrement française ; sans
  les deux, la mise en page reste anglaise. Une redirection après une action serveur, elle, rend de nouveau tout
  l'arbre (constaté sans rechargement : après le nouvel accord donné sur la page française, le retour vers `/en` est
  entièrement en anglais).

### Une liste des pages traduites ; une page non traduite répond 404 en anglais

- **Choix** : `lib/i18n/pages.ts` liste les pages traduites (aujourd'hui l'accueil). Une page n'y entre qu'avec sa
  traduction complète (textes, titre, description). Depuis une page anglaise, un lien vers une page non traduite mène
  à la page française, signalée par une pastille « FR » (« (in French) » pour les lecteurs d'écran) ; `/en/…` d'une
  page non traduite répond 404 en anglais, avec un lien vers la version française.
- **Raison** : ne montrer ni une page à moitié traduite, ni une page française sous une adresse anglaise (contenu en
  double, `hreflang` faux). Le visiteur sait qu'il change de langue avant de cliquer.
- **Constat, antérieur à ce lot** : Next.js envoie toute page 404 de ce site dans sa coquille d'erreur
  (`<html id="__next_error__">`), sans contenu ni attribut `lang` ; le navigateur affiche ensuite la page introuvable,
  dans la bonne langue, à partir des données jointes à la réponse. Le statut 404 est juste, mais sans JavaScript la
  page reste vide. Constaté aussi sur le commit précédent, y compris sans `connection()` dans la mise en page ; la
  cause dans Next.js n'est pas établie. Le contrôle de démarrage vérifie donc le titre dans la réponse, et les parcours
  navigateur la langue affichée.

### Liens hreflang, plan du site, robots.txt et données structurées

- **Choix** : les liens `hreflang` (avec `x-default` vers la page française) et les entrées anglaises du plan du site
  n'apparaissent que si l'anglais est servi et la page traduite. `robots.txt` ferme aussi `/en/compte`,
  `/en/administration` et les autres chemins hors indexation quand l'anglais est servi. La description du site, les données structurées et
  `og:locale` suivent la langue de la page.
- **Raison** : rien ne doit renvoyer vers une langue non publiée, et une page anglaise ne doit pas se décrire en
  français.

### Textes anglais à relire

- **Choix** : les libellés de la mise en page (`messages/en.json`) et les textes de l'accueil
  (`lib/i18n/textes/accueil.ts`) sont traduits dans ce lot, sans relecture humaine. Un test vérifie que l'anglais a
  exactement les clés du français, sans texte vide, avec les mêmes variables, et qu'aucun terme interdit n'y figure.
  Le texte sur le coach n'emploie pas de pronom. L'accueil français gagne une ligne « Version anglaise : en
  préparation » dans la liste de ce qui se prépare ; ses autres textes sont inchangés.
- **Raison** : la relecture par une personne dont l'anglais est la langue de travail est un préalable à la publication
  (`docs/a-confirmer.md`, point 7).

### Deux serveurs pour les parcours navigateur

- **Choix** : les parcours démarrent un second serveur (port 3101) avec `RUNAX_LANGUES=fr,en` ; le premier garde la
  configuration par défaut. Le contrôle de démarrage ajoute trois cas : langue inconnue refusée, `/en` en 404 français
  par défaut, `/en` servi en anglais avec `fr,en`.
- **Raison** : tester les deux états réels de la configuration sans changer celui des autres parcours.
- **Retour arrière** : laisser `RUNAX_LANGUES` vide éteint l'anglais sans nouveau build. Retirer le mécanisme revient au
  commit précédent : aucune donnée, aucune migration et aucun témoin ne sont touchés.

## Comptes en anglais (15 décembre 2026)

Deuxième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit les huit pages
des comptes : connexion, inscription, mot de passe oublié, les quatre pages ouvertes par un lien reçu par courriel
(nouveau mot de passe, confirmation de l'adresse, nouvelle adresse, « Ce n'était pas moi ») et le nouvel accord à la
politique. Il traduit aussi les messages de leurs formulaires et des actions du serveur. Mon espace, la communauté, les
pages légales, les cours et les outils restent en français ; depuis une page anglaise, leurs liens y mènent, signalés
« FR ».

### Une seule source pour les textes : les dictionnaires

- **Choix** : les textes des pages, des champs, des règles de validation et des messages renvoyés par les actions sont
  dans `messages/fr.json` et `messages/en.json` (section `account`, clés typées). Le français reprend mot pour mot les
  textes d'avant ; seule différence, une espace avant le point-virgule du lien d'export sur la page du nouvel accord,
  comme dans les autres lignes de la liste. Les durées des liens (60 minutes, 48 heures, 24 heures) viennent des
  constantes des courriels (`VALIDITE_LIEN_MINUTES`) au lieu d'être écrites dans les phrases.
- **Raison** : un seul endroit à relire et à tenir à jour. Le test des dictionnaires (mêmes clés, mêmes variables,
  aucun texte vide, aucun terme interdit) couvre ces textes, et une durée changée ne laisse plus de phrase fausse.

### Un lien dans une phrase : des balises

- **Choix** : une phrase qui contient un lien l'écrit entre balises, par exemple « J’ai lu la
  `<privacy>politique de confidentialité</privacy>` du `{date}` ». `texteRiche` (`components/i18n/riche.tsx`)
  remplace chaque balise par le lien que la page choisit. Le texte n'est jamais lu comme du HTML : une balise sans
  rendu n'affiche que son contenu, et un chevron reste un caractère. Un test vérifie que chaque texte a les mêmes
  balises dans chaque langue, toutes fermées.
- **Raison** : l'ordre des mots change d'une langue à l'autre (« la politique de confidentialité du 13 décembre 2026 »,
  « the privacy policy dated December 13, 2026 »). Couper la phrase en morceaux autour du lien empêcherait une
  traduction naturelle.

### Erreurs du serveur : le français pour les journaux, la clé pour l'affichage

- **Choix** : `ErreurMetier.traduite(clé, variables)` garde son message en français (journaux, tests existants) et
  retient sa clé ; l'action l'affiche dans la langue de la page avec `erreur.dans(langue)`. Les règles de validation
  (`validerInscription`, `validerConnexion`, `validerMotDePasse`…) reçoivent la langue, le français par défaut. Une
  erreur sans clé, pas encore traduite (par exemple le blocage entre membres), garde son texte français dans toutes
  les langues.
- **Raison** : les messages viennent du serveur, pas de la page. La langue de la requête les choisit au dernier moment,
  sans changer le comportement des modules métier ni leurs tests.

### Redirections dans la langue de la page

- **Choix** : les redirections des actions et des pages passent par `adresseDansLaLangue` : la page dans la langue de
  la requête si elle y est traduite, sinon la page française. Une connexion depuis `/en/compte/connexion?suite=%2Fen`
  revient à `/en` ; une inscription depuis la page anglaise mène à Mon espace, en français pour l'instant ; une page
  privée demandée sans session renvoie à la connexion dans la langue de la requête.
- **Raison** : la personne reste dans sa langue tant que la page existe. Une redirection après une action serveur rend
  de nouveau toute la mise en page : le changement de langue y est complet (section précédente).

### Langue des courriels et de leurs liens

- **Choix** : une inscription faite sur la page anglaise règle sur l'anglais la langue des courriels du compte
  (modifiable dans Mon espace, rubrique Sécurité). Les liens d'un courriel mènent aux pages dans la langue du courriel
  si cette langue est servie (`RUNAX_LANGUES`) et la page traduite, sinon aux pages françaises. Le courriel reste écrit
  dans la langue du compte, servie ou non, comme avant.
- **Raison** : une personne qui s'inscrit en anglais lit ses courriels en anglais et arrive sur des pages en anglais.
  Tant que l'anglais n'est pas publié, aucun lien ne mène à une adresse qui répondrait 404.

### Pays nommés dans la langue de la page

- **Choix** : la liste des pays de l'inscription garde ses codes et ses âges ; chaque choix a un nom anglais
  (`NOMS_ANGLAIS`, `lib/domain/age.ts`). Ordre affiché : le Canada d'abord (Québec, puis les autres provinces et
  territoires), les autres pays dans l'ordre alphabétique de la langue de la page, « Autre pays » à la fin. En
  français, l'ordre est celui d'avant (vérifié par un test). Le refus pour l'âge nomme le pays dans la langue de la
  page.
- **Raison** : une liste anglaise dans l'ordre alphabétique français serait difficile à parcourir (« Germany » en tête
  sous la lettre A d'« Allemagne »). L'âge appliqué suit le code, jamais le nom affiché.

### Hors indexation ; les pages légales restent en français

- **Choix** : les huit pages restent hors indexation dans chaque langue (`noindex`, `/en/compte` fermé dans
  `robots.txt` quand l'anglais est servi), sans liens `hreflang` et hors du plan du site. Les pages légales ne sont pas
  encore traduites : depuis l'inscription et le nouvel accord en anglais, leurs liens mènent aux pages françaises,
  signalées.
- **Raison** : une page de compte n'a rien à faire dans un moteur de recherche. Un accord donné en anglais n'a de sens
  qu'avec une politique lisible en anglais : la publication des pages légales anglaises, à partir des brouillons de
  `docs/juridique/` relus par le juriste, doit précéder l'ouverture des comptes en anglais.
- **Suite** (15 décembre 2026) : les pages légales sont traduites (section « Pages légales en anglais », plus bas) ;
  depuis les comptes en anglais, leurs liens mènent aux pages anglaises. La traduction porte sur la version courte
  publiée, pas sur les brouillons ; sa relecture par le juriste précède toujours l'ouverture des comptes en anglais.

### Correction au passage

- La page de connexion calculait l'erreur du champ « Mot de passe » (« Entrez votre mot de passe. ») sans la
  transmettre au champ : seul le message général s'affichait. Corrigé ; le parcours anglais le vérifie (champ marqué
  invalide, message sous le champ).

### Dictionnaires importés avec l'attribut « type: json »

- **Choix** : `lib/i18n/messages.ts` importe les dictionnaires avec `with { type: 'json' }`.
- **Raison** : les modules du serveur et du domaine lisent maintenant les dictionnaires. Node exige cet attribut pour
  charger un fichier JSON, contrairement à Next.js et Vitest. Sans lui, les commandes `npm run sauvegarde:*` (lancées
  par Node) et les parcours navigateur qui importent un module du domaine s'arrêtaient au chargement (constaté). Un
  crochet dans `scripts/chargeur-ts.mjs` réglait les scripts mais pas les parcours ; l'attribut écrit dans le code règle
  les deux, sans crochet ni dépendance.

### Parcours navigateur

- **Choix** : le second serveur (anglais servi) joue la connexion, l'inscription, le nouvel accord et le mot de passe
  oublié en anglais ; les deux derniers sur PostgreSQL seulement (ils modifient la base ou lisent la file commune des
  courriels). Chaque page des comptes est aussi vérifiée en anglais : statut 200, `lang="en-CA"`, aucune violation WCAG
  2.2 AA.
- **Limite** : dans les parcours, seul le premier serveur (français seul) traite la file des courriels ; les liens qu'il
  écrit mènent aux pages françaises. Le parcours ouvre la page anglaise avec le même jeton. En production, toutes les
  instances ont la même configuration : les liens suivent la langue du courriel.
- **Retour arrière** : retirer les pages de `PAGES_TRADUITES` (`lib/i18n/pages.ts`) remet les adresses anglaises des
  comptes en 404, sans nouvelle donnée ni migration ; les textes français ne changent pas.

## Pages légales en anglais (15 décembre 2026)

Troisième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit les quatre
pages légales publiées : politique de confidentialité, conditions d'utilisation, avertissement santé, licences et
crédits. Elles répondent sous `/en/legal/…` seulement si l'anglais est servi ; le texte français ne change pas.

### La traduction du texte en vigueur, pas des brouillons

- **Choix** : chaque page anglaise (`lib/contenu/legal-en.ts`) traduit la version courte publiée en français
  (`lib/contenu/runax.ts`), section pour section et paragraphe pour paragraphe. Les brouillons longs de
  `docs/juridique/` restent les documents à faire relire ; ils ne sont pas publiés. Le vocabulaire suit les brouillons
  anglais et les durées de conservation (« activities », « username », « profile description ») ; les noms des écrans
  suivent l'interface (« My space », « Import a run »).
- **Raison** : les deux langues doivent dire la même chose. Publier en anglais le brouillon long, non relu, pendant que
  le français garde la version courte donnerait deux textes différents. Quand la version longue sera adoptée, les deux
  langues seront remplacées ensemble (`docs/juridique/README.md`, « Après la relecture »).
- **Vérifié par les tests** : même nombre de sections, de paragraphes et de lignes de liste que la page française, même
  mention santé, même étiquette, titres distincts ; aucun texte recopié tel quel de la page française (sauf le titre
  « Logo », identique dans les deux langues), aucun mot français courant, aucun terme interdit ; « diagnosis »
  n'apparaît que nié.

### Les éléments chiffrés viennent du code, dans chaque langue

- **Choix** : la liste des durées de conservation est `lignesConservation('en')`. Les règles de la communauté viennent
  de `REGLES_COMMUNAUTE_EN` (`lib/domain/moderation.ts`), une traduction ajoutée à côté des règles françaises et reprise
  mot pour mot par le brouillon anglais des conditions (vérifié par `tests/unit/juridique.test.ts`). Le prix vient de
  `PRIX_ABONNEMENT_HT_CENTS` (« CA$35 per month, plus taxes »).
- **Raison** : une durée, une règle ou un prix changé dans le code change les deux langues en même temps.

### Une traduction signalée, liée à la version française

- **Choix** : sous le titre, chaque page anglaise porte la phrase « This page is a translation of the French version. »
  Les mots « French version » mènent à la page française (`hreflang="fr-CA"`, chargée en entier : changement de langue).
  L'étiquette de la page dit « Template to be validated by a lawyer before publication. Translation to be reviewed. » La
  page ne dit pas laquelle des deux versions prévaut.
- **Raison** : la personne sait qu'elle lit une traduction et peut lire l'original. Dire quelle version prévaut est une
  question de droit : la Charte de la langue française (article 55) encadre la langue des contrats d'adhésion, comme les
  conditions d'utilisation, et demande de remettre d'abord leur version française. La question est posée au juriste
  (`docs/a-confirmer.md`, point 7) ; elle n'est pas tranchée dans le code.

### Pas de repli sur le français sous une adresse anglaise

- **Choix** : `trouverContenu(adresse, langue)` (`lib/contenu/index.ts`) ne cherche que parmi les traductions de la
  langue demandée. La route des contenus (`app/[...slug]/page.tsx`) rend la page dans la langue de la requête, avec son
  adresse canonique et ses versions liées (`alternatesDe`). Un test vérifie que chaque page légale listée dans
  `PAGES_TRADUITES` a sa traduction, et que chaque traduction y est listée.
- **Raison** : comme pour les autres pages, jamais de page française sous une adresse anglaise.

### La mention santé dans la langue de la page

- **Choix** : `HealthNote` devient un composant client : son texte vient des dictionnaires (`health.*`) et son lien
  passe par `Lien`, vers l'avertissement santé dans la langue de la page s'il y est traduit, sinon vers la page
  française, signalée. Le fil d'Ariane et les noms des zones de `ContenuPage` viennent aussi des dictionnaires. En
  français, le rendu ne change pas.
- **Raison** : la mention santé est obligatoire sur chaque plan et chaque contenu de prévention ; une page anglaise ne
  doit pas l'afficher en français.

### Plan du site et liens depuis les comptes

- **Choix** : quand l'anglais est servi et l'indexation ouverte, le plan du site donne les deux versions de chaque page
  légale, liées par `hreflang`, comme l'accueil. Depuis l'inscription et le nouvel accord en anglais, le lien de la
  politique mène maintenant à la page anglaise, sans le badge « FR ».
- **Raison** : la personne lit la politique dans la langue où elle s'inscrit. L'ouverture de l'inscription en anglais
  attend toujours la relecture de la traduction par le juriste (`docs/mise-en-ligne.md`, point 2.5).
- **Suite** (15 décembre 2026) : le plan du site est traduit à son tour (section « Rubrique RUNAX en anglais », plus
  bas). Le fil d'Ariane des pages légales anglaises y mène en anglais, sans la marque « FR », et le parcours navigateur
  le vérifie.

### Parcours navigateur

- **Choix** : le second serveur (anglais servi) ouvre la politique anglaise : titre, étiquette, phrase de traduction et
  lien vers la page française (`hreflang`), première durée de conservation, fil d'Ariane (accueil anglais, plan du site
  en français, signalé), adresse canonique et version française liée, lien du pied de page vers les conditions
  anglaises ; puis une règle de la communauté, la mention santé et son lien, et le passage à la version française, qui
  renvoie à l'anglaise. Chaque page légale anglaise est aussi vérifiée : statut 200, `lang="en-CA"`, aucune violation
  WCAG 2.2 AA.
- **Retour arrière** : retirer les quatre adresses de `PAGES_TRADUITES` (`lib/i18n/pages.ts`) remet `/en/legal/…` en
  404 ; les liens des pages anglaises mènent de nouveau aux pages françaises, signalées. Les textes français ne changent
  pas.

## Rubrique RUNAX en anglais (15 décembre 2026)

Quatrième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit le plan du
site, les questions fréquentes, le contact et l'abonnement. Ils répondent sous `/en/…` seulement si l'anglais est
servi ; les textes français ne changent pas, sauf l'espace avant « % » (plus bas).

### Ce qui est traduit, ce qui ne l'est pas

- **Choix** : les questions fréquentes et le contact sont des pages de contenu : leur traduction est dans
  `lib/contenu/runax-en.ts`, vérifiée par les mêmes tests que les pages légales (même forme que la page française, aucun
  texte recopié tel quel sauf le surtitre « Contact », aucun mot français courant, aucun terme interdit). L'adresse de
  contact vient de la configuration (`CONTACT_EMAIL`) dans les deux langues. L'abonnement et le plan du site ont leur
  propre route : leurs textes sont dans `lib/i18n/textes/`, avec le même type dans les deux langues. La page Athlète et
  coach n'est pas traduite.
- **Raison** : le palmarès de cette page attend la validation du coach ; le traduire maintenant doublerait un texte non
  validé. Depuis une page anglaise, son lien mène à la page française, signalée.

### Un titre anglais pour chaque page de la carte du site

- **Choix** : chaque entrée de `lib/navigation.ts` a un titre anglais obligatoire (`titleEn`), même pour une page non
  traduite ; `titreDeLaPage(page, langue)` donne le titre dans la langue de la page. Le plan du site anglais affiche ces
  titres. Le lien d'une page non traduite mène à la page française et porte la marque « FR », avec « (in French) » pour
  les lecteurs d'écran ; une phrase sous le titre l'explique (« Pages marked FR are in French. »).
- **Raison** : c'est la règle de l'en-tête et du pied de page anglais depuis la première partie (libellés anglais,
  marque « FR »). Le titre obligatoire empêche d'ajouter une page à la carte sans lui : le code ne compile pas.
- **Vérifié par les tests** : aucun titre vide ; seul « Contact » est identique dans les deux langues ; aucun mot
  français courant ; le titre anglais d'une page traduite est celui que sa page affiche (abonnement, plan du site,
  questions fréquentes, pages légales).

### Prix, taxes et montants écrits à la manière de chaque langue

- **Choix** : `formaterMontant(cents, langue)` écrit « 40,24 $ » en français, comme avant, et « CA$40.24 » en anglais ;
  `formaterTaux(taux, langue)` écrit « 9,975 % » et « 9.975% » (`lib/domain/taxes.ts`). La page anglaise nomme les taxes
  « GST » et « QST ». Les montants restent calculés par `calculerTaxesQuebec` ; le prix des descriptions et des
  questions fréquentes vient de `PRIX_ABONNEMENT_HT_CENTS`.
- **Raison** : « CA$ » précise la devise, comme dans les conditions d'utilisation anglaises. Un prix ou un taux changé
  dans le code change les deux langues en même temps.
- **Changement en français** : les taux de la page Abonnement viennent maintenant de `TAUX_TPS` et `TAUX_TVQ`, écrits
  avec une espace insécable avant « % », comme les montants avant « $ ». L'affichage est le même ; le taux ne peut
  simplement plus être coupé en fin de ligne.

### Le contact reste hors indexation

- **Choix** : `/contact` reste dans `CHEMINS_HORS_INDEX` (`lib/seo.ts`) : `robots.txt` ferme aussi `/en/contact` quand
  l'anglais est servi, et le sitemap ne le donne dans aucune langue. Le plan du site, les questions fréquentes et
  l'abonnement y figurent dans les deux langues, liés par `hreflang`, une fois l'indexation ouverte.

### Recherche de l'assistant

- **Choix** : la recherche de pages lit les titres des deux langues et les mots-clés ; elle affiche le titre et
  l'adresse dans la langue de la page. Elle reste une recherche de pages, sans intelligence artificielle ni conseil.

### Parcours navigateur

- **Choix** : le second serveur (anglais servi) ouvre le plan du site anglais (titre, phrase sous le titre avec le
  nombre de pages tiré de la carte, lien anglais vers la politique, lien vers le chronomètre et vers la page Athlète et
  coach françaises, signalés, adresse canonique et version française liée), les questions fréquentes (prix tiré du code,
  lien vers la version française), le contact, puis l'abonnement : chaque ligne du tableau comparée au calcul du code
  écrit à l'anglaise, total « CA$40.24 », paiement toujours désactivé, lien de l'en-tête en anglais ; enfin la page
  française de l'abonnement, dont le total reste « 40,24 $ ». Chaque page anglaise est aussi vérifiée : statut 200,
  `lang="en-CA"`, aucune violation WCAG 2.2 AA.
- **Suite** (15 décembre 2026) : les outils sont traduits à leur tour (section « Outils en anglais », plus bas). Dans le
  plan du site anglais, le parcours vérifie maintenant que le lien du chronomètre mène à la page anglaise, sans la
  marque « FR », et prend l'import d'une sortie, resté en français, comme exemple de lien signalé.
- **Retour arrière** : retirer les quatre adresses de `PAGES_TRADUITES` (`lib/i18n/pages.ts`) remet ces adresses
  anglaises en 404 ; les liens des pages anglaises mènent de nouveau aux pages françaises, signalées. Les textes
  français ne changent pas.

## Outils en anglais (15 décembre 2026)

Cinquième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit la rubrique
S'entraîner, la page des outils, le chronomètre, le minuteur d'intervalles et le calculateur d'allure. Ces pages
répondent sous `/en/…` seulement si l'anglais est servi. Deux textes français de la rubrique, l'un faux, l'autre périmé,
sont corrigés au passage (plus bas).

### Ce qui est traduit, ce qui ne l'est pas

- **Choix** : la rubrique et la page des outils sont des pages de contenu : leur traduction est dans
  `lib/contenu/entrainement-en.ts`, vérifiée par les mêmes tests que les autres pages de contenu (même forme que la page
  française, cartes et mention « Exemple » comprises, aucun texte recopié tel quel, aucun mot français courant, aucun
  terme interdit). Les trois outils ont leur propre route : leurs textes sont dans `lib/i18n/textes/outils.ts`, avec le
  même type dans les deux langues, et leurs composants lisent la langue de la page (`useLangue`). Le générateur de plan
  (`/entrainement/plans`) et l'import d'une sortie (`/outils/import`) restent en français.
- **Raison** : ces deux pages mènent à Mon espace (le plan s'y enregistre, la sortie importée s'y garde), qui n'est pas
  traduit : la démarche commencerait en anglais et finirait en français. Depuis une page anglaise, leur lien mène à la
  page française, avec la marque « FR ». Les trois outils, eux, se suffisent à eux-mêmes : ils calculent dans le
  navigateur, sans compte.

### Nombres écrits à la manière de chaque langue

- **Choix** : `formaterChrono(ms, langue)` (`lib/domain/chrono.ts`) sépare les centièmes par une virgule en français
  (« 1:01,23 ») et par un point en anglais (« 1:01.23 ») ; l'écart entre deux tours suit la même règle.
  `formaterVitesse(kmh, langue)` (`lib/domain/temps.ts`) écrit « 12,0 km/h » et « 12.0 km/h ».
  `libelleDistance(distance, langue)` (`lib/domain/riegel.ts`) donne « 1 500 m » et « 1,500 m », « Semi-marathon » et
  « Half marathon ». Les allures (« 5:00 /km ») et les temps (« 1:23:45 ») s'écrivent de la même façon dans les deux
  langues. Le français reste la langue par défaut de ces fonctions : un appel sans langue donne l'affichage d'avant.
- **Raison** : c'est la règle des montants et des taux de la quatrième partie (« CA$40.24 », « 9.975% ») : un nombre se
  lit à la manière de la langue de la page.

### Messages du minuteur

- **Choix** : `validerIntervalles(saisie, langue)` (`lib/domain/intervalles.ts`) rend son message dans la langue de la
  page. Les bornes des messages viennent de `LIMITES_INTERVALLES` dans les deux langues, comme celles de la phrase
  « Bornes » sous le minuteur ; la borne haute, écrite « 1 heure » et « 1 hour », est vérifiée par les tests
  (3 600 secondes). Les messages français ne changent pas.
- **Raison** : une borne changée dans le code change les deux langues en même temps ; un message oublié en français sur
  une page anglaise se verrait dans les tests.

### Les nombres placés dans une phrase : `remplir`

- **Choix** : une phrase qui contient un nombre (« Repetitions left after this one: {n}. ») porte des marques `{nom}`,
  remplacées par `remplir(texte, valeurs)` (`lib/i18n/remplir.ts`). Une marque sans valeur reste visible.
- **Raison** : l'ordre des mots change d'une langue à l'autre ; une phrase coupée en morceaux dans le composant ne se
  traduit pas. Les tests vérifient que chaque texte a les mêmes marques dans les deux langues, et que seuls trois mots y
  sont identiques : « Pause », « Effort » et « Distance ».

### Corrigé au passage, en français

- La carte du générateur de plan disait « Quatre étapes : objectif, disponibilités, plan de douze semaines ou moins. »
  Le générateur a trois étapes (objectif, disponibilités, plan) et fait des plans de 4 à 24 semaines. La carte dit
  maintenant « Trois étapes : objectif, disponibilités, puis un plan de 4 à 24 semaines. », avec les durées tirées de
  `LIMITES_PLAN` (`lib/domain/plan.ts`) dans les deux langues.
- La rubrique disait que « le suivi personnel de vos séances, le calendrier et la synchronisation avec une montre »
  n'étaient pas encore ouverts. Mon espace garde pourtant les sorties et les plans d'exemple, avec un calendrier. Le
  paragraphe dit maintenant ce qui existe, et que la synchronisation avec une montre n'est pas ouverte : l'import d'un
  fichier la remplace pour l'instant.

### Titres des pages

- **Choix** : le test qui compare le titre anglais de la carte du site (`titleEn`, `lib/navigation.ts`) au titre de sa
  page couvre maintenant toutes les pages traduites, de contenu ou à route propre (abonnement, plan du site, outils) :
  le titre anglais de la carte reprend celui de la page anglaise si, et seulement si, le titre français de la carte
  reprend celui de la page française.

### Parcours navigateur

- **Choix** : le second serveur (anglais servi) ouvre la rubrique anglaise (titre, lien vers le générateur de plan
  français, signalé, durées tirées du code, lien vers les outils), la page des outils (lien anglais vers le chronomètre,
  lien vers l'import français, signalé, fil d'Ariane), puis le chronomètre (départ, deux tours, pause : temps au
  centième séparé par un point, écart signé), le minuteur (message anglais pour une saisie hors bornes, qui disparaît
  une fois la saisie corrigée ; durée totale « 8:00 ») et le calculateur (« 5:00 /km », « 12.0 km/h », distances en
  anglais, message pour un temps illisible) ; enfin la page française du calculateur, qui garde « 12,0 km/h » et
  « Semi-marathon ». Chaque page anglaise est aussi vérifiée : statut 200, `lang="en-CA"`, aucune violation WCAG 2.2 AA.
- **Retour arrière** : retirer les cinq adresses de `PAGES_TRADUITES` (`lib/i18n/pages.ts`) remet ces adresses anglaises
  en 404 ; les liens des pages anglaises mènent de nouveau aux pages françaises, signalées. Les deux corrections
  françaises ne dépendent pas de l'anglais et restent.

## Cours en anglais (15 décembre 2026)

Sixième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit la rubrique
Apprendre, ses six fiches de cours, la page Méthodes du monde et la vidéothèque. Ces pages répondent sous `/en/…`
seulement si l'anglais est servi. Les cartes de la vidéothèque, qui annonçaient un renvoi vers une fiche écrite sans
offrir de lien, en ont maintenant un, dans les deux langues (plus bas).

### Ce qui est traduit, ce qui ne l'est pas

- **Choix** : la rubrique, les six fiches de cours et la page Méthodes du monde sont des pages de contenu : leur
  traduction est dans `lib/contenu/apprendre-en.ts`, vérifiée par les mêmes tests que les autres pages de contenu (même
  forme que la page française, cartes, étiquettes et mention santé comprises, aucun texte recopié tel quel, aucun mot
  français courant, aucun terme interdit). La vidéothèque a sa propre route : les textes de l'écran sont dans
  `lib/i18n/textes/videos.ts`, le titre, le résumé et les mots-clés de chaque entrée dans `lib/contenu/videos-en.ts` ;
  le thème, le niveau, la durée visée, l'état et la fiche de chaque entrée restent ceux du catalogue
  (`lib/contenu/videos.ts`), communs aux deux langues. La rubrique Santé du coureur reste en français.
- **Raison** : la rubrique Santé est traitée à part, dans une partie suivante : ses fiches touchent au corps
  (information générale, jamais un diagnostic) et deux d'entre elles, « Récupération et auto-massage » et « Renforcement
  du coureur », portent encore la mention « À valider par un kinésithérapeute ». Depuis une page anglaise, un lien vers
  une fiche de santé mène à la page française, avec la marque « FR ».

### Les cartes de la vidéothèque renvoient à leur fiche écrite

- **Choix** : chaque entrée du catalogue porte l'adresse de sa fiche écrite (`fiche`, type `ItemVideo` dans
  `lib/domain/videotheque.ts`), écrite avec le chemin français. La carte y renvoie par « Lire la fiche écrite » (« Read
  the written guide »), un lien qui suit la langue de la page : la fiche anglaise si elle est traduite, sinon la
  française, signalée « FR ». Le lien est décrit par le titre de la carte (`aria-describedby`) : un lecteur d'écran
  distingue ainsi les neuf liens au même texte.
- **Raison** : la page française annonçait déjà « chaque contenu renvoie à sa fiche écrite », sans aucun lien. C'est
  corrigé dans les deux langues. Les tests vérifient que chaque fiche existe et figure dans la carte du site, et que
  chaque fiche de cours et la page Méthodes du monde ont exactement une entrée.

### Thèmes, recherche et tri dans la langue de la page

- **Choix** : `nomTheme(theme, langue)` (`lib/domain/videotheque.ts`) nomme les neuf thèmes dans la langue de la page
  (« Strength training », « Steeplechase and track »…) ; seul « Trail » est le même dans les deux langues. La recherche
  porte sur le titre, le résumé, les mots-clés et le nom du thème dans cette langue ; le tri par titre suit l'ordre
  alphabétique de la langue. `videosDansLaLangue(langue)` (`lib/contenu/videos.ts`) donne le catalogue traduit et refuse
  une entrée sans traduction anglaise, au lieu de l'afficher en français.
- **Raison** : sur la page anglaise, « intervals » doit trouver le fractionné, et « fractionné » ne doit rien trouver :
  la page n'affiche aucun mot français. Une entrée ajoutée au catalogue sans sa traduction fait échouer les tests avant
  la mise en ligne.

### Données structurées des fiches de cours

- **Choix** : `coursJsonLd(page, siteUrl, langue)` (`lib/donnees-structurees.ts`) donne, sur une fiche anglaise,
  l'adresse anglaise (`/en/apprendre/cours/…`) et la langue `en-CA` ; la fiche française garde son adresse et `fr-CA`.
- **Raison** : la langue y était fixée à `fr-CA` ; une fiche anglaise se serait présentée aux moteurs de recherche comme
  une page française, avec l'adresse de la page française.

### Corrigé au passage, sur l'accueil anglais

- La ligne d'état de l'accueil anglais disait « English version: in progress; most pages are still in French only ».
  Avec ce lot, 23 des 33 pages de la carte du site sont en anglais ; elle dit maintenant « English version: in progress;
  links to pages still in French are marked FR ».

### Exemple de page restée en français, dans les tests

- **Choix** : les tests qui prenaient la rubrique Apprendre comme exemple de page restée en français (aiguillage des
  adresses, page introuvable sous `/en/…`, lien signalé « FR » depuis l'accueil anglais) prennent maintenant la rubrique
  Santé (`/sante`, `/en/sante`). Sur une page anglaise, la recherche de l'assistant mène, pour « massage », à la fiche française
  « Recovery and self-massage », signalée, et pour « fractionné », à la fiche anglaise « Track intervals », sans la
  marque.

### Titres des pages

- **Choix** : le test qui compare le titre anglais de la carte du site au titre de sa page couvre aussi les huit pages
  de la rubrique Apprendre et la vidéothèque, soit 22 pages (l'accueil, dont le titre est le nom du site, n'y entre
  pas).

### Parcours navigateur

- **Choix** : le second serveur (anglais servi) ouvre la rubrique anglaise (titre, lien vers la vidéothèque, carte
  « Progress without injury » qui mène à sa fiche), puis la fiche (titre, mention santé, fil d'Ariane, version française
  liée, adresse canonique, données structurées en `en-CA` avec l'adresse anglaise), enfin la vidéothèque (titre, adresse
  canonique, fil d'Ariane, ligne d'état, première carte dans l'ordre anglais). La recherche « intervals » y trouve la
  carte du fractionné (« Target length: 6 min · Steeplechase and track · Intermediate »), dont le lien mène à la fiche
  anglaise, sans la marque « FR », décrit par le titre de la carte ; le thème « Strength training » mène à la fiche
  française du renforcement, signalée ; « fractionné » ne trouve rien. La vidéothèque française garde ses textes et
  renvoie à la fiche française par « Lire la fiche écrite ». Chaque page anglaise est aussi vérifiée : statut 200,
  `lang="en-CA"`, aucune violation WCAG 2.2 AA.
- **Retour arrière** : retirer les neuf adresses de `PAGES_TRADUITES` (`lib/i18n/pages.ts`) remet ces adresses anglaises
  en 404 ; les liens des pages anglaises mènent de nouveau aux pages françaises, signalées. Le lien de chaque carte vers
  sa fiche et la ligne d'état de l'accueil anglais ne dépendent pas de ce retrait et restent.

## Santé en anglais (20 décembre 2026)

Septième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit la rubrique
Santé du coureur et ses quatre fiches : prévenir les blessures, récupération et auto-massage, mobilité, renforcement.
Ces pages répondent sous `/en/…` seulement si l'anglais est servi. Avec ce lot, 28 des 33 pages de la carte du site sont
en anglais ; restent en français le générateur de plan, l'import d'une sortie, la rubrique Communauté, la sortie de
Montréal et la page Athlète et coach.

### Ce qui est traduit, et comment

- **Choix** : la rubrique et ses fiches sont des pages de contenu : leur traduction est dans `lib/contenu/sante-en.ts`,
  vérifiée par les mêmes tests que les autres pages de contenu (même forme que la page française, cartes, étiquettes et
  mention santé comprises, aucun texte recopié tel quel, aucun mot français courant, aucun terme interdit). Les deux
  fiches marquées « À valider par un kinésithérapeute » (« Récupération et auto-massage », « Renforcement du coureur »)
  gardent cette marque en anglais (« To be validated by a physiotherapist »), sur leur carte et sur leur page, ainsi que
  la mention santé complète (« Content to be validated by a physiotherapist. »).
- **Raison** : traduire ne change pas l'état de relecture. La relecture d'un kinésithérapeute reste à faire
  (`docs/mise-en-ligne.md`, point 2.3) ; elle vaudra pour les deux langues, car le texte anglais suit le français phrase
  pour phrase, sans rien ajouter.

### Information, jamais un diagnostic

- **Choix** : l'anglais n'emploie ni « diagnosis » ni « guarantee », termes refusés par les tests des pages anglaises :
  « Information, not medical advice », « It does not replace a medical assessment », « These are cautious suggestions
  and promise nothing ». Il dit « physiotherapist » là où le français nomme le physiothérapeute ou le kinésithérapeute,
  et suit l'orthographe canadienne déjà employée ailleurs (« recognized », « program »).
- **Raison** : règle du projet : les éléments médicaux sont de l'information ou de l'auto-déclaration, jamais un
  diagnostic, et rien n'est promis.

### Liens vers la rubrique depuis les pages anglaises

- Le lien « Health » de l'en-tête, la carte « Runner health » de l'accueil anglais, les résultats de l'assistant et le lien
  « Read the written guide » des cartes de la vidéothèque mènent maintenant aux pages anglaises, sans la marque « FR ».
  Chaque fiche vers laquelle renvoie la vidéothèque existe désormais en anglais ; un test le vérifie.

### Exemple de page restée en français, dans les tests

- **Choix** : les tests qui prenaient la rubrique Santé comme exemple de page restée en français (aiguillage des
  adresses, page introuvable sous `/en/…`, lien signalé « FR » depuis l'en-tête et l'accueil anglais, plan du site)
  prennent maintenant la rubrique Communauté (`/communaute`, `/en/communaute`). La recherche de l'assistant « free group » mène
  à la page française « Free group run in Montréal », signalée. La page Athlète et coach reste l'autre exemple (palmarès
  à valider).

### Titres des pages

- **Choix** : le test qui compare le titre anglais de la carte du site au titre de sa page couvre aussi les cinq pages
  de la rubrique, soit 27 pages (l'accueil, dont le titre est le nom du site, n'y entre pas).

### Parcours navigateur

- **Choix** : le second serveur (anglais servi) ouvre la rubrique anglaise (titre, mention santé courte, deux cartes
  marquées « To be validated by a physiotherapist », la carte « Mobility » sans marque), suit la carte du renforcement
  jusqu'à sa fiche (titre, marque, mention santé complète et son lien vers l'avertissement santé anglais, fil d'Ariane,
  version française liée, adresse canonique, version française dans les liens `hreflang`), vérifie qu'une fiche
  d'information générale (« Preventing injuries ») n'a que la mention courte, puis charge la version française, qui
  garde sa mention. Chaque page anglaise est aussi vérifiée : statut 200, `lang="en-CA"`, aucune violation WCAG 2.2 AA.
- **Retour arrière** : retirer les cinq adresses de `PAGES_TRADUITES` (`lib/i18n/pages.ts`) remet ces adresses anglaises
  en 404 ; les liens des pages anglaises mènent de nouveau aux pages françaises, signalées « FR ».

## Communauté en anglais (20 décembre 2026)

Huitième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit la page de la
communauté (le fil des sorties partagées, `/communaute`) et la page de la sortie de groupe gratuite à Montréal
(`/communaute/sortie-montreal`). Ces pages répondent sous `/en/…` seulement si l'anglais est servi. Avec ce lot, 30 des
33 pages de la carte du site sont en anglais ; restent en français le générateur de plan, l'import d'une sortie et la
page Athlète et coach. Restent aussi en français, hors de la carte du site : la page d'une sortie partagée
(`/communaute/sorties/…`), le profil d'un membre (`/communaute/membres/…`) et Mon espace.

### Ce qui est traduit, et comment

- **Choix** : la page de la communauté a sa propre route, car elle lit la session et le fil : ses textes sont dans
  `lib/i18n/textes/communaute.ts`, même forme dans les deux langues, vérifiée par un test (marques `{n}`, `{page}` et
  `{pages}` conservées, aucun texte recopié tel quel, aucun mot français courant, aucun terme interdit). Le titre, la
  description, l'adresse canonique et les versions liées (`hreflang`) suivent la langue de la page (`generateMetadata`,
  `alternatesDe`). La sortie de Montréal est une page de contenu : sa traduction est dans `lib/contenu/runax-en.ts`
  (`sortieMontrealEn`), vérifiée par les tests des pages de contenu.
- **Vocabulaire** : l'interface dit « runs » pour les sorties et « log » pour le journal (« My log »), comme les pages
  déjà traduites ; « kudos » pour les bravos, le mot de la politique de confidentialité anglaise, invariable (« 1
  kudos », « 2 kudos »).

### Nombres, pluriels, dates et distances dans la langue de la page

- **Choix** : un texte qui dépend d'un nombre s'écrit sous deux formes (`un`, `plusieurs`) ; `accorder`
  (`lib/i18n/remplir.ts`) choisit la forme selon la règle de la langue (`Intl.PluralRules`) : en français, 0 et 1
  prennent le singulier (« 0 commentaire ») ; en anglais, 1 seulement (« 0 comments », « 1 comment »). Le nombre s'écrit
  à la manière de la langue (« 1 500 », « 1,500 »).
- **Choix** : la carte d'une sortie (`components/espace/CarteSortie.tsx`) reçoit la langue de la page : libellés
  (`run.*` dans `messages/*.json` : « Distance », « Duration », « Pace »), date (`formaterDateLongue(date, langue)` :
  « 15 novembre 2026 », « November 15, 2026 ») et distance (`formaterKm(distanceM, langue)` : « 10,2 », « 10.2 »). Le
  type de la sortie est nommé dans la langue de la page par `libelleType(type, langue)` (`lib/domain/sorties.ts` :
  « Sortie longue », « Long run ») ; un type inconnu s'appelle « Autre », « Other ». Pour cela, le fil
  (`lib/serveur/communaute.ts`) renvoie l'identifiant du type (`type`) au lieu de son nom français (`typeLibelle`) ; la
  page d'une sortie et le profil d'un membre le nomment en français avec la même fonction. Mon espace
  (`lib/serveur/journal.ts`) ne change pas. Les deux fonctions de format gardent le français par défaut : les autres
  pages n'ont pas changé.
- **Raison** : les pages anglaises écrivent les nombres, les dates et les distances à l'anglaise, comme les outils et
  l'abonnement (« Outils en anglais », « Rubrique RUNAX en anglais »).
- **Test** : un test unitaire rend la carte dans les deux langues sous `FournisseurLangue` ; pour cela, les enfants de
  ce fournisseur deviennent facultatifs dans son type (`PropsWithChildren`, comme pour tout fournisseur React), sans
  effet à l'exécution.

### Pages restées en français, signalées

- **Choix** : la page d'une sortie partagée, le profil d'un membre et Mon espace restent en français : leurs formulaires
  (bravo, commentaire, signalement, ajout d'une sortie) et leurs messages seront traduits dans un lot suivant. Depuis la
  page anglaise, les liens vers elles (titre d'une carte, pseudo de l'auteur, « Add a run », « My log ») mènent à la
  page française, avec la marque « FR » et la mention « (in French) » pour les lecteurs d'écran (`Lien`,
  `components/i18n/Langue.tsx`). La carte d'une sortie emploie aussi `Lien` pour son titre : dans Mon espace, page
  française, rien ne change.
- **Raison** : un lien honnête vers la page française vaut mieux qu'une page à moitié traduite.

### Sortie de Montréal : toujours à confirmer

- **Choix** : la page anglaise garde la marque « To be confirmed », sur sa carte et sur sa page, et la même liste de ce
  qui reste à confirmer (lieu, jour et heure, distances et allures, inscription et places). Elle n'ajoute aucun détail.
- **Raison** : aucun détail n'est inventé ; les détails de la sortie sont une décision de RUNAX
  (`docs/mise-en-ligne.md`, point 1.7), à reporter dans les deux langues une fois confirmés.

### Exemple de page restée en français, dans les tests

- **Choix** : les tests qui prenaient la rubrique Communauté comme exemple de page restée en français prennent
  maintenant la page Athlète et coach : `/en/athlete-et-coach` répond 404 avec un lien vers la version française, et le
  lien du pied de page anglais est signalé « FR ». Pour l'assistant, la recherche « garmin » mène à la page française « Import
  a run (GPX, TCX, FIT) », signalée ; la recherche « free group » mène maintenant à la page anglaise de la sortie de
  Montréal.

### Titres des pages

- **Choix** : le test qui compare le titre anglais de la carte du site au titre de sa page couvre aussi la page de la
  communauté et la sortie de Montréal, soit 29 pages.

### Parcours navigateur

- **Choix** : sur le second serveur (anglais servi), sans session, la page anglaise invite à créer un compte ou à se
  connecter (la connexion ramène au fil, dans sa langue), donne les quatre règles et la carte de la sortie de Montréal
  marquée « To be confirmed » ; la page de la sortie a son titre, sa liste de ce qui reste à confirmer, sa mention
  santé, son fil d'Ariane et sa version française. Un membre sans sortie partagée voit le fil vide en anglais et des
  liens vers Mon espace signalés « FR » (stockage fichier seulement : avec PostgreSQL, la base est commune aux deux
  serveurs et le fil contient les sorties des autres parcours). Avec PostgreSQL, une sortie partagée avec consentement
  par un autre membre apparaît dans le fil anglais (« Long run · November 15, 2026 », « 10.2 km », « 52:30 »,
  « 5:09 /km », « by … · 0 kudos · 0 comments ») et son lien mène à la page française de la sortie, signalée. Ce
  parcours ne tourne qu'avec PostgreSQL : partager exige une adresse confirmée, et le second serveur ne traite pas la
  file des courriels ; avec PostgreSQL, la file est commune et le premier serveur l'envoie. Chaque page anglaise est
  aussi vérifiée : `lang="en-CA"`, aucune violation WCAG 2.2 AA.
- **Retour arrière** : retirer `/communaute` et `/communaute/sortie-montreal` de `PAGES_TRADUITES` (`lib/i18n/pages.ts`)
  remet ces adresses anglaises en 404 ; les liens des pages anglaises mènent de nouveau aux pages françaises, signalées
  « FR ». `accorder`, `libelleType` et la langue de `formaterDateLongue` et `formaterKm` peuvent rester : le français
  est leur valeur par défaut.

## Import en anglais (20 décembre 2026)

Neuvième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit l'import d'une
sortie (`/outils/import`) : le choix exprès pour les positions GPS, les zones de confidentialité, le résumé du fichier
et l'enregistrement dans le journal, avec le formulaire d'une sortie et les messages de sa validation. La page répond
sous `/en/outils/import` seulement si l'anglais est servi, et reste hors indexation dans les deux langues. Avec ce lot,
31 des 33 pages de la carte du site sont en anglais ; restent en français le générateur de plan et la page Athlète et
coach. Restent aussi en français, hors de la carte du site : Mon espace, la page d'une sortie partagée et le profil d'un
membre.

### Ce qui est traduit, et comment

- **Choix** : les textes de la page sont dans `lib/i18n/textes/import.ts`, même forme dans les deux langues, vérifiée
  par un test (marques `{nom}` et balises des liens conservées, aucun texte vide, aucun mot français courant, aucun
  terme interdit ; seuls « Distance » et « {n} zone » s'écrivent pareil dans les deux langues). Le français reprend mot
  pour mot les textes d'avant. Les libellés calculés (mètres et kilomètres, bilan des points masqués, résumé des
  réglages GPS, description du profil d'altitude) sont dans `components/outils/libelles-import.ts`, module pur testé
  dans les deux langues : « 1,5 km » et « 1.5 km », « 4 points sur 11 masqués » et « 4 points out of 11 hidden », un
  seul point au singulier dans les deux langues. Les dates (zone ajoutée, accord santé) suivent la langue de la page
  (`formaterDateLongue`).
- **Vocabulaire** : « runs », « log » (« Save to my log ») et « route » pour le tracé, comme les pages déjà traduites ;
  « privacy zones », comme la politique de confidentialité anglaise ; orthographe canadienne (« kilometre », « centre »,
  « analyzed »).

### Formulaire d'une sortie et validation, dans la langue de la page

- **Choix** : le formulaire d'une sortie (`components/journal/FormulaireSortie.tsx`) prend ses libellés dans
  `messages/*.json` (« run.form ») et nomme les types de sortie avec `libelleType(type, langue)`. La validation
  (`validerSortie`, `lib/domain/sorties.ts`) reçoit la langue et prend ses messages dans « run.errors », bornes
  comprises (marque `{max}`, valeur tirée du code). L'action (`lib/actions/journal.ts`) lit la langue de la page qui
  envoie le formulaire (`langueDeLaRequete`) et répond dans cette langue (« Correct the fields shown. », « Enter a
  distance between 0.1 and 300 km, for example 10.2. »). Le français reste mot pour mot celui d'avant et reste la langue
  par défaut : Mon espace, qui emploie le même formulaire, ne change pas.
- **Choix** : si le titre est laissé vide, le titre automatique (type et date) s'écrit dans la langue de la page
  (« Other, December 10, 2026 ») et s'enregistre tel quel, comme un titre écrit par le membre : il ne change pas quand
  la sortie est lue dans l'autre langue.
- **Raison** : un formulaire anglais qui répond en français serait une page à moitié traduite ; un titre enregistré est
  une donnée du membre, pas un texte de l'interface.

### Mon espace reste en français, signalé

- **Choix** : la sortie enregistrée s'ouvre dans Mon espace, qui n'est pas traduit : depuis l'import en anglais, la
  redirection mène à la page française (`adresseDansLaLangue`). Les liens vers Mon espace (« Manage my consent »,
  « Privacy and data ») mènent à la page française, avec la marque « FR » et la mention « (in French) » pour les
  lecteurs d'écran (`Lien`, `components/i18n/Langue.tsx`). Le bouton « Annuler » du formulaire emploie aussi `Lien` :
  dans Mon espace, page française, rien ne change ; l'import n'en affiche pas. Les liens vers les comptes (« create an
  account », « sign in ») mènent aux pages anglaises, et la connexion ramène à l'import, dans sa langue.
- **Raison** : un lien honnête vers la page française vaut mieux qu'une page à moitié traduite ; Mon espace sera traduit
  dans un lot suivant.

### Hors indexation

- **Choix** : la page garde sa consigne `noindex, follow` dans les deux langues et n'entre pas dans `/sitemap.xml`
  (`CHEMINS_HORS_INDEX`, `lib/seo.ts` ; `robots.txt` couvre aussi l'adresse anglaise). Sa version anglaise a son adresse
  canonique et ses versions liées (`hreflang`), comme le contact.

### Exemple de page restée en français, dans les tests

- **Choix** : les tests qui prenaient l'import d'une sortie comme exemple de lien signalé « FR » prennent maintenant le
  générateur de plan : pour l'assistant, la recherche « questionnaire » mène à la page française « Create a plan (sample) »,
  signalée ; la recherche « garmin » mène maintenant à la page anglaise de l'import. Le plan du site anglais et la page
  des outils lient l'import anglais, sans marque.

### Titres des pages

- **Choix** : le test qui compare le titre anglais de la carte du site au titre de sa page couvre aussi l'import, soit
  30 pages.

### Parcours navigateur

- **Choix** : sur le second serveur (anglais servi), sans session, la page anglaise a son titre, sa consigne
  `noindex, follow`, son adresse canonique, sa version française et son fil d'Ariane ; le fichier reste désactivé
  jusqu'au choix exprès ; un fichier illisible est annoncé en anglais ; le résumé d'une trace fictive s'écrit à
  l'anglaise (« 1.11 km », « 150 bpm », temps et allure par kilomètre, « 4 points out of 11 hidden (start and end of the
  track). », description du profil) ; une zone ajoutée autour du départ est annoncée, datée à l'anglaise, puis retirée ;
  les liens d'invitation mènent aux comptes anglais ; effacer les réglages GPS redemande le choix. Un membre connecté,
  sans les positions, voit le formulaire et l'erreur de distance en anglais (l'adresse reste `/en/outils/import`), puis
  la sortie s'ouvre dans Mon espace, en français, avec le titre automatique « Other, December 10, 2026 » et sans
  fréquence cardiaque ; après l'accord santé donné sur la page française, un nouvel import garde la fréquence cardiaque
  avec la sortie (« 150 bpm », « 160 bpm »). Les deux parcours tournent avec le fichier JSON et avec PostgreSQL. Chaque
  page anglaise est aussi vérifiée : `lang="en-CA"`, aucune violation WCAG 2.2 AA. La trace fictive est partagée avec
  les parcours de conformité (`tests/e2e/fichiers.ts`).
- **Retour arrière** : retirer `/outils/import` de `PAGES_TRADUITES` (`lib/i18n/pages.ts`) remet l'adresse anglaise en
  404 ; les liens des pages anglaises mènent de nouveau à la page française, signalée « FR ». La langue de
  `validerSortie` et du formulaire peut rester : le français est leur valeur par défaut.

## Générateur de plan en anglais (20 décembre 2026)

Dixième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit le générateur de
plan d'exemple (`/entrainement/plans`) : les trois étapes, les disciplines, les objectifs, les niveaux, les jours, les
messages de la vérification, le plan affiché et les messages de l'enregistrement. La page répond sous
`/en/entrainement/plans` seulement si l'anglais est servi ; elle est indexable, comme en français. Avec ce lot, 32 des
33 pages de la carte du site sont en anglais ; seule la page Athlète et coach reste en français (palmarès à valider).
Restent aussi en français, hors de la carte du site : Mon espace, la page d'une sortie partagée et le profil d'un
membre.

### Ce qui est traduit, et comment

- **Choix** : les textes de la page et de l'affichage d'un plan sont dans `lib/i18n/textes/plans.ts`, même forme dans
  les deux langues, vérifiée par un test (marques `{nom}` et balise du lien de connexion conservées, aucun texte vide,
  aucun mot français courant, aucun terme interdit ; seuls « Plan », « Discipline », « Trail », « base » et « {duree}
  min » s'écrivent pareil dans les deux langues). Le français reprend mot pour mot les textes d'avant. Les bornes (4 à
  24 semaines, 2 à 6 jours, 60 à 600 minutes) viennent toujours du code (`LIMITES_PLAN`).
- **Choix** : le domaine (`lib/domain/plan.ts`) nomme les objectifs (`libelleObjectif` : « 1,500 m », « 3,000 m
  steeplechase », « Half marathon ») et les jours (`nomJour` : « Monday »…« Sunday ») dans la langue demandée ;
  `validerParametres` et `genererPlan` reçoivent la langue, en français par défaut. Le plan généré a la même structure
  dans les deux langues : seuls les titres et les descriptions des séances changent (« Easy run », « Threshold », « Long
  run »), et un test le vérifie pour les trois disciplines. Aucune allure cible n'est calculée, dans aucune langue, et
  la mention « Sample: to be approved by a coach before use » remplace « Exemple : à valider par un entraîneur avant
  usage ».
- **Vocabulaire** : « Train » pour la rubrique, « My space », « sample » pour « exemple », « taper » et « build » pour
  les phases, comme les pages déjà traduites ; orthographe canadienne.

### Enregistrement : messages dans la langue de la page, plan gardé en français

- **Choix** : l'action d'enregistrement (`enregistrerPlan`, `lib/actions/plans.ts`) lit la langue de la page qui envoie
  le formulaire et répond dans cette langue : invitation à se connecter, paramètres refusés par la vérification du
  serveur (`parametresDepuisChamps`, messages dans `messages/*.json`, « plan.errors »), confirmation (« Plan saved to My
  space. ») et refus pour la limite de plans par compte, devenu une erreur traduite
  (`ErreurMetier.traduite('plan.save.limit')`, texte français inchangé pour les journaux).
- **Choix** : le plan enregistré, lui, est généré en français, avec son titre (« Semi-marathon · 8 semaines · 4 jours
  par semaine »), comme avant : Mon espace n'est pas traduit, et un plan enregistré est un instantané qui ne change pas
  quand il est relu. La modification d'un plan (`modifierMonPlan`) se fait dans Mon espace et reste en français.
- **Raison** : un plan affiché en anglais dans Mon espace, au milieu d'une page française, serait une page à moitié
  traduite ; quand Mon espace sera traduit, la question de la langue des plans déjà enregistrés se posera avec lui.

### Mon espace reste en français, signalé

- **Choix** : depuis le générateur anglais, le lien « View my plans » mène à la page française de Mon espace, avec la
  marque « FR » et la mention « (in French) » pour les lecteurs d'écran (`Lien`). Le lien de connexion mène à la page
  anglaise et ramène au générateur, dans sa langue.

### Exemple de page restée en français, dans les tests

- **Choix** : les tests qui prenaient le générateur comme exemple de lien signalé « FR » prennent maintenant la page
  Athlète et coach : pour l'assistant, la recherche « palmarès » mène à la page française « Athlete and coach », signalée ; la
  recherche « questionnaire » mène maintenant à la page anglaise du générateur. Le plan du site anglais et la rubrique
  S'entraîner lient le générateur anglais, sans marque. Dans `/sitemap.xml`, une fois l'indexation ouverte, le
  générateur figure dans les deux langues, liées entre elles.

### Titres des pages

- **Choix** : le test qui compare le titre anglais de la carte du site au titre de sa page couvre aussi le générateur,
  soit 31 pages.

### Parcours navigateur

- **Choix** : sur le second serveur (anglais servi), sans session, la page anglaise a son titre, son adresse canonique,
  sa version française et son fil d'Ariane ; les étapes, les disciplines, les objectifs (« 1,500 m », « 3,000 m
  steeplechase »), les niveaux et les jours sont en anglais ; un seul jour choisi est refusé en anglais (« Choose
  between 2 and 6 days per week. ») ; le plan d'exemple affiche sa mention, huit semaines, « Week 4 · lighter », les
  phases et les séances en anglais (« Tuesday: Threshold ») ; le lien de connexion mène à la page anglaise. Un membre
  connecté voit le serveur refuser des paramètres modifiés dans la page, en anglais, puis la confirmation, le lien
  « View my plans » signalé « FR », le refus du onzième plan et l'invitation à se reconnecter après une session fermée,
  tous en anglais ; dans Mon espace, en français, le plan garde son titre et ses séances en français. Les deux parcours
  tournent avec le fichier JSON et avec PostgreSQL ; le parcours français d'un plan gardé dans Mon espace reste
  inchangé.
- **Retour arrière** : retirer `/entrainement/plans` de `PAGES_TRADUITES` (`lib/i18n/pages.ts`) remet l'adresse anglaise
  en 404 ; les liens des pages anglaises mènent de nouveau à la page française, signalée « FR ». La langue du domaine et
  de l'action peut rester : le français est leur valeur par défaut.

## Mon espace en anglais, première partie (20 décembre 2026)

Onzième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit le cœur de Mon
espace : le menu, le tableau de bord, le journal, la nouvelle sortie, la page d'une sortie, sa modification et son
partage avec la communauté. Ces pages répondent sous `/en/mon-espace/…` seulement si l'anglais est servi ; elles
demandent une session et restent hors indexation dans les deux langues (balise `robots` et `robots.txt`), hors du plan
du site. Les autres pages de Mon espace (profil, connexions, confidentialité, modération, sécurité, « Mes plans »,
coaching et espace coach) restent en français pour l'instant, comme la page d'une sortie partagée, le profil d'un membre
et la page Athlète et coach.

### Ce qui est traduit, et comment

- **Choix** : les textes sont dans `lib/i18n/textes/espace.ts`, même forme dans les deux langues, vérifiée par un test
  (marques `{nom}` et balise du lien vers la confidentialité conservées, aucun texte vide, aucun mot français courant,
  aucun terme interdit ; seuls « Distance » et « Notes » s'écrivent pareil dans les deux langues). Le français reprend
  mot pour mot les textes d'avant, vérifié phrase par phrase contre les pages d'avant. Les nombres s'accordent avec
  `accorder` (« 0 sortie », « 0 runs ») ; dates, distances, allures et types de sortie s'écrivent dans la langue de la
  page (`formaterDateLongue`, `formaterKm`, `libelleType`, carte d'une sortie).
- **Vocabulaire** : « My space », « My log », « Add a run », « kudos », « signed-in members » et « Privacy and data »,
  comme les pages déjà traduites. Le consentement au partage dit en anglais exactement ce que dit le français : le
  titre, la distance, la durée, le dénivelé et les notes seront visibles des membres connectés, et la sortie peut être
  retirée à tout moment ; un test vérifie les deux textes mot pour mot.

### Adresses à segment variable

- **Choix** : la liste des pages traduites (`PAGES_TRADUITES`, `lib/i18n/pages.ts`) accepte un segment entre crochets,
  comme les routes de Next.js : « /mon-espace/sorties/[id] » vaut pour un seul segment non vide,
  « /mon-espace/sorties/[id]/modifier » pour la modification. Le proxy réécrit donc `/en/mon-espace/sorties/<id>` vers
  la même route, requête comprise ; `/en/mon-espace/sorties/<id>/autre` et `/en/mon-espace/plans/<id>` ne sont pas
  réécrites et répondent 404, en anglais.
- **Garde-fou** : un segment variable couvre aussi les pages sœurs (« /mon-espace/sorties/nouvelle »). Un test lit les
  routes de `app/` (pages et gestionnaires de route) et vérifie que chaque route couverte par la liste y figure
  elle-même : une page ajoutée plus tard à côté de la page d'une sortie ne peut pas devenir anglaise par mégarde.

### Menu : page en cours et pages restées en français

- **Choix** : le menu de Mon espace s'écrit dans la langue de la page. La page en cours (`aria-current`) se reconnaît à
  son chemin français (`usePagePublique`), que l'adresse vue soit « /en/mon-espace » ou celle de la réécriture. Les
  liens vers les pages traduites restent en anglais ; ceux vers le profil, les connexions, la confidentialité, la
  modération et la sécurité mènent à la page française, avec la marque « FR » et la mention « (in French) » pour les
  lecteurs d'écran (`Lien`). De même, sur le tableau de bord, « Get a new link », « My saved plans », « My coaching » et
  « Coach area » sont signalés « FR » ; sur la page d'une sortie, « Read the decision and appeal it », « View the run in
  the community » et le lien « Privacy and data » de la note sur la fréquence cardiaque le sont aussi.

### Partage et messages des actions

- **Choix** : les actions du journal répondent dans la langue de la page. La suppression d'une sortie ramène au journal
  dans la langue de la page (`adresseDansLaLangue`), comme l'invitation à se connecter. Le changement de visibilité
  (`changerPartage`) répond en anglais : invitation à se connecter, confirmation du partage ou du retrait, refus. Les
  refus du serveur (`definirPartage`, `lib/serveur/journal.ts`) deviennent des erreurs traduites
  (`ErreurMetier.traduite`, messages dans `messages/*.json`, « run.share » et « run.save.notFound »), au texte français
  inchangé : case de consentement non cochée, sortie non partageable (origine Strava), sortie introuvable ; le refus
  pour une adresse à confirmer avait déjà sa clé. Un test vérifie chaque refus : sa clé, son texte français et son texte
  anglais.
- **Rien ne change dans les règles** : partager exige toujours la case de consentement et une adresse confirmée ; rendre
  une sortie privée n'exige ni l'une ni l'autre ; une sortie importée de Strava ne se partage pas.

### Inscription, import et plans

- **Choix** : après l'inscription ou la connexion depuis une page anglaise, Mon espace s'ouvre en anglais
  (`/en/mon-espace`). Une sortie importée depuis la page anglaise s'ouvre dans sa page anglaise ; sa note sur la
  fréquence cardiaque, donnée de santé visible de la seule personne, y est en anglais. Un plan enregistré depuis le
  générateur anglais reste gardé en français dans « Mes plans », qui n'est pas traduit (« Générateur de plan en
  anglais »).

### Parcours navigateur

- **Choix** : sur le second serveur (anglais servi), un nouveau parcours suit une personne inscrite en anglais : renvoi
  vers la connexion anglaise sans session ; tableau de bord (titre, balise `robots`, note de l'adresse à confirmer,
  journal vide, menu avec la page en cours et les liens signalés) ; journal vide ; formulaire vide refusé ; sortie
  enregistrée (« 10.2 km », « 5:09 /km », origine, fil d'Ariane) ; partage refusé sans la case, puis pour l'adresse à
  confirmer ; modification ; journal et tableau de bord mis à jour ; page française de la même sortie ; sortie inconnue
  en 404, en anglais ; suppression et retour au journal anglais. Il tourne avec le fichier JSON et avec PostgreSQL. Le
  parcours de la communauté (PostgreSQL) partage maintenant la sortie depuis Mon espace en anglais : confirmation,
  retrait, nouveau partage, et le lien « View the run in the community » signalé « FR ».
- **Retour arrière** : retirer les cinq entrées « /mon-espace… » de `PAGES_TRADUITES` remet les adresses anglaises en
  404 ; les liens des pages anglaises mènent de nouveau aux pages françaises, signalées « FR ». Les textes et les
  messages traduits peuvent rester : le français est leur valeur par défaut.

## Mon espace en anglais, deuxième partie (21 décembre 2026)

Douzième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit trois pages de
Mon espace : le profil, avec la liste des membres bloqués ; les connexions de montres et d'applications ; la sécurité du
compte (adresse courriel, langue des courriels, mot de passe). Elles répondent sous `/en/mon-espace/profil`,
`/en/mon-espace/connexions` et `/en/mon-espace/securite` seulement si l'anglais est servi ; elles demandent une session
et restent hors indexation dans les deux langues. La confidentialité, la modération, « Mes plans », le coaching et
l'espace coach restent en français pour l'instant, comme la page d'une sortie partagée, le profil d'un membre et la page
Athlète et coach : leurs liens y mènent, signalés « FR ».

### Ce qui est traduit, et comment

- **Choix** : les textes sont dans `lib/i18n/textes/reglages.ts`, même forme dans les deux langues, vérifiée par un test
  (marques `{nom}` et balises `<fort>` et `<adresse>` conservées, aucun texte vide, aucun texte resté le même d'une
  langue à l'autre, aucun mot français courant, aucun terme interdit). Le français reprend mot pour mot les textes
  d'avant, vérifié phrase par phrase contre les pages d'avant ; une seule phrase française est nouvelle, sous la langue
  des courriels (plus bas). Les libellés communs aux pages des comptes (« Pseudo public », « Nouveau mot de passe »,
  « Confirmez le nouveau mot de passe ») viennent de `messages/*.json` (« account.fields »), comme les réponses des
  actions, déjà traduites avec les comptes (« Comptes en anglais »).
- **Vocabulaire** : celui du menu et du tableau de bord déjà traduits (« My profile », « Connections », « Security »,
  « Import a file », « Get a new link », « Read the decision and appeal it »), vérifié par un test ; « Bio » pour la
  présentation, « Unblock » pour débloquer, « Account security » pour le titre.

### Connexions : noms de marque et descriptions

- **Choix** : `lib/connexions/fournisseurs.ts` ne garde que ce qui ne se traduit pas : l'identifiant, le nom de marque
  (Strava, Garmin Connect, COROS, Polar, Suunto ; aucun pour l'import de fichiers, nommé dans la langue de la page),
  l'état et la description à afficher (celle de l'import, celle de Strava, ou celle qui vaut pour tous les fournisseurs
  en attente d'approbation). Les libellés des états (`LIBELLES_ETAT`) et les champs `nom` et `description` sont retirés
  de ce fichier : leurs textes sont passés, mot pour mot, dans `lib/i18n/textes/reglages.ts`, et la page Connexions
  était leur seul usage. Rien ne change dans ce qui est affiché en français.
- **Rien ne change dans les règles** : seul l'import de fichiers est disponible ; chaque autre fournisseur reste « en
  attente d'approbation » ; la description de Strava dit, dans les deux langues, que ses données ne seront jamais
  partagées avec d'autres membres ni utilisées par l'intelligence artificielle. Un test vérifie l'état et la description
  de chaque carte.

### Sécurité du compte

- **Adresse en attente** : l'avis d'un changement d'adresse en attente affiche l'adresse demandée à la place de la
  balise `<adresse>`. L'adresse n'entre jamais dans le texte analysé par `texteRiche` : une adresse qui contiendrait une
  balise reste du texte, vérifié par un test.
- **Durée du lien de rétablissement** : la note du formulaire de changement d'adresse écrivait « 7 jours » en dur. La
  durée vient maintenant de `VALIDITE_LIEN_MINUTES` (`lib/serveur/courriel/gabarits.ts`, lien envoyé à l'ancienne
  adresse), calculée par la page et donnée au formulaire : le texte ne peut plus contredire le lien. Le texte affiché ne
  change pas (7 jours).
- **Langue des courriels** : le choix reste distinct de la langue des pages. Son indice disait « Les pages du site
  restent en français pour l'instant. » ; il le dit toujours tant que le site n'est servi qu'en français
  (`RUNAX_LANGUES`). Quand l'anglais est servi, la phrase serait fausse : l'indice dit alors « La langue des pages se
  choisit à part, en haut de la page. » (« The language of the pages is chosen separately, at the top of the page. »),
  seule phrase française nouvelle de ce lot. Dans la liste, chaque langue garde son nom dans sa langue, suivi au besoin
  de son nom dans la langue de la page (« English (anglais) », « Français (French) »).

### Profil : avis des mesures et déblocage

- **Avis des mesures** : l'avis d'une mesure de l'équipe sur un profil (`avisMesuresProfil`, `lib/domain/moderation.ts`)
  s'écrit dans la langue de la page. La langue est un paramètre obligatoire, sans valeur par défaut : un appel qui
  l'oublierait ne compilerait pas, ce qui compte parce qu'aucun parcours anglais ne passe par une mesure. Le texte
  français est inchangé (test).
- **Déblocage** : débloquer un membre depuis Mon profil ramène à la page dans sa langue (`adresseDansLaLangue`). Le
  retour reste un chemin du site validé par `suiteSure` ; toute autre adresse ramène à Mon profil (test). Le bouton
  « Bloquer » de la page d'un membre, qui reste en français, ne change pas.
- **Liens** : le lien vers sa page publique (« see how other members see it ») et celui vers la décision de modération
  mènent aux pages françaises, signalés « FR ».

### Parcours navigateur et erreurs volontaires

- **Choix** : sur le second serveur (anglais servi), un nouveau parcours suit une personne inscrite en anglais : renvoi
  vers la connexion anglaise sans session ; profil (titre, balise `robots`, fil d'Ariane, page en cours du menu, refus
  du serveur, enregistrement, page publique signalée « FR ») ; un second membre ouvre son profil, est bloqué depuis sa
  page publique (française), puis débloqué depuis Mon profil en anglais, qui reste en anglais ; connexions (cartes,
  états, mention de Strava, lien vers l'import anglais) ; sécurité : nouveau lien de confirmation (48 hours), changement
  d'adresse refusé, demandé (24 hours, lien de rétablissement de 7 days), avis en attente avec la date à l'anglaise,
  puis annulé ; langue des courriels changée ; mot de passe refusé deux fois, puis changé, l'appareil restant connecté ;
  page française de la sécurité avec le choix enregistré. Il tourne avec le fichier JSON et avec PostgreSQL ; les
  contrôles d'accessibilité (WCAG 2.2 AA) passent sur les trois pages. Le parcours de la communauté (PostgreSQL) vérifie
  en plus « Address confirmed on <date>. » après la confirmation de l'adresse.
- **Erreurs volontaires** : quarante erreurs introduites une à une dans les textes, les formulaires, la liste des pages
  traduites, les fournisseurs, l'avis des mesures et le déblocage font échouer les tests unitaires (ou la vérification
  des types, pour l'avis sans langue) ; onze erreurs dans les pages, construites une à une, font échouer les parcours.
  Deux contrôles ont été ajoutés après une première lecture : la description de chaque carte des connexions et la durée
  du lien de rétablissement donnée au formulaire.
- **Retour arrière** : retirer les trois entrées de `PAGES_TRADUITES` remet ces adresses anglaises en 404 ; les liens
  des pages anglaises mènent de nouveau aux pages françaises, signalées « FR ». Les textes traduits peuvent rester : le
  français est leur valeur par défaut.

## Mon espace en anglais, troisième partie (21 décembre 2026)

Treizième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit la page
Confidentialité et données de Mon espace : export des données, accord « santé » (fréquence cardiaque des sorties
importées), historique des accords, ce que voient les autres membres et suppression du compte. Elle répond sous
`/en/mon-espace/confidentialite` seulement si l'anglais est servi ; elle demande une session, s'ouvre même sans accord à
la version en vigueur de la politique (l'export, le retrait d'un accord et la suppression du compte restent toujours
possibles) et reste hors indexation dans les deux langues. Les liens qui y mènent depuis des pages anglaises (menu de
Mon espace, import d'une sortie, page d'une sortie, page du nouvel accord à la politique) mènent maintenant à la page
anglaise, sans la marque « FR ». La modération, « Mes plans », le coaching et l'espace coach restent en français pour
l'instant, comme la page d'une sortie partagée, le profil d'un membre et la page Athlète et coach.

### Ce qui est traduit, et comment

- **Choix** : les textes de la page, de l'accord « santé » et du formulaire de suppression sont dans
  `lib/i18n/textes/confidentialite.ts`, même forme dans les deux langues, vérifiée par un test (marques `{date}`, `{n}`
  et `{mot}` conservées, aucun texte vide, aucun mot français courant, aucun terme interdit). Seul « Version », titre
  d'une colonne, est le même dans les deux langues. Le français reprend mot pour mot les textes d'avant, vérifié par un
  test. Les réponses des actions (accord donné ou retiré, case non cochée, connexion ou nouvelle politique à accepter
  d'abord) sont dans `messages/*.json` (« consents ») ; un nouveau fichier,
  `tests/unit/actions-confidentialite.test.ts`, vérifie chaque réponse des deux actions de l'accord et de la suppression
  du compte, dans les deux langues.
- **Vocabulaire** : celui du menu (« Privacy », « Privacy and data ») et des pages déjà traduites (« runs », « kudos »,
  « log ») ; « consent » pour un accord, « Delete my account » pour la suppression.
- **Dates et heures** : `formaterDateHeure` (`lib/domain/validation.ts`) écrit l'instant d'un accord ou d'un retrait
  dans la langue de la page, à l'heure de Montréal : « 21 décembre 2026 à 08 h 31 », « December 21, 2026 at 8:31 a.m. ».
  La langue n'a pas de valeur par défaut : un appel qui l'oublie ne compile pas. En anglais, l'heure finit par « a.m. »
  ou « p.m. » : la phrase « Consent given on {date}. » finissait par deux points (« 8:31 a.m.. »), défaut trouvé par un
  test ; le point de l'abréviation termine maintenant aussi la phrase. (Depuis, le fuseau suit l'heure et cette règle
  n'est plus nécessaire : « Dates d'un instant : jour et heure de Montréal ».)
- **Pluriel** : le nombre de sorties qui portent une fréquence cardiaque s'accorde avec `accorder`, comme ailleurs (« 1
  run has heart rate data », « 2 runs have heart rate data »).
- **Historique** : les titres des accords sont dans la langue de la page, quelle que soit la langue du texte lu ; le
  tableau n'a pas de colonne pour cette langue, qui figure dans l'export. Sur un écran étroit, le tableau défile : en
  anglais, avec des dates plus longues, le contrôle d'accessibilité l'a signalé sur téléphone (zone qui défile sans
  pouvoir être atteinte au clavier). La zone s'atteint maintenant au clavier et porte le nom du tableau, comme le
  tableau des signalements de la page Modération.
- **Export** : la même route de téléchargement sert les deux langues. Les clés du fichier JSON et sa phrase de portée
  restent en français : c'est un format de données, pas une page. Chaque accord y donne sa langue (`langue`), son titre
  et son texte (`texteLu`) dans cette langue ; `texteLu` reste `null` pour une version remplacée, dont le texte n'est
  plus dans le code.

### Textes des accords et langue du texte lu

- **Choix** : chaque texte d'accord (`lib/domain/consentements.ts`) existe en français et en anglais, sous une même
  version. L'anglais reprend mot pour mot la traduction de l'annexe B du registre anglais (`docs/juridique`), comme le
  français celle du registre français, vérifié par un test. Des empreintes SHA-256 du titre et du texte, par version et
  par langue, empêchent de changer un texte sans le voir : corriger un texte déjà présenté demande une nouvelle version,
  donc un nouvel accord. Tant que l'anglais n'a été servi à personne, corriger le texte anglais après la relecture du
  juriste ne demande qu'une nouvelle empreinte, sans nouvelle version.
- **Langue enregistrée** : la personne accepte le texte dans la langue de la page, et cette langue est enregistrée avec
  l'accord : la version et la langue désignent ensemble le texte exact qui a été lu (preuve de l'accord, RGPD article
  7.1 ; registre, traitement T8). L'action prend la langue de la requête, celle de la page d'où vient le formulaire,
  donc celle du texte affiché (test des deux langues).
- **Effet** : un accord vaut quelle que soit la langue du texte lu. Un accord en cours, donné de nouveau dans l'autre
  langue, ne change pas : la première langue reste (test). L'avertissement du coaching se lit sur la page du coaching,
  encore en français : il est enregistré avec « fr ».
- **Suppression du compte** : le mot à écrire suit la langue de la page, « SUPPRIMER » ou « DELETE », et le libellé du
  champ le donne. L'action n'accepte que le mot de la langue de la requête, aux espaces près : « delete » ou
  « SUPPRIMER » sont refusés sur la page anglaise, « DELETE » sur la page française.
- **Politique publiée** : ce lot ne la modifie pas. Deux questions vont au juriste (`docs/a-confirmer.md`, point 7) : la
  politique doit-elle dire, à sa prochaine révision, que chaque accord garde la langue du texte lu ; faut-il garder
  aussi la langue de la politique acceptée (aujourd'hui, seule sa version l'est), ce qui dépend de la réponse sur
  l'article 55 de la Charte de la langue française.

### Stockage : migration 0009, devenue 0018

- **Numéro** : cette migration porte le numéro 0018 depuis la réunion des deux versions du site (22 décembre 2026,
  `docs/plan-de-fusion.md`) ; l'autre version avait déjà une migration 0009. Le texte ci-dessous garde le numéro du
  jour.
- **Choix** : `db/migrations/0009_langue_consentements.sql` ajoute à `consentements` la colonne `langue`, limitée à
  « fr » et « en », obligatoire. Les lignes existantes reçoivent « fr » (seul le texte français était présenté avant) ;
  le défaut est retiré ensuite, comme en 0007, pour que tout nouvel accord fournisse sa langue. Des tests PostgreSQL
  vérifient la migration sur une base déjà en 0008 avec des accords (« fr » partout, plus de défaut, colonne
  obligatoire) et les refus de la base (« de », « EN », valeur absente). `VERSION_SCHEMA` passe à 0009 : le serveur
  refuse de démarrer sur une base qui n'a pas la migration.
- **Fichier JSON** : un fichier écrit avant ce lot est complété à la lecture (`completerDonnees`) : un accord sans
  langue a été donné sur le texte français. L'outil de migration vers PostgreSQL applique la même règle et son analyse
  refuse une langue hors de la liste. Les données fictives comptent un accord donné en anglais.

### Parcours navigateur et erreurs volontaires

- **Choix** : sur le second serveur (anglais servi), un nouveau parcours suit une personne inscrite en anglais : renvoi
  vers la connexion anglaise sans session ; page en anglais (titre, balise `robots`, fil d'Ariane, page en cours du
  menu, texte de l'accord, liens de l'export et de la politique) ; case obligatoire, puis accord donné, et son
  historique (colonnes, ligne, zone atteignable au clavier) ; export avec la langue « en » et le texte anglais ; page
  française du même compte, avec le titre français de l'accord ; retrait ; « SUPPRIMER » refusé, puis « DELETE »
  accepté, retour à l'accueil anglais, et la connexion est refusée ensuite. Les parcours de l'import et de la page d'une
  sortie vérifient maintenant que leurs liens (« Privacy and data », « Manage my consent ») mènent à la page anglaise,
  sans la marque « FR ». Le parcours anglais du nouvel accord à la politique (PostgreSQL) vérifie que la page s'ouvre en
  anglais avant l'accord, avec l'avis, et qu'un nouvel accord particulier y attend l'accord à la politique. Les parcours
  tournent avec le fichier JSON et avec PostgreSQL ; les contrôles d'accessibilité (WCAG 2.2 AA) passent sur la page,
  sur ordinateur et sur téléphone.
- **Erreurs volontaires** : cinquante-cinq erreurs introduites une à une dans la liste des pages traduites, les textes
  de la page et ceux des accords, le mot qui confirme la suppression, les actions, les messages, les formulaires, les
  dates, le stockage et l'export font échouer les tests unitaires ou ceux de PostgreSQL (migration 0009 comprise) ; neuf
  erreurs dans les pages et les actions, construites une à une, font échouer les parcours (huit avec le fichier JSON,
  une avec PostgreSQL). Au premier passage, deux de ces erreurs passaient ; deux contrôles ont été ajoutés, et la
  relance les détecte : la réponse du retrait quand le registre renvoie une erreur, dans la langue de la page, et
  l'absence de l'avertissement « texte changé » quand l'accord est à jour.
- **Retour arrière** : retirer l'entrée de `PAGES_TRADUITES` remet l'adresse anglaise en 404 ; les liens des pages
  anglaises mènent de nouveau à la page française, signalée « FR », et les accords y sont de nouveau donnés sur le texte
  français. La colonne `langue` reste : elle ne gêne pas. Le code d'avant ce lot refuse en revanche une base en 0009
  (« plus récente que ce code ») : revenir à ce code demanderait la sauvegarde prise par `db:migrer` juste avant la
  migration.

## Outil de migration : champs ajoutés après coup (21 décembre 2026)

Petite correction trouvée pendant la treizième partie de l'interface en anglais ; elle ne touche ni l'application ni le
schéma de la base.

- **Constat** : en relisant la documentation de l'outil de migration pour la treizième partie de l'interface en anglais,
  un écart est apparu. L'application complète un signalement fermé écrit avant la modération (C2), qui n'a pas de date
  de fermeture : la date du signalement la remplace (`completerDonnees`, comme la migration 0004). L'outil de migration
  (`lireFichierDonnees`) ne le faisait pas. Son analyse n'y voyait qu'un champ facultatif absent (une remarque, sans
  blocage), et l'import échouait sur la contrainte de la base `signalements_ferme_si_traite` (un signalement fermé a une
  date de fermeture), sans rien écrire : la transaction est annulée (vérifié en retirant la correction). Aucune donnée
  réelle n'est concernée aujourd'hui.
- **Choix** : l'outil complète cette date comme l'application. Un nouveau test dresse la liste des champs ajoutés après
  coup à partir de l'application elle-même : ceux que `completerDonnees` donne à une entrée qui ne les a pas, essayés
  dans chaque collection du fichier. Il les retire des données fictives et vérifie que l'outil complète chacun avec la
  même valeur que l'application ; un champ que l'application compléterait sans l'outil, même dans une autre collection,
  le fait échouer. Seules les valeurs complétées y sont comparées : les données fictives contiennent des entrées qu'un
  ancien fichier n'aurait pas (une décision sur un profil, par exemple), que l'analyse signale une fois leurs champs
  retirés. Deux autres tests lisent, puis importent dans PostgreSQL, un fichier d'avant la modération : aucun problème à
  l'analyse, et l'import relit les mêmes données.
- **Limite** : comme pour les autres champs, l'outil ne complète qu'un champ absent. Une date de fermeture écrite nulle
  pour un signalement fermé reste un problème signalé par l'analyse, là où l'application la remplacerait. L'application
  n'écrit pas de tel fichier ; l'outil préfère refuser que deviner.
- **Erreurs volontaires** : dix erreurs introduites une à une font chacune échouer au moins un test. Dans l'outil : date
  de fermeture non complétée, signalement fermé ou classé relu sans date, signalement ouvert relu comme fermé, date
  ajoutée aux sorties au lieu des signalements, langue des accords, âge minimal ou fréquence maximale complétés
  autrement que par l'application. Dans l'application : un champ complété par elle seule, dans une collection que
  l'outil complète déjà ou dans une autre. Les cinq qui touchent la date de fermeture font aussi échouer l'import dans
  PostgreSQL.
- **Retour arrière** : retirer la boucle des signalements de `lireFichierDonnees`, avec les tests qui l'exigent ;
  l'import de ces anciens fichiers échoue de nouveau sur la contrainte de la base, sans rien écrire.

## Générateur de plan : sortie longue du lundi (21 décembre 2026)

Correction d'un bogue du générateur de plan d'exemple, trouvé en préparant la quatorzième partie de l'interface en
anglais.

- **Constat** : le générateur ne gardait le jour choisi pour la sortie longue que si sa valeur était « vraie » en
  JavaScript (`p.sortieLongueJour && …`). Le lundi porte le numéro 0 : choisi dans la liste, il était ignoré, et la
  sortie longue tombait le dernier jour disponible alors que la liste affichait « Lundi ». La liste avait un second
  écart : quand le jour de la sortie longue était décoché, elle montrait le premier jour restant, alors que le plan
  prenait le dernier.
- **Choix** : une seule règle, `jourDeSortieLongue` (`lib/domain/plan.ts`) : le jour choisi s'il fait partie des jours
  disponibles, le lundi compris, sinon le dernier jour disponible. Le générateur l'applique, et la liste du formulaire
  affiche le jour qu'elle donne : le jour montré est toujours celui du plan. Le choix reste en mémoire : si son jour est
  coché de nouveau, il revient.
- **Plans enregistrés** : aucun ne change. Un plan enregistré garde ses séances et, dans ses paramètres, le jour que le
  générateur a réellement utilisé (jamais le lundi, puisqu'il était ignoré) ; le régénérer redonne le même plan.
- **Hors de cette correction** : la règle « deux séances dures ne se suivent jamais » ne regarde que l'intérieur d'une
  semaine. Avec une sortie longue le dimanche, la séance clé peut tomber le lundi suivant ; avec une sortie longue le
  lundi, désormais possible, elle peut tomber le dimanche d'avant. Changer la règle changerait des plans déjà générés :
  la question est posée au coach (`docs/a-confirmer.md`, « Coach et palmarès »).
- **Erreurs volontaires** : cinq erreurs introduites une à une font chacune échouer au moins un test : le lundi de
  nouveau ignoré par la règle (tests unitaires et parcours navigateur) ; le générateur revenu à son ancienne condition,
  le premier jour disponible pris au lieu du dernier, un jour choisi gardé alors qu'il n'est plus disponible (tests
  unitaires) ; la liste revenue au jour choisi même décoché (parcours navigateur).
- **Retour arrière** : revenir à l'ancienne condition dans `genererPlan` et à `p.sortieLongueJour` dans la liste ; les
  tests ajoutés échouent alors.

## Mon espace en anglais, quatrième partie (21 décembre 2026)

Quatorzième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit cinq pages
de Mon espace : la liste des plans enregistrés, un plan, son calendrier, sa modification, et « Mon coaching »
(proposition d'un coach, avertissement de responsabilité, suivi, programmes publiés). Elles répondent sous
`/en/mon-espace/plans…` et `/en/mon-espace/coaching` seulement si l'anglais est servi ; elles demandent une session et
restent hors indexation dans les deux langues. Les liens du tableau de bord (« My saved plans », « My coaching ») et du
générateur (« View my plans ») y mènent maintenant, sans la marque « FR ». Restent en français : la modération et
l'espace coach dans Mon espace, l'administration, la page d'une sortie partagée, le profil d'un membre et la page
Athlète et coach.

### Ce qui est traduit, et comment

- **Choix** : les textes des plans sont dans `lib/i18n/textes/mes-plans.ts`, ceux du coaching dans
  `lib/i18n/textes/coaching.ts`, même forme dans les deux langues, vérifiée par un test (marques `{nom}` et balise du
  lien vers l'espace coach conservées, aucun texte vide, aucun mot français courant, aucun terme interdit). Le français
  reprend mot pour mot les textes d'avant, vérifié par un test. Les réponses des actions et les refus que la personne
  peut recevoir sont dans `messages/*.json` (« plan », « coaching ») ; un nouveau fichier,
  `tests/unit/actions-plans-coaching.test.ts`, vérifie chaque réponse et chaque retour des actions, dans les deux
  langues.
- **Vocabulaire** : celui des pages déjà traduites (« My space », « sample », « approved by a coach », « Week 4 ·
  lighter », « coach area ») ; « liability notice » pour l'avertissement de responsabilité, comme dans le registre
  anglais ; « program » pour un programme, à la canadienne.
- **Dates** : le jour où un plan a été enregistré s'écrit à l'heure de Montréal (« 21 déc. 2026 », « Dec 21, 2026 ») ;
  les jours du calendrier, qui n'ont pas d'heure, ne sont jamais décalés (« lundi 4 janvier », « Monday, January 4 »).
- **Retours** : modifier, dupliquer ou supprimer un plan, répondre à une proposition ou mettre fin au suivi ramène à la
  page dans sa langue. Sans session, la connexion s'ouvre dans cette langue et ramène à la page demandée. Un plan
  supprimé ou qui appartient à quelqu'un d'autre répond 404 dans la langue de la page.
- **Programmes du coach** : montrés tels que le coach les a écrits, sans traduction. Leur langue n'est pas connue ; la
  page ne prétend donc pas la connaître auprès des lecteurs d'écran.

### Plan enregistré : gardé en français, montré dans la langue de la page

- **Choix** : un plan enregistré reste gardé en français, titre et séances compris, comme depuis la dixième partie. Sur
  une page anglaise, `planDansLaLangue` (`lib/domain/plans-enregistres.ts`) le régénère en anglais à partir de ses
  paramètres, à deux conditions : le générateur d'aujourd'hui redonne exactement, en français, le plan gardé ; et le
  titre est celui de ces paramètres, suivi ou non de la mention « (copie) ». La traduction montre alors le même plan,
  séance pour séance. Rien n'est réécrit, ni dans la base ni dans le fichier.
- **Si le générateur a changé depuis** : le plan est montré tel qu'il a été gardé, en français, avec une note (« This
  plan is shown as it was saved, in French: the plan generator has changed since then. »). Un plan n'est jamais remplacé
  par un autre sans le dire. Son titre et ses séances sont marqués comme français pour les lecteurs d'écran
  (WCAG 3.1.2), dans la liste, sur sa page et dans le calendrier ; la mention santé, placée dans le même bloc, reste
  dans la langue de la page.
- **Raison** : garder le plan dans la langue de la page le figerait dans cette langue ; le garder dans les deux
  demanderait une migration et ne réglerait pas le cas des plans déjà enregistrés ; traduire ses séances mot à mot
  demanderait un second jeu de textes, à tenir égal à celui du générateur.
- **Limite** : une future correction du générateur qui change des plans fera apparaître en français, sur les pages
  anglaises, ceux qui ont été enregistrés avant elle. La correction de la sortie longue du lundi n'en touche aucun
  (section précédente). La comparaison porte sur le contenu, pas sur l'ordre des champs.
- **Copie et modification** : la mention « (copie) » est gardée en français et montrée « (copy) » en anglais, une fois
  par copie. La page anglaise de modification reprend le formulaire du générateur, déjà traduit ; le serveur régénère et
  garde le plan en français, et ses refus suivent la langue de la page.

### Coaching : avertissement accepté dans la langue de la page

- **Choix** : l'avertissement de responsabilité s'affiche dans la langue de la page, et l'accord est enregistré avec
  cette langue, dans la même transaction que le début du suivi (`repondreAProposition`). La treizième partie
  l'enregistrait toujours avec « fr », seul texte affiché alors. La version ne change pas : le texte anglais existait
  déjà sous cette version (annexe B du registre anglais), et aucun nouvel accord n'est demandé. L'historique et l'export
  n'ont pas eu à changer : ils donnent déjà la langue et le texte lu.
- **Relecture** : avec ce lot, le texte anglais de l'avertissement devient visible pour la première fois, si l'anglais
  est servi. Il fait partie des textes à faire relire par le juriste avant (`docs/a-confirmer.md`, point 7).
- **Refus** : ceux que l'athlète peut recevoir suivent la langue de la page (case non cochée, réponse inconnue,
  proposition introuvable, coach qui n'a plus son rôle, suivi déjà terminé, session fermée). Ceux du coach et de
  l'équipe restent en français, la langue de leurs pages.
- **Avis après une décision** : ils viennent toujours d'une liste fixe de codes, jamais d'un texte de l'adresse. Chaque
  code a maintenant son texte anglais, y compris ceux des pages de l'équipe et du coach : aucune adresse ne peut faire
  afficher du français sur la page anglaise.
- **Rôle coach** : la personne qui a aussi le rôle coach voit, sur « My coaching », le lien vers l'espace coach, signalé
  « FR ».

### Parcours navigateur et erreurs volontaires

- **Choix** : quatre nouveaux parcours sur le second serveur (anglais servi). Plans : renvoi vers la connexion anglaise
  sans session, liste vide, plan enregistré depuis le générateur anglais, plan ouvert, modification (un refus du serveur
  puis douze semaines), copie relue en anglais puis en français, calendrier et date impossible, suppression, puis 404 en
  anglais. Plan que le générateur ne redonne plus : le parcours change la durée d'une séance dans la base, comme si le
  générateur avait changé, et vérifie la note et les marques de langue ; il est donc réservé à PostgreSQL. Coaching sans
  proposition : page vide et avis d'une liste fixe. Coaching complet : proposition, avertissement en anglais, refus sans
  la case, accord enregistré avec « en » (historique et export), programme publié, fin du suivi, puis refus d'une
  nouvelle proposition ; il est réservé à PostgreSQL, parce que l'équipe doit confirmer son adresse et que le second
  serveur n'envoie pas de courriel. Les contrôles d'accessibilité (WCAG 2.2 AA) passent sur chaque page, sur ordinateur
  et sur téléphone.
- **Erreurs volontaires** : soixante-neuf erreurs introduites une à une font chacune échouer au moins un test,
  quarante-huit dans les tests unitaires et vingt et une dans des versions construites, jouées dans un navigateur sur
  PostgreSQL. En les préparant, un manque est apparu : aucun test ne vérifiait que la page d'un plan, son calendrier et
  sa modification restent hors indexation ; le premier parcours le vérifie maintenant.
- **Retour arrière** : retirer une entrée de `PAGES_TRADUITES` remet son adresse anglaise en 404 ; les liens des pages
  anglaises mènent de nouveau à la page française, signalée « FR », et l'avertissement du coaching s'y accepte de
  nouveau en français. Les accords déjà donnés en anglais gardent leur langue. Aucune migration.

## Dates d'un instant : jour et heure de Montréal (21 décembre 2026)

Correction trouvée en relisant les dates des pages de la quatorzième partie de l'interface en anglais. Elle touche les
pages françaises comme les pages anglaises.

- **Constat** : les instants (création, partage, décision, accord) sont gardés en UTC, et dix-sept appels en affichaient
  les dix premiers caractères : le jour UTC. À Montréal, dès 19 h en hiver et 20 h en été, c'est déjà celui du
  lendemain. Une sortie partagée un soir, un commentaire, une proposition ou un programme du coach, une adresse
  confirmée, une décision de modération, un signalement, une zone de confidentialité portaient donc la date du
  lendemain. Le pied de page aurait changé d'année le 31 décembre à 19 h.
- **Délai de contestation** : c'est le cas qui comptait le plus. Le délai de 183 jours finit à une heure précise, et la
  page Modération donnait le jour UTC de cette heure : pour une décision prise un soir, elle promettait un jour de plus
  que ce que le serveur accepte. Elle donne maintenant la date et l'heure de fin (« jusqu'au 1er décembre 2026 à 20 h 30
  (heure de Montréal) »). La durée du délai ne change pas.
- **Choix** : `formaterJour` (`lib/domain/validation.ts`) écrit le jour d'un instant à l'heure de Montréal, dans la
  langue de la page ; la langue n'a pas de valeur par défaut. `formaterDateLongue` reste pour les dates du calendrier,
  sans heure (jour d'une sortie, version d'un texte) : un instant y est rendu tel quel, ce qui se voit à l'écran au lieu
  de donner un mauvais jour. L'année du pied de page suit aussi Montréal.
- **Une heure se lit avec son fuseau** : l'accord « santé » et l'historique des accords le disent maintenant (« heure de
  Montréal », « Montréal time »), comme les avis d'incident et le journal de l'équipe, qui étaient déjà à cette heure
  sans le dire. Les courriels qui datent un changement (mot de passe, adresse, adresse rétablie) donnaient l'heure UTC,
  exacte mais difficile à reconnaître pour la personne qui doit dire « ce n'était pas moi » : ils donnent l'heure de
  Montréal. La procédure d'incident continue de demander l'heure UTC
  (`docs/procedures/incidents-confidentialite.md`, 3.1) ; la liste des avis rappelle la différence à l'équipe.
- **Pourquoi Montréal pour tout le monde** : c'est déjà l'heure du site (jour proposé pour une nouvelle sortie, jour
  d'enregistrement d'un plan), et une page préparée par le serveur ne connaît pas le fuseau de l'appareil. **Limite** :
  une personne d'un autre pays lit des jours et des heures de Montréal. Un fuseau choisi dans le profil le changerait
  sans toucher aux données, gardées en UTC ; la question est posée à RUNAX (`docs/a-confirmer.md`, « Comptes et
  communauté »).
- **Tests** : `tests/unit/dates-affichees.test.ts` rend chaque page du serveur concernée avec des données du soir (20 h
  30 ou 21 h 30 à Montréal) et vérifie qu'elle donne ce jour-là, jamais le lendemain, dans les deux langues quand la
  page est traduite. Il lit aussi les sources de `app/` et de `components/` : aucun instant coupé à dix caractères,
  aucune date lue à l'heure de la machine, et chaque format de date nomme son fuseau. Les deux dates de l'import d'une
  sortie, écrites par le navigateur, sont vérifiées par les parcours anglais : zone ajoutée un soir (horloge du
  navigateur réglée) et accord « santé » daté d'un soir dans la base (PostgreSQL).
- **Erreurs volontaires** : cinquante erreurs introduites une à une font chacune échouer au moins un test, quarante-six
  dans les tests unitaires et quatre dans des versions construites, jouées dans un navigateur.
- **Retour arrière** : revenir au jour UTC demanderait de rétablir les anciens appels, et les tests ajoutés
  échoueraient. Aucune migration, aucune donnée changée.

## Mon espace en anglais, cinquième partie (21 décembre 2026)

Quinzième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit les trois
dernières pages de Mon espace : « Modération » (décisions de l'équipe sur les contenus de la personne, contestation,
suite donnée à ses signalements), la liste des athlètes d'un coach et le suivi d'une personne. Tout Mon espace existe
maintenant en anglais, et son menu n'a plus aucune entrée marquée « FR ». Ces pages demandent une session et restent
hors indexation dans les deux langues. Restent en français : l'administration, la page d'une sortie partagée, le profil
d'un membre et la page Athlète et coach.

### Ce qui est traduit, et comment

- **Choix** : les textes des pages sont dans `lib/i18n/textes/moderation.ts` et `lib/i18n/textes/espace-coach.ts`. Les
  règles de la communauté, les raisons d'un signalement, les états d'une contestation ou d'un signalement, les statuts
  d'un suivi ou d'un programme et la phrase « Décision prise par une personne de l'équipe RUNAX, sans outil
  automatisé. » restent dans `lib/domain/`, à côté des règles qu'ils décrivent. Les fonctions qui les rendent demandent
  la langue, sans valeur par défaut : un oubli ne compile pas. Les réponses des actions et les refus sont dans
  `messages/*.json` (« moderation », « coaching »).
- **Règle appliquée** : la page anglaise la nomme comme les conditions d'utilisation anglaises ; les deux lisent la même
  liste (`REGLES_COMMUNAUTE_EN`).
- **Français inchangé** : le rendu français des pages a été comparé avant et après, sur les mêmes données. Deux
  différences, voulues : le nombre de programmes publiés s'accorde (« 1 programme publié »), et le formulaire d'un
  programme montre ses erreurs champ par champ au lieu des bulles du navigateur, qui suivent la langue du navigateur et
  non celle de la page.
- **Refus du coach** : ils suivent la langue de la page, comme ceux de l'athlète (la quatrième partie les laissait en
  français, avec ses pages). Ceux de l'équipe restent en français.
- **Textes écrits par quelqu'un** : l'explication et la réponse de l'équipe, la contestation, la présentation retirée et
  le programme d'un coach sont montrés tels quels, jamais traduits. Leur langue n'est pas connue ; la page ne prétend
  donc pas la connaître auprès des lecteurs d'écran.
- **Vocabulaire** : « appeal » pour une contestation, « report » pour un signalement, « measure » pour une mesure sur un
  profil, « lifted » pour une décision levée. Les conditions et la politique anglaises disaient « action » pour cette
  mesure ; elles disent maintenant « measure », comme les brouillons anglais et les durées de conservation. Le texte
  anglais n'a jamais été présenté : sa version ne change pas.

### L'équipe écrit dans la langue de la personne visée

- **Constat** : l'administration est en français, mais l'explication d'une décision et la réponse à une contestation
  sont lues telles quelles par la personne visée. Sur une page Modération en anglais, une personne qui ne lit pas le
  français aurait trouvé ses motifs en français.
- **Choix** : quand cette personne reçoit ses courriels en anglais, la carte du signalement et celle de la contestation
  le disent à l'équipe et lui demandent d'écrire en anglais (`components/administration/IndicePourAuteur.tsx`). Le champ
  est alors marqué comme anglais, pour le correcteur du navigateur et les lecteurs d'écran.
- **Raison** : le règlement européen sur les services numériques (art. 17, par. 4) demande des motifs clairs et faciles
  à comprendre, assez précis pour que la personne puisse exercer ses recours.
- **Donnée montrée** : la langue des courriels, déjà gardée dans le compte (celle de la page d'inscription, à changer
  dans Mon espace). L'équipe ne la voit que sur ces deux cartes. Les brouillons du registre et de la politique le disent
  (traitement T10) ; la politique en vigueur, plus courte, ne change pas.
- **Limites** : rien n'est imposé, et le serveur ne vérifie pas la langue du texte. La langue des courriels peut
  différer de celle des pages lues ; c'est celle dans laquelle la plateforme écrit déjà à la personne. L'indice
  s'affiche même quand l'anglais n'est pas servi, parce que les courriels existent déjà dans les deux langues. Il faut
  enfin quelqu'un dans l'équipe pour écrire en anglais : la question est posée à RUNAX (`docs/procedures/moderation.md`,
  section 4).
- **Coach et athlète** : le coach n'est pas informé de la langue de l'athlète, dont il ne connaît que le pseudo. La
  langue d'un programme se convient entre eux.

### Parcours navigateur et erreurs volontaires

- **Choix** : deux nouveaux parcours sur le second serveur (anglais servi). Sans décision : renvoi vers la connexion
  anglaise sans session, page vide, profil signalé depuis sa page encore en français, puis suite du signalement lue en
  anglais et en français. Avec une décision : sortie partagée et signalée, équipe qui lit la demande d'écrire en
  anglais, masquage, courriel anglais, décision lue depuis le tableau de bord, contestation refusée parce que trop
  courte puis envoyée, réponse de l'équipe et décision levée. Le second est réservé à PostgreSQL, parce que partager et
  décider exigent une adresse confirmée et que le second serveur n'envoie pas de courriel. Le parcours du coaching,
  écrit avec la quatrième partie, passe maintenant par l'espace coach anglais : liste, brouillon refusé champ par champ,
  correction, publication. Les contrôles d'accessibilité (WCAG 2.2 AA) passent sur chaque page, sur ordinateur et sur
  téléphone.
- **Pages rendues** : `tests/unit/pages-moderation-coach.test.ts` rend chaque page dans chaque langue, avec chaque cas
  possible (décision en vigueur, levée, contestée, hors délai, contenu supprimé, mesures sur un profil ; suivi proposé
  ou actif, programme à chaque statut), et vérifie tous les textes dans l'ordre.
- **Erreurs volontaires** : quatre-vingt-seize erreurs introduites une à une font chacune échouer au moins un test,
  quatre-vingt-sept dans les tests unitaires et neuf dans des versions construites, jouées dans un navigateur sur
  PostgreSQL. La première série en laissait passer six : contestation décrite en anglais à l'équipe, fil d'Ariane du
  suivi, langue de la personne perdue entre la page et le formulaire de l'équipe (deux pages), recours aux tribunaux tu
  en anglais, personne désignée par un genre. De nouveaux tests les voient ; le dernier lit les fichiers de textes du
  site, du dictionnaire aux gabarits des courriels.
- **Retour arrière** : retirer les trois entrées de `PAGES_TRADUITES` remet leurs adresses anglaises en 404 ; les liens
  des pages anglaises mènent de nouveau à la page française, signalée « FR ». Aucune migration, aucune donnée changée.

## Échanges entre membres en anglais (22 décembre 2026)

Seizième partie de l'interface en anglais, toujours éteinte par défaut (`RUNAX_LANGUES`). Ce lot traduit les deux
dernières pages lues par les membres : la page d'une sortie partagée (`/communaute/sorties/…` : bravos, commentaires,
signalement, blocage) et le profil d'un membre (`/communaute/membres/…`). Elles se lisent avec une session et restent
hors indexation dans les deux langues. Restent en français : la page Athlète et coach, jusqu'à la validation de son
palmarès par le coach, et l'administration, réservée à l'équipe.

### Ce qui est traduit, et comment

- **Choix** : les textes des deux pages et de leurs formulaires rejoignent ceux du fil dans
  `lib/i18n/textes/communaute.ts` ; les réponses des actions et les refus du serveur sont dans `messages/*.json`
  (« community »). Un bravo donné ou retiré, un commentaire supprimé et un membre bloqué ramènent à une page dans la
  même langue.
- **Textes des membres** : le titre et les notes d'une sortie, les commentaires, le pseudo et la présentation sont
  montrés tels qu'écrits, jamais traduits. Leur langue n'est pas connue ; la page ne prétend donc pas la connaître.
- **Vocabulaire** : « kudos » pour un bravo, « report » pour un signalement et « bio » pour la présentation, comme sur
  le fil, dans Modération et dans Mon profil. Les chiffres d'une sortie et le lien vers une décision se nomment comme
  dans Mon espace (test).
- **Laissé en français** : deux textes qui ne peuvent pas s'afficher. Le pseudo de remplacement d'un compte supprimé :
  la suppression emporte ses sorties et ses commentaires (test). Les refus d'un bravo ou d'une suppression de
  commentaire : ces deux boutons ne sont montrés qu'à qui peut s'en servir, et l'action ramène à la page sans message.

### Défauts corrigés dans les deux langues

En préparant ces pages, cinq défauts sont apparus dans la version française, reproduits dans un navigateur ou par un
test, puis corrigés :

- **Raison d'un signalement** : la liste s'ouvrait sur la première raison, « Contenu inapproprié ou offensant », et y
  revenait après un refus. Une personne qui choisissait « Autre raison » sans précision, puis complétait son texte,
  envoyait donc un signalement sous une raison qu'elle n'avait pas choisie. La liste s'ouvre maintenant sur « Choisissez
  une raison », sans rien présélectionner, et la raison choisie reste après un refus. L'équipe décide d'après cette
  raison : elle doit être celle de la personne.
- **Erreurs sous leur champ** : le refus d'un signalement n'apparaissait qu'en haut du formulaire, sans dire quel champ
  corriger. Il est maintenant aussi sous ce champ, lié à lui pour les lecteurs d'écran. À l'inverse, un refus qui ne
  vient pas d'un champ (adresse à confirmer, contenu disparu, trop d'envois) reste en haut : pour un commentaire, il
  accusait le texte, qui n'y était pour rien.
- **Blocage depuis un profil** : la personne arrivait sur « Page introuvable », parce que le blocage ferme la page du
  membre et celles de ses sorties. Elle revient maintenant au fil, qui confirme le blocage, dit ce qu'il change et mène
  à la liste des membres bloqués de Mon profil.
- **Profil enregistré** : le lien « voir comment les autres membres la voient » manquait, ou menait à l'ancien pseudo,
  jusqu'au prochain chargement de la page. Mon profil se recalcule après chaque enregistrement.
- **Limite des envois** : un commentaire vide ou un signalement incomplet comptait dans la limite par heure, et le texte
  était perdu quand la limite était atteinte ou la session fermée. La saisie est maintenant contrôlée avant d'être
  comptée, et rendue à la personne après chaque refus.

### Parcours navigateur et erreurs volontaires

- **Choix** : un nouveau parcours anglais joue le profil d'un membre sur les deux stockages (page publique ouverte
  depuis Mon profil, signalement refusé sans raison puis sans précision, envoyé sous la raison choisie et retrouvé dans
  Modération, blocage, retour au fil, déblocage). Le parcours de la sortie partagée va maintenant jusqu'au bout : bravo
  donné et retiré, commentaire refusé vide puis avant la confirmation de l'adresse, publié et montré sans recharger, lu
  par l'auteur de la sortie, supprimé, puis blocage. Il reste réservé à PostgreSQL, parce que partager et commenter
  exigent une adresse confirmée et que le second serveur n'envoie pas de courriel. En français, un parcours joue le
  blocage dans les deux sens, qui n'en avait aucun, et celui du profil signalé vérifie la raison gardée. Les contrôles
  d'accessibilité (WCAG 2.2 AA) passent sur chaque page, sur ordinateur et sur téléphone.
- **Pages et actions** : `tests/unit/pages-communaute.test.ts` rend chaque page dans chaque langue, avec chaque cas
  (auteur, membre, commentaire masqué, sortie masquée, profil sans présentation) ;
  `tests/unit/actions-communaute.test.ts` vérifie chaque réponse et chaque retour ;
  `tests/partages/communaute-serveur.ts` joue les refus du serveur sur les deux stockages.
- **Erreurs volontaires** : soixante-treize erreurs introduites une à une font chacune échouer au moins un test,
  soixante-deux dans les tests unitaires et onze dans des versions construites, jouées dans un navigateur sur
  PostgreSQL.
- **Retour arrière** : retirer les deux entrées de `PAGES_TRADUITES` remet leurs adresses anglaises en 404 ; les liens
  des pages anglaises mènent de nouveau à la page française, signalée « FR ». Les corrections de la section précédente
  valent pour les deux langues et n'en dépendent pas. Aucune migration, aucune donnée changée.

## Espacement des écrans (22 décembre 2026)

Dans les écrans de compte, de Mon espace, de la communauté et de l'équipe, des blocs entiers se touchaient : un titre et
son texte, un formulaire et la phrase qui le suit, deux sections. Les contrôles d'accessibilité n'en disaient rien : ils
ne mesurent pas les écarts.

### Constat mesuré

- **Cause** : titres, paragraphes et listes n'ont pas de marge à eux (`app/styles/base.css`) ; c'est à la page de donner
  son rythme. Les pages de contenu (`.sections-contenu`, `.prose`) et les outils (`.outil`) ont le leur. Les 35 écrans
  de `app/compte`, `app/mon-espace`, `app/communaute` et `app/administration` n'en avaient pas.
- **Mesure** : l'écart entre chaque bloc et le précédent a été relevé à chaque contrôle des parcours navigateur, joués
  sur PostgreSQL, sur ordinateur et sur téléphone émulé, soit 220 états de ces 35 écrans. Avant : 1 058 blocs à moins de
  8 px du précédent, dont 994 à 0 px. Après : aucun, sur les mêmes états. Trois couples, serrés exprès, ne sont pas
  comptés : le fil d'Ariane et le surtitre (6 px, sur tout le site), un libellé et sa valeur, un volet dépliable et son
  contenu.

### Une règle par écran

- **Choix** : le conteneur de chaque écran porte la classe `pile` (`app/styles/espace.css`), qui met 16 px entre deux
  blocs, 24 px avant un sous-titre et 48 px avant un titre ou autour d'une section. Ce sont des jetons existants, et 48
  px est déjà l'écart entre les sections des pages de contenu.
- **Raison** : l'écart dépend de la place d'un bloc dans l'écran, pas du bloc. Un bloc ajouté plus tard est espacé sans
  que personne ait à y penser.
- **Écarté** : rendre leurs marges aux titres et aux paragraphes dans `base.css`. Toutes les pages publiques, alignées
  sur la maquette validée, auraient bougé.
- **Avis sans JavaScript** : les pages ouvertes par le lien d'un courriel portent un avis qui ne s'affiche que sans
  JavaScript. Il est séparé du formulaire quand il s'affiche, et ne décale rien le reste du temps.

### Autres défauts corrigés

Vus sur les mêmes captures, dans les deux langues sauf mention contraire :

- **Chiffres d'une sortie** : distance, durée et allure étaient décalées de 40 px sous leur libellé (marge d'origine du
  navigateur).
- **Commentaire** : la date était rejetée au bord droit de la carte ; elle suit maintenant le pseudo.
- **Champ à corriger** : seuls les champs d'une ligne prenaient la bordure d'erreur. Les listes et les zones de texte
  refusées la prennent aussi ; le message sous le champ ne change pas.
- **Encadrés et semaines d'un plan** : titre, texte, liste et boutons d'un même encadré ne se touchent plus.
- **Modération** : le défaut inverse. Ses deux parties étaient séparées par environ 200 px de vide sur ordinateur ;
  elles le sont par 48 px, comme sur les autres écrans.
- **Pages publiques** : phase, barre et texte du minuteur d'intervalles ; nombre de résultats et cartes de la
  vidéothèque ; phrase et séances de chaque semaine du plan d'exemple ; et, en anglais seulement, avis de traduction et
  badge de l'en-tête. Comparés bloc par bloc entre les deux mesures, les autres écarts de ces pages n'ont pas bougé.
- **Textes de l'équipe** : deux phrases de la page des coachs supposaient le genre de l'athlète ; elles ne le font plus.

### Contrôle permanent

- **Choix** : la fonction de contrôle des parcours, recopiée dans six fichiers, est maintenant unique
  (`tests/e2e/controles.ts`). À chacun de ses 110 appels, elle vérifie l'accessibilité (WCAG 2.2 AA), comme avant, et
  l'espacement : au moins 8 px entre deux blocs, 24 px avant un titre ou une section, une valeur alignée sous son
  libellé. Un test unitaire (`tests/unit/espacement.test.ts`) exige que chaque écran porte la règle. La modification
  d'une sortie, le seul de ces écrans qu'aucun parcours ne contrôlait, l'est maintenant.
- **Erreurs volontaires** : vingt-quatre erreurs introduites une à une font chacune échouer au moins un test, quatre
  dans le test unitaire et vingt dans des versions construites, jouées dans un navigateur. L'une d'elles est d'abord
  passée : le parcours qui vérifie que l'avis sans JavaScript ne décale pas la page mesurait depuis un repère qui
  bougeait avec elle. Il mesure maintenant depuis le début de la zone.
- **Limite** : ce contrôle voit les écarts, pas l'équilibre d'une page. Après un changement de style, les captures
  restent à relire à l'œil.
- **Retour arrière** : annuler le commit suffit. Aucune donnée, aucune migration, aucune dépendance ne change.

## Titres et zones de page (22 décembre 2026)

Un lecteur d'écran permet d'aller de titre en titre et de zone en zone (navigation, contenu principal). Sept écrans
rendaient ces raccourcis trompeurs. Les contrôles WCAG n'en disaient rien : ce sont des bonnes pratiques, pas des
critères de conformité.

### Constat mesuré

- **Découverte** : Lighthouse, joué sur quatorze pages publiques, donnait 99 au lieu de 100 en accessibilité à la
  vidéothèque. Le titre de chaque carte était de niveau 3, juste sous le titre de la page.
- **Relevé** : les bonnes pratiques d'axe ont alors été jouées à chaque contrôle des parcours navigateur, soit 372 états
  d'écran et 145 adresses, sur ordinateur et sur téléphone émulé. Deux règles seulement étaient en défaut : un niveau de
  titre sauté (`heading-order`) dans la vidéothèque, le fil de la communauté, le journal des sorties, le plan d'exemple
  et un plan enregistré ; des zones de même nom (`landmark-unique`) sur le plan du site et dans les conditions
  d'utilisation anglaises.

### Choix

- **Titres** : le niveau d'un titre dit sa place dans la page, pas sa taille. La vidéothèque et les semaines d'un plan
  passent au niveau 2. La carte d'une sortie se trouve tantôt sous le titre de la page, tantôt sous un titre de partie :
  la page lui donne son niveau (`niveau`, obligatoire, vérifié au typage). À l'écran, rien ne change.
- **Plan du site** : une seule zone de navigation, nommée comme la page. Il y en avait une par rubrique, du même nom que
  celles du pied de page, présentes sur la même page ; les rubriques se retrouvent maintenant par leur titre.
- **Pages de contenu** : la zone « Contenu » est retirée. Elle répétait le contenu principal de la page et portait, dans
  les conditions anglaises, le même nom que la partie « Content », qui parle des publications des membres.

### Contrôle permanent

- **Choix** : la fonction de contrôle des parcours (`tests/e2e/controles.ts`) demande maintenant aussi les bonnes
  pratiques d'axe, à chacun de ses 110 appels.
- **Erreurs volontaires** : six erreurs, posées dans une même version construite, chacune sur un écran différent (titre
  de carte de la vidéothèque, titre de semaine d'un plan, carte du fil et carte du journal remis au niveau 3, une zone
  de navigation par rubrique sur le plan du site, zone « Contenu » rétablie), sont toutes signalées, chacune sur son
  écran, par au moins un parcours ; celle du plan l'est aussi par un test unitaire. Une carte sans niveau ne passe pas
  le typage.
- **Limite** : ces règles disent que l'ordre des titres est régulier, pas qu'il est clair. L'essai avec un vrai lecteur
  d'écran reste à faire (`docs/liste-controle-manuelle.md`).
- **Retour arrière** : annuler le commit suffit. Aucune donnée, aucune migration, aucune dépendance ne change.

## Bandeau de témoins dès la lecture de la page (22 décembre 2026)

La question des témoins doit se poser en arrivant sur le site. Elle arrivait en dernier.

### Constat mesuré

- **Retard** : le serveur n'envoyait pas le bandeau ; l'application le créait dans le navigateur une fois chargée. Sur
  un téléphone simulé en 4G lente, il paraissait vers 3 s, alors que la page se lit dès 0,8 s. Il recouvrait alors ce
  que la personne lisait déjà, et devenait le plus grand élément affiché, celui que Lighthouse chronomètre.
- **Ordre** : il était écrit tout à la fin de la page. Au clavier et au lecteur d'écran, il fallait donc la parcourir en
  entier pour l'atteindre (39 appuis sur Tab à l'accueil, sur ordinateur), alors qu'il en couvrait déjà le bas ; le
  choix fait, la tabulation sortait de la page.

### Choix

- **Affichage** : le serveur envoie le bandeau masqué. Un court script, posé juste après lui, le montre aussitôt si le
  navigateur ne garde aucun choix, et répond aux deux boutons sans attendre l'application (`SCRIPT_BANDEAU`,
  `lib/domain/temoins.ts` ; `components/layout/ScriptTemoins.tsx`). Il porte le nonce de la politique de sécurité, comme
  les autres scripts.
- **Place dans la page** : juste après le lien « Aller au contenu ». La question vient en premier, puis la page. À
  l'écran, rien ne change. Rouvert depuis le pied de page (« Gérer les témoins »), le bandeau reçoit le focus, puis le
  rend au bouton une fois la réponse donnée.
- **Même preuve** : un choix fait avant l'arrivée de l'application est gardé sous la même forme (choix, version, date).
  La version du bandeau ne change pas : personne n'a à répondre de nouveau.
- **Règle des six mois** : l'application seule l'applique. Le script laisse le bandeau masqué dès qu'un choix est
  gardé ; si ce choix est échu, l'application le redemande une fois chargée, comme avant.
- **Détails** : « Personnaliser » ouvre un bloc natif (`details`), qui marche sans l'application.
- **Stockage refusé par le navigateur** : le choix vaut pour la page ouverte, comme avant.
- **Sans JavaScript** : rien n'est demandé. Le choix ne pourrait pas être gardé, et aucun témoin facultatif n'est
  installé.

### Écarté

- **Choix lu par le serveur** : il faudrait l'envoyer à chaque requête. Aujourd'hui, il ne quitte pas le navigateur.
- **Bandeau visible d'emblée, puis masqué** : il clignoterait à chaque page chez les personnes qui ont déjà répondu.

### Vérification

- **Mesure** : Lighthouse, sur les mêmes quatorze pages, téléphone simulé. Avant, le bandeau était le plus grand élément
  de onze d'entre elles, affiché entre 2,8 et 3,2 s. Maintenant, le plus grand élément paraît à 0,8 s, en même temps que
  la page, sur treize pages. Sur la dernière, une page de cours, Lighthouse l'estime à 2,3 s : son titre se dessine une
  image après le reste (18 ms mesurées ici). Performance de 95 à 99, au lieu de 92 à 100.
- **Parcours navigateur** : deux nouveaux essais retiennent les fichiers de l'application. Le bandeau paraît, ses
  détails s'ouvrent, le refus est gardé, et l'application le reprend à son arrivée. Les cas du stockage refusé et de
  JavaScript coupé y sont aussi. Un troisième suit l'ordre du clavier, avant et après le choix, puis à la réouverture.
- **Erreurs volontaires** : onze erreurs, posées une à une dans des versions construites, sont toutes signalées : script
  retiré, sans nonce ou placé avant le bandeau ; bandeau visible dès le serveur, remontré à qui a déjà répondu, ou remis
  à la fin de la page ; choix gardé sans version, ou oublié par l'application quand le stockage est refusé ; boutons
  côte à côte sous 360 px ; focus non donné au bandeau rouvert, ou non rendu ensuite.
- **Retour arrière** : annuler le commit suffit. Les choix déjà gardés restent valables dans les deux sens.

## Écrans étroits : rien de coupé (22 décembre 2026)

Une page du site ne défile pas de côté : ce qui dépasse de l'écran ne se lit nulle part. Aucun contrôle ne le signalait,
ni axe, ni Lighthouse.

### Constat mesuré

- **Relevé** : 334 états d'écran sur 118 adresses, lus pendant les parcours navigateur. Sur ordinateur, rien n'était
  coupé. Sur le téléphone émulé (412 px), 16 états avaient un texte ou un bouton coupé. À 320 px, il y en avait 92, sur
  39 adresses. C'est la plus petite largeur que demande WCAG 2.2 (critère 1.4.10), et celle d'un écran d'ordinateur
  agrandi à 400 %.
- **Cause** : boutons et étiquettes ne passaient jamais à la ligne. À 320 px, « Confidentialité » sortait aussi de
  l'écran, en grand titre.
- **Lignes mal coupées** : dans les textes français, une espace ordinaire précède « : ; ? ! ». Un titre pouvait donc se
  couper avant les deux-points, même sur ordinateur (« La sortie longue / : tenir la durée »), et « 3 000 m » se couper
  après le 3.

### Choix

- **Boutons et étiquettes** : un libellé tient sur une ligne tant qu'il le peut. Dans un bloc trop étroit, ses marges de
  côté se resserrent d'abord, puis il passe à la ligne (`app/styles/components.css`). Aux largeurs courantes
  d'ordinateur (1024, 1366, 1440 et 1920 px), rien ne bouge : comparé sur 87 pages, avant et après. À 1280 px, une
  étiquette anglaise qui débordait de son cadre passe à la ligne.
- **Grands titres** : 44 px au lieu de 48 sous 360 px de large. Si le lecteur agrandit encore le texte, un mot plus long
  que la ligne se coupe au lieu de sortir de l'écran.
- **Bandeau de témoins** : sous 360 px, ses deux boutons sont l'un sous l'autre, de même taille. Refuser reste aussi
  simple qu'accepter.
- **Espaces insécables** : elles sont posées à l'affichage, par une seule fonction (`typographier`,
  `lib/i18n/typographie.ts`) : avant « : ; ? ! », dans les guillemets, entre un nombre et ses milliers ou son unité.
  Elle sert aux pages de contenu, à la vidéothèque, au calculateur d'allure et au titre des plans enregistrés.
  L'anglais, qui n'a pas cet usage, n'est pas touché.
- **Espaces ordinaires gardées** : les textes s'écrivent, s'enregistrent et se comparent comme avant. Le titre d'un plan
  (« 3 000 m · 8 semaines… ») sert à reconnaître le plan pour le traduire : avec une espace insécable dans la distance,
  les plans déjà enregistrés seraient restés en français sur les pages anglaises. Les données structurées, lues par des
  programmes, gardent aussi des espaces ordinaires.

### Contrôle permanent

- **Choix** : à chaque appel de la fonction de contrôle des parcours (`tests/e2e/controles.ts`), aucun texte, champ ni
  bouton ne doit être coupé, et aucun mot de titre coupé en deux, à la largeur du parcours et, sur téléphone, à 320 px.
  Un tableau large, lui, défile dans son cadre.
- **Erreurs volontaires** : quinze erreurs, posées une à une, sont toutes signalées : étiquette ou bouton qui ne passe
  pas à la ligne, ou plus large que son bloc ; grand titre à sa taille ordinaire sous 360 px, avec un mot coupé en deux
  ou sorti de l'écran ; espaces ordinaires affichées dans les pages, la vidéothèque, le calculateur, le titre d'un plan,
  les nombres ou après un guillemet ouvrant ; espaces insécables dans un titre enregistré ou dans les données
  structurées ; anglais traité comme le français, dans une page ou dans le titre d'un plan.
- **Limites** : le texte agrandi par le téléphone (réglage du système, 200 %) reste à essayer sur un vrai appareil
  (`docs/liste-controle-manuelle.md`). Les textes courts de l'interface (menus, formulaires, messages) gardent des
  espaces ordinaires : sur 34 pages françaises, deux lignes commencent encore par un signe à 320 et 360 px, aucune à
  partir de 390 px, et aucun titre. **Corrigé le 23 décembre 2026** : ces textes portent maintenant des espaces
  insécables (« Nom, prix et icônes à un seul endroit »).
- **Retour arrière** : annuler le commit suffit. Aucune donnée, aucune migration, aucune dépendance ne change.

## Deux versions de la plateforme (22 décembre 2026)

- **Constat** : `main` porte depuis le 19 décembre le nom public BENEX ATHLETIC (demande n° 12). Six autres demandes de
  fusion, empilées au-dessus d'elle, ajoutent des fonctions. Elles viennent d'un autre outil et partent de cette branche
  telle qu'elle était le 15 décembre ; ses commits suivants n'y sont pas. Le document
  `docs/architecture-benex.md` de `main` s'appuie sur une décision du 18 décembre qui remplacerait celle du 13, « le nom
  reste RUNAX ».
- **Choix** : ici, rien n'est renommé et rien n'est fusionné. La question est posée à RUNAX, en tête de la liste de mise
  en ligne (`docs/mise-en-ligne.md`, point 1.1).
- **Raison** : le nom commande le domaine, l'adresse des courriels et les textes juridiques. Deux décisions écrites se
  contredisent ; RUNAX seul peut dire laquelle vaut.
- **Écarté** : reprendre `main` dans cette branche dès maintenant. Cela aurait changé le nom de toutes les pages sans
  confirmation, et décidé à la place de RUNAX quelles demandes ouvertes entrent dans la version mise en ligne.
- **Suite** : `docs/plan-de-fusion.md` dit ce que chaque version a de plus et comment les réunir sans rien perdre. D'ici
  là, ne pas acheter de domaine et ne laisser qu'un seul outil construire.

## Réunion des deux versions (22 décembre 2026)

### Décisions reçues

- **Nom public** : BENEX ATHLETIC. Cette réponse, donnée le 22 décembre 2026 sur la liste de mise en ligne (point 1.1),
  remplace celle du 13 décembre, « le nom reste RUNAX ». Les variables (`RUNAX_…`), les clés gardées dans le navigateur,
  les noms de base et l'adresse du dépôt ne changent pas : le public ne les voit pas, et les renommer obligerait à
  déplacer des réglages et des données.
- **Prix du coaching** : 35 $ CA par mois, avant taxes, à la place de 109 $ et 199 $ (point 1.2). Aucun paiement n'est
  ouvert ; la boutique Shopify n'est pas touchée.
- **Décisions plus anciennes de ce document** : elles gardent le nom et les chiffres de leur jour.

### Méthode

- **Choix** : un commit de fusion à deux parents, `b79d1e0` (cette branche) et `ee1c0dc` (demande n° 19, qui contient
  `main` et les demandes n° 13, 14, 16, 17 et 18), calculé depuis leur vrai point commun, `d6151ba`. Le nom a d'abord
  été remplacé des deux côtés : 33 fichiers en conflit au lieu de 52, tous relus à la main.
- **Raison** : l'historique des deux versions reste lisible, aucun commit n'est réécrit, et la fusion future dans `main`
  n'aura pas à régler les mêmes conflits.

### Quand les deux versions se contredisaient

- **Positions GPS** : le dessin d'un tracé est calculé dans le navigateur. Ni latitude ni longitude ne sont envoyées, à
  l'import comme pendant le suivi en direct ; les zones de confidentialité s'appliquent, et 200 m sont retirés au
  départ et à l'arrivée. L'autre version envoyait la trace au serveur, qui n'en gardait qu'un dessin ; c'est moins
  protecteur, et la politique disait déjà le contraire.
- **Migration de la langue des accords** : elle devient la 0018. L'autre version avait déjà une migration 0009,
  peut-être appliquée à sa base d'aperçu ; la nôtre n'a jamais quitté les bases d'essai.
- **Accords** : le nouveau nom change le texte de l'accord « santé » et de l'avertissement du coaching. Les deux portent
  donc une nouvelle version, `2026-12-22`.
- **Couleurs** : les deux palettes de l'autre version sont gardées, la sombre par défaut. Le bouton du haut de page les
  échange, et le choix reste dans le navigateur.
- **Taille des envois** : une seule limite, 1 Mo par formulaire, avec une réponse 413 lisible au-delà. Un dessin de
  tracé pèse quelques kilo-octets : la limite plus haute de l'autre version ne sert plus.
- **Modifier un plan** : la personne coche une case pour confirmer que le nouveau contenu remplace l'ancien. Cette règle
  vient de l'autre version ; elle vaut maintenant dans les deux langues.
- **Santé et réseau** : « Nutrition sportive » et « Réseau de professionnels » sont des pages de contenu comme les
  autres fiches de santé, avec leur traduction. Les mentions internes « V2 » et « V3 » n'y sont plus.

### Corrigé en réunissant

- **En-tête** : à 1280 px, le bouton « Coaching 35 $ » sortait de l'écran, et le menu touchait le bord à toutes les
  largeurs au-dessus. L'entrée « Coaching » du menu menait à la même page que ce bouton, juste à côté : elle n'est plus
  dans la barre, et reste dans le menu du téléphone. Sous 1240 px, le menu passe derrière son bouton.
- **Suivi en direct** : la distance parcourue pendant une pause était comptée ; elle ne l'est plus, et le dessin
  s'interrompt au même endroit. Le point de départ compte dès le lancement du chronomètre.
- **Charge de la semaine** : une semaine à peine commencée était comparée à une semaine entière, et passait donc pour un
  allègement. La comparaison s'arrête maintenant au même jour.
- **Accueil** : le titre anglais de la page française est traduit ; la semaine type est présentée comme un exemple.
- **Aujourd'hui** : la page annonçait un coach qui prépare la semaine, même sans coach. Elle ne le dit plus que pour un
  suivi actif.
- **Prix dans les données lues par les moteurs de recherche** : il n'est donné que si le paiement est ouvert.
- **Onglets du bas, sur téléphone** : à 320 px, « Performance » recouvrait « Plan ». Chaque onglet a maintenant la
  largeur de son nom, et le reste de la place est partagé.
- **Thème clair sur la page introuvable** : Next.js la dessine dans le navigateur, sans exécuter le script qui pose le
  thème avant l'affichage ; elle restait sombre. Le bouton de thème relit maintenant le choix gardé.
- **Nombres et mots composés** : « 1 000 m » et « Entraîne-toi » ne se coupent plus en fin de ligne à l'accueil, et une
  charge de quatre chiffres s'écrit à la manière de la langue (« 1 261 », “1,261”).

### Non repris de l'autre version

- **Photo d'accueil** (`public/images/coureur-hero.jpg`) : ni source ni licence avec le fichier, alors que le site dit
  n'utiliser aucune photo de tiers.
- **Piste animée** (`components/scene/`) : aucune page ne l'affichait.
- **« Athlète international depuis 2015 »** : aucune source. La page Athlète et coach garde son palmarès « à valider ».
- **Lecture des sorties de tous les athlètes d'un coach en une fois** (`suiviDesAthletes`) : l'espace coach donne déjà
  ces chiffres à l'ouverture de chaque suivi.

### Contrôle

- **Parcours ajoutés** : le suivi en direct, avec une position et une heure simulées (distance, pause, position refusée,
  aucune coordonnée envoyée) ; les pages « Espaces », la nutrition et le réseau dans les deux langues ; l'en-tête de 320
  à 1920 px ; le choix du thème, gardé d'une visite à l'autre. Une position simulée ne remplace pas un essai dehors avec
  un téléphone, demandé par la liste de mise en ligne.
- **Contrastes** : chaque écran déjà contrôlé l'est maintenant dans les deux thèmes, et pas seulement dans celui de
  départ.
- **Textes qui se chevauchent** : chaque écran contrôlé le vérifie aussi. Le contrôle précédent voyait un texte coupé,
  pas un texte écrit sur un autre ; c'est ce qui avait laissé passer la barre d'onglets.
- **Suite** : ce qui reste à aligner est dans `docs/plan-de-fusion.md`, section 4.
- **Retour arrière** : la version d'avant la réunion reste au commit `b79d1e0`. Une base passée aux migrations 0009 à
  0018 demande la sauvegarde prise avant pour revenir.

## Nom, prix et icônes à un seul endroit (23 décembre 2026)

Suite de la réunion des deux versions : le nom BENEX ATHLETIC était recopié dans 199 textes et le prix dans une dizaine
de phrases, et l'application installée montrait encore le symbole RUNAX.

### Choix

- **Nom** : il n'est écrit que dans `lib/ecosysteme/marque.ts`. Les textes le lisent là ; les messages d'interface
  (`messages/*.json`) portent la marque `{marque}`, remplie au chargement. La page hors ligne, fichier statique, le
  répète : un test compare les deux.
- **Une constante, pas une variable d'environnement** : les textes d'accord contiennent le nom, et chaque accord
  enregistré renvoie à une version précise de son texte. Un nom changé par un réglage changerait ce que les personnes
  ont accepté sans que la version le dise.
- **Prix** : 35 $ n'est écrit que dans `lib/domain/taxes.ts` ; toutes les phrases passent par `prixMensuel`, qui suit la
  langue (« 35 $ », “CA$35”). Les pages disent « coaching humain » et non plus « abonnement » pour ce prix.
- **Icônes provisoires** : aucun logo n'est fourni pour le nouveau nom. Les icônes portent ses initiales, tracées
  d'après la police des titres (Barlow Condensed, licence SIL OFL), blanches sur graphite, avec le trait orange de la
  charte. C'est une solution d'attente, pas un logo : la page Licences le dit.
- **Logo RUNAX** : il n'est plus servi au public ni gardé par le service worker. Le fichier reste dans
  `docs/archives/runax-logo-officiel.svg` (SHA-256 `b039b1132ffd9dc38e2afbf73b2b5ec1c94ebd87a5f2919ccb18132fbe80e884`).
  Le composant qui l'affichait n'était utilisé nulle part : il est retiré.
- **Pseudos réservés** : un membre pouvait s'appeler « benex-athletic ». Aucun pseudo ne peut plus contenir le nom du
  site, l'actuel ou le précédent, même coupé par des tirets ; « ben_amor » est refusé comme « ben-amor ».
- **Espaces insécables** : tous les textes français de l'interface en portent maintenant avant les signes doubles
  (deux-points, point-virgule, interrogation, exclamation) et entre un nombre et son unité, comme les pages de contenu.
  Une ligne ne commence plus par un signe, même à 320 px.
- **Inchangé** : les noms techniques (`RUNAX_*`, `runax-*`, `runax:*`, `RUNAXSV1`) et le nom RUNAX dans les décisions
  passées.

### Corrigé en chemin

- **En-tête** : sur la machine de GitHub, où les lettres sont un peu plus larges, le bouton du menu dépassait la marge
  de 3 px à 521 px de large, en anglais. La mesure à chaque largeur a montré trois autres passages trop justes, dont 3
  px de libre à 1280 px en français. Les seuils ont été déplacés (560, 1320, 1360 et 1480 px) et l'écart entre les
  entrées du menu réduit de 2 px ; il reste au moins 19 px partout, et le parcours en exige 12.
- La page Licences disait que le logo était « un fichier fourni, utilisé sans modification » : c'était vrai de RUNAX,
  pas de BENEX ATHLETIC.

### Contrôle

- `tests/unit/nom-et-prix.test.ts` relit tout le code du site : un nom ou un prix recopié fait échouer la série.
- Le service worker passe en version 2 : à la prochaine visite, l'ancien logo quitte les appareils.

## Protection des données (#140, 23 décembre 2026)

Reprise de l'étape commencée le 22 décembre par la session précédente, dont le travail n'avait pas été commité : la
migration 0019 et ce qui va avec sont réécrits ici depuis le commit `d6a5cd4`. L'étape est commitée en plusieurs
parties, chacune vérifiée, pour qu'un arrêt en route ne fasse plus rien perdre.

### Migration 0019

- **Une seule migration** (`db/migrations/0019_protection_donnees.sql`) porte tout le schéma de l'étape : accord
  « recuperation », signalements réunis, décisions sur les clubs, challenges et événements, colonne `alerte_code` des
  messages, actions `fil.lire` et `fil.ecrire` du journal, index par personne et par date.
- **Signalements sociaux** : ceux de `signalements_social` sont copiés dans `signalements`, puis la table est supprimée.
  Leur date de fermeture n'était pas gardée : un signalement fermé reçoit sa date de création, comme la migration 0004
  l'avait fait. Une cible disparue est marquée `cible_supprimee`.
- **Anciens messages automatiques** : retrouvés par leur fil, leur auteur (le coach), l'instant de validation de
  l'alerte et leur texte exact. Un message écrit à la main au même instant n'est pas pris pour un message automatique.
- **Ancien fichier JSON** : `completerDonnees` et `lireFichierDonnees` font la même conversion, une seule fois
  (`rangerSignalementsSociaux`, dans `lib/serveur/modele.ts`).

### Un seul circuit de signalement et de décision

- **Choix** : un club, un challenge ou un événement passe par `signaler`, `traiterSignalement`, `decisionsPourAuteur`,
  `contesterDecision` et `repondreContestation`, comme une sortie. `signalerSocial`, `signalementsSocialOuverts`,
  `deciderSignalementSocial`, leurs actions et `components/social/FormulaireSignalement.tsx` sont retirés.
- **Raison** : l'ancien circuit masquait sans exposé des motifs, sans avis au créateur et sans contestation possible ;
  il n'écrivait rien au journal d'équipe. Le règlement européen sur les services numériques (art. 16, 17 et 20) demande
  les trois, pour tout contenu retiré.
- **Ce qui se signale** : seulement ce que la personne peut voir. Un contenu masqué, créé par une personne qu'elle bloque
  ou qui la bloque, ou un challenge réservé aux membres d'un club dont elle n'est pas membre, répond « introuvable »,
  sans dire pourquoi. Son propre contenu ne se signale pas.

### Visibilité côté serveur

- Les pages des clubs, challenges et événements ne lisent plus le stockage elles-mêmes : `pageClub`, `pageChallenge` et
  `pageEvenement` appliquent les mêmes règles que le signalement (`contenuSocialVisible`), et les listes aussi.
- **Strava** : les classements écartent les sorties importées de Strava, en plus du refus de partage déjà en place.

### Départs d'un club

- **Choix** : quand le créateur ou le dernier administrateur part (il quitte le club ou supprime son compte), le club
  passe au membre le plus ancien, qui en devient le créateur et un administrateur. Un club sans autre membre est retiré
  avec ses challenges, et les signalements qui le visaient le disent.
- **Raison** : avant, la suppression du compte du créateur retirait le club de tous ses membres, et un club pouvait
  rester sans personne pour le gérer.

### Accord exprès « récupération »

- **Choix** : un bilan de récupération (sommeil, fatigue, douleurs) n'est gardé, et aucune alerte de santé n'est
  calculée, qu'avec un accord exprès de type `recuperation`, distinct de l'accord « santé » de la fréquence cardiaque.
  L'accord se donne sur `/mon-espace` (à la place du formulaire du bilan tant qu'il manque) et dans la page
  Confidentialité, en français et en anglais.
- **Ce que voit le coach** : la durée moyenne du sommeil et les alertes, rien d'autre (`bilansPourCoach`). Sans
  l'accord, il ne voit aucun bilan.
- **Retrait** : les bilans, les alertes tirées des bilans et les messages automatiques qui les citent sont effacés.
- **Raison** : un bilan de récupération est une donnée de santé (Loi 25, art. 12 ; RGPD, art. 9). Il lui faut un
  consentement exprès, propre à cet usage, et retirable.

### Alertes du poste de pilotage

- **Choix** : la tâche planifiée ne recalcule plus tous les comptes chaque minute. Elle prend seulement les comptes qui
  ont un suivi actif ou un rappel, au plus une fois par heure chacun, 200 comptes par tour, les plus anciens d'abord.
  Une alerte ne passe « à valider par le coach » que si un coach suit vraiment la personne. La fatigue persistante se
  lit sur les 7 derniers jours.
- **Raison** : ne lire que les données dont un traitement a besoin (minimisation), et ne pas promettre une validation
  par un coach qui n'existe pas.

### Messages automatiques et équipe

- **Choix** : un message envoyé à la validation d'une alerte garde son `alerteCode` et s'affiche comme « Message
  automatique », dans les deux langues. Un message de l'équipe s'affiche comme venant de l'équipe, jamais comme venant
  du coach. Toute lecture ou écriture de l'équipe dans un fil athlète et coach est inscrite au journal (`fil.lire`,
  `fil.ecrire`). La page d'administration des messages montre les deux pseudos du fil.
- **Export** : le rôle « équipe » ne reçoit, dans l'export, que ses propres messages ; chaque message dit s'il est
  automatique.

### Durées de conservation

- Synthèses de la semaine et rappels envoyés : 90 jours. Alertes : 1 an. Événements de paiement : 90 jours. Le reste part
  avec le compte. La purge quotidienne les applique, et les mêmes durées sont recopiées dans la politique de
  confidentialité et le registre des traitements. La nouvelle version de la politique (`POLITIQUE_VERSION`) vient avec
  #138, pour réunir tous les changements dans une seule version.

### Limites, adresse confirmée et refus affichés

- **Limites par compte et par heure** : messages entre athlète et coach 60, créations de clubs, challenges et événements
  10 (les trois ensemble), inscriptions et départs 60, signalements 30 (déjà en place). La limite est comptée dans la
  table partagée `limitation_tentatives`, sous une empreinte de la clé.
- **Adresse confirmée** : seul un compte dont l'adresse courriel est confirmée crée un club, un challenge ou un
  événement. Un compte jetable ne peut pas remplir la communauté.
- **Nom du site** : un club, un challenge ou un événement ne peut pas reprendre « BENEX » ou « RUNAX », même déguisé
  (accents, points, tirets) ; il passerait pour officiel. Le lieu d'un événement n'est pas concerné.
- **Refus affichés** : rejoindre ou quitter passe par un formulaire qui affiche le refus sous le bouton, dans la langue
  de la page (section `social` de `messages/*.json`). Quitter un challenge ou un événement qu'on n'a pas rejoint est
  refusé avec un message, au lieu de ne rien faire. Rejoindre suit les mêmes règles de visibilité que la page.

### Export et acceptation du suivi

- **Export** : il contient aussi les bilans de récupération et, pour la communauté, les clubs, challenges et
  événements créés (avec leur texte) ou rejoints. Les autres membres n'y figurent pas.
- **Acceptation du suivi** : avant d'accepter un coach, la personne lit ce qu'il verra (sorties sans fréquence
  cardiaque ni notes, dessin du tracé sans positions, plans, sommeil moyen et alertes seulement avec l'accord
  « récupération », messages) et ce qu'il ne verra pas.

## Pages refaites dans les deux langues (#141 et #137, 23 décembre 2026)

- **Pages** : Performance, Messages (liste et fil), Poste de pilotage, Académie, Profil de coureur, Clubs, Challenges
  et Événements (listes et pages). Elles entrent dans `lib/i18n/pages.ts` ; plus aucune page du menu de Mon espace
  n'est seulement en français. Textes dans `lib/i18n/textes/performance.ts`, `messages-coach.ts`, `pilotage.ts`,
  `coureur.ts` et `social.ts` ; refus dans `messages/*.json` (« social », « coaching.thread », « coaching.reminder »,
  « academy », « runnerProfile »).
- **Nombres et dates** : dans la langue de la page (`formaterKm`, `formaterEntier`, `formaterDateLongue`, Intl).
  Les lectures du domaine (monotonie, rapport de charge, alertes, suite d'un module) portent un code et leurs nombres,
  pour être dites dans la langue de la page sans relire un texte français.
- **Performance** : « Rien n'est estimé » retiré. Chaque graphique a son équivalent texte replié (« Données du
  graphique »), le tableau des fenêtres est une région atteignable au clavier, les records par distance sont donnés
  en temps (l'allure entre parenthèses).
- **Profil de coureur** : la page disait que le coach le lit ; aucune page du coach ne le montre. Le texte dit qu'il
  reste privé et à quoi il sert, comme le texte lu avant d'accepter un suivi.
- **Clubs, challenges et événements** : champs de formulaire du site (étiquette, indice, erreur), dates lisibles,
  refus affichés. Le créateur peut modifier ou supprimer ce qu'il a créé ; la suppression le dit avant le bouton, et
  les signalements du contenu supprimé le marquent comme sans objet. Un avertissement précède le départ du seul
  membre (le club est supprimé) ou du créateur (le club change de main). Ces pages, réservées aux membres, sont hors
  indexation.
- **Messages et équipe** : un message écrit reste tel quel ; un message automatique et le nom de l'équipe suivent la
  langue de la page.

## Textes juridiques complétés (#138, 23 décembre 2026)

- **Politique publiée et brouillons** : ajout des messages entre athlète et coach (et du journal des accès de
  l'équipe), des bilans de récupération sous accord exprès, des clubs, challenges et événements, du profil de coureur
  (privé), du second facteur et du thème gardé dans le navigateur (`benex-theme`). La section « Qui voit quoi » donne la
  liste fermée de ce qu'un coach voit : l'ancienne version disait à tort que personne d'autre que vous ne voyait vos
  plans et que le coach voyait vos bilans.
- **Version** : `POLITIQUE_VERSION` passe à `2026-12-23`, avec cinq changements décrits dans les deux langues ; chaque
  compte existant redonne son accord à sa prochaine visite.
- **Registre** : fiches T17 à T22 ajoutées (messages, récupération, charge, clubs, second facteur, profil de
  coureur) ; fiche T12 corrigée sur ce que voit le coach.
- **EFVP** : premier brouillon (`efvp.fr.md`, `pia.en.md`), qui reste à compléter, faire relire et signer.
- **Point trouvé** : le secret du second facteur est gardé tel quel dans la base (les codes de secours sont en
  empreinte). Les textes le disent ainsi ; le chiffrer avec une clé gardée hors de la base est noté comme point ouvert.

## Protection des données : corrections après relecture (23 décembre 2026)

L'étape #140 a été relue contre le plan de reprise. Chaque correction part d'un test qui échouait. Les choix de la
section « Protection des données » restent les mêmes ; ceci règle ce qu'elle laissait passer.

### Clubs : une seule règle de visibilité, un verrou

- **Choix** : `estOuvert` (`lib/serveur/social.ts`) dit seule ce qu'une personne voit, rejoint ou signale. Après un
  blocage, une personne déjà inscrite garde la page : c'est là qu'elle peut partir. Quitter un club retire aussi de ses
  challenges réservés. Un club masqué par l'équipe part avec le compte de son créateur, au lieu d'être confié à un
  membre. Adhésions, départs et inscriptions verrouillent le club d'abord, et la suppression d'un compte verrouille ses
  clubs avant le compte.
- **Raison** : deux départs simultanés pouvaient laisser un club sans personne, une inscription pouvait passer pendant
  un départ, et un contenu retiré pour une infraction pouvait être remis à quelqu'un d'autre.

### Fils : l'équipe passe par ses propres fonctions

- **Choix** : `filPour` et `envoyerMessage` ne connaissent que l'athlète et son coach. L'équipe passe par
  `filPourEquipe` et `envoyerMessageEquipe`, qui n'ouvrent qu'un suivi accepté et inscrivent chaque accès au journal.
  Le titre d'un fil donne maintenant le pseudo de la personne à qui l'on écrit.
- **Raison** : une personne de l'équipe qui est aussi coach pouvait ouvrir, sans trace, le fil d'un suivi que l'athlète
  n'avait pas accepté.

### Alertes de santé : le mot « douleur » compte aussi

- **Choix** : cinq codes touchent la santé (`CODES_ALERTE_SANTE`) : quatre viennent des bilans, et `mots-cles`, d'un mot
  comme « douleur » dans le ressenti ou les notes d'une sortie. Aucune de ces alertes n'est calculée sans l'accord
  « recuperation » à la version actuelle de son texte ; le retrait les efface toutes. Un accord donné sur un texte plus
  ancien suffit pour garder et relire l'existant, pas pour en ajouter.
- **Texte de l'accord** : il dit d'où viennent ces alertes, et que l'équipe peut ouvrir le fil où une alerte confirmée
  est citée. Il passe à la version `2026-12-24`, comme la politique : chaque compte relit les deux.
- **Raison** : un coach recevait une alerte sur une douleur sans que l'athlète ait donné d'accord, et ni l'accord, ni la
  politique, ni la liste lue avant d'accepter un suivi ne le disaient.
- **Limite** : ces mots sont cherchés en français seulement. « pain » est aussi un mot français : une liste anglaise
  ouvrirait des alertes à tort (`docs/a-confirmer.md`).

- **Textes** : la règle pour les mineurs disait à tort que le coach voit le profil de coureur ; elle suit maintenant la
  même liste. « Aucun profilage » devient « aucun profilage publicitaire », et les alertes sont décrites comme des calculs
  automatiques : le juriste dira si la loi y voit un profilage (`docs/a-confirmer.md`). La page Confidentialité dit aussi
  ce qu'un classement montre et ce que devient un club à la suppression du compte.

### Alertes décidées, suivi terminé, compte en échec

- Une alerte décidée aujourd'hui ne se rouvre pas le même jour, même si elle datait de la veille. À la fin du suivi, une
  alerte qui attendait le coach redevient « détectée ». Un compte en échec n'arrête plus la tâche planifiée pour les
  suivants ; son erreur est signalée à la fin du tour.

### Migration 0020

- **Choix** : `db/migrations/0020_suite_protection_donnees.sql` efface, pour toute personne sans accord « recuperation »
  actif, les bilans, les alertes de santé et les messages automatiques qui les citent. Elle retire aussi les inscriptions
  à un challenge réservé de personnes qui ne sont pas du club. Le fichier JSON suit la même règle à chaque lecture
  (`reprendreAncienFichier`, `lib/serveur/modele.ts`), dans l'application comme dans l'outil de migration des données.
- **Raison** : ces bilans ont été gardés avant que l'accord existe. Sans accord exprès, ils n'ont pas à l'être (Loi 25,
  art. 12 ; RGPD, art. 9). La migration 0019, déjà poussée, ne se modifie plus.
- **Écarté** : garder ces données et demander l'accord après coup.
- **Retour arrière** : ce qui est effacé ne revient qu'avec la sauvegarde prise avant la migration
  (`docs/sauvegardes.md`, « Avant une migration »). D'après ce dépôt, aucune donnée réelle n'est concernée ; un aperçu
  hébergé qui lance ses migrations à la construction appliquerait celle-ci (`docs/plan-de-fusion.md`, section 5).

### Lectures plus courtes

- Un classement ne lit que des distances partagées (`distancesPartagees`), jamais le titre ni les notes d'une sortie. La
  tâche planifiée choisit les comptes à actualiser en une requête (`aActualiser`), et les listes comme l'export des
  clubs, challenges et événements se font en un nombre fixe de requêtes.

### Contrôle

- `tests/partages/protection-donnees.ts`, joué sur le fichier et sur PostgreSQL ; `tests/unit/actions-messages.test.ts`.
- Parcours navigateur : l'accord, le bilan puis le retrait ; un fil entre une athlète, son coach et l'équipe, jusqu'à la
  fin du suivi. Le premier a montré que la confirmation de l'accord disparaissait aussitôt sur Mon espace : elle reste
  maintenant au-dessus du bilan.

## Pages refaites : corrections après relecture (23 décembre 2026)

Les pages de #141 et #137 ont été relues, puis parcourues dans un navigateur, en français et en anglais. Chaque
correction part d'un test qui échouait.

### Arriver sur une page qui existe, dans sa langue

- **Choix** : après une création, un départ ou une suppression, l'adresse suit la langue de la page
  (`adresseDansLaLangue`). Quand la page d'où vient la personne n'existe plus pour elle (club supprimé avec son dernier
  membre, contenu d'une personne bloquée), elle revient à la liste, qui dit ce qui s'est passé. L'adresse ne porte qu'un
  code (`?avis=club-supprime`, `avisSocial` dans `lib/domain/social.ts`) ; un code inconnu n'affiche rien.
- **Raison** : une personne en anglais arrivait sur la page française, et le dernier membre d'un club, sur une page 404.

### Un refus ne fait rien perdre

- **Choix** : créer et modifier un club, un challenge ou un événement partagent le même formulaire
  (`components/social/Formulaires.tsx`). Un refus se lit sous le champ qu'il vise, et tout ce qui était écrit reste. Le
  rappel du poste de pilotage suit la même règle, avec les champs du site.
- **Raison** : le refus s'affichait, mais la saisie était effacée.

### Une réponse reste à l'écran

- **Choix** : « Module marqué comme lu. » et « Rappel marqué comme lu. » restent affichés, même quand le bouton du module
  ou le rappel lu disparaissent.

### Supprimer en deux gestes

- **Choix** : un volet s'ouvre sur l'avertissement, puis « Supprimer définitivement », comme pour une sortie ou un plan.
- **Raison** : un seul clic effaçait un club et les inscriptions des autres membres.

### Textes lus tels qu'ils sont écrits

- **Choix** : une description garde ses retours à la ligne, et un message du fil aussi. Un long mot ne sort plus de
  l'écran (classe `texte-libre`). Chaque message porte son jour et son heure.
- **Raison** : les retours à la ligne d'une description étaient retirés sans espace, et les mots se collaient.
- **Accords** : un nombre s'accorde (`accorder`) ; plus de « 1 séance(s) » ni de « depuis 1 jours ». Un test refuse un
  pluriel entre parenthèses dans les textes traduits.
- **Dates et nombres** : le premier jour d'un mois s'écrit « 1er mars » partout (`premierDuMois`, `Intl` donne
  « 1 mars »). « 1 132 » garde son espace dans une alerte, et « 30 % » ou « 4:49 /km » ne se coupent plus en fin de
  ligne.

### La page Performance se lit aussi au téléphone

- **Graphiques** : au téléphone, leurs libellés s'écrivent deux fois plus grands, et un sur deux reste s'ils sont plus de
  sept (`.axe`, `app/styles/produit.css`). Chaque graphique a maintenant ses dates sous ses barres ou sa courbe.
- **Tableau** : un titre et sa légende au-dessus, qui ne défilent plus avec lui ; ses lignes ne se coupent pas.
- **Période choisie** : son bouton est rempli. Avant, seul un lecteur d'écran la connaissait (`aria-current`).
- **Intensités** : deux barres au même nombre de séances ont la même longueur, et au téléphone le nombre se lit à côté du
  nom.
- **Texte juste** : « Votre coach valide tout ajustement » s'affichait aussi sans coach. La page dit maintenant que ces
  repères ne changent rien au plan.
- **Partir d'un club, d'un challenge ou d'un événement** garde un bouton simple : l'orange invite à rejoindre.

### Contrôle

- `tests/unit/actions-social.test.ts`, `pages-pilotage.test.ts`, `pages-textes-libres.test.ts` et
  `dates-affichees.test.ts`.
- Parcours navigateur : un club à deux personnes jusqu'à sa suppression, un challenge et un événement créés, corrigés et
  supprimés (`tests/e2e/social-suivi.spec.ts`) ; en anglais, le poste de pilotage, le profil de coureur, l'Académie, la
  page Performance, le fil avec le coach, et les clubs, challenges et événements (`tests/e2e/langues.spec.ts`). Jusque-là,
  aucun parcours n’ouvrait ces pages en anglais avec un compte.

## Textes juridiques : corrections après relecture (23 décembre 2026)

La politique, le registre et l'EFVP ont été corrigés avec la protection des données. Les conditions d'utilisation,
restées à la version du 13 décembre, ne disaient plus ce que fait le site.

### Dire ce que le site fait

- **Choix** : les brouillons des conditions, en français et en anglais, disent ce qu'un coach voit avec la liste lue avant
  d'accepter un suivi, mot pour mot (`ceQueVoit`, `lib/i18n/textes/coaching.ts`). Ils nomment les clubs, les challenges,
  les événements, les bilans, les alertes, le fil avec le coach, le second facteur et le suivi en direct sur l'appareil.
- **Raison** : ils disaient qu'un coach ne voit pas les sorties, et que le suivi en direct n'existe pas. Les deux étaient
  faux, et une personne aurait accepté un suivi sur une fausse promesse.
- **Page publiée** : `/legal/conditions` et sa traduction disent que les six contenus se signalent et suivent les règles,
  au lieu de trois.

### Événements et mineurs

- **Question ouverte** : tout membre dont l'adresse est confirmée peut proposer un événement, et tout membre peut s'y
  inscrire. Le site ne garde pas la date de naissance : il ne peut donc rien réserver aux adultes. Les règles pour les
  mineurs et `docs/a-confirmer.md` posent la question ; rien n'est changé dans le code avant la réponse.

### Contrôle

- `tests/unit/juridique.test.ts` : la liste du coach dans les conditions, et les six contenus nommés dans les brouillons
  comme sur la page publiée.

## Socle des challenges collectifs (24 décembre 2026)

Référence du module : `docs/challenges.md`. Cette partie dit comment il est construit.

### Une table, une seule description

- **Choix** : les sept tables de la migration 0021 ont chacune une description (`lib/serveur/depots/decrites.ts`) :
  colonnes, clé, contraintes d'unicité, références, longueurs, règles de cohérence et place dans l'export d'un compte.
  Les deux adaptateurs, la lecture complète, l'outil de migration des données et les tests la lisent.
- **Raison** : jusque-là, une table s'écrivait à la main à huit endroits, et rien ne signalait un oubli.
- **Contrôle** : une seule suite (`tests/partages/tables-decrites.ts`) essaie chaque table sur le fichier et sur
  PostgreSQL : écriture, relecture, refus sous le même nom de contrainte, longueurs, suites d'une suppression, export.
  Un autre test compare la description aux colonnes et aux clés étrangères de la base.
- **Ajouter une table** : son interface (`lib/serveur/modele-decrit.ts`), sa migration SQL, sa description, une liste
  vide dans `donneesVides()` et un exemple fictif. Les tests disent ce qui manque.
- **Retour arrière** : les anciennes tables gardent leur code ; rien n'est converti.

### Le total se recalcule, il ne s'additionne pas

- **Choix** : chaque sortie ajoutée, corrigée, masquée ou supprimée rejuge les sorties de sa personne et récrit le total,
  dans la même transaction (`lib/serveur/contributions.ts`). Le total vaut les sommes figées des semaines closes, plus
  les lignes comptées des semaines ouvertes.
- **Raison** : un total tenu par additions et soustractions dérive au premier incident, et peut devenir négatif.
- **Deux envois en même temps** : le compteur du challenge se verrouille avant la lecture des lignes. Un essai garde une
  transaction ouverte pendant qu'une autre calcule ; sans le verrou, le total perdait une sortie.
- **Ordre des verrous** : le compte, sa sortie, puis les compteurs dans l'ordre des challenges. Le compte se verrouille
  sans sa clé (`FOR NO KEY UPDATE`) : la clôture d'une semaine peut écrire les lignes qui le désignent.

### Une semaine close est un fait

- **Choix** : trois jours après sa fin, à l'heure du challenge, une semaine fige ses sommes et la liste de qui l'a
  validée. Une sortie comptée y reste, même déplacée ensuite à une autre date : elle ne compte pas deux fois.
- **L'équipe aussi attend** : le règlement promet ce délai, donc le bouton de clôture refuse de l'écourter. Arrêter le
  challenge (l'archiver) clôt en revanche toutes ses semaines ; le règlement le dit avant l'inscription.
- **Suppression d'un compte** : ses lignes partent. Les sommes des semaines closes restent : elles ne désignent personne.

### S'inscrire demande une adresse confirmée

- **Choix** : comme pour créer un club ou commenter. Une personne qui part puis revient garde sa première date
  d'inscription, et retrouve ses sorties.
- **Raison** : sans cela, des comptes jetables pourraient gonfler le total.

### Des tâches planifiées indépendantes

- **Choix** : la file des courriels, la purge, la clôture des semaines et le poste de pilotage s'exécutent l'une après
  l'autre, et l'échec de l'une n'arrête plus les suivantes (`lib/serveur/taches.ts`). Le journal nomme celle qui a
  échoué, sans aucune valeur.

### Une sortie dit son activité, son terrain et son heure

- **Choix** : activité (course, marche, autre), terrain facultatif, heure de départ et fuseau quand la source les donne.
  Les sorties déjà en base deviennent des courses, sans heure ni terrain. Une date corrigée à la main l'emporte sur
  l'heure du fichier.
- **Doublons** : une seule règle (`lib/domain/doublons.ts`) pour l'import, les challenges et le bilan. Avec les deux
  heures de départ, ce sont elles qui décident ; sinon, le même jour, à 50 m et 60 s près.

## Pages des challenges collectifs (24 décembre 2026)

### Un seul bouton, et jamais un bouton qui échoue

- **Choix** : la page propose le geste possible à ce moment : créer un compte, accepter la politique, confirmer son
  adresse, rejoindre, ou ajouter une sortie. Après l'inscription, la personne revient à la page d'où elle venait
  (`?suite=`, adresses internes seulement).
- **Raison** : une personne qui crée un compte pour un challenge ne doit pas le chercher ensuite.

### Des nombres, à partir de cinq participants

- **Choix** : sous cinq participants, la page dit pourquoi le total ne s'affiche pas. L'équipe voit les sommes sans ce
  seuil, le nombre de départs et les sorties écartées par raison. Personne, équipe comprise, ne voit une liste.
- **Où c'est écrit** : politique de confidentialité, conditions, registre (T23) et EFVP ; un test compare le seuil publié
  à celui du code (`SEUIL_PUBLIC`).

### Le règlement se lit, il ne s'invente pas

- **Choix** : l'équipe règle des paramètres ; les phrases du règlement, sa version anglaise et la réponse « Pourquoi une
  sortie ne compte-t-elle pas ? » en sont tirées. Une version n'est jamais récrite : la suivante dit ce qui change.

### Publier ou archiver rouvre la fiche

- **Choix** : après un geste qui change l'état du challenge, la fiche de l'équipe se rouvre avec un avis en haut. Clore
  une semaine ou vérifier le total répond sur place.
- **Raison** : le bouton utilisé disparaît avec l'ancien état, et sa réponse avec lui.

### Une image de partage sans chiffre

- **Choix** : l'image montrée dans une messagerie porte le titre, l'accroche et les dates, dans la langue de la page. Le
  serveur la dessine avec les polices et les couleurs du site (`lib/serveur/image-partage.tsx`), sans rien demander à
  l'extérieur ; un caractère absent de la police est retiré.
- **Raison** : elle reste des semaines dans une conversation, et un total y serait vite faux.

### Une politique, une date

- **Choix** : la version `2026-12-24` de la politique couvre aussi les challenges collectifs. Cette version n'a jamais
  été mise en ligne : aucune personne réelle ne l'a acceptée avant ce changement.
- **Si c'était faux** : les comptes d'essai d'un aperçu ne reverraient pas la demande d'accord.

## Moteur d'activité et services connectés (24 décembre 2026)

### Un kilomètre couru est un kilomètre de course

- **Choix** : kilomètres, allures, records et classements ne prennent que les courses à pied, chacune une fois. La charge
  et le temps d'entraînement prennent toute activité, une fois. Une séance prévue n'est réalisée que par une course. La
  règle est à un seul endroit (`lib/domain/comptage.ts`).
- **Raison** : une sortie à vélo gonflait les kilomètres courus, et la même course écrite à la main puis importée
  comptait deux fois.

### L'heure de départ n'appartient qu'à la personne

- **Choix** : l'heure et le fuseau d'une sortie sont retirés par le serveur de tout ce que lisent un coach, l'équipe ou un
  autre membre.
- **Raison** : l'heure habituelle d'un départ dit quand quelqu'un n'est pas chez lui.

### Garder le message, puis l'appliquer

- **Choix** : un message d'un service est d'abord inscrit, avec une contrainte d'unicité, puis appliqué aussitôt dans une
  autre transaction. Un échec garde le message et se reprend cinq fois au plus, à délais croissants.
- **Raison** : le service reçoit sa réponse tout de suite, un renvoi ne crée rien, et une panne d'un instant ne perd pas
  une sortie. Aucune file extérieure n'est nécessaire : la tâche planifiée suffit.

### L'instant du service décide, la personne a le dernier mot

- **Choix** : les messages se rangent selon leur date chez le service. Une correction ou une suppression faite au journal
  l'emporte toujours. Les chiffres suivent le service ; le titre, le type, les notes et le ressenti, jamais.
- **Une suppression chez le service** se suit même après une correction de la personne : elle a supprimé l'original.
- **Une mise à jour illisible** (sans distance, hors limites) laisse la sortie existante telle quelle : une panne du
  service n'efface pas un souvenir.
- **Un retrait annoncé par le service** ne vaut que s'il date d'après la connexion en cours.

### Se souvenir de ce qui ne doit pas revenir

- **Choix** : l'identifiant d'une activité supprimée est gardé tant que le compte existe. Rien d'autre d'elle ne reste.
- **Raison** : sans lui, le prochain message du service la remettrait au journal.
- **Exception** : retirer l'accès « avec les sorties » n'en garde pas, pour qu'une nouvelle connexion puisse tout
  retrouver.

### Un connecteur d'essai, pas une fausse intégration

- **Choix** : aucun service réel n'est annoncé. Le connecteur d'essai prouve le chemin complet avec des données
  fictives ; il s'ouvre avec un secret, et le serveur refuse de démarrer s'il est ouvert en production ou sur un site
  indexé.
- **Dans l'interface** : sa carte dit ce qu'il est, et n'apparaît que là où il est ouvert, ou s'il a déjà servi.

### Lire par une API, écrire par le site

- **Choix** : quatre adresses de lecture pour les challenges, qui ne disent rien de plus que les pages. Aucune écriture.
- **Raison** : les formulaires du site vérifient déjà la session, l'origine et les limites. Une API d'écriture demandera
  des jetons propres à une application, à décider avec elle.
- **Cache** : aucun. Un total de quelques secondes suffit à paraître faux à qui vient d'ajouter sa sortie.

### Un test n'écrit jamais dans les données locales

- **Choix** : chaque passage de tests reçoit son propre dossier de données temporaire (`vitest.config.ts`).
- **Raison** : un test mal réglé avait écrit des comptes d'essai dans `.donnees`.

## Clubs et communauté (24 décembre 2026)

### Le lieu, l'heure et les noms restent aux membres

- **Choix** : un club choisit qui le voit (tout le monde, les membres du site, ses seuls membres). Une personne qui n'en est
  pas membre lit son nom, sa présentation, le titre et le jour de ses sorties, et le nombre de ses membres à partir de 5.
  Le reste ne quitte pas le serveur. Il faut une adresse confirmée pour entrer.
- **Raison** : un lieu avec une heure dit où trouver quelqu'un.
- **Clubs déjà créés** : ils restent réservés aux membres du site, comme avant.

### Une seule adresse, et les anciennes y mènent

- **Choix** : `/clubs/<adresse>`, tirée du nom à la création, puis fixe. Les anciennes pages `/communaute/clubs` redirigent
  pour toujours. La liste des clubs publics est indexable ; la page d'un club, écrite par des membres, ne l'est pas.

### Personne n'agit sur un rang égal au sien

- **Choix** : créateur, administration, animation, membre. Chacun agit seulement en dessous de son rang, et ne donne pas un
  rang égal au sien. Une personne retirée ne revient pas, même par un lien, tant que le retrait n'est pas levé.
- **Départ de la personne responsable** : le club passe au plus haut rang, puis au plus ancien. Avant, seule l'ancienneté
  comptait : un membre silencieux pouvait hériter d'un club que d'autres faisaient vivre.

### Une invitation n'inscrit personne

- **Choix** : un lien à durée et à places limitées, montré une fois, dont le serveur ne garde que l'empreinte. L'ouvrir montre
  le club ; entrer demande un geste. La connexion ou la création du compte ramène à l'invitation.
- **Raison** : un lien se transfère. Il ne doit ni révéler les membres, ni engager la personne qui l'ouvre.

### Aucune présence relevée

- **Choix** : on répond oui, peut-être ou non. Personne ne coche qui est venu.
- **Raison** : ce serait garder où une personne se trouvait, à quelle heure et avec qui, sans que le club en ait besoin.

### La régularité remplace le classement

- **Choix** : le club compte les semaines courues, sur les quatre dernières, et non les kilomètres. Une course par semaine
  suffit.
- **Raison** : un classement au kilomètre pousse à courir trop. Les challenges entre membres gardent le leur.

### Prévenir sans raconter

- **Choix** : une notification garde sa nature et ce dont elle parle, jamais un texte. Elle se tait si le club ou la sortie se
  sont fermés à la personne. Tout se règle, et une sortie où l'on a répondu reste suivie même si le club est coupé.
- **Courriel** : sur demande seulement, un par heure au plus, sans nommer le club ni la sortie. L'envoi relit les réglages au
  dernier moment : décocher la case arrête aussi le message qui attendait.
- **Ouvrir la page ne marque rien comme lu** : c'est un bouton.

### Le nom d'un membre ne mène qu'à un profil ouvert

- **Choix** : dans les clubs et dans le fil, un pseudo n'est un lien que si la personne a ouvert son profil.
- **Raison** : il menait sinon à une page introuvable.

## Partenaires et tirages (25 décembre 2026)

### Une marque ne s'affiche qu'après un accord signé

- **Choix** : l'équipe note la date et la référence de l'accord ; le document reste chez elle. Il faut aussi un texte approuvé
  dans les deux langues. La fin de l'accord retire la marque, ferme ses accès et bloque tout tirage réel.
- **Exemple** : une marque inventée ne se relie qu'à un challenge d'exemple, se dit inventée sur la page, et ne paraît jamais
  parmi les partenaires.

### Des totaux, jamais des personnes

- **Choix** : l'espace d'une marque lit des sommes, à partir de cinq personnes, le même seuil que le public. En dessous, il
  écrit « Moins de 5 ». Les visites et les achats ne sont pas mesurés, et la page le dit.
- **Raison** : une petite somme désigne une personne. Un nombre qu'on ne mesure pas ne s'invente pas.

### Un code se demande

- **Choix** : la page dit qu'un code existe ; elle ne le reçoit qu'après le geste de la personne inscrite.
- **Raison** : un code écrit dans la page se copie sans participer, et compterait comme lu par qui ne l'a pas demandé.

### Courir plus ne donne pas plus de chances

- **Choix** : une chance par personne et par tirage. Un code s'ouvre à l'inscription ou dès la première sortie comptée, sans
  regarder sa distance.
- **Raison** : récompenser les kilomètres pousse à courir trop.

### L'ordre d'un tirage se refait

- **Choix** : l'ordre vient d'une clé tirée au hasard et de l'identifiant de chaque compte (`lib/serveur/tirage.ts`). La clé, le
  nombre de personnes et l'empreinte de leur liste sont gardés ; la liste, non.
- **Raison** : on peut prouver un tirage sans garder qui a participé. Écarter une personne ne change pas l'ordre des autres :
  son lot passe à la suivante.

### Un concours réel est refusé par défaut

- **Choix** : il faut un réglage du serveur, six validations écrites, des territoires, des lots confirmés et des accords
  signés. Le serveur le vérifie à l'ouverture, puis avant chaque tirage. Une fois le concours ouvert, ses règles et ses lots ne
  changent plus. Un tirage réel ne se refait pas.
- **Raison** : ces questions relèvent d'un juriste. Le site les pose et garde les réponses ; il n'en donne aucune.

### Le site n'écrit à personne

- **Choix** : ni gagnant, ni marque ne reçoit de message. L'équipe vérifie chaque personne, puis lui écrit elle-même.
- **Raison** : un message envoyé trop tôt promet un lot. Personne ne doit l'apprendre avant la vérification.

## Récap de course (25 décembre 2026)

### « Récap », pas « bilan »

- **Choix** : la page s'appelle « Récap », en anglais “Recap”.
- **Raison** : « bilan » est déjà le bilan de récupération, une donnée de santé gardée avec un accord. Deux choses au même
  nom se confondent, dans la page comme dans la politique.

### Rien n'est gardé

- **Choix** : le récap se calcule dans le journal à chaque ouverture. La demande prévoyait un instantané ; il n'y en a pas.
- **Raison** : une copie devient fausse dès qu'une sortie est corrigée, et c'est une donnée de plus à protéger, à exporter et
  à effacer.

### Aucun chiffre que le journal ne prouve pas

- **Choix** : pas d'allure moyenne, qui mélangerait des séances sans rapport. Une « première distance » demande cinq sorties
  d'avant ; un « meilleur temps », un temps à battre. Une comparaison prend les mêmes jours de la période d'avant, ou dit
  pourquoi elle attend. Une barre d'avant le premier jour du journal écrit « Avant votre journal », jamais « 0 km ».
- **Raison** : un journal commence souvent bien après la première course. Son premier 10 km n'est pas toujours le premier,
  et un mois sans mesure n'est pas un mois sans course.

### Comparer sans juger

- **Choix** : les deux périodes côte à côte, sans flèche, sans couleur et sans pourcentage. Les jours sans course sont un
  repère au même titre que la régularité.
- **Raison** : courir moins peut être voulu. Un rouge ou un « −30 % » pousserait à compenser.

### L'image ne quitte pas l'appareil

- **Choix** : elle se dessine dans le navigateur. Le pseudo, le temps et les repères attendent une case cochée ; un lieu n'est
  jamais proposé ; les sorties de Strava n'y figurent pas.
- **Raison** : un partage ne se reprend pas. Il part donc de ce qui en dit le moins, et l'aperçu est l'image elle-même.
- **À savoir** : le dessin n'attend que les polices du site. La police de secours, prise sur l'appareil, manque sur
  beaucoup de téléphones ; l'attendre empêchait l'image de se faire.

## Indicateurs de l'équipe (25 décembre 2026)

### Dire ce qui n'est pas mesuré

- **Choix** : les visiteurs, les partages d'un récap et le coût par membre s'affichent « Non mesuré », avec la raison.
- **Raison** : un zéro se lirait comme un échec, et une estimation comme un fait. Le site n'a ni mesure d'audience ni signal de
  partage, et la politique le promet.

### Aucune proportion sous cinq comptes, aucun pourcentage sous vingt

- **Choix** : sous cinq comptes, la page écrit « Moins de 5 comptes » ; sous vingt, les deux nombres seulement.
- **Raison** : « 1 sur 1 » dirait à l'équipe ce qu'une personne a fait dans son journal privé, et une seule personne ferait
  bondir un pourcentage.

### Strava dehors, dès la lecture

- **Choix** : la requête écarte ses sorties ; aucun calcul ne les voit.
- **Raison** : sa politique du 1er juin 2026 interdit toute statistique, même anonyme, et tout mélange avec d'autres données
  (`docs/connecteurs.md`).

## Notifications d'un challenge (25 décembre 2026)

### Le rappel d'une semaine est décoché au départ

- **Choix** : le départ et la semaine validée arrivent dans Mon espace par défaut ; le rappel, qui invite à courir, attend
  que la personne le demande. Il part les deux derniers jours, entre 9 h et 21 h à l'heure du challenge.
- **Raison** : un challenge ne passe ni avant le repos, ni avant le plan du coach. Un rappel non demandé pousserait à courir
  une personne fatiguée ou blessée.

### Une semaine manquée se tait

- **Choix** : la clôture prévient les personnes qui ont validé, et elles seules. La page du challenge montre le reste.
- **Raison** : un reproche hebdomadaire ferait partir les gens qui ont besoin de souffler.

### Un nouveau règlement est toujours dit

- **Choix** : aucun réglage ne le coupe, comme un changement de rôle dans un club.
- **Raison** : il change ce à quoi la personne a dit oui.

## Vérification et livraison des challenges (25 décembre 2026)

### Les gardes se relisent à chaque essai

- **Choix** : un test lit le code. Il refuse un geste, une page ou une adresse d'API qui n'aurait pas sa garde, et toute
  valeur nouvelle dans une ligne du journal du serveur (`tests/unit/gardes.test.ts`).
- **Raison** : une relecture vaut pour un jour. Un oubli arrive plus tard, dans un geste ajouté vite.

### Clavier et mouvement réduit, sur chaque écran des parcours

- **Choix** : le contrôle d'accessibilité vérifie aussi que rien ne bouge quand la personne demande moins de mouvement. Les
  parcours des challenges, des clubs et du récap font un geste entier au clavier, avec un contour visible à chaque arrêt.
- **Raison** : axe ne voit ni l'un ni l'autre.

### Un retour en arrière passe par la copie d'avant

- **Choix** : aucune migration ne se défait. La procédure restaure la copie faite juste avant ; elle a été répétée entre
  l'ancienne version et celle-ci (`docs/sauvegardes.md`).
- **Raison** : une migration inverse effacerait des données sans le dire. Une copie se vérifie, table par table.

## L'aide automatique s'appelle « Assistant » (25 décembre 2026)

- **Choix** (demande d'Alexandre) : le bouton, le panneau et leurs textes disent « Assistant », sans prénom. Le réglage
  `RUNAX_ASSISTANT` remplace l'ancien ; il reste éteint. Un membre ne peut pas prendre « assistant » comme pseudo.
- **Raison** : l'ancien nom était le diminutif de celui du coach. Une personne pouvait croire que le coach lui répondait.

## Intelligence d’entraînement et secret du second facteur (26 décembre 2026)

- **Choix** : les moteurs nommés lisent le journal autorisé sur `/mon-espace/intelligence`. Le coach suit des règles écrites. La mémoire est dans `coach_echanges`. Le secret TOTP est chiffré dès qu’une clé est réglée.
- **Raison** : une lecture sans persistance, ou un secret en clair, ne satisfait pas la définition d’une fonctionnalité terminée. Un modèle externe sans clé ni évaluation ne doit pas être présenté comme branché.
- **Retour arrière** : retirer la page et la migration 0027 ; le second facteur redevient lisible seulement si la clé est retirée hors production.

## Protection des données : alertes de santé et période de l'accord (27 décembre 2026)

Remplace la règle posée le même jour par `b46e946`, qui rendait au coach, après un nouvel accord, les alertes calculées
avant lui. Le défaut a été relevé par la revue de ChatGPT (registre n° 46).

- **Choix** : le coach et l'équipe ne lisent une alerte de santé, ou le message automatique qui la cite, que si l'accord
  « récupération » est en cours, à la version actuelle du texte, **et** si elle date de cet accord ou d'après
  (`deriveSanteVisible`, `lib/serveur/recuperation.ts`). La règle vaut pour la liste, la fiche, la décision par
  identifiant, le fil et l'export du coach. Les alertes de charge ne changent pas.
- **Raison** : un accord ne vaut pas pour le passé.
- **Pour la personne** : rien n'est effacé, son fil et son export gardent son historique. Les alertes de santé actives de
  sa page de pilotage suivent la même règle. Une ancienne alerte masquée n'empêche pas une nouvelle alerte.
- **Fin de suivi** : le rôle du coach et le suivi sont relus dans la même lecture que les données
  (`lib/serveur/acces-coach.ts`), et une modification de programme, d'allure ou d'alerte verrouille le suivi avant
  d'écrire : elle ne peut plus aboutir après un retrait arrivé entre-temps.
- **Ancien coach** : après la fin du suivi, il ne lit plus aucun message automatique de santé, dans le fil ni dans son
  export, même si l'accord de l'athlète est toujours en cours. Un nouveau suivi du même couple ne lui rend pas ceux du
  précédent (`filtreMessagesDuCoach`). Les messages écrits à la main restent lisibles, puisque rien ne dit s'ils parlent
  de santé. L'équipe suit l'accord, et chacune de ses lectures est inscrite au journal. Demandé le 27 décembre, après
  l'audit de Dot (registre n° 46, point A).
- **Anciens programmes** : un programme appartient au suivi pendant lequel il a été créé. Brouillon ou archivé, il ne se
  lit plus sur la fiche, ne se modifie plus et ne se publie plus avec un nouveau suivi ; la fiche dit combien il y en a,
  et le texte reste dans l'export du coach (point B). Le suivi se déduit des dates, sans nouvelle colonne : les
  migrations 0021 et suivantes sont réservées.
- **Anciennes alertes** : le coach ne lit et ne décide que les alertes détectées pendant son suivi, même par leur
  identifiant. Une plus ancienne reste chez l'athlète, sans « à valider par le coach », et n'empêche pas un nouveau
  signal (registre n° 46, PRIVACY-06 et CLAUDE-P0-03).
- **Frontière entre deux suivis** : à date égale, l'objet est refusé. Pour ne pas refuser aussi un objet légitime, le
  début d'un nouveau suivi est toujours daté après tout ce qui existe déjà (suivis, programmes, messages, alertes), et
  chaque écriture du suivi est datée après ce début, même si l'horloge n'avance pas ou recule (`debutNouveauSuivi`,
  `instantDuSuivi`). Un seul suivi peut être ouvert par athlète : l'index unique de la base le garantit.
- **Nouvelle version de l'accord de récupération** : les données d'un suivi peuvent être datées juste après l'horloge.
  Un accord renouvelé avant cette date aurait rendu visibles d'anciennes alertes de santé. Il est refusé jusqu'à ce que
  l'heure les dépasse, et sa date reste la vraie (registre n° 46, AUDIT-CLAUDE-P0-03B). Si l'horloge du serveur recule
  d'une heure, le refus peut durer une heure : la protection passe avant.
- **Données saisies avant l'accord en cours** (CLAUDE-P0-04) : renouveler rendait au coach le sommeil des anciens bilans,
  et rouvrait une alerte, nouvelle par son identifiant, tirée des anciens bilans et des anciennes notes. Le coach et le
  calcul des alertes ne lisent plus que ce qui a été saisi depuis l'accord en cours, après un renouvellement comme après
  un retrait. Au premier accord, les notes récentes servent encore, comme son texte le dit. Une sortie corrigée après
  l'accord compte comme saisie à ce moment. **Changement par rapport à avant** : après un
  retrait puis un nouvel accord, une ancienne note ne rouvre plus d'alerte ; il en faut une nouvelle, ou la corriger. L'athlète garde ses bilans, ses alertes et ses messages dans son export.
- **Limite connue** : l'index `alertes_suivi_ouverte_key` interdit deux alertes ouvertes de même code le même jour. Si
  l'ancienne est encore ouverte le jour où le nouveau suivi commence, le signal de même code attend le lendemain. Le
  lever demanderait une colonne de suivi sur les alertes et un nouvel index, donc une migration, à prévoir après 0028.
- **Messages** : l'envoi d'un message verrouille lui aussi le suivi. Ajouté ici : SEC-P1-D le laissait hors périmètre, et
  un message pouvait s'écrire juste après la fin du suivi (`tests/partages/messages-fin-de-suivi.ts`).
- **Origine** : correctifs SEC-P0-A (`20b21b5`), SEC-P1-C (`b257c3e`) et SEC-P1-D (`bcbdf51`) des branches `codex/…`,
  repris sans variante, sauf ce qui touche au Performance Lab et au récapitulatif, absents d'ici.
- **Contrôle** : `tests/partages/sec-p0a-…`, `sec-p1c-…`, `sec-p1d-…` et `apres-fin-de-suivi.ts`, sur les deux stockages, et
  `tests/e2e/coaching.spec.ts`. Aucune migration.

## Calculs et fichiers : cinq défauts communs aux deux branches (27 décembre 2026)

Trouvés et corrigés sur les branches `codex/…`, présents aussi ici, repris avec leurs tests.

- **Durée en minutes** : 1000:00 à 4320:00 est acceptée, la limite de 72 heures ne change pas (`aff3891`).
- **Allure** : une demi-seconde exacte s'arrondit vers le haut, 4,4 km en 14:51 donnent 3:23 /km (`e1a5fd5`).
- **Record d'allure** : à égalité, la sortie la plus récente le garde ; les allures se comparent en nombres entiers
  (`c1dd0b4`).
- **Fichier coupé** : un FIT, GPX ou TCX incomplet est refusé, au lieu de donner un résumé partiel (`72d9a79`). La lecture
  XML, écrite trois fois ici, tient maintenant dans `lib/domain/xml.ts`, comme sur l'autre branche.
- **Calculateur d'allure** : de 1 seconde à 72 heures, avec un message au-delà (`ba9e29e`).

## Données d'un suivi et d'un accord : identifiants, et choix de l'athlète (27 décembre 2026)

**Ne vaut que pour le candidat unifié** (`claude/benex-candidat-unifie`, schéma 0029). Remplace, sur cette branche, les
règles par dates et la « limite connue » de la section sur la fin de suivi. Décisions du fondateur, 27 décembre :

- « un renouvellement du consentement ne doit jamais réactiver automatiquement les anciennes alertes de santé » ;
- « Un nouveau coach ne doit pas recevoir automatiquement les données d'un suivi précédent. L'athlète doit pouvoir
  sélectionner les informations qu'il souhaite partager et retirer cette autorisation ».

Ce qui en découle :

- **Identifiants plutôt que dates** (migration 0029) : sorties, plans, programmes, messages, alertes, bilans et données du
  laboratoire portent l'identifiant de leur suivi ; bilans, alertes et messages de santé, celui de leur accord. Une
  horloge fixe ou qui recule ne change plus rien : le refus temporaire d'un accord renouvelé est retiré.
- **Texte et accord** : une sortie retient l'accord sous lequel son ressenti et ses notes ont été écrits. Corriger la
  distance ne ramène plus une ancienne note dans les alertes ; réécrire la note, oui.
- **Partage choisi** : cinq catégories (journal, plans, tests, objectif, sommeil), aucune cochée au départ, chacune
  retirable. La fin du suivi les retire. La règle vaut aussi pour un nouveau suivi avec le même coach. Un partage ouvre la
  lecture ; il n'envoie jamais d'alerte au coach.
- **Alertes** : le coach reçoit un signal seulement si les données de son suivi suffisent à le former. Sinon, il va à
  l'athlète seule. Deux suivis ou deux accords peuvent avoir une alerte de même nature le même jour.
- **Données déjà en base** : rattachées seulement si leur date tombe dans une seule période. Aucune, ou plusieurs qui se
  chevauchent : elles restent chez l'athlète et le coach ne les voit pas. Une note d'avant la migration, sans accord connu, ne sert plus aux
  alertes après un renouvellement.
- **Contrôle** : `tests/partages/identites-suivi.ts` (13 cas, 10 en échec avant, sur chaque stockage),
  `tests/partages/rattachement.ts`, `tests/postgres/migration-0029.test.ts`, `tests/e2e/coaching.spec.ts`.
- **Retrait pendant une consultation** : la page du coach fait plusieurs lectures. Elle relève les autorisations (rôle,
  suivi, partages, accord, séances du laboratoire) avant la première et les compare après la dernière. Si l'une a changé,
  rien n'est rendu et la page se recharge. Ce que le coach avait déjà à l'écran avant le retrait ne peut pas être repris.
- **Après une restauration** : tous les partages reviennent fermés, sur les deux stockages. La sauvegarde ne dit pas s'ils
  ont été retirés depuis ; chaque athlète choisit de nouveau. Un suivi terminé après la sauvegarde revient, lui, actif :
  seule une preuve durable des fins de suivi le corrige. Le format d'essai de cette preuve les couvre maintenant
  (version 2), mais aucune source durable réelle n'existe : SEC-P0-B reste ouvert.

## Profil, calendrier et étiquettes nutritionnelles (27 décembre 2026)

- **Profil lu par les moteurs** : discipline et objectif viennent du profil de coureur, que la personne corrige elle-même.
  Avant, les moteurs lisaient une table sans écran et affichaient « — ». Pas de second formulaire.
- **Calendrier** (`/mon-espace/calendrier`) : réunit la course visée, les séances prévues et les événements où la personne
  vient. Il n'écrit rien, n'inscrit à rien, et respecte masquage, blocage et clubs privés.
- **Équipement** (`/mon-espace/equipement`, migration 0030) : les kilomètres de chaque paire de chaussures, recalculés depuis le
  journal. Une même sortie venue de deux sources compte une fois. Aucun seuil ni conseil d'usure. Deux tables séparées des
  sorties : ni le coach, ni l'équipe, ni la communauté n'en lisent rien.
- **Addition d'étiquettes** (`/outils/nutrition`) : additionne des valeurs recopiées, dans le navigateur. Rien n'est envoyé ni
  gardé ; ni objectif, ni limite, ni conseil. Une valeur absente reste inconnue, jamais zéro. Garder un historique
  demanderait un accord particulier et une personne qualifiée.

## Une sortie privée ne se devine plus par la charge (27 décembre 2026)

Deux athlètes montrent les mêmes données à leur coach ; un seul a en plus une ancienne sortie qu'il ne partage pas. Le
coach voyait pourtant une différence, par ce qui manquait :

- **Alertes** : une alerte du suivi n'était rendue que si le journal complet la confirmait. Une sortie privée pouvait la
  faire disparaître. Les alertes du coach se calculent maintenant sur les seules données de son suivi.
- **Séances choisies pour le laboratoire** : une copie privée de la même course, venue d'une montre, faisait disparaître la
  séance choisie. Le dédoublonnage ne compare plus que ce que le coach peut lire.
- **Prix accepté** : au début d'un suivi, le coach attend. La hausse de charge ne lui parvient qu'après 14 jours de suivi, le
  silence après 7, car une semaine entamée passerait pour une semaine calme. L'athlète, lui, garde ces deux signaux
  aussitôt, sur tout son journal. Aucune formule ni aucun seuil n'a changé.
- **Deux lectures, deux décisions** : l'athlète voit les alertes de tout son journal, que personne d'autre ne lit, et
  celles de son suivi, que son coach décide. Même code ou non, décider l'une ne ferme pas l'autre.
- **Données insuffisantes** : pendant ces jours d'attente, le coach lit « Données insuffisantes » et la date où chaque
  signal se lira, en français et en anglais, pas « aucune alerte ».
- **Formulaire resté ouvert** : le choix des séances du laboratoire porte l'identifiant du suivi affiché. Envoyé après un
  changement de coach, il est refusé et ne partage rien avec le nouveau.
- **Limite** : un ancien journal partagé s'affiche chez le coach, mais n'entre pas dans ses alertes.
- **Contrôle** : `tests/partages/confidentialite-charge.ts`, sur les deux stockages.

## Restauration : fermer plutôt que se souvenir (27 décembre 2026)

Une sauvegarde ne sait rien des accords retirés après elle. Jusqu'ici, la seule réponse prévue était une autorité durable et
indépendante, donc un service de plus, à payer et à tenir. `npm run sauvegarde:fermer-acces` prend l'autre chemin : dans la
copie restaurée, tous les accords de santé et de récupération sont retirés, et tous les suivis terminés. Un retrait oublié
ne peut plus revenir ouvert.

- **Fermer n'est plus effacer** (directive du dirigeant, 27 décembre) : la commande garde les données de santé, sans accès.
  L'effacement se demande, pour tous ou pour les seuls retraits prouvés par l'ancienne base. Il est refusé dès qu'un compte est
  réel. Comparatif des options : `docs/operations/sec-p0b-options-reprise.md`.
- **Étendu à tout ce qui se révoque** : mots de passe, sessions, liens, rôles de coach, profils et sorties partagés, services
  connectés, invitations, accès de partenaires. Clubs, challenges et événements sont masqués, à rouvrir un à un.
- **Données en service hors d'atteinte** : la copie JSON porte un autre nom et une marque ; les commandes exigent les deux. Un
  dossier actif, même atteint par un lien, est refusé (avant, il était modifié). Elles simulent sans `--appliquer`.
- **Ce que cela ne règle pas** : un compte supprimé dépend des journaux du serveur ; une adresse changée, un second facteur, un
  blocage ou une décision de modération pris après la sauvegarde sont perdus (`docs/operations/sec-p0b-matrice-reprise.md`).
- **La quarantaine reste**, en PostgreSQL comme en JSON : aucune commande ne la lève. SEC-P0-B reste ouvert.
- **Contrôle** : `tests/partages/fermeture-reprise.ts` et `tests/postgres/sauvegarde.test.ts`.

## Journal numéroté des révocations (28 décembre 2026)

Directive du dirigeant : une preuve durable des retraits, hors de la base. Construit, essayé sur des données fictives, **pas activé**.
Conception, pannes jouées et limites : `docs/operations/sec-p0b-journal-revocations.md`.

- **La preuve part avant la réponse** quand son support répond. S'il ne répond pas, le retrait a lieu et la période est dite non
  prouvée : le droit de la personne passe avant notre preuve.
- **Une base plus ancienne que sa preuve ne s'ouvre pas**, et arrête le serveur si elle est ramenée en arrière en marche.
- **Refait une fois** : une contre-lecture hostile avait trouvé 22 défauts dans la première version. Une seconde en a trouvé 12 dans
  la suivante : 11 corrigés, un écrit comme limite.
- **Changement de clé** : la nouvelle clé signe la suite, l'ancienne relit seulement. Une clé perdue ferme tout ; elle ne rouvre rien.
- **Première activation sur autorisation** : sans elle, une base et un témoin vides sont refusés, car un sinistre laisse la même image.
  L'autorisation est une date et expire en deux jours.
- **Une ancre dans les réglages** : une base qui ne la contient pas ne s'ouvre pas, et aucun second journal ne s'ouvre.
- **Une ancre de plus de 26 heures ferme** (29 décembre) : au démarrage et dans `etat`, elle ne prouve plus que le journal est à jour. L'âge
  est celui de l'entrée signée. Sans ancre ou avec une horloge reculée, fermé aussi. Après un arrêt long, une personne déclare l'heure de
  l'arrêt (`apres-arret`). Reste, dans la limite, une base et un témoin ramenés ensemble en arrière : il faut un support extérieur.
- **L'échéance de l'ancre se dit avant, sans fermer un service sain** (30 décembre) : `etat --alerter`, avec les réglages du
  prochain démarrage. Le serveur en marche ne prévient pas lui-même : il ne lit ses réglages qu'en démarrant, et sonnerait à tort chaque
  jour. Préavis d'une heure : une ancre reportée à heure fixe a déjà 25 heures sur 26 au report suivant. **Lancée une fois par heure, la
  commande pouvait prévenir à la dernière minute** (remarque de Dot) : elle se planifie toutes les 15 minutes, et le dit (`--toutes-les 15`).
  Il reste alors 43 minutes au pire, 13 si deux envois se perdent. **Écarté** : un préavis plus long, qui sonnerait chaque jour.
- **Un battement par heure depuis la dernière ancre**, et non depuis la dernière entrée : un service actif n'en écrivait aucune.
- **Une seule règle de conservation** (`conservation.ts`), la plus prudente des deux qui existaient. Simulation : rien n'efface.
- **`fermer-acces` lit le témoin** et dit ce qui est prouvé. Le résultat n'ouvre rien et n'efface rien.
- **Une copie JSON en quarantaine** garde aussi les inscriptions hors club, que sa lecture retirait.
- **Reste au dirigeant** : le support du témoin et de sa copie dehors, la durée de garde. Proposition :
  `docs/operations/sec-p0b-support-et-conservation.md`. SEC-P0-B reste ouvert.

## Coach déterministe : se taire devant un mot inconnu (27 décembre 2026)

La liste de mots de santé ne sera jamais complète. Mesuré sur 26 préoccupations écrites sans ses mots (« Mon genou craque
et me lance, quel plan suivre ? ») : 26 recevaient un conseil d'entraînement. Le coach ne répond maintenant que si tous
les mots de la question lui sont connus ; sinon il le dit et renvoie vers un professionnel de la santé. Résultat : aucun
conseil sur les 26, et 24 questions ordinaires sur 24 toujours servies.

- **Prix accepté** : il demande parfois de reformuler une question sans risque.
- **Limites** : les questions ont été écrites par la même personne que la règle, donc elles ne mesurent pas ce que diront
  de vraies personnes. Une préoccupation dite seulement avec des mots courants peut encore passer. Rien ici n'est validé
  par une personne qualifiée en santé, et une réponse n'est jamais un diagnostic.
- **Contrôle** : `tests/unit/corpus/questions-coach.ts`, `tests/unit/intelligence-lecture.test.ts`.

## RUNAX, seul nom public (27 décembre 2026)

Directive d'Alexandre Ben Amor : BENEX ATHLETIC devient RUNAX, sans « Athletic », et `runax.ca` est le seul domaine officiel.
Le nom affiché vient d'une seule constante. Le détail, et ce qui garde l'ancien nom pour ne rien casser :
`docs/operations/marque-runax-01.md`.

- **Aucun accord n'est présumé** : le nom fait partie du texte accepté, donc la politique et chaque accord sont redemandés.
- **Limite** : le domaine montre encore l'ancienne vitrine. Rien n'a changé dans le DNS, la boutique ou les courriels.
- **Contrôle** : `tests/unit/nom-et-prix.test.ts`, `tests/partages/accords-ancien-nom.ts`, `npm run verif`.

## Cinq espaces pour les membres (27 et 28 décembre 2026)

Architecture de Dot, conçue pour les pages qui existent (`docs/ux-runax/architecture-sur-mesure-2027.md`) : Aujourd'hui,
Plan, Activités, Analyse, Communauté. C'est un chemin plus court vers les mêmes pages : aucune adresse, aucun droit et aucun
des huit espaces du produit ne change.

- **La navigation suit la personne** jusque dans la communauté, les clubs et les challenges. Un visiteur garde l'en-tête public.
- **Thème clair au départ**, sombre gardé ; un choix déjà fait reste respecté.
- **Contrôle** : `tests/e2e/menu-membre.spec.ts`, `tests/e2e/langues.spec.ts`, axe et contraste dans les deux thèmes.

## Plusieurs objectifs, une seule course visée au laboratoire (28 décembre 2026)

Une personne suit jusqu'à 200 courses et buts, avec une priorité A, B ou C (migration 0032). Le laboratoire continue de lire une
seule course : la prochaine course A. La liste et le formulaire du laboratoire écrivent la même course, sans la doubler.

- **Pourquoi** : remplacer la course du laboratoire aurait changé ce qu'un coach lit déjà. Le coach ne voit ni la liste, ni les
  noms, ni les notes, et rien sans l'accord de l'athlète.
- **Un résultat** se note à partir du jour de la course, à l'heure du lieu, et peut se relier à une sortie du journal.
- **Limites** : aucun calendrier officiel n'est relié ; une course se saisit à la main.
- **Contrôle** : `tests/partages/objectifs.ts` (JSON et PostgreSQL), `tests/e2e/objectifs.spec.ts`.

## Stages : signaler son intérêt, jamais s'inscrire (28 décembre 2026)

L'équipe peut écrire, relire et publier un stage ; une personne signale son intérêt et le retire (migration 0031). Ni prix, ni
paiement, ni place réservée : `docs/stages.md`.

- **Pourquoi** : une inscription engage un lieu, une assurance et un contrat qui n'existent pas encore.
- **Un changement de dates se relit** : la demande est marquée, et chacun la confirme ou la retire.
- **Limites** : aucun stage réel n'est écrit. La durée de garde (90 jours) et le texte de l'accord attendent une relecture
  juridique.
- **Contrôle** : `tests/partages/stages-serveur.ts`, `tests/e2e/stages.spec.ts`.

## Une copie restaurée reste fermée partout où elle va (28 décembre 2026)

La quarantaine d'une sauvegarde restaurée suit maintenant la base quand on la recopie, quand on l'exporte et quand on la met à
niveau. Elle s'inscrit avec le rôle ordinaire d'un hébergeur, sans superutilisateur. Chaque commande de reprise dit d'abord si
elle vise bien une copie restaurée, même quand il n'y a rien à faire.

- **Rien n'est effacé** : c'est la décision du dirigeant (`docs/operations/sec-p0b-options-reprise.md`).
- **Aucune commande ne lève la quarantaine.** SEC-P0-B reste ouvert.
- **Contrôle** : `tests/postgres/sec2-reprise-cible.test.ts`, `tests/postgres/sec2-reprise-migration.test.ts`.

## `www.runax.ca` mène à la racine, sans copie dans le navigateur (28 décembre 2026)

Une adresse demandée avec `www.` mène à la même page sans `www.`, en une seule redirection. La réponse est permanente, mais
n'est pas gardée par le navigateur (`no-store`).

- **Pourquoi** : une redirection permanente gardée par un navigateur survivrait à un retour arrière, et le domaine ne pourrait
  plus servir son ancien contenu à cette personne.
- **L'hôte d'arrivée vient de la configuration**, jamais de la requête.
- **Contrôle** : `tests/unit/proxy.test.ts`.

## En production, la base ou rien (28 décembre 2026)

Sans `RUNAX_STOCKAGE`, un serveur de production démarrait sur un fichier local et `/api/sante` répondait 200. La mise en ligne
suivante pouvait effacer ce fichier, et les comptes avec lui. Il s'arrête maintenant et nomme la variable.

- Contrôlé au démarrage seulement : construire la version ne demande aucune base.
- Hors production, le fichier local reste le choix par défaut.

## Après une migration, l'application ne revient pas en arrière (28 décembre 2026)

Mesuré en répétition locale : à schéma égal, l'ancienne version repart en une seconde. Après une migration, elle refuse la base, et une
copie restaurée reste fermée. Un défaut se corrige donc par une nouvelle version. **Écarté** : écrire des migrations inverses, qui
effaceraient ce que les membres ont écrit entre-temps.

## Un écart d'allure s'explique, se garde et se défait (30 décembre 2026)

Un coach pouvait proposer un écart sans dire pourquoi. Accepté, il ne se défaisait pas ; refusé ou remplacé, il ne laissait aucune
trace. L'athlète pouvait accepter un écart que le coach venait de remplacer, ou celui d'un suivi terminé.

- **La raison est obligatoire**, et se lit avec les allures avant et après de chaque séance à venir.
- **Le retour remet les allures gardées**, sans calcul inverse : 5:00 redevient 5:00. Il va du dernier écart en vigueur au plus
  ancien, et ne touche ni une séance faite, ni une séance passée.
- **Une alerte de suivi ouverte fait attendre une allure plus rapide**, proposée par le coach ou rendue par un retour. Une allure
  plus lente n'attend pas.
- **Le compte du coach supprimé** emporte son nom et ce qu'il a écrit. L'athlète garde ses allures, l'historique et le retour.
- **Écarté** : un seuil au-delà duquel un écart serait trop grand. Aucun n'est approuvé ; la borne de saisie reste 60 s/km.
- **Contrôle** : `tests/partages/ajustements-allure.ts`, `tests/unit/ecarts-allure.test.ts`, `tests/e2e/parcours-athlete.spec.ts`.

## Une allure de référence se choisit (30 décembre 2026)

Les allures d'un plan suivaient la dernière sortie du journal, même facile, même venue de Strava, sans date ni provenance. Une
sortie lente ralentissait tout le plan sans rien dire.

- **Rien ne s'applique seul.** Le journal propose, la personne adopte. Sans référence choisie, un plan n'affiche aucune allure
  calculée : les comptes existants doivent en choisir une.
- **Pendant un suivi, une référence plus rapide attend l'accord du coach**, même reprise dans l'historique. Une alerte ouverte
  bloque l'accord, jamais le refus. Le coach lit la distance, le temps et la date des deux performances, et la page le dit avant.
- **Une sortie effacée ne change aucune allure** : distance, temps et jour sont copiés.
- **Écarté** : les seuils de 3 % et 6 % d'un brouillon. Personne ne les a approuvés.
- **Contrôle** : `tests/partages/references-allure.ts`, `tests/unit/allures-ecrans.test.ts`.

## Une stratégie se garde avec sa course (30 décembre 2026)

Le calcul des allures selon le dénivelé ne gardait rien : la saisie restait dans l'adresse de la page.

- **Une stratégie appartient à une course à venir** de la même distance, cinq scénarios au plus. Supprimer l'objectif les supprime.
- **Le parcours et le temps visé sont gardés, pas les allures** : elles se recalculent, et une correction du calcul s'applique.
- **Après la course, le prévu se lit à côté du réalisé.** Par tronçon si la sortie reliée a un temps par kilomètre et si chaque
  tronçon finit à un kilomètre entier. Sinon le total seul, et la page dit pourquoi. Aucun temps n'est estimé entre deux kilomètres.
- **Les ravitaillements sont les mots de la personne.** RUNAX n'en tire aucun conseil.
- **Écarté** : montrer une stratégie au coach. C'est une décision du fondateur.
- **Contrôle** : `tests/partages/strategies-course.ts`, `tests/unit/strategies-ecrans.test.ts`, `tests/e2e/strategie.spec.ts`.

## Une répétition est une vraie sortie (30 décembre 2026)

Rien ne reliait une course à ce que la personne avait essayé avant elle.

- **Une répétition désigne une sortie du journal**, jamais une séance prévue : une course à pied, faite avant le jour de la course.
- **La page compte les kilomètres à l'allure visée, à 2 % près**, et dit que le relief n'est pas pris en compte. C'est le seuil du
  comparateur. Sans temps par kilomètre ou sans temps visé, elle dit ce qui manque.
- **Les notes sont les mots de la personne.** Aucun jugement, aucun conseil d'aliment ou de quantité. Le formulaire demande de ne rien
  écrire sur la santé.
- **Écarté** : montrer les répétitions au coach (décision du fondateur) ; conclure qu'une personne est « prête ».
- **Contrôle** : `tests/partages/repetitions-course.ts`, `tests/unit/pages-objectifs.test.ts`, `tests/e2e/repetitions.spec.ts`.

## Le parcours d'une course se lit dans l'appareil (30 décembre 2026)

Couper une course en tronçons demandait de connaître son relief et de tout écrire à la main.

- **Le fichier ne quitte pas le navigateur.** Un parcours dit souvent où une personne habite ou s'entraîne : aucune position n'est envoyée.
- **Le site propose, la personne corrige** : distance, tronçons et montées restent des champs ordinaires.
- **Sans altitudes, rien n'est rempli.** Écarté : les demander à un service extérieur, qui recevrait le parcours.
- **Limites choisies par le site**, à faire relire : 2 % entre la distance écrite et celle du fichier, neuf dixièmes des altitudes, un dixième
  de la variation laissée de côté.
- **Seul le dernier fichier choisi compte.** Deux fichiers choisis coup sur coup : le premier, lu en dernier, remplaçait le second (relevé
  par Dot). L'import d'une sortie avait la même faute, et la mauvaise sortie pouvait partir au journal.
- **Contrôle** : `tests/unit/parcours-course.test.ts`, `tests/e2e/strategie.spec.ts`, `tests/e2e/fichiers-successifs.spec.ts`.

## Un coach voit tous ses athlètes, sans classement (30 décembre 2026)

Un coach devait ouvrir chaque journal pour savoir qui avait couru.

- **Des totaux seulement**, sous les mêmes règles que chaque journal lu à part. Une semaine lue en partie le dit.
- **Les alertes à examiner d'abord, puis l'ordre alphabétique.** Écarté : un rang, une note, une couleur de risque ; aucun n'est validé.
- **Une pastille verte accompagnait « Données insuffisantes »** : elle est devenue neutre.
- **Le choix de chaque athlète compte jusqu'à la réponse.** La page ne surveillait que la personne ouverte : le partage retiré par une autre
  pendant sa préparation s'affichait encore une fois (relevé par Dot). Un seul changement fait maintenant tout relire.
- **Contrôle** : `tests/partages/ensemble-coach.ts`, `tests/partages/sec-p1c-coach-revocation.ts`, `tests/unit/ensemble-coach.test.ts`,
  `tests/e2e/coaching.spec.ts`.

## Le coach compare deux périodes sans rien garder (30 décembre 2026)

Un coach ne voyait deux périodes que si l'athlète lui montrait un rapport.

- **Des sommes seulement**, tirées de ce que son accès au journal couvre. Une période lue en partie le dit et n'a pas d'écart.
- **Rien n'est gardé.** Écarté : un rapport composé et conservé par le coach. Il survivrait à la fin du suivi et au retrait de l'accord ; un
  rapport reste à l'athlète, qui le montre et le reprend.
- **Contrôle** : `tests/partages/periodes-coach.ts`, `tests/unit/periodes-coach.test.ts`, `tests/e2e/parcours-laboratoire.spec.ts`.

## Une lecture qui change porte un autre numéro (28 décembre 2026)

La version d'un moteur monte dès que, pour les mêmes entrées, un nombre, un état, un code ou une confiance rendus changent. Un champ
ajouté ou une phrase corrigée ne la fait pas monter. Un test lie chaque lecture à sa version publiée.

## Une autorisation ne vaut que pour ce qui arrive après elle (28 décembre 2026)

Reconnecter un service n'ouvre pas les messages reçus sous l'autorisation d'avant : ils sont laissés de côté, au moment de les traiter
ou de les relancer. En service, retirer l'accès les vide déjà ; la règle sert surtout à une copie restaurée.

## Un rapport se partage un par un, et ses chiffres ne bougent plus (30 décembre 2026)

Un rapport du laboratoire garde les nombres du jour où il est fait. L'athlète le montre à son coach par un geste, pour le suivi en cours
seulement. Tout ce qui ferme un accès le ferme, une restauration comprise, et rien ne le rouvre sans un nouveau geste. La note et la fréquence
cardiaque n'y sont jamais. **Écarté** : un partage de tous les rapports d'un coup, un rapport recalculé à chaque lecture, un lien public.

## Une panne ne fait ni perdre une saisie ni mentir une réponse (30 décembre 2026)

Quand le stockage ne répond plus, un formulaire garde ce qui était écrit et dit seulement ce qu'il sait.

- **« Rien n'a changé » se lit avant l'enregistrement, et là seulement.** Une fois l'enregistrement lancé, la réponse dit qu'elle ne peut
  pas le confirmer et où vérifier avant de recommencer. Rien n'est renvoyé tout seul : le geste pourrait se faire deux fois.
- **Ne reviennent jamais** : un mot de passe, un code, un jeton. La confirmation d'un plan modifié se donne de nouveau.
- **Dans le doute, le côté le plus sûr** : un accord retiré est dit encore en vigueur, un accès retiré encore ouvert.
- **La déconnexion se fait toujours sur l'appareil.** Si la session n'a pas pu être fermée côté service, la page de connexion le dit.
- **Une quarantaine, un défaut du code et un refus d'accès gardent leur propre réponse** : ce ne sont pas des pannes.
- **Une panne rattrapée laisse une ligne au journal du service** : la nature de l'erreur, et rien de la personne.
- **La réponse à un envoi vient à l'écran.** Elle s'écrit en tête du formulaire, souvent loin au-dessus du bouton pressé : sans cela, une
  inscription refusée ne montrait rien, même sur ordinateur.
- **Contrôle** : `tests/unit/ux-panne-toutes-actions.test.ts` coupe le stockage à chaque appel de chaque action serveur ; une action neuve
  sans scénario (`tests/partages/ux-panne-scenarios.ts`) le fait échouer. `tests/unit/ux-panne-champs.test.ts` vérifie que chaque champ
  reprend la saisie rendue. `tests/e2e/ux-panne-formulaires-reels.spec.ts` coupe vraiment le stockage : inscription, accord retiré, message au
  coach, déconnexion et connexion.

## Deux sorties se comparent, ou la page dit pourquoi non (30 décembre 2026)

Le comparateur ne donne aucun écart tant qu'une différence connue ou une information manquante peut l'expliquer (`docs/performance-lab.md`). Sous
2 % d'allure, il ne parle ni de progrès ni de recul. **Écarté** : conclure « avec réserve » malgré un terrain ou une météo inconnus, corriger
l'allure selon la pente ou la chaleur, se servir de la fréquence cardiaque, que l'accord de santé ne prévoit pas ici.

## La base jetable de la CI n'attend plus le disque (30 décembre 2026)

La tâche PostgreSQL de GitHub était coupée à 25 minutes avant la fin de ses parcours. Son conteneur est jeté après chaque contrôle : pendant les
tests, il n'attend plus que le disque confirme chaque écriture. La tâche finit en 20 minutes, avec les mêmes tests et les mêmes parcours. Le
réglage ne s'applique que dans GitHub Actions et sur `localhost`, jamais sur un poste ni sur une vraie base (`tests/unit/disque-de-la-ci.test.ts`).
**Écarté** : allonger la limite, retirer des parcours, changer le workflow sans l'accord du dirigeant.

## Le serveur garde ses connexions plus longtemps que le répartiteur (30 décembre 2026)

`next start` ferme une connexion inactive après 5 secondes. Un répartiteur garde les siennes plus longtemps (90 secondes pour Traefik, 60 pour
celui d'Amazon, par défaut) : il peut envoyer une demande sur une connexion que le serveur vient de fermer, et la personne reçoit une erreur
passagère. Un parcours de GitHub l'a montré. Le serveur les garde maintenant 100 secondes, partout où l'application démarre. **Écarté** : rejouer
la demande dans les essais, ce qui aurait caché le défaut. Un répartiteur réglé au-delà de 100 secondes demanderait de relever cette durée.

## La vérification des accès est la dernière lecture de la page (30 décembre 2026)

La liste du coach vérifiait les accès de tous ses athlètes, puis relisait la liste : un partage retiré entre les deux restait dans la réponse. La
vérification vient maintenant en dernier. L'essai n'a pas deviné l'instant fautif : un serveur d'essai arrête la requête avant chacune de ses
lectures, l'une après l'autre, et le retrait s'y place. **Écarté** : deux ou trois instants choisis à la main, qui avaient laissé passer ce défaut.

## Un téléchargement empêché par une panne se lit, lui aussi (30 décembre 2026)

Les quatre téléchargements de l'espace membre répondaient par une erreur brute quand le stockage tombait. Ils ouvrent maintenant une page courte,
dans la langue de la demande : aucun fichier préparé, rien de changé, réessayer dans quelques minutes. Elle ne porte rien de la personne et
part avec le code 503, pour qu'aucun outil ne la prenne pour le fichier. **Écarté** : un fichier vide ou à moitié fait, une page mise en cache.
