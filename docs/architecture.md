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

Titres, paragraphes et listes n'ont pas de marge à eux (`app/styles/base.css`) : le conteneur de la page donne le rythme
vertical. Ce sont `.sections-contenu` et `.prose` pour les pages de contenu, `.outil` pour les outils et `.pile`
(`app/styles/espace.css`) pour les écrans de compte, de Mon espace, de la communauté et de l'équipe. Un test unitaire
exige `.pile` sur chacun de ces écrans, et les parcours navigateur refusent deux blocs collés, avec la même fonction que
l'accessibilité (`tests/e2e/controles.ts`).

La page ne défile pas de côté : ce qui dépasserait de l'écran serait coupé. Le libellé d'un bouton ou d'une étiquette
passe donc à la ligne quand la place manque (`app/styles/components.css`), et la même fonction refuse tout texte, champ
ou bouton coupé, jusqu'à 320 px de large.

Le bandeau de témoins est envoyé masqué, au début de la page. Un script posé juste après lui
(`components/layout/ScriptTemoins.tsx`) le montre à la première visite et répond à ses boutons, sans attendre
l'application, qui prend ensuite le relais.

## Langues

Le français est servi sans préfixe ; l'anglais, sous `/en/…`, seulement si `RUNAX_LANGUES` le contient (éteint par
défaut, `lib/config.ts`). `proxy.ts` réécrit `/en/x` vers la route `x` d'une page traduite (`lib/i18n/pages.ts`) et pose
toujours l'en-tête `x-runax-langue` d'après l'adresse : une valeur envoyée par le navigateur est écrasée. Une page non
traduite n'est pas réécrite et répond 404 en anglais. Le serveur lit la langue avec `langueDeLaRequete()`
(`lib/i18n/serveur.ts`), le navigateur avec `useLangue()` (`components/i18n/Langue.tsx`, contexte posé par la mise en
page). Les liens internes passent par `Lien`, qui suit la langue de la page ; un lien qui change de langue recharge la
page entière. Les redirections des pages et des actions passent par `adresseDansLaLangue()`. Pages traduites :
l'accueil, les huit pages des comptes, les quatre pages légales, le plan du site, les questions fréquentes, le contact,
l'abonnement, la rubrique S'entraîner, la page des outils, trois outils (chronomètre, minuteur d'intervalles,
calculateur d'allure), la rubrique Apprendre, ses six cours, la page Méthodes du monde, la vidéothèque, la rubrique
Santé et ses quatre fiches, la page de la communauté, la page d'une sortie partagée, le profil d'un membre, les clubs, les
challenges et les événements, la sortie de Montréal, l'import d'une sortie, le générateur de plan et tout Mon espace
(menu, tableau de bord, notifications, journal, nouvelle sortie, page d'une sortie et sa modification, performance, poste de pilotage,
académie, profil de coureur, profil, connexions, sécurité du compte, confidentialité et données, plans enregistrés avec
leur calendrier et leur modification, coaching, messages, modération, espace coach ; une entrée de la liste peut avoir un
segment variable, « /mon-espace/sorties/[id] », qui vaut pour un seul segment non vide). Leurs textes, ceux des
formulaires et les messages renvoyés par les actions sont dans `messages/*.json` et `lib/i18n/textes/` ; un lien placé
dans une phrase s'écrit entre balises, rendues par `texteRiche` (`components/i18n/riche.tsx`) ; un nombre placé dans une
phrase s'écrit avec une marque `{nom}`, remplacée par `remplir` (`lib/i18n/remplir.ts`) ; un texte qui dépend d'un
nombre a deux formes, choisies par `accorder` selon la règle de la langue (« 0 commentaire », « 0 comments »). Une
erreur du serveur créée par `ErreurMetier.traduite()` garde son texte français pour les journaux et s'affiche dans la
langue de la page avec `dans(langue)`. Les liens d'un courriel suivent la langue du compte si elle est servie. En
anglais, les pages légales, les questions fréquentes, le contact, la rubrique S'entraîner, la page des outils, la
rubrique Apprendre, les cours, la page Méthodes du monde, la rubrique Santé, ses fiches et la sortie de Montréal sont
des pages de contenu (`lib/contenu/legal-en.ts`, `lib/contenu/runax-en.ts`, `lib/contenu/entrainement-en.ts`,
`lib/contenu/apprendre-en.ts`, `lib/contenu/sante-en.ts`) : la route des contenus les trouve avec
`trouverContenu(adresse, langue)`, sans repli sur la page française. Chaque page de la carte du site a un titre anglais
(`titleEn`, `titreDeLaPage` dans `lib/navigation.ts`), affiché par le plan du site et la recherche de l'assistant sur une page
anglaise. Montants et taux : `formaterMontant` et `formaterTaux` (`lib/domain/taxes.ts`), dans la langue de la page ; de
même pour les centièmes du chronomètre (`formaterChrono`), les vitesses (`formaterVitesse`), les distances
(`libelleDistance`) et les messages du minuteur (`validerIntervalles`). La vidéothèque prend son catalogue dans la
langue de la page (`videosDansLaLangue`, `lib/contenu/videos.ts`, sans repli sur le français) et nomme ses thèmes avec
`nomTheme` (`lib/domain/videotheque.ts`). La carte d'une sortie écrit sa date, sa distance et son type dans la langue de
la page (`formaterDateLongue`, `formaterKm`, `libelleType`). L'import d'une sortie écrit ses chiffres, son bilan des
points masqués et ses dates dans la langue de la page (`components/outils/libelles-import.ts`) ; la validation d'une
sortie (`validerSortie`) répond dans la langue de la page qui envoie le formulaire, en français par défaut. Le
générateur de plan nomme objectifs, jours et séances dans la langue de la page (`libelleObjectif`, `nomJour`,
`genererPlan`, `lib/domain/plan.ts`) ; un plan enregistré est gardé en français, et « Mes plans » le montre dans la
langue de la page : régénéré en anglais si le générateur redonne exactement le plan gardé, sinon tel quel, marqué comme
français, avec une note (`planDansLaLangue`, `lib/domain/plans-enregistres.ts`). Choix et limites : `docs/decisions.md`,
« Interface en anglais », « Comptes en anglais », « Pages légales en anglais », « Rubrique RUNAX en anglais », « Outils
en anglais », « Cours en anglais », « Santé en anglais », « Communauté en anglais », « Import en anglais », « Générateur
de plan en anglais », « Mon espace en anglais, première partie », « Mon espace en anglais, deuxième partie », « Mon
espace en anglais, troisième partie », « Mon espace en anglais, quatrième partie », « Mon espace en anglais, cinquième
partie » et « Échanges entre membres en anglais ». Les textes des accords existent dans les deux langues sous une même
version ; chaque accord garde la langue du texte lu (`lib/domain/consentements.ts`, migration 0018).

## Sécurité

- `proxy.ts` : nonce unique par requête, CSP stricte (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`).
- `next.config.ts` : HSTS, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, sans `X-Powered-By`.
- Les clés restent côté serveur. Aucune clé n'est dans le dépôt.
- Mots de passe : scrypt (N=16384, r=8, p=1) avec sel aléatoire. Une connexion à un courriel inconnu effectue le même calcul,
  pour ne pas révéler si un compte existe.
- Sessions : jeton aléatoire de 32 octets dans le témoin `runax-session` (httpOnly, `secure` en production, `sameSite=lax`,
  30 jours). Le serveur ne garde que l'empreinte SHA-256 du jeton.
- Limitation des tentatives (`lib/serveur/limitation.ts`) : fenêtres glissantes d'une heure au plus, par adresse
  (dernier saut de `X-Forwarded-For`) et, pour la connexion et les demandes de lien, par courriel ou par compte. Seule
  l'empreinte SHA-256 de la clé est gardée, avec l'heure de chaque tentative acceptée ; une tentative refusée n'est pas
  comptée et ne prolonge donc pas le blocage. Avec PostgreSQL, le compte est partagé par toutes les instances : table
  non journalisée `limitation_tentatives` (migration 0008), verrou consultatif par clé, si bien qu'une rafale
  simultanée sur plusieurs instances ne dépasse jamais la limite. Il tient au redémarrage d'une instance (PostgreSQL ne
  le vide qu'après son propre arrêt brutal), n'entre dans aucune sauvegarde, et la tâche planifiée efface chaque
  minute les tentatives de plus d'une heure. Avec le fichier JSON, il reste dans la mémoire du processus et repart de
  zéro au redémarrage. Les limites par compte des courriels (trois liens par heure) sont comptées dans la file des
  courriels : elles tiennent après un redémarrage et entre instances.
- Chaque action serveur (`lib/actions/*`) vérifie l'identité et les droits elle-même : une action peut être appelée
  directement, en dehors du formulaire.

## Comptes, journal et communauté

- **Stockage** : un fichier JSON, dans `RUNAX_DATA_DIR` (`lib/serveur/stockage.ts`). Écriture atomique (fichier temporaire
  puis renommage), permissions restrictives, transactions sérialisées dans le processus par une file unique, même
  quand Next.js compile le module en plusieurs exemplaires (tâches planifiées d'un côté, pages et actions de l'autre).
  Une transaction qui ne change rien ne réécrit pas le fichier. Un fichier illisible n'est jamais écrasé : l'erreur est
  signalée.
- **Dépôts** (`lib/serveur/depots/`) : les règles métier ne lisent plus le fichier directement. Elles passent par une
  interface de dépôts, un par ensemble de données (comptes, sessions, sorties, blocages, signalements, journal d'équipe,
  plans, coachs, affectations, programmes, jetons des liens, file des courriels, accords, décisions de modération, avis
  d'incident, profils de coureur, abonnements et événements de paiement, bilans de récupération, messages avec un coach,
  synthèses, alertes, rappels, et un seul dépôt pour les clubs, les challenges et les événements), dans une lecture (`lire`) ou une transaction (`transaction`). Les règles sont
  écrites une seule fois. Deux adaptateurs : le fichier JSON (`depots/json.ts`, par défaut), qui applique les mêmes refus
  d'unicité que les contraintes de la base, et PostgreSQL (`depots/postgres.ts`), choisi par `RUNAX_STOCKAGE=postgres`
  (`depots/configuration.ts`). Avec PostgreSQL, une écriture est une transaction READ COMMITTED avec verrous de ligne
  (`SELECT … FOR UPDATE`) là où une règle relit avant d'écrire, rejouée au plus trois fois sur interblocage ; une lecture
  est une transaction REPEATABLE READ en lecture seule. Les deux adaptateurs passent les mêmes suites de tests
  (`tests/partages/` : contrat des dépôts, coaching, plans enregistrés, protection des données, écritures simultanées), et les parcours navigateur
  tournent sur les deux. Les écritures simultanées (limite de plans, une affectation ouverte par athlète, comptes en
  double, versions de programme, signalements en double) sont réellement parallèles sur PostgreSQL : retirer un verrou
  de ligne fait échouer ces tests.
- **Démarrage** (`lib/serveur/demarrage.ts`, `instrumentation.ts`) : un stockage inconnu ou incomplet arrête le serveur ;
  avec PostgreSQL, une base qui ne répond pas ou dont le schéma n'est pas à la version du code (`VERSION_SCHEMA`) aussi,
  avant la première requête. La chaîne de connexion n'est jamais affichée.
- **Schéma PostgreSQL** (`db/migrations/`) : une table par ensemble du fichier, identifiants en texte, colonne `ordre`
  pour garder l'ordre d'insertion, suppression en cascade des données d'un compte (la trace d'équipe reste). Les
  unicités sont des contraintes : courriel, pseudo normalisé, une affectation ouverte par athlète, un signalement ouvert
  par personne et par contenu, un accord actif par personne et par type (`consentements`, migration 0003), une décision
  de modération en vigueur par sortie ou par commentaire (`decisions_moderation`, migration 0004 ; un profil peut en
  porter plusieurs depuis la migration 0007). La migration 0019 étend les signalements et les décisions aux clubs, aux
  challenges et aux événements ; la 0020 efface les bilans et les alertes de santé gardés sans accord ; la 0021 ajoute
  les challenges collectifs et les champs d'une sortie dont ils ont besoin (heure, fuseau, activité, terrain, source) ; la
  0022 ajoute les services connectés, leurs messages et les activités écartées ; la 0023 donne aux clubs une adresse, un
  accès, des invitations, des publications, des sorties à heure dite et des notifications ; la 0024 ajoute les partenaires,
  leurs lots et leurs codes, les tirages et les demandes reçues ; la 0025 étend les notifications aux challenges. Les bornes
  de conformité aussi : pays, âge minimal de 13 à 16 ans, fréquence cardiaque de 25 à 250 bpm, retrait après l'accord. `scripts/db-migrer.mjs` applique chaque migration une seule fois, dans une transaction,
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
  état (fonctions serverless) ni à plusieurs instances ; PostgreSQL, si : plus aucun état utile ne reste dans la mémoire
  d'un processus (données, sessions, file des courriels, compte des tentatives). La cible décidée (D4) est un PostgreSQL géré, hébergé à Montréal ;
  le fournisseur sera choisi après l'évaluation des facteurs relatifs à la vie privée (EFVP). Aucune base hébergée n'existe
  et aucune donnée réelle n'a été migrée.
- **Droits de lecture** (`lib/serveur/vue.ts`, `lib/domain/communaute.ts`) : une sortie privée n'est visible que de son
  auteur. Une sortie partagée est visible des membres connectés, sauf blocage. L'équipe ne voit une sortie privée que si elle
  fait l'objet d'un signalement ouvert.
- **Signalement et blocage** (`lib/actions/communaute.ts`, `components/communaute/`) : un signalement part sous la
  raison choisie par la personne, jamais sous une raison par défaut. Bloquer un membre ferme aux deux personnes le
  profil et les sorties de l'autre, puis ramène au fil, qui le confirme (`/communaute?avis=membre-bloque`) et mène à la
  liste des membres bloqués de Mon profil.
- **Clubs, challenges et événements** (`lib/domain/social.ts`, `lib/serveur/social.ts`, `lib/actions/social.ts`,
  `components/social/`) : une seule règle dit qui voit quoi (`estOuvert`), et la page, la liste, l'inscription et le
  signalement la suivent tous. Un classement ne lit que des distances partagées (`distancesPartagees`), jamais un
  journal. Un club se verrouille avant ses challenges, avant ses sorties et avant un compte, toujours dans cet ordre. Quand
  la personne responsable part, il passe au membre du plus haut rôle, puis au plus ancien ; sans autre membre, il est supprimé.
- **Vie des clubs** (`lib/domain/clubs.ts`, `lib/domain/avis.ts`, `lib/serveur/clubs.ts`, `lib/serveur/sorties-club.ts`,
  `lib/serveur/avis.ts`, `components/clubs/`) : la page se compose selon ce que la personne peut lire, jamais selon ce que
  l'écran cache ; le lieu, l'heure et les noms ne quittent pas le serveur pour une personne qui n'est pas membre. Une
  notification s'écrit dans la transaction du geste qui la motive et ne garde aucun texte. Les rappels partent de la tâche
  planifiée. Référence : `docs/clubs.md`.
- **Challenges collectifs** (`lib/domain/campagnes.ts`, `lib/domain/contributions.ts`, `lib/serveur/campagnes.ts`,
  `lib/serveur/contributions.ts`, `components/campagnes/`) : chaque sortie ajoutée, corrigée, masquée ou supprimée rejuge
  les sorties de sa personne et recalcule le total dans la même transaction. Les pages ne lisent que des sommes, publiées
  à partir de cinq participants. Leurs tables ont une description unique (`lib/serveur/depots/decrites.ts`). Référence :
  `docs/challenges.md`. Une API de lecture (`app/api/challenges/`, `lib/serveur/api-challenges.ts`) dit la même chose que
  les pages publiques, et sa participation à la personne connectée : `docs/api.md`.
- **Partenaires et tirages** (`lib/domain/partenaires.ts`, `lib/domain/concours.ts`, `lib/serveur/partenaires.ts`,
  `lib/serveur/concours.ts`, `lib/serveur/tirage.ts`, `components/partenaires/`) : une marque ne s'affiche qu'avec un accord
  signé et un partenariat approuvé, et son espace ne lit que des sommes, à partir de cinq personnes. Un code ne quitte le
  serveur qu'après le geste de la personne. L'ordre d'un tirage vient d'une clé gardée : il se refait et se compare. Un
  concours réel est refusé par le serveur tant qu'il manque un réglage, une validation, un lot confirmé ou un accord.
  Référence : `docs/partenaires.md`.
- **Récap de course** (`lib/domain/recap.ts`, `lib/serveur/recap.ts`, `components/recap/`, `app/mon-espace/recap/`) : un
  mois ou une année, relus dans le journal à chaque ouverture ; aucune table, aucune copie. Les pages se suivent par des
  liens, sans script. L'image se dessine dans le navigateur, et le serveur ne la reçoit jamais. Référence : `docs/recap.md`.
- **Services connectés** (`lib/domain/connecteurs.ts`, `lib/serveur/connexions.ts`, `lib/serveur/receptions.ts`,
  `app/api/integrations/[fournisseur]/webhook/`) : un message signé est gardé une fois, puis appliqué dans une transaction
  sous le verrou du compte ; un échec se reprend après 1, 5, 15 et 60 minutes, puis attend l'équipe
  (`/administration/receptions`). L'instant du changement chez le service décide, jamais l'ordre d'arrivée ; ce que la
  personne a corrigé ou supprimé l'emporte. Un seul connecteur, d'essai, fermé en production : `docs/connecteurs.md`.
- **Suivi, alertes et messages** (`lib/serveur/suivi.ts`, `lib/serveur/pilotage.ts`, `lib/serveur/recuperation.ts`) : un
  bilan et une alerte de santé demandent l'accord « recuperation » à la version actuelle de son texte, vérifié dans la
  transaction qui écrit. Le coach ne lit que la durée du sommeil (`bilansPourCoach`). Un fil n'existe qu'une fois le
  suivi accepté ; l'équipe l'ouvre et y écrit par des fonctions à part (`filPourEquipe`, `envoyerMessageEquipe`), qui
  inscrivent chaque accès au journal d'audit. Un message automatique garde le code de son alerte et se lit dans la langue
  de la page (`lib/domain/messages-coach.ts`).
- **Export et suppression** : export JSON (plans enregistrés, bilans, messages avec un coach, clubs, challenges,
  événements et liste des courriels de service inclus), sans mot de passe, empreinte de session ni jeton. La suppression
  retire le compte, ses sessions, ses sorties avec leurs commentaires et bravos, ses blocages, ses plans enregistrés, ses
  bilans, ses alertes, ses messages avec un coach, ses signalements, ses jetons et ses messages en file ; les
  signalements visant son contenu sont conservés sans ce contenu. La suppression laisse une entrée « compte supprimé » dans le journal d'audit, sans courriel ni pseudo.
- **Modération motivée** (`lib/serveur/moderation.ts`, `lib/serveur/communaute.ts`) : masquer exige une règle et une
  explication, gardées dans une décision ; l'auteur la lit et la conteste dans `/mon-espace/moderation`, l'équipe répond
  dans `/administration/contestations`, la personne qui a signalé suit son signalement sur la même page de Mon espace.
  La page de Mon espace décrit la décision dans sa langue ; l'explication et la réponse de l'équipe y sont montrées
  telles qu'écrites. La carte de l'équipe porte donc la langue des courriels de la personne visée (`langueAuteur`) et
  demande d'écrire en anglais si c'est la sienne. Voir `docs/conformite.md`.
- **Mesures sur un profil signalé** (`modererProfil` dans `lib/serveur/communaute.ts`, `pseudoNeutreLibre` et
  `rendreProfil` dans `lib/serveur/moderation.ts`, migration 0007) : la décision vise le profil (cible « membre »,
  `cible_id = auteur_id`, sans sortie) et prend au moins une mesure : pseudo remplacé par un pseudo neutre
  (`pseudoNeutre`, `lib/domain/moderation.ts`), présentation retirée. Elle garde le pseudo retiré tant qu'elle est en
  vigueur (`DepotDecisions.pseudosRetires`, vérifié par `creerCompte` et `modifierProfil`) et la présentation retirée
  jusqu'à la réponse à la contestation, ou 183 jours sans contestation
  (`DepotDecisions.effacerPresentationsNonContesteesAvant`, purge planifiée). Une contestation acceptée rend ce que la
  personne n'a pas remplacé entre-temps. Choix : `docs/decisions.md`.
- **Journal d'audit** (`lib/serveur/audit.ts`) : trace des décisions de modération, des fils et des sorties ouverts par l'équipe, et des suppressions de compte. Chaque entrée est écrite dans la même transaction que l'action, et ne contient aucun texte saisi. La page `/administration/journal` le présente à l'équipe. Il est purgé après deux ans (C3).
- **Suppression du compte** (`lib/serveur/comptes.ts`) : `retirerCompte` enchaîne le retrait de toutes les données du compte ; `supprimerCompte` l'appelle avec l'entrée du journal dans la même transaction, puis écrit une ligne `runax:suppression-compte` dans le journal du serveur (`lib/serveur/journal-suppressions.ts`, identifiants et date seulement). Cette ligne et le journal de l'ancienne base permettent de réappliquer les suppressions après une restauration (`lib/serveur/sauvegarde/suppressions.ts`, `npm run sauvegarde:suppressions`).
- **Santé du serveur** (`lib/serveur/sante.ts`, `app/api/sante/route.ts`) : `/api/sante` fait une lecture minimale du stockage et répond « ok » (200) ou « indisponible » (503), avec le SHA servi dans `commit`, sans autre donnée. Délai de 3 s, résultat gardé 5 s par stockage ; la cause va dans le journal du serveur, réduite au nom et au code de l'erreur. La base et son schéma restent vérifiés au démarrage (`lib/serveur/demarrage.ts`).
- **Nouvel accord à la politique** (`lib/domain/comptes.ts`, `lib/serveur/vue.ts`, `app/compte/politique/page.tsx`) : quand `POLITIQUE_VERSION` change, un compte qui avait accepté une autre version reste connecté mais `usagerCourant()` ne le reconnaît plus ; `exigerUsager` le renvoie vers `/compte/politique` (règle pure `renvoiPagePrivee`). Seuls `usagerConnecte()` et `exigerUsager(…, { memeSansAccord: true })` le laissent passer : export, page Confidentialité et données (retrait d'un accord, suppression du compte), page du nouvel accord. L'accord remplace `politiqueVersion` et `consentementLe` (`DepotUsagers.accepterPolitique`).
- **Outils de l'équipe** (`lib/serveur/equipe.ts`, `lib/actions/administration.ts`, `app/administration/comptes/page.tsx`) : recherche exacte d'un compte par pseudo ou adresse (l'adresse n'est jamais renvoyée) et suppression à la place de la personne, par `retirerCompte`, avec l'entrée « Compte supprimé » au nom de l'équipe et la ligne `runax:suppression-compte`. Le compte connecté et les comptes de `RUNAX_ADMIN_EMAILS` sont refusés. `scripts/sessions.ts` (`npm run sessions:revoquer -- --toutes`) ferme toutes les sessions par `DepotSessions.supprimerToutes`.
- **Avis d'incident de confidentialité** (`lib/domain/avis-incident.ts`, `lib/serveur/avis-incident.ts`, `lib/actions/avis-incident.ts`, `app/administration/avis/`, migration 0006) : l'équipe écrit le texte une fois, en français et en anglais, en six rubriques, et choisit tous les comptes ou une liste de pseudos ou d'adresses exactes ; une ligne sans compte bloque la préparation. La page de l'avis montre le courriel tel qu'il partira (`composerCourriel`) ; l'envoi exige la case du registre et le mot `ENVOYER`. Il met un message `avis-incident` par compte dans la file (`DepotCourriels.mettreEnFileAvis`, une seule requête), inscrit « Avis d'incident envoyé » au journal d'audit et vide la liste des comptes choisis. Le texte n'est pas copié dans les messages : la file le relit dans l'avis au moment de l'envoi, dans la langue du compte, et annule un message dont l'avis n'est plus « envoyé ». Une version préparée s'envoie dans les 7 jours ; un avis envoyé est gardé 60 jours, puis retiré avec ses messages (clé étrangère `ON DELETE CASCADE`).
- **Plans enregistrés** (`lib/serveur/plans-enregistres.ts`) : une liste par compte, au plus 10. Le serveur régénère chaque plan à partir de paramètres vérifiés ; le navigateur ne fournit jamais les séances. Une personne ne voit et ne supprime que ses plans (`/mon-espace/plans`). Elle peut modifier les paramètres d'un plan (le contenu est régénéré, l'identifiant et la date de création sont gardés), en copier un (la copie compte dans la limite) et le placer dans un calendrier (`/mon-espace/plans/[id]/calendrier`) : le calendrier ne stocke aucune date et n'envoie aucun rappel.
- **Écarts d'allure** (même fichier, table `ajustements_allure`, migration 0041) : un coach propose un écart sur un plan partagé, avec sa raison. L'athlète lit les allures avant et après de chaque séance à venir, puis accepte ou refuse. Chaque proposition garde ce qu'elle est devenue. L'athlète revient aux allures d'avant, du dernier écart en vigueur au plus ancien. Chaque geste renvoie ce que la page montrait (`repereDuPlan`) : si le plan ou la proposition a changé, il est refusé.
- **Allure de référence** (`lib/domain/references-allure.ts`, `lib/serveur/references-allure.ts`, table `references_allure`,
  migration 0041) : les allures d'un plan se calculent depuis une performance que la personne a choisie. La page montre sa date et sa
  provenance. Le journal propose, il ne remplace rien. Pendant un suivi, une référence plus rapide attend l'accord du coach. Chaque
  choix passé reste et peut être repris. Distance, temps et jour sont copiés : effacer la sortie ne change aucune allure. Les sorties
  Strava n'y entrent pas.
- **Stratégies de course gardées** (`lib/performance-lab/strategies-gardees.ts`, `lib/serveur/strategies-course.ts`, table
  `strategies_course`, migration 0041) : le parcours, la montée et le temps visé d'un calcul, gardés avec une course à venir de la même
  distance. Les allures se recalculent à l'affichage. Après la course, `prevuEtRealise` met le temps prévu à côté du temps réalisé, par
  tronçon si la sortie reliée donne chaque kilomètre, sinon au total, avec la raison. Le coach ne les lit pas.
- **Répétitions d'une course** (`lib/performance-lab/repetitions.ts`, `lib/serveur/repetitions-course.ts`, table `repetitions_course`,
  migration 0042) : une sortie à pied du journal, faite avant la course, et ce que la personne y a essayé. Le nombre de kilomètres à
  l'allure visée se calcule à l'affichage, depuis les temps par kilomètre de la sortie. Une sortie Strava n'y entre pas. La répétition
  s'efface seule, avec la sortie ou avec l'objectif. Le coach ne la lit pas. La page de l'objectif réunit le résultat, les stratégies et les
  répétitions de la course ; la page d'une stratégie rappelle ce qui a été pris en répétition.
- **Rôle coach et suivi** (`lib/serveur/coaching.ts`, `lib/actions/coaching.ts`) : l'équipe accorde le rôle et propose une affectation ; l'athlète accepte ou refuse ; le coach rédige, puis publie. Les règles sont vérifiées côté serveur à chaque action, à partir de la session. Les décisions de l'équipe sont inscrites dans le journal d'audit. Les avis affichés après une décision viennent d'une liste fixe (`lib/domain/coaching.ts`), jamais d'un texte présent dans l'adresse. Ces avis et les refus que l'athlète ou le coach peuvent recevoir suivent la langue de la page, comme l'avertissement qu'il faut accepter ; un programme est montré tel que le coach l'a écrit, et l'administration reste en français.
- **Versions des programmes** (verrou optimiste) : une modification ou un changement de statut transmet la version lue avec la page (date de modification du programme). Si le programme a changé entre-temps, dans un autre onglet ou sur un autre appareil, l'écriture est refusée au lieu d'écraser la version la plus récente, et le texte saisi reste affiché. Le coach publie donc ce qu'il a vu. Chaque écriture change la version, même deux écritures dans la même milliseconde.
- **Données structurées** (`lib/donnees-structurees.ts`, `components/seo/DonneesStructurees.tsx`) : organisation et site sur l'accueil, fiche de cours sur chaque cours. Aucune note, aucun avis, aucune offre, aucun logo : le dépôt ne contient qu'une version SVG du logo. Le script porte le nonce du CSP.
- **Données de test** : `.donnees-e2e/`, vidé avant chaque série Playwright.

## Courriels (couche d'envoi)

Construite pour A1 (1re partie), selon les décisions D3 et D16 du 12 décembre 2026. La 2e partie d'A1 l'utilise (section
suivante). **Aucun message réel ne part** : aucun fournisseur n'est configuré (Amazon SES relève de D3-b et D16-b, non
autorisés) ; hors production, le mode console n'envoie rien et le mode smtp n'atteint que la liste blanche.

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

## Comptes autonomes : file d'envoi, mot de passe, adresse (A1, 2e partie)

- **File d'envoi** (`lib/serveur/file-courriels.ts`, table `courriels`) : une règle qui doit prévenir quelqu'un écrit un
  message en file dans la même transaction que la modification qui le motive. La file ne garde ni texte ni jeton :
  seulement le modèle, le compte, les dates, le statut, le nombre d'essais et un code d'erreur court. L'adresse, la
  langue et le pseudo sont relus dans le compte au moment de l'envoi. Seuls les deux avis d'un changement d'adresse
  gardent leur destinataire, une adresse que le compte n'a plus, et l'effacent dès leur envoi.
- **Trois temps par message**, pour ne jamais envoyer depuis une transaction (PostgreSQL peut en rejouer une) :
  réservation sous verrou (`FOR UPDATE SKIP LOCKED` : deux instances ne prennent jamais le même message), envoi hors
  transaction, puis bilan. Nouvel essai après 1, 5, 15 puis 60 minutes ; abandon au 5e échec, ou aussitôt pour un refus
  de nos propres contrôles. Un message resté « en-cours » plus de 10 minutes (processus arrêté pendant l'envoi) est
  repris : un courriel peut, rarement, partir deux fois ; aucun ne se perd en silence. Un message trop ancien n'est plus
  envoyé (lien de mot de passe : 1 heure ; confirmation : 7 jours ; lien vers une nouvelle adresse et notification :
  1 jour ; avis de changement ou de rétablissement d'adresse : 7 jours ; avis de modération : 30 jours).
- **Jetons** (`table jetons`) : créés à l'envoi seulement, 32 octets aléatoires ; la base ne garde que l'empreinte
  SHA-256. Un lien sert une fois et expire (60 minutes pour un nouveau mot de passe, 48 heures pour confirmer
  l'adresse, 24 heures pour une nouvelle adresse, 7 jours pour rétablir l'ancienne). Le jeton
  voyage dans le fragment de l'adresse (`/compte/reinitialiser#jeton=…`), que le navigateur n'envoie jamais au serveur :
  il n'apparaît ni dans les journaux d'accès ni dans l'en-tête Referer. La page le lit, le retire de la barre d'adresse,
  puis l'envoie dans le corps du formulaire. La confirmation de l'adresse demande un clic : un logiciel qui inspecte les
  liens d'un courriel ne peut pas confirmer à la place de la personne.
- **Mot de passe oublié** (`/compte/mot-de-passe-oublie`) : même réponse et même durée (une seconde au moins) que
  l'adresse ait un compte ou non ; limites par adresse IP (20 par heure) et par courriel (5 par heure) ; au plus trois
  liens par compte et par heure, au-delà la demande est ignorée sans le dire. Le nouveau mot de passe ferme toutes les
  sessions, rend inutilisables les autres liens de réinitialisation, annule un changement d'adresse en cours et
  confirme l'adresse (le lien prouve la réception).
- **Changement du mot de passe** (`/mon-espace/securite`) : le mot de passe actuel est exigé ; toutes les sessions sont
  fermées puis une nouvelle est ouverte pour cet appareil ; les liens de réinitialisation en attente cessent de servir.
- **Notification** : chaque changement de mot de passe envoie un avis, sans le mot de passe, avec le lien de la page
  « mot de passe oublié ».
- **Vérification de l'adresse** : l'inscription met un lien en file ; « Mon espace » rappelle l'adresse à confirmer et
  permet d'en redemander un (trois par heure). Partager une sortie et commenter exigent une adresse confirmée ; le
  journal privé, l'export et la suppression restent accessibles.
- **Changement d'adresse** (`/mon-espace/securite`, migration 0005) : la nouvelle adresse et le mot de passe actuel ;
  même réponse que l'adresse soit libre ou non. Un lien valable 24 heures part vers la nouvelle adresse
  (`/compte/changer-adresse`) ; l'adresse du compte ne change qu'au clic sur « Confirmer ma nouvelle adresse ». La
  confirmation remplace et confirme l'adresse, rend inutilisables les liens de mot de passe et de confirmation en
  attente (ils ont pu partir vers l'ancienne) et met en file un avis vers l'ancienne adresse ; les sessions restent
  ouvertes. Une demande s'annule depuis Sécurité ou par une réinitialisation du mot de passe ; trois par heure au plus ;
  sans confirmation, elle est retirée après 2 jours.
- **« Ce n'était pas moi »** : l'avis à l'ancienne adresse porte un lien valable 7 jours (`/compte/retablir-adresse`)
  qui la rétablit avec un nouveau mot de passe et ferme toutes les sessions ; l'adresse remplacée reçoit un avis sans
  lien. Tant que l'avis attend son envoi ou que son lien vaut, l'ancienne adresse reste réservée au compte : ni une
  inscription ni un autre changement ne peuvent la prendre, sans quoi l'auteur du changement pourrait bloquer le
  rétablissement. Après plusieurs changements, l'adresse la plus ancienne a le dernier mot : son lien rend
  inutilisables les liens de rétablissement plus récents, pas l'inverse. Une réinitialisation ou un changement du mot de
  passe ne retirent pas ce lien : l'auteur du changement, qui connaît le mot de passe, ne peut pas l'annuler ainsi.
- **Droits de l'équipe** : l'administration exige une adresse de `RUNAX_ADMIN_EMAILS` **confirmée** (`estAdministrateur`,
  `lib/serveur/vue.ts`) : un compte créé avec l'adresse de l'équipe par quelqu'un qui n'en reçoit pas les courriels n'a
  aucun droit.
- **Gabarits** (`lib/serveur/courriel/gabarits.ts`) : texte brut, en français et en anglais selon la langue choisie dans
  « Sécurité ». La langue des pages se choisit à part (section « Langues »).
- **Tâches planifiées** (`lib/serveur/taches.ts`, démarrées par `instrumentation.ts`) : chaque minute
  (`RUNAX_TACHES_INTERVALLE_S`, 0 pour les arrêter sur une instance), la file est traitée, puis tout ce qui a atteint
  sa durée de conservation est purgé, dans une transaction : sessions et jetons expirés, nouvelles adresses jamais
  confirmées (2 jours), messages traités depuis plus de 30 jours, signalements fermés et décisions levées depuis plus d'un an, présentations retirées d'un profil sans contestation après 183 jours, entrées du journal de l'équipe de plus de
  deux ans, avis d'incident (versions jamais envoyées après 7 jours, avis envoyés après 60 jours, avec leurs messages), synthèses, rappels et événements de paiement de plus de 90 jours, alertes de suivi de plus d'un an. Les durées viennent de `lib/domain/conservation.ts` (C3). Le tour actualise aussi les alertes et les rappels des seuls comptes suivis par un coach ou qui ont un rappel, au plus une fois par heure chacun et 200 par tour (`actualiserPilotage`). Un tour ne chevauche jamais le suivant ; une
  erreur est journalisée par son nom, sans son contenu.
- **Journaux** : des nombres et des codes seulement ; ni adresse, ni jeton, ni texte (vérifié par les tests).
- **Tests** : `tests/unit/comptes-autonomes.test.ts` (parcours complets, essais et abandon, reprise, purge, journaux),
  contrat des dépôts et écritures simultanées sur JSON et PostgreSQL (deux tâches simultanées n'envoient chaque message
  qu'une fois ; des demandes en rafale respectent la limite), et des parcours navigateur complets vers un capteur SMTP
  local (`tests/e2e/courriels.ts`) : confirmation, mot de passe oublié, changement d'adresse puis rétablissement.

## Sauvegardes chiffrées (A3)

Les sauvegardes sont des commandes (`npm run sauvegarde:*`, `scripts/sauvegarde.ts`), indépendantes du serveur web :
l'application n'importe aucun de ces modules. Politique et procédure : `docs/sauvegardes.md`.

| Module (`lib/serveur/sauvegarde/`) | Rôle                                                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `types.ts`                         | Manifeste, erreurs à code (configuration, source, clé, intégrité, version, cible…), mesure des étapes     |
| `chiffrement.ts`                   | AES-256-GCM en flux, en-tête authentifié, clé actuelle et anciennes clés, fichiers en 0600                |
| `manifeste.ts`                     | Noms, écriture atomique, lecture validée, liste, rotation (30 jours, 7 au moins), état des tentatives     |
| `outils-postgres.ts`               | Chaîne de connexion traduite pour libpq (mot de passe en fichier temporaire), versions, erreurs nettoyées |
| `postgres.ts`                      | Instantané partagé avec `pg_dump`, empreintes par table, restauration vérifiée dans une base vierge       |
| `fichier.ts`                       | Même chose pour `donnees.json` du stockage fichier                                                        |
| `controle.ts`                      | Âge et intégrité de la dernière sauvegarde, texte de l'alerte                                             |
| `suppressions.ts`                  | Réapplication des suppressions de comptes après une restauration : sources fusionnées, essai, idempotence |

`scripts/db-migrer.mjs` appelle `sauvegarde:creer` avant d'appliquer des migrations à une base qui en a déjà (obligatoire
en production). `scripts/exercice-restauration.ts` chronomètre une sauvegarde et une restauration complètes sur des
données fictives ; la CI le lance à chaque envoi.

## Application installable (A5)

Le site s'installe depuis le navigateur. `app/manifest.ts` sert le manifeste (`/manifest.webmanifest`, adresses
relatives) ; les icônes, provisoires, viennent de `npm run icones`. En production, `components/layout/ServiceWorker.tsx`
enregistre `public/sw.js`, sauf si `RUNAX_PWA_DESACTIVEE=true` : il le retire alors, avec ses caches.

Le service worker laisse toutes les navigations au réseau et affiche `public/hors-ligne.html` si le réseau manque. Il
ne garde que cette page, sa feuille de style et les fichiers construits (`/_next/static/`, 150 au plus).
Aucune page, aucune donnée de compte et aucune réponse d'API n'est gardée. Règles, mises à jour et essais :
`docs/application-installable.md`.

## Domaine du site

Le nom de domaine sera choisi à la mise en ligne. `lib/plateforme.ts` lit l'adresse publique (`NEXT_PUBLIC_SITE_URL`) et
le domaine principal (déduit, ou `RUNAX_DOMAINE_PRINCIPAL`). En production, une adresse absente, en http ou sans nom de
domaine arrête le serveur au démarrage. Toutes les pages, y compris `robots.txt` et `sitemap.xml`, sont rendues à la
demande : l'adresse n'est jamais figée au build. Détails et marche à suivre : `docs/deploiement.md`, section
« Domaine ».

## Domaine pur

`lib/domain/` ne dépend ni du DOM ni de l'horloge : les horodatages sont fournis par l'appelant. Les fonctions sont testées
dans `tests/unit/`. Les interfaces (`components/`) n'y ajoutent que l'affichage.

| Module                        | Rôle                                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `temps.ts`                    | Lecture et affichage des temps et allures                                                          |
| `riegel.ts`                   | Estimation de temps sur une autre distance (estimation, pas promesse)                              |
| `intervalles.ts`, `chrono.ts` | Minuteur d'efforts et chronomètre à horodatages                                                    |
| `taxes.ts`                    | TPS 5 % et TVQ 9,975 % (Québec), montants en cents                                                 |
| `plan.ts`                     | Générateur de plan d'exemple, validé et testé                                                      |
| `plans-enregistres.ts`        | Champs d'un plan enregistré, titre, limite par compte                                              |
| `calendrier-plan.ts`          | Séances d'un plan placées dans des semaines, à partir d'un lundi (UTC)                             |
| `videotheque.ts`              | Filtres, recherche et tri dans la langue de la page, sans accents ni casse                         |
| `traces.ts`, `fit.ts`         | Lecture GPX, TCX et FIT (points et totaux de la montre), résumé de sortie, profil d'altitude       |
| `confidentialite-gps.ts`      | Choix exprès pour les positions, zones de confidentialité, masquage et tracé sans coordonnées (C4) |
| `validation.ts`               | Champs de formulaire ; jours et heures de Montréal, dans la langue de la page                      |
| `comptes.ts`                  | Pseudo, courriel, mot de passe, pays et âge à l'inscription, politique                             |
| `age.ts`                      | Âge minimal par pays (13 à 16 ans), réglable ; âge révolu calculé                                  |
| `consentements.ts`            | Textes d'accord versionnés, dans chaque langue, accord en cours, bornes de la fréquence            |
| `temoins.ts`                  | Choix des témoins daté et versionné, échéance de six mois, script du bandeau                       |
| `sorties.ts`                  | Types de sortie, saisie validée, allure et vitesse calculées                                       |
| `coaching.ts`                 | Rôle coach, affectations, statuts et visibilité des programmes                                     |
| `communaute.ts`               | Visibilité, bravos, commentaires, signalements, pagination                                         |
| `moderation.ts`               | Règles de la communauté, décision motivée, délai de contestation                                   |
| `conservation.ts`             | Durées de conservation : purge, politique et registre (C3)                                         |
| `social.ts`                   | Clubs, challenges et événements : saisie validée, nom du site réservé, classement                  |
| `clubs.ts`                    | Accès, rangs, invitations, publications, sorties à heure dite, régularité                          |
| `avis.ts`                     | Notifications des clubs et des challenges : lesquelles, pour qui, quand                            |
| `campagnes.ts`                | Challenges collectifs : saisie, semaines, règlement versionné et ses phrases, contrôle à publier   |
| `contributions.ts`            | Une sortie compte-t-elle, pour combien, dans quelle semaine, sinon pourquoi                        |
| `doublons.ts`                 | Deux sources, une même sortie                                                                      |
| `partenaires.ts`              | Marque, accord, texte, lot, code et demande : saisie validée, phases, petits nombres cachés        |
| `concours.ts`                 | Règles d'un tirage et leurs phrases, ce qui manque avant qu'il soit réel, suite d'un gagnant       |
| `comptage.ts`                 | Ce qui compte dans les kilomètres, les records et la charge : une règle pour tout le site          |
| `recap.ts`                    | Récap d'un mois ou d'une année : totaux, jours, régularité, repères, comparaison                   |
| `activite-source.ts`          | Activité, terrain et heure de départ d'un fichier ou d'un service, dans les mots du journal        |
| `connecteurs.ts`              | Message d'un service connecté : lecture, bornes, sortie du journal, ouverture du connecteur        |
| `essais.ts`                   | Délais entre deux essais, pour les courriels et les messages reçus                                 |
| `fuseaux.ts`                  | Jour et heure d'un instant dans un fuseau, instant d'une heure locale, début d'un jour en UTC      |
| `recuperation.ts`             | Bilan du jour, durée moyenne du sommeil, signaux tirés des bilans                                  |
| `pilotage.ts`                 | Alertes de suivi, lesquelles touchent la santé, synthèse de la semaine, rappels                    |
| `messages-coach.ts`           | Texte d'un message, son auteur, messages automatiques dans chaque langue                           |

## Contenu

- `lib/contenu/` : pages de contenu (types dans `types.ts`), registre dans `index.ts` ; traductions anglaises des pages
  légales dans `legal-en.ts`, des questions fréquentes, du contact et de la sortie de Montréal dans `runax-en.ts`, de la
  rubrique S'entraîner et de la page des outils dans `entrainement-en.ts`, de la rubrique Apprendre, des cours et de la
  page Méthodes du monde dans `apprendre-en.ts`, de la rubrique Santé et de ses fiches dans `sante-en.ts` ; titres,
  résumés et mots-clés anglais de la vidéothèque dans `videos-en.ts`. Les textes français s'écrivent avec des espaces
  ordinaires : `typographier` (`lib/i18n/typographie.ts`) pose les espaces insécables à l'affichage (ponctuation,
  guillemets, nombres et unités), jamais dans une donnée enregistrée.
- `lib/navigation.ts` : carte du site utilisée par l'en-tête, le pied, le plan du site, le sitemap et la recherche
  de l'assistant, avec le titre anglais de chaque page.
- `lib/seo.ts` : chemins hors indexation (espace personnel, administration, profils et sorties des membres, challenges
  entre membres, événements, invitations à un club), utilisés par `robots.txt` et le plan du site. La liste des clubs
  publics est indexable ; la page d'un club se retire elle-même (`noindex`).
- `messages/fr.json` et `messages/en.json` : libellés de la mise en page et textes des comptes, avec les mêmes clés, les
  mêmes variables et les mêmes balises (vérifiées par un test).
  Textes des pages traduites : `lib/i18n/textes/`. L'anglais n'est pas servi par défaut (section « Langues »).

## À venir (non construit)

Base de données PostgreSQL gérée, hébergée à Montréal (D4, fournisseur choisi après l'EFVP), pour remplacer le stockage
local : l'adaptateur existe et tourne en local et en CI, mais aucune base hébergée n'existe et aucune donnée n'a été
migrée ; planification des sauvegardes chez l'hébergeur et copie externe à Montréal (les commandes existent et sont
testées, rien n'est planifié) ; fournisseur d'envoi des courriels (Amazon SES, D3-b et D16-b : la file, les liens et les gabarits existent,
mais aucun message réel ne part tant qu'il n'est pas configuré), abonnements (Stripe, mode test), vidéos (fournisseur à choisir : la variable `VIDEO_PROVIDER` accepte local, cloudflare ou mux, mais aucune intégration n'est construite)
connecteurs de montres (aucun n'est actif). Voir `docs/feuille-de-route.md`.
