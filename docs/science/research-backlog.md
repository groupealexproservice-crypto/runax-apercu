# Cas de référence indépendants — COORD-01

Source examinée `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Données synthétiques. Exécution isolée dans Node 24.24.0 des fonctions TypeScript chargeSeance et predireRiegel avec leurs constantes, extraites de lib/domain/charge.ts et lib/domain/riegel.ts. Résultat local de dix assertions réussies. Aucune suite applicative exécutée pour ce lot.

## SCI-01 — Zéro et indisponibilité

chargeSeance impose un RPE de 1 à 10. Un RPE de 0 sur 1 800 s produit null. Un RPE de 1 sur 1 s produit une charge arrondie à 0. Cette durée extrême sert uniquement à tester l’arrondi. Examiner les lecteurs Intelligence, Lab et la synthèse persistée avec suffisant vrai et faux. Vérifier qu’une absence ne devient jamais un zéro mesuré et que les anciens zéros ambigus ne sont pas réécrits. Documenter toute différence de domaine entre couches avant correction.

## ENG-01 — Bornes numériques

La fonction de domaine predireRiegel rejette une distance nulle mais renvoie NaN puis Infinity pour les deux dernières sondes. Le contrôle de cible dans lib/intelligence/prediction-course.ts filtre les valeurs non finies. Aucune anomalie visible en interface n’est démontrée. Inventorier les autres appels avant de proposer une garde. Tester séparément temps, source et cible non finis. Aucun résultat non fini ne doit être affiché ou persisté.

## Reproduction

Depuis la racine du commit examiné, dans Bash avec Node 24 et une copie de confiance, exécuter uniquement les deux fonctions isolées.

```bash
{
  sed -n '/^export const EXPOSANT_RIEGEL/p; /^export function predireRiegel/,/^}/p' lib/domain/riegel.ts
  echo
  sed -n '/^export const RPE_MIN/p; /^export const RPE_MAX/p; /^export function chargeSeance(/,/^}/p' lib/domain/charge.ts
  echo
  cat <<'JS'
import assert from 'node:assert/strict';
for (const [rpe, sec, expected] of [[5,1800,150],[null,1800,null],[5,NaN,null],[5,0,null],[0,1800,null],[1,1,0],[10,3600,600]]) {
  assert.equal(chargeSeance(rpe,sec),expected);
}
assert.equal(Math.round(predireRiegel(4800,16,10)),2917);
assert.equal(predireRiegel(4800,16,16),4800);
assert.throws(()=>predireRiegel(4800,0,10),RangeError);
console.log("10 assertions OK");
console.log(predireRiegel(4800,16,NaN),predireRiegel(4800,16,Infinity));
JS
} | node --input-type=module-typescript
```

## Actualisation des cas et nouveaux travaux — 27 décembre 2026

- SCI-01/B et ENG-01 : réparations indépendantes vérifiées en CI ([PR49](https://github.com/groupealexproservice-crypto/runax-apercu/pull/49), [PR48](https://github.com/groupealexproservice-crypto/runax-apercu/pull/48)). SCI-03 : douze scénarios exécutables réels sur PG et JSON ([PR52](https://github.com/groupealexproservice-crypto/runax-apercu/pull/52)). Aucune calibration clinique ou empirique déduite.
- SCI-04 (récupération), SCI-05 (innovation), design E06 : contributions attendues de ChatGPT, vérifier prise en charge réelle au registre avant de doubler les travaux. Ne pas présumer une réception.
- [Rapport charge/volume](https://github.com/groupealexproservice-crypto/runax-apercu/blob/0a491c2c23b937421f35a463625bd15e1c24dbed/docs/science/reports-mvp01-charge-volume.md) : provenance et abstention, tests synthétiques ; minimisation SQL dans PR60, limite lecture JSON complète documentée.
- [Race Strategy](https://github.com/groupealexproservice-crypto/runax-apercu/blob/003af1a80a6857114d09ae40c960683ffede8400/docs/strategy/race-mvp01-splits.md) : passages arithmétiques pour durée déclarée, aucun pronostic d'aptitude ni prescription.
- Digital Twin, biomécanique, prédictions, Risk Monitor : données synthétiques et contrôles d'invariants d'abord, limites épistémiques et validité empirique ensuite ; pas de mesures inventées ni annonces médicales. Toute nouvelle formule doit être sourcée, versionnée et reproductible, avec abstention explicite et comparaison aux mesures observables.
