# Partager les parcours PostgreSQL sur deux machines

**Dossier préparé, non appliqué.** Le fichier `.github/workflows/plateforme-ci.yml` n'a pas changé. L'appliquer demande l'accord écrit
du dirigeant.

## Durées mesurées en ligne

| Commit     | Contrôle    | Tâche PostgreSQL | dont tests | dont parcours |
| ---------- | ----------- | ---------------- | ---------- | ------------- |
| `d6406f3f` | 52231811088 | 13 min 22 s      | 2 min 00 s | 9 min 47 s    |
| `55b0e4bc` | 52347720160 | 16 min 43 s      | 3 min 11 s | 11 min 42 s   |
| `08940301` | 52379136131 | 17 min 47 s      | 3 min 27 s | 11 min 00 s   |
| `107a04c6` | 52380302016 | 16 min 15 s      | 3 min 19 s | 11 min 05 s   |

Les parcours prennent les deux tiers du temps. Les tests, même supprimés, ne suffiraient pas à passer nettement sous 15 minutes.

## Ce qui changerait

La tâche `postgres` garde les migrations, les tests, l'exercice de restauration et la répétition de migration. Une tâche
`parcours-postgres` joue les mêmes parcours en deux moitiés (`--shard=1/2` et `--shard=2/2`). Chacune a sa base, son serveur, ses
courriels et son contrôle de démarrage. Si une moitié échoue, l'autre va au bout.

## Aucun parcours perdu ni doublé

Vérifié par `npx playwright test --list`, réglages PostgreSQL, sur la révision de ce document :

| Liste            | Parcours |
| ---------------- | -------- |
| Complète         | 526      |
| Moitié 1         | 263      |
| Moitié 2         | 263      |
| Dans les deux    | 0        |
| Union − complète | 0        |

Les deux moitiés ont aussi été jouées en local le 29 décembre 2026, chacune sur une base vidée, avec 3 processus comme en ligne, sur
`18f6a020` :

| Moitié | Réussis | Ignorés | Échecs | Durée      |
| ------ | ------- | ------- | ------ | ---------- |
| 1      | 262     | 1       | 0      | 5 min 13 s |
| 2      | 262     | 1       | 0      | 4 min 33 s |

La base doit s'appeler `runax_e2e` sur chaque machine, comme dans le dossier préparé : un premier essai avec un autre nom a fait échouer deux
parcours, parce que l'aperçu de course ne s'ouvre que sur cette base jetable.

## Gain et coût

- **Estimation, non mesurée** : environ 5 à 6 minutes pour `postgres`, et 7 à 9 minutes pour chaque moitié. Playwright partage par nombre de
  parcours, pas par durée : une moitié peut être plus longue.
- **Machines** : trois au lieu d'une pour PostgreSQL. La préparation (installation, construction, navigateur) est refaite deux fois, soit
  quelques minutes de calcul de plus par contrôle.
- **Argent** : 0 $, tant que le dépôt est public. La [documentation de GitHub][runners] dit les machines standard gratuites et sans limite pour
  les dépôts publics, et `ubuntu-latest` en est une. Le relevé de GitHub sur le contrôle 52380302016 le confirme : 3 tâches, 0 minute
  facturable. Vérifié le 29 décembre 2026. Si le dépôt devient privé, chaque minute comptera : revoir ce choix avant.
- **Contrôles obligatoires** : `main` n'a aujourd'hui aucune règle de protection. Rien d'autre à changer.

[runners]: https://docs.github.com/en/actions/reference/runners/github-hosted-runners

Le changement exact est dans `ci-partage-parcours-postgres.diff`, à appliquer avec `git apply`.

## Revenir en arrière

Annuler le commit du workflow. Rien d'autre n'en dépend.
