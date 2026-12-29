# Sauvegardes et restauration (A3)

Ce document fixe la politique de sauvegarde de RUNAX et décrit les outils du dépôt. Il distingue ce qui est construit et
testé de ce qui reste à configurer chez un fournisseur, avec l'accord écrit de RUNAX.

## État au 13 décembre 2026

- **Construit et testé** : sauvegarde logique chiffrée (PostgreSQL et fichier JSON), manifeste avec empreintes,
  rotation, contrôle de fraîcheur avec alerte, restauration vérifiée dans une base vierge, sauvegarde obligatoire avant
  une migration en production, exercice de restauration chronométré, réapplication des suppressions de comptes après une
  restauration (C3). L'intégration continue refait l'exercice à chaque envoi.
- **Pas en place** : aucune base hébergée, aucun stockage externe, aucune tâche planifiée chez un hébergeur, aucun envoi
  réel d'alerte. Ces points demandent des comptes et un accord écrit. Ils figurent dans la liste de contrôle de mise en
  ligne (fin de ce document).
- **Mesures** : uniquement sur des données fictives, sur un serveur PostgreSQL local et dans la CI. Elles ne valent pas
  une mesure sur la plateforme hébergée.

## Objectifs

| Objectif                              | Valeur                                  | Comment il est tenu                                                                                                                                                |
| ------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Perte de données maximale (RPO)       | 24 h                                    | Une sauvegarde chiffrée par jour. Le contrôle horaire alerte si la dernière sauvegarde réussie a plus de 26 h (24 h et 2 h de marge) ou si une tentative a échoué. |
| Durée maximale de reprise (RTO)       | 4 h                                     | Procédure ci-dessous. L'exercice mesure chaque étape et compare la durée à 4 h.                                                                                    |
| Sauvegardes du fournisseur PostgreSQL | 14 jours                                | Sauvegardes automatiques et restauration à un instant donné, à activer à la création de la base (décision D4, après l'EFVP).                                       |
| Copie chiffrée de RUNAX               | 30 jours, à Montréal                    | `RUNAX_SAUVEGARDE_RETENTION_JOURS=30`. Les 7 sauvegardes les plus récentes restent toujours gardées, même plus anciennes.                                          |
| Avant une migration de schéma         | Sauvegarde obligatoire, étape bloquante | `npm run db:migrer` refuse de migrer en production si la sauvegarde échoue (section « Avant une migration »).                                                      |

Deux lignes de défense : les sauvegardes du fournisseur couvrent les erreurs courantes et permettent un retour à un
instant précis. La copie chiffrée de RUNAX couvre la perte du compte chez le fournisseur, une compromission ou un
changement de fournisseur : elle se restaure sur n'importe quel PostgreSQL de même version majeure ou plus récente.

## Ce qui est sauvegardé

- **PostgreSQL** : toutes les tables des schémas non système, par `pg_dump` au format personnalisé. La sauvegarde ouvre
  une transaction en lecture seule (REPEATABLE READ), exporte son instantané et le donne à `pg_dump`. Les empreintes du
  manifeste sont calculées dans ce même instantané : le fichier et le manifeste décrivent exactement les mêmes données,
  même si des écritures ont lieu pendant la sauvegarde (testé). Seule exception : le contenu des tables non
  journalisées, aujourd'hui le seul compte des tentatives (`limitation_tentatives`, une heure au plus), n'est pas
  sauvegardé (`--no-unlogged-table-data`) ; leur structure l'est, et la vérification d'une restauration ne compare que
  les tables permanentes (testé).
- **Fichier JSON** (stockage par défaut) : le fichier `donnees.json` de `RUNAX_DATA_DIR`, octet pour octet.
- **Hors sauvegarde** : le code (dans git), les variables d'environnement et les secrets (chez l'hébergeur). La
  plateforme ne garde aucun fichier téléversé : les fichiers GPX, TCX et FIT sont lus dans le navigateur.

## Format des fichiers

Chaque sauvegarde produit deux fichiers dans `RUNAX_SAUVEGARDE_DOSSIER` :

