# Partager les parcours PostgreSQL sur deux machines

**Dossier gardé en réserve, non appliqué.** Le fichier `.github/workflows/plateforme-ci.yml` n'a pas changé. L'appliquer demanderait
l'accord écrit du dirigeant.

## Le problème s'est réglé sans toucher au workflow (30 décembre 2026)

Chaque test PostgreSQL reçoit une copie de la base, supprimée ensuite, et chaque suppression fait écrire tout le serveur sur le disque. Or le
conteneur de la CI est jeté à la fin : cette attente ne protégeait rien. Pendant les tests et les parcours, `sansAttendreLeDisque`
(`tests/postgres/connexion.ts`) la coupe, dans GitHub Actions et sur `localhost` seulement, puis la remet : l'exercice de restauration garde un
vrai disque.

| Commit     | Contrôle    | Tâche `postgres`     | dont tests | dont parcours                                     |
| ---------- | ----------- | -------------------- | ---------- | ------------------------------------------------- |
| `0788f06c` | 3/4         | 25 min, **coupée**   | 5 min 42 s | 17 min 12 s sans finir : 522 sur 656, aucun échec |
| `339e7a49` | 52846859055 | 20 min 17 s, réussie | 3 min 24 s | 15 min 08 s : 639 réussis, 17 ignorés, sur 656    |

`339e7a49` est `0788f06c` plus ce seul changement. Aucun test, aucune attente, aucune liste de parcours n'a changé. Ce que cela ne prouve pas :
la tenue des données après une coupure de courant, qui n'était pas essayée avant non plus. La vitesse dépend toujours de la machine reçue : si la
marge de cinq minutes disparaît, le partage ci-dessous reste prêt.

## Pourquoi ce partage avait été préparé

La tâche `postgres` est coupée à 25 minutes. Trois fois de suite, elle l'a été avant la fin, sans un seul échec : les derniers parcours
n'ont pas été joués, donc le commit n'est pas prouvé.

| Commit     | Contrôle    | Tâche `postgres`     | dont tests | dont parcours                                         |
| ---------- | ----------- | -------------------- | ---------- | ----------------------------------------------------- |
| `107a04c6` | 52380302016 | 16 min 15 s, réussie | 3 min 19 s | 11 min 05 s                                           |
| `764545d7` | 52522568030 | 18 min 21 s, réussie | 3 min 42 s | 13 min 05 s : 608 réussis, 14 ignorés, sur 622        |
| `1781248d` | 52527052710 | 25 min, **coupée**   | 4 min 47 s | 18 min 12 s sans finir : 605 sur 628, 23 sans verdict |
| `0baa89d7` | 52577171713 | 25 min, **coupée**   | 5 min 03 s | 18 min 08 s sans finir : 607 sur 624, 17 sans verdict |
| `afcdf3cb` | 52663744162 | 25 min, **coupée**   | 4 min 55 s | 18 min 15 s sans finir : 608 sur 630, 22 sans verdict |

La vitesse dépend de la machine reçue : 1,25 s par parcours sur celle de `764545d7`, 1,79 s sur celle de `afcdf3cb`. Avec 630 parcours, une
machine lente ne peut pas finir dans le temps permis. Allonger la limite cacherait le problème sans le régler.

## Ce qui changerait

La tâche `postgres` garde les migrations, les tests, l'exercice de restauration et la répétition de migration. Une tâche
`parcours-postgres` joue les mêmes parcours en deux moitiés (`--shard=1/2` et `--shard=2/2`). Chacune a sa base, son serveur, ses
courriels et son contrôle de démarrage. Si une moitié échoue, l'autre va au bout.

## Aucun parcours perdu ni doublé

Un script compare la liste complète et les deux moitiés, parcours par parcours, sur n'importe quel commit :

```
node scripts/verifier-partage-parcours.mjs                 # la copie de travail
node scripts/verifier-partage-parcours.mjs --commit <sha>  # un commit précis
```

Il compte les manquants, les doublons et les surplus, écrit l'empreinte SHA-256 de chaque liste triée et vérifie que
`ci-partage-parcours-postgres.diff` s'applique encore, en autant de parties. Il finit en erreur au moindre écart.

| Commit     | Complète | Moitié 1 | Moitié 2 | Manquants, doublons, surplus | Empreinte de la liste complète |
| ---------- | -------- | -------- | -------- | ---------------------------- | ------------------------------ |
| `764545d7` | 622      | 311      | 311      | 0                            | `58af277e1dc5b961…`            |
| `afcdf3cb` | 630      | 315      | 315      | 0                            | `fbc2f01df1aa7b8c…`            |

La liste change à chaque parcours ajouté. **Rejouer le script sur le commit exact avant d'appliquer le changement.**

Deux moitiés ont aussi été jouées en local le 29 décembre 2026, chacune sur une base vidée, avec 3 processus comme en ligne, sur
`18f6a020` : 262 réussis et 1 ignoré dans chaque moitié, sans échec, en 5 min 13 s et 4 min 33 s.

La base doit s'appeler `runax_e2e` sur chaque machine, comme dans le dossier préparé : un premier essai avec un autre nom a fait échouer deux
parcours, parce que l'aperçu de course ne s'ouvre que sur cette base jetable.

## Gain et coût

- **Estimation, non mesurée en ligne** : 315 parcours prennent 6 min 34 s sur la machine rapide et 9 min 24 s sur la lente, plus environ
  2 minutes de préparation. Chaque moitié finirait donc entre 9 et 12 minutes, et `postgres` entre 5 et 8. Playwright partage par nombre de
  parcours, pas par durée : une moitié peut être plus longue.
- **Machines** : trois au lieu d'une pour PostgreSQL. La préparation (installation, construction, navigateur) est refaite deux fois.
- **Argent** : 0 $, tant que le dépôt est public. La [documentation de GitHub][runners] dit les machines standard gratuites et sans limite pour
  les dépôts publics, et `ubuntu-latest` en est une. Le relevé de GitHub sur le contrôle 52380302016 le confirme : 3 tâches, 0 minute
  facturable. Vérifié le 29 décembre 2026. Si le dépôt devient privé, chaque minute comptera : revoir ce choix avant.
- **Contrôles obligatoires** : `main` n'a aujourd'hui aucune règle de protection. Rien d'autre à changer.

[runners]: https://docs.github.com/en/actions/reference/runners/github-hosted-runners

## Appliquer, puis revenir en arrière

Le changement exact est dans `ci-partage-parcours-postgres.diff`. Après l'accord : `git apply docs/operations/ci-partage-parcours-postgres.diff`,
un commit pour lui seul, puis relire les trois tâches en ligne. Retour : annuler ce commit. Rien d'autre n'en dépend.
