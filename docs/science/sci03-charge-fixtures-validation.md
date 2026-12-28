# SCI-03 — validation exécutable des références de charge

- Référence fonctionnelle : [SCI-03 LAB CONTRACT, e8d66b3e](https://github.com/groupealexproservice-crypto/runax-apercu/blob/e8d66b3e470ea327bc299b1676f3bbeb707a4ca2/docs/science/phase3-lab-contract.md).
- Base du code contrôlé : `937bbe30a32aa706906d29ee9a587b0e81dba5be`, arbre `86457442bdcdbef8af22593f1aa10cd64c1547f0`.
- Coordination : [registre #46 — attribution](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8111942397), [réservation](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8111953319).
- Suite exclusivement additive : [tests/unit/sci03-charge-references.test.ts](../../tests/unit/sci03-charge-references.test.ts). Aucun moteur, formule, schéma ni comportement applicatif modifié.

## Résultats vérifiables

Les 12 cas synthétiques sont testés à trois niveaux : noyau et adaptateurs purs ; projection réelle `versJournalPourIa` et agrégateur Intelligence ; services réels `lireContratIntelligenceDe`, `lireContratLabDe` et `lireContratDomaineDe` avec stockage JSON jetable. Les trois vues scientifiques canoniques sont comparées, sans revendiquer identité de tous leurs agrégats historiques natifs. L'agrégateur et l'enveloppe native Intelligence sont contrôlés pour la valeur, l'état et les comptes.

| Fixture | Attendu indépendant et obtenu sur les 3 niveaux | Connu/inconnu | Comparable |
| ------- | ----------------------------------------------- | ------------- | ---------- |
| F01     | 520, complete                                   | 2/0           | 520        |
| F02     | 520, partielle                                  | 2/1           | null       |
| F03     | null, indisponible                              | 0/1           | null       |
| F04     | null, vide                                      | 0/0           | null       |
| F05     | 0, complete                                     | 1/0           | 0          |
| F06     | 150, partielle                                  | 1/1           | null       |
| F07     | 150, partielle                                  | 1/1           | null       |
| F08     | 520, complete                                   | 2/0           | 520        |
| F09     | 520, complete                                   | 2/0           | 520        |
| F10     | 150, complete                                   | 1/0           | 150        |
| F11     | null, vide                                      | 0/0           | null       |
| F12     | 150, partielle                                  | 1/1           | null       |

Toutes les charges sont en points Foster (RPE × minutes, arrondi par séance), méthode `foster-rpe-minutes`. La fenêtre civile `(2026-12-19, 2026-12-26]` et le fuseau `America/Montreal` sont vérifiés explicitement, de même que les champs sources (origine, sports, saisies/imports, exclusions Strava, doublons). F10 vérifie aussi le passage de date entre UTC et Montréal : le 27 à 02 h UTC est encore le 26 à Montréal. Le noyau, la comparaison domaine, l'interne Intelligence et les trois adaptateurs sont invariants par inversion de l'ordre pour ces fixtures. Les provenance/fonction diffèrent conformément à la pile ; l'égalité métier utilise `lecturesEquivalentes` et vérifie les champs sources/fuseau séparément. La couverture dérivée des comptes est 2/3 pour F02 et null pour F04 ; ce ratio ne constitue ni un champ du DTO actuel ni une mesure de l'exhaustivité du journal.

### Résolution des points de priorité F02/F05/F07/F09

- **F02** : la somme connue 520 demeure partielle ; `valeurComparable`, `chargeComparable` et le champ `comparable` interne restent null.
- **F05** : 1 seconde × RPE1 produit mathématiquement 0 après arrondi. C'est un zéro calculé sur une séance connue, jamais un défaut d'information ; cas numérique synthétique, non représentatif d'une séance réelle.
- **F07** : une ligne interne avec RPE11 est retenue mais sa charge inconnue ; la somme 150 demeure partielle.
- **F09** : la sortie Strava (même jour, durée et distance que B, enregistrée auparavant) est exclue avant déduplication ; la projection réelle ne marque pas B comme doublon. Le compteur indique une exclusion et la charge 520 est inchangée. F08 utilise un identifiant de copie distinct ; la projection réelle déduit le doublon (règle existante), sans compter deux fois A. F11 confirme que Strava seul produit un journal canonique vide, pas une charge zéro.

### Données invalides et frontières

F06/F07/F12 injectent des lignes synthétiques directement dans le dépôt JSON pour vérifier le comportement défensif après la saisie. Elles ne représentent pas des valeurs autorisées au formulaire. F06 (durée absente), F07 (RPE11) et F12 (durée NaN) ne sont pas exclus comme séances par la projection ; ils restent présents, mais leur durée/RPE ne donne pas de charge. Le dépôt JSON garde F06 sans durée, F07 avec RPE11, et sérialise NaN en null (F12) ; ces représentations sont assertées. La lecture ne réécrit aucune ligne. Un compte témoin distinct conserve sa propre lecture de 150, complete.

PostgreSQL réel non contrôlé dans ce lot : pas de serveur ou de binaire `psql` disponible localement. La migration [0001](../../db/migrations/0001_schema_initial.sql) définit `duree_s double precision NOT NULL` ; [0010](../../db/migrations/0010_coeur_v1.sql) impose RPE null ou 1–10. Ne pas transposer les injections JSON en insertions normalement acceptées par PG : prévoir une recette isolée des cas valides et des refus F06/F07, et vérifier F12 (non-fini, type double precision) sur instance jetable. Aucun accès à une base ou compte réel. Aucun scénario clinique, physiologique, récupération, IA externe ou interface navigateur testé par ce lot ; aucune affirmation de validation des marqueurs de fatigue SCI-01/B.

## Commandes et portée

Depuis la copie isolée à la base exacte avec les deux nouveaux fichiers :

```sh
./node_modules/.bin/vitest run tests/unit/sci03-charge-references.test.ts
./node_modules/.bin/eslint tests/unit/sci03-charge-references.test.ts
npm run typecheck
npm run format:check
npm test
```

Vitest v5.1.2 : 37 cas SCI-03 (12 noyau/adaptateurs + 1 couverture explicite + 12 projection/moteur + 12 stockage/services). Régression complète : 2 225/2 225 tests, 177 fichiers, TypeScript, lint du nouveau fichier et format vérifiés. Aucun contrôle CI/PG/Playwright revendiqué pour ce lot purement additif. Aucune validation clinique, calibration ou garantie de performance. Aucune fusion, activation, dépense ni déploiement. Les futures comparaisons PG ou adaptations de DTO doivent faire l'objet d'une mission distincte.

## Provenance de la charge native sur sept jours

La lecture native Intelligence indique les origines et les sports des séances retenues dans les sept jours, y compris
celles dont la charge individuelle est inconnue. Les compteurs d’exclusion Strava et de doublons ignorés portent sur
cette même fenêtre. L’instantané conserve aussi son compteur Strava global, utilisé dans les explications du journal.

Le cas de référence combine une saisie, un import sans RPE, un doublon, une distance invalide et des exclusions Strava
aux bornes de la fenêtre. Les suites [JSON](../../tests/unit/sci03-charge-references.test.ts) et
[PostgreSQL](../../tests/postgres/sci03-charge-references.test.ts) vérifient également les métadonnées du contrat natif.