- `runax-<source>-AAAAMMJJTHHMMSSmmmZ.sauvegarde` : le contenu, chiffré en AES-256-GCM. L'en-tête de 36 octets contient
  un marqueur de format (`RUNAXSV1`), l'identifiant de la clé et un vecteur d'initialisation aléatoire. Il est
  authentifié avec le contenu. L'étiquette d'authentification (16 octets) termine le fichier. Toute modification,
  troncature ou mauvaise clé est refusée, et rien de déchiffré n'est gardé.
- `….json` : le manifeste, en clair. Il contient le nom, la source, la raison, la date et la durée, ainsi que la taille
  et l'empreinte SHA-256 du fichier chiffré. Il donne l'identifiant de la clé (jamais la clé), la base et les versions du
  serveur et de `pg_dump`. Il liste aussi les migrations appliquées et, pour chaque table, le nombre de lignes et une
  empreinte (SHA-256 des empreintes de lignes triées). Il note enfin la valeur des séquences. Il ne contient aucune
  donnée personnelle en clair.

Les fichiers sont écrits en mode 0600, dans un dossier en 0700, d'abord sous un nom `.partiel`, puis renommés une fois
complets et synchronisés sur disque. Une sauvegarde interrompue ne laisse jamais un fichier qui ressemble à une
sauvegarde valide. Un fichier `.partiel` de plus d'un jour est retiré par la rotation.

## Clé de chiffrement

- `RUNAX_SAUVEGARDE_CLE` : 32 octets aléatoires en base64 (44 caractères terminés par `=`). À créer sur un poste de
  confiance avec `openssl rand -base64 32`, par la personne responsable chez RUNAX. Jamais dans le dépôt, jamais dans un
  message, et jamais à côté des sauvegardes.
- Où la garder : dans les secrets de l'hébergeur (pour les sauvegardes planifiées) **et** dans un coffre séparé (par
  exemple le gestionnaire de mots de passe de deux personnes de l'équipe). **Perdre la clé, c'est perdre les
  sauvegardes** : aucun moyen de les déchiffrer sans elle.
- Rotation : placer la nouvelle clé dans `RUNAX_SAUVEGARDE_CLE` et l'ancienne dans `RUNAX_SAUVEGARDE_CLES_PRECEDENTES`
  (liste séparée par des virgules), jusqu'à l'expiration de toutes les sauvegardes faites avec elle (30 jours, plus une
  marge). La restauration choisit la clé d'après l'identifiant écrit dans l'en-tête.
- Les outils n'affichent jamais une clé. Les messages ne donnent que son identifiant, dérivé par SHA-256, qui ne permet
  pas de la retrouver. Une clé mal formée est refusée sans être recopiée dans le message.

## Variables

| Variable                            | Rôle                                                                                                           |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `RUNAX_SAUVEGARDE_DOSSIER`          | Dossier des copies chiffrées (obligatoire pour créer, contrôler et lister).                                    |
| `RUNAX_SAUVEGARDE_CLE`              | Clé actuelle (obligatoire pour créer et restaurer).                                                            |
| `RUNAX_SAUVEGARDE_CLES_PRECEDENTES` | Anciennes clés, pour restaurer seulement.                                                                      |
| `RUNAX_SAUVEGARDE_RETENTION_JOURS`  | Durée de garde des copies (défaut 30). Les 7 plus récentes restent toujours.                                   |
| `RUNAX_SAUVEGARDE_AGE_MAX_HEURES`   | Âge au-delà duquel le contrôle alerte (défaut 26).                                                             |
| `RUNAX_SAUVEGARDE_ALERTE_COURRIEL`  | Adresse de l'équipe qui reçoit les alertes, par la couche d'envoi des courriels (aucun envoi en mode console). |
| `RUNAX_SAUVEGARDE_PG_BIN`           | Dossier de `pg_dump` et `pg_restore` s'ils ne sont pas de la bonne version dans le `PATH`.                     |
| `RUNAX_RESTAURATION_DATABASE_URL`   | Base visée par une restauration. Distincte de `RUNAX_DATABASE_URL` à dessein.                                  |
| `RUNAX_ANCIENNE_DATABASE_URL`       | Ancienne base, lue seulement, quand elle est encore lisible : source des suppressions à réappliquer.           |
| `RUNAX_EXERCICE_DATABASE_URL`       | Base d'administration d'un serveur local ou de la CI, pour l'exercice (jamais une base hébergée).              |

