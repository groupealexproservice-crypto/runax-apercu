# Migration des données : fichier JSON ↔ PostgreSQL (A2.5)

Cet outil copie les données du stockage fichier (`donnees.json`) vers une base PostgreSQL migrée, et inversement. Il
vérifie chaque copie par une empreinte, collection par collection.

**État** : l'outil fonctionne en local et en intégration continue, **sur des données fictives seulement**. Aucune donnée
réelle n'a été migrée. Copier des données réelles demande trois choses : l'accord écrit (porte G5 du lot A), une base
hébergée (D4, après l'EFVP) et une modification du code qui lève le garde-fou décrit plus bas.

## Commandes

La chaîne de connexion vient de `RUNAX_DATABASE_URL`. Elle n'est jamais affichée. `--base` répète le nom de la base
visée : si la connexion désigne une autre base, l'outil ne fait rien.

| Commande                                                              | Rôle                                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `npm run donnees:migrer -- fictives --cible <dossier> [--graine <n>]` | Écrit un `donnees.json` fictif et déterministe (comptes `test-…@example.test`) |
| `npm run donnees:migrer -- analyser --source <dossier>`               | Analyse le fichier, sans rien écrire                                           |
| `npm run donnees:migrer -- empreinte --source <dossier>`              | Empreintes SHA-256 du fichier, par collection et globale                       |
| `npm run donnees:migrer -- empreinte --base <nom>`                    | Mêmes empreintes, calculées sur la base                                        |
| `npm run donnees:migrer -- importer --source <dossier> --base <nom>`  | Copie le fichier dans une base migrée et vide                                  |
| `npm run donnees:migrer -- exporter --base <nom> --cible <dossier>`   | Écrit le contenu de la base dans un nouveau `donnees.json`                     |
| `npm run donnees:repetition`                                          | Répétition complète, deux fois, dans des bases jetables (voir plus bas)        |

Code de sortie : 0 si tout est conforme, 1 si l'outil refuse ou si une vérification échoue.

## Procédure (une fois la porte G5 franchie)

1. **Sauvegarder** le dossier source et faire un instantané de la base cible (A3). Rien n'est supprimé sans sauvegarde.
2. **Arrêter les écritures** : le serveur sur le fichier est arrêté pendant la copie. L'outil lit un instantané du
   fichier ; une écriture faite pendant la copie serait perdue.
3. **Analyser** : `analyser --source <dossier>`. Tout problème bloque l'import. Les remarques ne bloquent pas (voir
   plus bas).
4. **Relever l'empreinte du fichier** : `empreinte --source <dossier>`. Noter l'empreinte globale.
5. **Préparer la base** : `npm run db:migrer` sur la base cible, puis `npm run db:migrer -- --verifier`.
6. **Importer** : `importer --source <dossier> --base <nom>`. L'import se fait dans une seule transaction, qui relit
   tout et compare les empreintes avant de valider.
7. **Contrôler** : `empreinte --base <nom>` doit donner la même empreinte globale qu'à l'étape 4.
8. **Basculer** : démarrer le serveur avec `RUNAX_STOCKAGE=postgres` et `RUNAX_DATABASE_URL`. Le serveur refuse de
   démarrer si la base ne répond pas ou si son schéma n'est pas à jour.
9. **Garder le fichier source** sans le modifier pendant la période de retour arrière (durée à fixer avec la politique de
   sauvegarde, A3).

## Retour arrière

Ces étapes valent pour la base en service. Une copie issue d'une sauvegarde reste en quarantaine : l'outil refuse de l'exporter
et rien ne doit y pointer (`docs/sauvegardes.md`).

- **Avant la bascule** : rien à faire. Un import refusé n'écrit rien (la transaction est annulée).
- **Juste après la bascule, sans nouvelle écriture** : retirer `RUNAX_STOCKAGE=postgres` et redémarrer sur le fichier
  source, resté intact.
- **Après de nouvelles écritures dans la base** : arrêter le serveur, puis `exporter --base <nom> --cible <nouveau
dossier>` ; l'outil refuse d'écraser un `donnees.json` existant. Vérifier `empreinte --source <nouveau dossier>` (même
  empreinte que `empreinte --base`), puis pointer `RUNAX_DATA_DIR` vers ce dossier et retirer `RUNAX_STOCKAGE=postgres`.

## Garde-fous

| Refus                                                                    | Raison                                                                     |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Un compte n'a pas un courriel en `@example.test` et un pseudo en `test-` | Données réelles : migration non autorisée avant G5 (`comptesTousFictifs`)  |
| L'analyse relève au moins un problème                                    | Une donnée qui ne passerait pas, ou passerait altérée, n'est jamais copiée |
| La connexion désigne une autre base que `--base`                         | Évite d'écrire dans la mauvaise base (`current_database()`)                |
| Encodage autre que UTF8, `DateStyle` autre que ISO                       | Les textes et les dates doivent être relus à l'identique                   |
| Schéma absent ou pas à la version du code                                | Même contrôle qu'au démarrage du serveur                                   |
| Une table n'est pas vide                                                 | Pas de fusion : la migration ne s'applique qu'à une base vide              |
| La relecture diffère de la source                                        | Toute la transaction est annulée                                           |
| `donnees.json` existe déjà dans le dossier cible de l'export             | Aucun écrasement                                                           |

La migration prend un verrou consultatif de transaction : deux imports simultanés vers la même base ne peuvent pas se
croiser. Elle fixe aussi `statement_timeout` et `idle_in_transaction_session_timeout` à 10 minutes pour cette seule
transaction.

## Ce que l'analyse vérifie

