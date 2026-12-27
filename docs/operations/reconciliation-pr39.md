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
- Le contrôle compose compare `schema_migrations` à la dernière migration présente dans `db/migrations/`, aujourd’hui `0028`.
- Les nouvelles semaines non comparables s’écrivent `charge: null`, `suffisant: false`.
- Aucun `UPDATE` ne convertit un zéro historique en `null`.
- Compatibilité ascendante : un ancien lecteur qui n’affiche la charge que si `suffisant` est vrai continue de masquer les semaines insuffisantes, que le zéro historique soit encore `0` ou qu’une nouvelle ligne soit `null`.
- Compatibilité descendante : un ancien écrivain qui écrit encore `0` avec `suffisant: false` reste accepté. L’affichage ne présente pas ce `0` comme une charge réelle.
- Un zéro réel (`suffisant: true`, charge Foster arrondie à 0) reste `0`.

## Coordination Codex

Audit lecture seule de la PR nº 36. Les branches `codex/*` ne sont ni fusionnées ni poussées. Les charges partielles, les durées absentes et l’exclusion Strava restent alignées côté PR nº 39.