La base sauvegardée est celle de `RUNAX_DATABASE_URL`. La chaîne de connexion n'est jamais affichée : le mot de passe
passe à `pg_dump` et `pg_restore` par un fichier temporaire en 0600, supprimé à la fin, et les outils ne reçoivent que
les variables utiles. En production, la chaîne doit exiger `sslmode=verify-full` (et `sslrootcert=` si le fournisseur
publie sa propre autorité). Un paramètre de connexion inconnu est refusé plutôt qu'ignoré.

## Commandes

```bash
npm run sauvegarde:creer -- --raison planifiee      # source : postgres si RUNAX_STOCKAGE=postgres, sinon fichier
npm run sauvegarde:controler -- --alerter           # code 1 et alerte si la dernière sauvegarde est absente, vieille ou abîmée
npm run sauvegarde:lister
npm run sauvegarde:restaurer -- --fichier <chemin.sauvegarde> --base <nom de la base vierge>   # PostgreSQL
npm run sauvegarde:restaurer -- --fichier <chemin.sauvegarde> --vers-dossier <dossier vide>     # fichier JSON
npm run sauvegarde:suppressions -- --base <nom> --journal <journaux.log> [--ancienne-base] [--appliquer]   # PostgreSQL
npm run sauvegarde:suppressions -- --dossier <dossier> --journal <journaux.log> [--appliquer]              # fichier JSON
npm run sauvegarde:fermer-acces -- --base <nom> [--ancienne-base | --effacer-sante] [--appliquer]   # PostgreSQL
npm run sauvegarde:fermer-acces -- --dossier <dossier> [--effacer-sante] [--appliquer]              # fichier JSON
npm run sauvegarde:mettre-en-quarantaine -- --base <nom> [--appliquer]                               # base du fournisseur
RUNAX_EXERCICE_DATABASE_URL=postgresql://…/postgres npm run sauvegarde:exercice -- --sorties 50000
```

- `creer` note le résultat de chaque tentative (`etat.json`), puis applique la rotation. En cas d'échec, il note
  l'étape en cause et envoie une alerte si `RUNAX_SAUVEGARDE_ALERTE_COURRIEL` est réglée.
- `controler` relit le manifeste de la dernière sauvegarde réussie et recalcule l'empreinte de son fichier (`--rapide`
  saute ce recalcul). Il alerte aussi si la dernière tentative a échoué après cette sauvegarde.
- `suppressions` supprime à nouveau, dans la base restaurée, les comptes supprimés depuis la sauvegarde (étape 6 de la
  restauration). Sans `--appliquer`, elle annonce le bilan sans rien écrire. La commande n'affiche que des nombres.
- `fermer-acces` ferme, dans la copie restaurée, tout accès qui a pu être retiré depuis la sauvegarde (étape 7
  de la restauration). Rien n'est touché dans la sauvegarde ; la quarantaine reste.
- `mettre-en-quarantaine` ferme une base que le fournisseur a rendue à un instant passé (étape 2 de la restauration).
- `pg_dump` doit avoir la même version majeure que le serveur, et `pg_restore` une version au moins égale à celle de la
  sauvegarde. Le serveur cible doit être de même version majeure ou plus récent. Sinon, refus avant toute écriture.
  Sur une machine dont la distribution fournit une autre version, installer les outils de la bonne version depuis le
  dépôt officiel de PostgreSQL (apt.postgresql.org) et désigner leur dossier par `RUNAX_SAUVEGARDE_PG_BIN`, comme le
  fait la CI.

## Planification (à configurer chez l'hébergeur)

Exemple pour un planificateur de type cron, avec les variables chargées depuis les secrets de l'hébergeur :

```cron
CRON_TZ=America/Toronto
17 3 * * *  cd /chemin/runax && npm run sauvegarde:creer -- --raison planifiee
5  * * * *  cd /chemin/runax && npm run sauvegarde:controler -- --alerter
```

