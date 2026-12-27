# PERF-01 — sélection stable de l'effort Riegel, évaluation locale

**Statut : proposition indépendante mesurée, à contre-vérifier.** Registre [#46, 8112037732](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112037732). Base `0f1b7a67702899e0cb405f76de4759db41f8a984` (harnais Phase III ; parent applicatif 937bbe30), arbre `e22b053e8902abf410ce8f8342e8d54273b6d43c`. Candidat Phase II figé, aucune fusion, déploiement, dépense ou activation. Pas de cache partagé, changement de coefficient, règle scientifique ou politique d'autorisation.

## Changement circonscrit

[`choisirEffortPrediction`](../../lib/intelligence/prediction-course.ts) privilégie toujours le test humain admissible le plus récent, puis protocole ascendant, puis premier test à égalité complète ; cette partie n'est pas modifiée. Pour le journal, remplacer uniquement le filtrage suivi d'un tri (qui recalculait l'équivalent 10 km à chaque comparaison) par une passe de sélection. Chaque effort satisfait le **même** prédicat `effortPredictionValide` avant une unique évaluation Riegel. Garder le minimum selon le comparateur historique : équivalent croissant, date décroissante, et aucune substitution pour une égalité exacte. Une absence d'effort reste null. L'identité de l'objet retenu, sa source et ses champs restent intacts ; les entrées ne sont pas modifiées.

Coût : une passe linéaire, une clé calculée au plus par effort admissible et pas de tableau de tri des efforts du journal ; l'algorithme de sélection des tests reste inchangé. Le comparateur traite toujours la différence numérique puis la date. Domaine déjà protégé : distance finie ≥ 1 500 m, durée finie strictement positive, allure finie entre 150 et 720 s/km et date admissible ; si distance < 10 km, durée bornée et facteur Riegel fini, sinon facteur ≤ 1, ce qui empêche les infinis et NaN dans les clés de sélection des efforts admissibles. Les entrées extrêmes finies déjà acceptées, y compris clé minuscule et arrondi à zéro, ne sont pas exclues ici : la restitution existante reste responsable de l'abstention. Aucun changement de `predireRiegel`, `predireCourseIntelligence`, filtres, source, marge ou interprétation.

## Parité vérifiée sur le vrai point d'entrée

[Nouveau test indépendant](../../tests/unit/perf01-selection-riegel.test.ts) reproduit l'algorithme historique (filtre + tri), avec la formule/predicat existants inchangés ; il ne réutilise pas la nouvelle sélection. Cas explicites : vide, Strava, doublon, sport, dates invalides/futures, distances/durées non finies et hors bornes, priorité des tests validés, dates et protocole, choix stable et identité en cas d'égalité, bornes exactes d'allure et distance, valeur finie extrême. 120 mélanges déterministes (journal seul, avec tests humains, ordre inverse) comparent l'effort complet et sa restitution canonique sur 7 cibles × 2 contextes d'interruption, avec objets/entrées gelés. Le test initial a corrigé **avant modification** une hypothèse erronée du test : à distance `Number.MAX_VALUE`, la clé reste positive (~1,6e-15), c'est son arrondi qui vaut zéro, pas la clé brute.

- Tests nouveaux contre version historique : 5/5 réussis après cette correction d'attente.
- Après patch : 19/19 ciblés (nouveaux tests, `prediction-parite`, `parite-prediction-services`).
- `npm test` en environnement sans secrets : 177 fichiers, 2 193 tests réussis. TypeScript complet, ESLint des deux fichiers, Prettier et contrôle de marque réussis. Aucune CI, base PG, HTTP/Playwright ni build de production exécutés pour ce lot pur.

## Mesure répliquée avant/après

Même [harnais OPS-III-04A](../../scripts/bench-phase3-fixtures.ts) inchangé sur le même environnement local :

```sh
node --expose-gc --import ./scripts/chargeur-ts.mjs scripts/bench-phase3-fixtures.ts
```

Mêmes 0/100/1 000/10 000 entrées fictives ; 10 échauffements puis 100 appels par taille et opération. Deux processus avant patch, deux après patch. Exécution séquentielle, même Linux x64/Node v24.24.0/V8 13.6.233.17-node.66, CPU AMD EPYC 9V74 80-Core Processor, parallélisme disponible 9. Démarrages avant : 2026-12-27T04:38:51.416Z, 2026-12-27T04:39:08.690Z. Après : 2026-12-27T04:40:36.385Z, 2026-12-27T04:40:53.525Z. Le champ Git de l'outil reste le SHA parent car le patch était dans l'arbre de travail avant publication ; blob local exact du moteur avant `d1130ce` (abrégé), après `37441b0cfe9986a9457e100570c9ef641502b76d`. Aucun fichier moteur hors sélection modifié.

### Latences réelles en millisecondes (p50 / p95, nearest-rank)

| Entrées brutes | Point d'entrée       | Avant A                | Avant B                | Après A                | Après B                |
| -------------: | -------------------- | ---------------------- | ---------------------- | ---------------------- | ---------------------- |
|              0 | Charge+volume        | 0.002634 / 0.006239    | 0.002704 / 0.007751    | 0.002624 / 0.005989    | 0.002714 / 0.007902    |
|              0 | Intelligence+contrat | 0.024817 / 0.084828    | 0.024246 / 0.064768    | 0.034772 / 0.081372    | 0.025008 / 0.065479    |
|              0 | Sélection effort     | 0.000521 / 0.001192    | 0.000521 / 0.000971    | 0.000511 / 0.000821    | 0.000351 / 0.000802    |
|            100 | Charge+volume        | 0.012770 / 0.049114    | 0.008373 / 0.029354    | 0.008563 / 0.066801    | 0.008342 / 0.043085    |
|            100 | Intelligence+contrat | 1.012635 / 2.119052    | 1.051915 / 1.947684    | 1.033597 / 1.711288    | 0.982581 / 1.396405    |
|            100 | Sélection effort     | 0.190157 / 0.355365    | 0.186991 / 0.337778    | 0.182265 / 0.368766    | 0.184629 / 0.388396    |
|           1000 | Charge+volume        | 0.043365 / 0.131318    | 0.042914 / 0.132379    | 0.044307 / 0.130927    | 0.045669 / 0.144538    |
|           1000 | Intelligence+contrat | 9.202069 / 14.384234   | 8.896132 / 11.434486   | 8.933047 / 20.059891   | 8.458921 / 13.077684   |
|           1000 | Sélection effort     | 2.213329 / 3.194538    | 2.384593 / 3.746304    | 1.961858 / 3.318443    | 1.772292 / 2.128369    |
|          10000 | Charge+volume        | 0.222105 / 0.345611    | 0.289867 / 0.436667    | 0.315195 / 1.002301    | 0.256247 / 0.850382    |
|          10000 | Intelligence+contrat | 99.570700 / 144.857079 | 95.727123 / 122.561922 | 91.155465 / 152.902871 | 92.979592 / 155.843621 |
|          10000 | Sélection effort     | 25.613292 / 33.393756  | 26.727621 / 31.333859  | 19.768601 / 38.978350  | 19.542693 / 22.535482  |

Données métier des quatre processus identiques pour tous les champs récapitulés : compte, charge 7 jours et son état, connu/inconnu, volume 7 jours et son état, score et estimation cible. À 10 000 entrées, 8 104 courses admissibles pour la sélection ; charge partielle 67 280 (376/32), estimation fictive 3 399 s, score indisponible. Aucun gain de forme sportive ni calibration déduit.

### Heap V8 échantillonné sur 10 000 entrées (octets, maximum après appel / delta après GC)

| Point d'entrée       | Avant A           | Avant B           | Après A           | Après B           |
| -------------------- | ----------------- | ----------------- | ----------------- | ----------------- |
| Charge+volume        | 29536736 / +5312  | 29560032 / +15792 | 29577928 / +29728 | 29564360 / +38544 |
| Intelligence+contrat | 82862968 / +29416 | 82888112 / +29416 | 80536336 / +9256  | 81957824 / +24256 |
| Sélection effort     | 82681912 / +4952  | 82682152 / +4952  | 82637256 / +944   | 82471056 / +984   |

Le maximum échantillonné n'est pas le pic RSS ni la totalité des allocations ; les deltas après GC peuvent être positifs ou négatifs, pas de conclusion de fuite mémoire. La variabilité du CPU partagé, JIT et auto-GC n'est pas contrôlée. La mesure de sélection est isolée; ses durées ne sont pas additives avec celles de l'assemblage.

### Contre-épreuve appariée du sous-chemin

Les p50 de sélection à 10 000 diminuent dans les deux processus (25,613 → 19,769 ms ; 26,728 → 19,543 ms). Les p50 de l'assemblage diminuent plus modestement (99,571 → 91,155 et 95,727 → 92,980 ms). **Le p95 de l'assemblage n'est pas amélioré de façon démontrée** : 144,857/122,562 avant, 152,903/155,844 après. Les p95 de sélection sont aussi variables entre processus. Pour mieux contrôler la contention, ajouter une comparaison locale, dans le même processus, oracle historique vs nouveau point d'entrée, ordre alterné A/B puis B/A. Même fixture à 10 000 entrées, 8 104 admissibles, copies des efforts dans les deux voies, 10 échauffements et 100 paires chronométrées; assertions de parité hors chronométrage.

| Processus | Historique p50 / p95 ms | Nouveau p50 / p95 ms  | Médiane des différences appariées ms | Nouveau plus rapide |
| --------- | ----------------------- | --------------------- | -----------------------------------: | ------------------: |
| A         | 34.778373 / 46.289387   | 24.932346 / 37.032857 |                             8.348739 |              94/100 |
| B         | 40.522142 / 43.823103   | 31.638067 / 35.810965 |                             8.388267 |              95/100 |

Le sous-chemin est raisonnablement amélioré en médiane sur cette fixture (preuve appariée et deux passes indépendantes), et p95 apparié amélioré dans ces deux seules passes. Cela justifie une contribution indépendante, **pas** une garantie de débit ou validation performance globale. Mesure à renouveler sur futur candidat commun avec charge contrôlée avant tout objectif p95 HTTP, PG et navigateur. Les effets de contention globale ne doivent pas être attribués au seul patch. Aucune modification des automatisations ou CI.

### Reproduire la contre-épreuve appariée

Depuis la racine du lot modifié, copier le script suivant dans un fichier temporaire (p. ex. `/tmp/perf01-paired.mjs`) puis le lancer avec `node --expose-gc --import ./scripts/chargeur-ts.mjs /tmp/perf01-paired.mjs`. Deux processus, pas de réseau.

```js
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const load = (p) => import(pathToFileURL(path.join(process.cwd(), p)).href);
const { choisirEffortPrediction, effortPredictionValide } = await load('lib/intelligence/prediction-course.ts');
const { predireRiegel } = await load('lib/domain/riegel.ts');
const { seancesAutorisees } = await load('lib/intelligence/filtres.ts');
const JOUR = '2026-12-26';
const sorties = Array.from({ length: 10000 }, (_, i) => ({
  date: new Date(Date.parse(JOUR + 'T00:00:00Z') - (i % 140) * 86400000).toISOString().slice(0, 10),
  distanceM: 4500 + (i % 1000),
  dureeS: (30 + (i % 10)) * 60,
  rpe: i % 13 === 0 ? null : 3 + (i % 6),
  doublonDe: i % 17 === 0 ? 'synthetique' : null,
  sport: i % 19 === 0 ? 'marche' : 'course',
  origine: i % 11 === 0 ? 'strava' : i % 3 === 0 ? 'fichier' : 'saisie',
}));
const retenues = seancesAutorisees(sorties, JOUR);
const hist = () => {
  const efforts = retenues.map((s) => ({ ...s }));
  const candidats = efforts.filter((e) => effortPredictionValide(e, JOUR));
  const meilleur = [...candidats].sort(
    (a, b) =>
      predireRiegel(a.dureeS, a.distanceM / 1000, 10) - predireRiegel(b.dureeS, b.distanceM / 1000, 10) ||
      b.date.localeCompare(a.date),
  )[0];
  return meilleur ? { effort: meilleur, source: 'effort-journal' } : null;
};
const nouveau = () =>
  choisirEffortPrediction(
    retenues.map((s) => ({ ...s })),
    [],
    JOUR,
  );
const attendu = hist();
assert.deepEqual(nouveau(), attendu);
const chrono = [[], []],
  ops = [hist, nouveau];
for (let i = 0; i < 10; i++) {
  for (const j of i % 2 ? [1, 0] : [0, 1]) assert.deepEqual(ops[j](), attendu);
}
global.gc();
for (let i = 0; i < 100; i++) {
  for (const j of i % 2 ? [1, 0] : [0, 1]) {
    const t = performance.now(),
      result = ops[j]();
    chrono[j].push(performance.now() - t);
    assert.deepEqual(result, attendu);
  }
}
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.ceil(a.length * p) - 1];
console.log(
  JSON.stringify(
    {
      dateUtc: new Date().toISOString(),
      n: retenues.length,
      iterations: 100,
      warmups: 10,
      ordre: 'alterné',
      hist: { p50: q(chrono[0], 0.5), p95: q(chrono[0], 0.95) },
      nouveau: { p50: q(chrono[1], 0.5), p95: q(chrono[1], 0.95) },
      p50DeltaPair: q(
        chrono[0].map((v, i) => v - chrono[1][i]),
        0.5,
      ),
      nouveauPlusRapide: chrono[0].filter((v, i) => v > chrono[1][i]).length,
    },
    null,
    2,
  ),
);
```