L'analyse (`lib/serveur/migration/analyse.ts`) suit la description des collections
(`lib/serveur/migration/schema.ts`), qui reprend le modèle (`lib/serveur/modele.ts`) et les colonnes de
`db/migrations/`. Deux tests vérifient qu'elle décrit exactement les champs des données fictives, écrites avec les
types du modèle, et ceux relus dans PostgreSQL.

- **Forme** : version 1, collections connues, tableaux requis présents. Les collections ajoutées après coup (journal
  d'équipe, plans, coachs, affectations, programmes) peuvent manquer dans un ancien fichier : elles valent alors une
  liste vide. Les champs ajoutés après coup y prennent les mêmes valeurs par défaut que dans l'application
  (`completerDonnees`), et un test le vérifie champ par champ : par exemple, un accord sans langue a été donné sur le
  texte français, et un signalement fermé sans date de fermeture l'a été à sa date de création, comme dans la
  migration 0004. Seul un champ absent est complété : une valeur nulle là où elle est interdite reste un problème
  signalé. Un fichier d'avant la protection des données est d'abord converti comme le font les migrations 0019 et 0020
  (`reprendreAncienFichier`, `lib/serveur/modele.ts`) : anciens signalements des clubs, des challenges et des événements
  rangés avec les autres, messages automatiques marqués, bilans et alertes de santé sans accord retirés. L'application
  convertit le fichier de la même façon à chaque lecture ; le refaire ne change rien.
- **Champs** : champ requis absent, champ inconnu, type, valeur hors de la liste permise (statuts, motifs, actions du
  journal, rôles, langues).
- **Textes** : caractère nul (refusé par PostgreSQL) et demi-paire de substitution isolée (remplacée en silence à
  l'écriture).
- **Dates et heures** : un horodatage doit être un ISO 8601 avec fuseau explicite, à une date réelle du calendrier
  grégorien ; au-delà de la milliseconde, les chiffres non nuls seraient perdus. Une date doit être au format
  `AAAA-MM-JJ` et exister (le 30 février est refusé, alors que `Date.parse` l'accepte).
- **Nombres** : finis seulement (`1e400` se lit comme l'infini).
- **Unicité** : identifiants, courriel, pseudo normalisé, identifiants de commentaire dans tout le fichier, un bravo
  par personne et par sortie.
- **Références** : chaque compte cité (auteur, coach, athlète, cible d'un blocage, auteur d'un commentaire ou d'un
  bravo) existe.
- **Contraintes partielles** : une affectation ouverte par athlète, un coach différent de l'athlète, un signalement
  ouvert par personne et par contenu.

Les **remarques** ne bloquent pas : un horodatage valide mais écrit autrement (par exemple `+00:00` au lieu de `Z`) est
réécrit sous sa forme canonique, sans perte ; un champ facultatif absent est relu comme `null`. Les rapports donnent la
règle, la collection, la position et le champ, **jamais la valeur** : aucun courriel, pseudo ou texte n'est affiché.

## Empreintes

`lib/serveur/migration/empreinte.ts` normalise les données avant de les hacher : seuls les champs du schéma, dans
l'ordre du schéma ; champ absent égal à `null` ; horodatages sous leur forme canonique ; collection absente égale à une
liste vide. Le fichier source, la base et le fichier exporté donnent donc la même empreinte quand ils contiennent les
mêmes données, quelle que soit la forme d'écriture. Un seul caractère changé dans une note change l'empreinte de sa
collection et l'empreinte globale.

## Répétition

`npm run donnees:repetition` (`scripts/repeter-migration.mjs`) a besoin de `RUNAX_REPETITION_DATABASE_URL`, une
connexion qui peut créer des bases. Il fait deux fois, avec les commandes ci-dessus :

1. crée une base `runax_repetition_<n>` (refus si elle existe déjà) et applique les migrations ;
2. `fictives` → `analyser` → `importer` → second `importer` (doit être refusé : la base n'est plus vide) →
   `exporter` → `empreinte` du fichier source, de la base et du fichier exporté ;
3. exige cinq empreintes identiques, et les mêmes d'une répétition à l'autre ;
4. supprime ses bases et ses dossiers temporaires, et seulement eux.

La CI la lance dans le job `postgres`, après les tests PostgreSQL. En local, elle dure environ 1,2 seconde par
répétition.

## Tests

- `tests/unit/migration.test.ts` : générateur fictif (déterministe, entièrement fictif, sans problème, tous les
  statuts couverts, sorties Strava jamais partagées), couverture du schéma (collections et champs), horodatages (15 cas), règles d'analyse
  (37 cas), absence de valeurs dans les rapports, empreintes, écriture du fichier JSON sans écrasement.
- `tests/postgres/migration.test.ts` : import, relecture et export identiques, champs relus égaux à ceux du schéma ; seconde migration refusée sans
  modification ; mauvaise base, schéma absent, `DateStyle` non ISO, données à problème et données non fictives refusés
  sans écriture ; altération pendant l'import annulée ; lectures métier identiques sur le fichier et sur la base
  (export de compte, profils, fil communautaire, plans, coaching, vues de l'équipe).

## Limites

- Le fichier source n'a pas de champ de trace GPS : les traces ne sont pas stockées aujourd'hui, donc pas migrées.
- L'outil copie tout ou rien, vers une base vide. Il ne fusionne pas deux sources.
- La taille des données réelles n'est pas connue. Toutes les données sont lues en mémoire : prévoir une mesure avant
  G5 si le fichier dépasse quelques centaines de mégaoctets.
- `scripts/chargeur-ts.mjs` permet à Node d'exécuter les scripts TypeScript sans compilation (suppression des types).
  `erasableSyntaxOnly` dans `tsconfig.json` interdit la syntaxe que cette suppression ne sait pas traiter.