Montréal suit le fuseau `America/Toronto` dans la base des fuseaux horaires. Le code de sortie non nul d'une commande
qui échoue doit aussi être surveillé par l'hébergeur : il signale un problème même si le courriel d'alerte ne peut pas
partir. Le dossier `RUNAX_SAUVEGARDE_DOSSIER` doit ensuite être copié vers un stockage externe à Montréal, avec une
garde de 30 jours qui empêche la suppression avant terme. Cette copie n'est pas construite : elle dépend du fournisseur
choisi. Le fichier et son manifeste se suffisent à eux-mêmes, et la restauration revérifie tout.

## Avant une migration

`npm run db:migrer` sauvegarde la base juste avant d'appliquer des migrations en attente, si au moins une migration est
déjà en place (une base vide n'a rien à sauvegarder). La sauvegarde porte la raison `avant-migration` et liste les
migrations présentes avant le changement.

- **En production** (`RUNAX_ENVIRONNEMENT=production`), elle est obligatoire. Si elle échoue (clé ou dossier absents,
  outil de mauvaise version, base injoignable), aucune migration n'est appliquée et la commande se termine en erreur.
  `--sans-sauvegarde` y est refusé tant qu'une migration est en attente.
- **Hors production**, elle est faite si `RUNAX_SAUVEGARDE_CLE` et `RUNAX_SAUVEGARDE_DOSSIER` sont réglées, et peut
  être écartée avec `--sans-sauvegarde`.
- **Une copie restaurée en quarantaine** se migre sans nouvelle sauvegarde : celle dont elle vient reste la référence. Elle
  reste en quarantaine après les migrations. Une copie incomplète ou altérée est refusée, partout.
- Chez le fournisseur, prendre aussi un instantané manuel avant une migration importante (en plus de cette sauvegarde).

## Restauration

> **NO-GO.** Une copie restaurée reste en quarantaine : on ne pointe aucun serveur vers elle et on n'en redémarre aucun, ni
> avec la version actuelle, ni avec une ancienne, tant que SEC-P0-B n'est pas validé. Aucune commande ne lève la quarantaine,
> et il ne faut pas la contourner : ni renommer le fichier, ni retirer le réglage de la base, ni recopier les données ailleurs.
> Ce que la reprise ferme et ce qu'elle perd : `docs/operations/sec-p0b-matrice-reprise.md`.

La restauration ne vise jamais la base en service par défaut : elle se fait dans une base **vierge**, dont il faut
retaper le nom (`--base`), désignée par `RUNAX_RESTAURATION_DATABASE_URL`. Dans l'ordre :

1. Arrêter l'application (ou la mettre hors service chez l'hébergeur) pour qu'aucune écriture ne se perde.
2. Choisir la source.
   - **Restauration du fournisseur à un instant donné**, à préférer si elle est possible, toujours dans une **nouvelle** base.
     Cette base ne porte aucune marque : la mettre en quarantaine **avant de la relier à un serveur**, avec
     `npm run sauvegarde:mettre-en-quarantaine -- --base <nom>`, qui simule, puis `--appliquer`. La commande n'écrit que la
     quarantaine, jamais une donnée. Elle refuse si une autre connexion est ouverte sur cette base, ou si c'est celle de
     `RUNAX_DATABASE_URL`. Passer ensuite à l'étape 5.
   - **Sur place seulement** : si le fournisseur ne sait pas créer une nouvelle base, arrêter d'abord le serveur et empêcher
     son redémarrage, puis lancer la même commande sans `RUNAX_DATABASE_URL`. Rien ne protège la base entre les deux.
   - Sinon, la **copie chiffrée** la plus récente (`npm run sauvegarde:lister`), récupérée depuis le stockage externe avec son
     manifeste.
3. Créer une base vide, avec le rôle de l'application comme propriétaire. La restauration ne reprend ni les
   propriétaires ni les droits (`--no-owner --no-privileges`) : les objets appartiennent au rôle qui restaure. Aucun droit
   de superutilisateur n'est demandé, mais le schéma `public` doit appartenir au propriétaire de la base (réglage d'origine
   depuis PostgreSQL 15) : sans cela, la quarantaine ne peut pas s'inscrire et la restauration refuse de commencer.
