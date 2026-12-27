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
