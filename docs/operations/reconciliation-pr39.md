# Réconciliation scientifique de la PR nº 39

Date : 27 décembre 2026.  
Branche : `cursor/phase2-scientific-core-moteurs`.  
Référence opérationnelle : `feature/challenges-and-recap` à `e2ec3f66` (PR nº 40 `f204dcc` et PR nº 22 `4b50826`).  
Lecture seule : `codex/benex-donnees-absentes` (`f7bc620`, PR nº 36). Aucune écriture sur `codex/*`, `main`, `gh-pages` ou `runax.ca`. Aucune fusion.

Aucun moteur n’est déclaré scientifiquement terminé.

## Ce qui est conservé

- Contrat à 4 états : `vide`, `indisponible`, `partielle`, `complete`.
- Charge Foster : `RPE × minutes`. Une durée ou un RPE absent reste `null`.
- Score : si une composante manque, `valeur: null`, `confiance: 'insuffisante'`, `etat: 'indisponible'`. Pas de renormalisation par `poidsConnus`.
- Convergence Intelligence et Performance Lab sur les mêmes jeux.
- Distinction entre zéro réel et donnée absente.
- Corrections de la PR nº 22 : `compterSeancesManquees`, `distanceCibleM: null`, `bilan-sans-mesure`, `allureRalentie`, `tests/e2e/administration-refus.spec.ts`, `allowedDevOrigins`.
- Verrou commercial : `SHOPIFY_CHECKOUT_ENABLED`, `STRIPE_PAYMENTS_ENABLED`, `SHOPIFY_PRODUIT_PUBLIE`, `SHOPIFY_PLAN_MENSUEL_VERIFIE` restent à `false` ; `activation-interdite`.

## Migration `0028_synthese_charge_nullable`

- `syntheses_hebdo.charge` passe de `INTEGER NOT NULL` à `INTEGER NULL`.
- Les nouvelles semaines non comparables s’écrivent `charge: null`, `suffisant: false`.
- Aucun `UPDATE` ne convertit un zéro historique en `null`.
- Compatibilité ascendante : un ancien lecteur qui n’affiche la charge que si `suffisant` est vrai continue de masquer les semaines insuffisantes, que le zéro historique soit encore `0` ou qu’une nouvelle ligne soit `null`.
- Compatibilité descendante : un ancien écrivain qui écrit encore `0` avec `suffisant: false` reste accepté. L’affichage ne présente pas ce `0` comme une charge réelle.
- Un zéro réel (`suffisant: true`, charge Foster arrondie à 0) reste `0`.

## Contrôle d’intégrité du schéma

Le job `docker-preprod` n’utilise plus `MAX(version)` ni le seul dernier fichier. `scripts/verifier-schema-migrations.mjs` compare l’ensemble exact des fichiers de `db/migrations/` à l’ensemble des versions de `schema_migrations`. Une table vide, un trou, une migration absente ou une version inconnue fait échouer le contrôle.

Preuve brute du trou `0027` alors que `MAX` resterait `0028` :

```
migrations_appliquees=0001,...,0026,0028
Nombre de migrations : 27 appliquée(s), 28 attendue(s).
Migration absente de schema_migrations : 0027.
EXIT_TROU:1
```

## Matrice de preuves — 7 scénarios

| Id  | Scénario                                              | Preuve automatisée                                                                                                        | Résultat lu                                                             |
| --- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1a  | Installation vierge `0001` → `0028`                   | `tests/postgres/migration-0028.test.ts`                                                                                   | 28 migrations, `charge` nullable, ensemble complet                      |
| 1b  | Passage `0027` → `0028` avec historiques `0` et `> 0` | même fichier                                                                                                              | migration `0028` seule appliquée                                        |
| 1c  | Conservation intégrale des lignes historiques         | même fichier                                                                                                              | `avant` = `apres` ; charges `[0, 300]` inchangées                       |
| 1d  | `0` réel distinct de `NULL` en écriture et lecture    | même fichier + `tests/unit/charge-nullable-compat.test.ts`                                                                | `charge: 0` et `charge: null` relus distinctement                       |
| 1e  | Migration manquante, trou ou échec                    | `tests/unit/verifier-schema-migrations.test.ts`, test postgres `1e`, script CLI                                           | trou `0027` : code 1 ; table vide : code 1                              |
| 1f  | Sauvegarde / restauration après `0028`                | test postgres `1f`                                                                                                        | `0`, `NULL`, `300` et `schema_migrations` identiques après restauration |
| 1g  | API, moteurs et interfaces                            | `tests/unit/charge-nullable-compat.test.ts`, `compatibilite-pr36-charges.test.ts`, `convergence-intelligence-lab.test.ts` | `null` ≠ `0` ; score indisponible sans renormalisation                  |

## Coordination Codex

Audit lecture seule de la PR nº 36. Les branches `codex/*` ne sont ni fusionnées ni poussées. Les charges partielles, les durées absentes et l’exclusion Strava restent alignées côté PR nº 39.