4. Lancer `npm run sauvegarde:restaurer -- --fichier … --base …`. L'outil fait ces contrôles avant d'écrire : empreinte
   du fichier, clé, versions, nom de la base, base vide. Puis il déchiffre dans un dossier temporaire et restaure en une
   seule transaction. Il recalcule enfin les empreintes de chaque table et les compare au manifeste. Au moindre écart,
   il s'arrête et laisse la base pour examen.
5. Si le code déployé est plus récent que la sauvegarde : `npm run db:migrer`, puis `npm run db:migrer -- --verifier`, avec
   `RUNAX_DATABASE_URL` réglée sur la copie pour ces deux commandes seulement.
   La restauration ferme aussi tous les partages choisis par des athlètes (table `partages_suivi`) et en donne le nombre :
   ils ont pu être retirés depuis la sauvegarde. Prévenir les personnes suivies qu'elles doivent choisir de nouveau.
6. Réappliquer les suppressions de comptes faites depuis la date de la sauvegarde : une restauration ne doit pas faire
   revenir un compte supprimé. Deux sources, à combiner quand elles existent :
   - les **journaux du serveur** gardés par l'hébergeur. À chaque suppression, le serveur écrit une ligne
     `runax:suppression-compte evenement=… compte=… le=…`, sans pseudo ni courriel. Exporter les journaux qui couvrent
     la période depuis la sauvegarde dans un fichier texte, quel que soit leur format (les lignes enveloppées en JSON
     sont lues) ;
   - le **journal de l'équipe de l'ancienne base** (action `compte.supprimer`), si elle est encore lisible, désignée
     par `RUNAX_ANCIENNE_DATABASE_URL` et lue seulement.

   Lancer d'abord `npm run sauvegarde:suppressions -- --base <nom> --journal <fichier> --ancienne-base`, qui
   simule, puis la même commande avec `--appliquer`. Chaque compte encore présent est supprimé avec tout ce qui en dépend, dans sa propre
   transaction, et retrouve son entrée d'origine dans le journal de l'équipe (même identifiant, même date). Un compte
   déjà absent est compté, pas retraité : la commande peut être relancée sans risque. Une ligne marquée mais illisible
   est signalée : l'examiner à la main avant la remise en service.

7. Fermer les accès qui ont pu être retirés depuis la sauvegarde : `npm run sauvegarde:fermer-acces -- --base <nom>`, qui
   simule, puis avec `--appliquer`. Mots de passe, sessions, liens, suivis, rôles de coach, partages, connexions, invitations
   et accès de partenaires sont fermés pour tout le monde ; clubs, challenges et événements sont masqués, les stages fermés
   aux demandes, celles déjà faites suspendues, les commentaires suspendus sans être effacés, les partenariats retirés des pages. **Aucune donnée de santé n'est effacée** par cette
   commande seule. Avec `--ancienne-base` (`RUNAX_ANCIENNE_DATABASE_URL`, lue seulement), elle
   efface celles des personnes dont cette base prouve le retrait ; avec `--effacer-sante`, celles de tout le monde.
   **Les étapes 6 et 7 refusent d'écrire si la copie contient un seul compte réel** : aucun effacement réel n'est autorisé.
   Options et limites : `docs/operations/sec-p0b-options-reprise.md`. Noter le nombre d'avis d'incident arrêtés en cours
   d'envoi : ils sont à refaire (`docs/procedures/incidents-confidentialite.md`, section 3.4).
   Si le journal des révocations était actif, ajouter `--temoin <dossier> --journal <journaux du serveur> --coupure <instant>`, avec
   l'instant UTC de l'arrêt des écritures, et la clé `RUNAX_REVOCATIONS_CLE` : la commande dit ce qui est prouvé, et jusqu'à quand.
   Preuve incomplète : code 1. Dans les deux cas tout est fermé, rien n'est effacé, et la quarantaine reste.
8. **S'arrêter ici.** Garder la copie en quarantaine et l'application hors service. La remise en service attend la validation
   de SEC-P0-B et l'accord écrit du dirigeant.
9. Consigner l'incident : heure, cause, données perdues (au plus 24 h). Évaluer s'il s'agit d'un incident de
   confidentialité au sens de la Loi 25 (perte de renseignements personnels) : registre, et avis si le risque est sérieux.

Pour le stockage fichier : `--vers-dossier` restaure la copie dans un dossier qui ne contient aucune donnée, sous le nom
`donnees-en-quarantaine.json`. Les étapes 6 et 7 s'y font avec `--dossier`. Un serveur ne lit pas ce nom, et refuse le fichier
s'il est renommé. Ne pas pointer `RUNAX_DATA_DIR` vers ce dossier.

### Revenir à la version précédente

Une migration ne se défait pas, et l'ancienne version refuse une base plus récente qu'elle. Après une mise en ligne qui a
changé le schéma, revenir en arrière demande la copie faite juste avant la migration (raison `avant-migration`) :

1. Arrêter l'application. Garder la base migrée, sans y toucher.
2. Restaurer cette copie dans une base vierge (étapes 3 et 4 ci-dessus).
3. Réappliquer les suppressions de comptes faites depuis (étape 6), puis fermer les accès (étape 7).
4. **S'arrêter ici**, comme à l'étape 8. Ne pas redéployer l'ancien commit sur cette copie : une version antérieure au verrou
   ne reconnaît pas la quarantaine et ouvrirait la base. Préférer une correction livrée sur la base migrée, restée intacte.

**Ce qui a été écrit depuis la migration n'est pas dans la copie.** La base migrée le garde, pour l'examiner. Plus on
attend, plus on perd : décider dans l'heure. Si le schéma n'a pas changé, il n'y a rien à restaurer : redéployer
l'ancien commit sur la base en service suffit.

Répétition du 25 décembre 2026, en local, sur des données fictives : de la version d'avant les challenges (commit
`e1f8cf9`, migration 0020) à celle d'aujourd'hui (0025), puis retour. 33 tables et 20 219 lignes au départ.

| Étape                                            | Résultat                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------ |
| Sauvegarde chiffrée, puis migrations 0021 à 0025 | 0,94 s ; les lignes et les colonnes d'avant sont identiques              |
| Ancienne version lancée sur la base migrée       | Refus : la base contient une migration qu'elle ne connaît pas            |
| Copie restaurée par l'ancienne version           | 0,92 s ; base identique à celle d'avant, acceptée par l'ancienne version |

### Journaux du serveur : durée de garde

L'étape 6 dépend des journaux du serveur quand l'ancienne base est perdue, ce qui est le cas le plus courant. Ils
doivent donc couvrir toute sauvegarde encore restaurable : au moins **35 jours** (30 jours de copies, plus une marge).
Si les sauvegardes se sont arrêtées, les 7 plus récentes sont gardées au-delà de 30 jours : la garde des journaux doit
alors couvrir l'âge de la plus ancienne. Les journaux ne contiennent, pour cette ligne, que des identifiants internes et
une date ; la durée de garde de l'hébergeur figure dans le registre des traitements.

## Exercice de restauration

`npm run sauvegarde:exercice` crée une base source avec des données fictives, la sauvegarde avec une clé tirée au hasard
(jamais affichée), puis la restaure dans une base vierge et vérifie chaque table. Il contrôle aussi trois refus : base
cible non vide, mauvaise clé, et fichier altéré dont le manifeste a été recalculé (refusé par l'authentification GCM,
la base visée reste vide). Il supprime ensuite les seules bases qu'il a créées.

| Date et lieu                                                       | Lignes  | Fichier chiffré | Sauvegarde | Restauration vérifiée |
| ------------------------------------------------------------------ | ------- | --------------- | ---------- | --------------------- |
| 25 déc. 2026, PostgreSQL 16.16 local, `--sorties 50000`, 59 tables | 50 321  | 1,4 Mo          | 0,69 s     | 1,12 s                |
| 13 déc. 2026, PostgreSQL 16.15 local, `--sorties 200000`           | 200 173 | 4,6 Mo          | 1,45 s     | 1,99 s                |
| 13 déc. 2026, PostgreSQL 16.15 local, `--sorties 50000`            | 50 173  | 1,2 Mo          | 0,50 s     | 0,71 s                |

La CI refait l'exercice à chaque envoi (`--sorties 50000`, PostgreSQL 16 jetable) ; la durée figure dans le journal du
job `postgres`. Ces durées ne couvrent que la sauvegarde et la restauration, pas la création d'une base chez un
fournisseur, le téléchargement du fichier ni le redéploiement. **Le RTO de 4 h doit être mesuré sur la plateforme
hébergée, avec le volume réel, avant l'ouverture**, puis l'exercice refait chaque trimestre.

## Limites connues

- **Taille** : 32 Gio de données au plus par fichier (marge sous la limite d'AES-GCM). Au-delà, la sauvegarde est
  refusée.
- **Empreintes** : chaque table est résumée par une agrégation en mémoire du serveur, d'environ 65 octets par ligne.
  Une table de plus d'environ 15 millions de lignes dépasserait la limite de 1 Go d'une valeur PostgreSQL ; il faudrait
  alors calculer l'empreinte par tranches. Le volume actuel en est loin.
- **Séquences** : PostgreSQL ne fige pas les séquences dans un instantané. La valeur notée au début de la sauvegarde est
  donc une borne inférieure. La base restaurée doit l'atteindre ou la dépasser (vérifié), jamais rester en dessous du
  plus grand numéro déjà utilisé.
- **Transaction longue** : la sauvegarde garde une transaction ouverte pendant `pg_dump`. Sur une grosse base, cela
  retarde le nettoyage automatique des lignes mortes ; la planifier en heure creuse.
- **Rôles et droits** : non sauvegardés (étape 3 de la restauration).

## Tests

- `tests/unit/sauvegarde.test.ts` (28 tests) : chiffrement et refus (en-tête, vecteur, contenu, étiquette, troncature,
  mauvaise clé, ancienne clé) ; manifeste et rotation ; sauvegarde et restauration du fichier JSON ; contrôle et alerte ;
  lecture des chaînes de connexion ; règle d'avant migration ; commandes `npm run sauvegarde:*`, sans jamais afficher la
  clé ; réapplication des suppressions (essai, pour de bon, second passage, refus sans source ou sans données).
- `tests/postgres/sauvegarde.test.ts` (7 tests) : restauration identique dans une base vierge ; compte des tentatives
  absent de la copie, table restaurée vide ; écritures pendant la sauvegarde ; refus (base non vide, mauvais nom, clé inconnue) sans rien modifier ; réapplication des suppressions
  après une vraie restauration, depuis les journaux du serveur et l'ancienne base ; `pg_dump` d'une autre version ou en
  échec, avec nettoyage et sans fuite de donnée dans le message ; `db:migrer` en production avec et sans sauvegarde
  possible.
- `tests/unit/journal-suppressions.test.ts` et `tests/partages/conservation.ts` (fichier JSON et PostgreSQL) : format et
  lecture des lignes du journal du serveur, fusion des sources, réapplication avec l'entrée d'origine, essai sans
  écriture.
- CI : exercice chronométré à chaque envoi (job `postgres`).

## Liste de contrôle avant la mise en ligne

1. Créer la base PostgreSQL gérée à Montréal (D4, après l'EFVP) avec des sauvegardes automatiques de 14 jours et la
   restauration à un instant donné.
2. Créer le stockage externe de la copie chiffrée, à Montréal, avec une garde de 30 jours qui empêche la suppression
   avant terme, et des droits d'écriture limités à la tâche de sauvegarde.
3. Générer la clé (`openssl rand -base64 32`), la placer dans les secrets de l'hébergeur et dans un coffre séparé tenu
   par deux personnes.
4. Planifier la sauvegarde quotidienne, le contrôle horaire et la copie vers le stockage externe ; surveiller les codes
   de sortie.
5. Régler `RUNAX_SAUVEGARDE_ALERTE_COURRIEL` une fois l'envoi réel autorisé (D3-b, D16-b), puis tester une alerte.
6. Faire un exercice de restauration complet sur la plateforme hébergée, avec le volume réel. Le chronométrer
   jusqu'à la remise en service et comparer la durée au RTO de 4 h.
7. Régler la garde des journaux du serveur chez l'hébergeur à au moins 35 jours, ou les exporter chaque jour vers le
   stockage externe ; pendant l'exercice du point 6, réappliquer une suppression faite après la sauvegarde
   (`npm run sauvegarde:suppressions`).
