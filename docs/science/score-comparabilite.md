# Score de performance — couverture, pondération, confiance, comparabilité

Date : 26 décembre 2026.  
Branche de ce document : `cursor/phase2-scientific-core-moteurs`, départ `feature/benex-revue-moteurs` à `9d41686`.  
Références lues seulement : `codex/benex-specifications-scientifiques` à `3bed031`, `codex/benex-donnees-absentes` à `f7bc620`.  
`lib/intelligence/performance-score.ts` applique désormais la règle de couverture complète. Aucun moteur n’est déclaré terminé.

Les chiffres viennent d’exécutions du 26 décembre 2026. Aucun moteur n’est déclaré terminé.

## 1. Couverture des données

Le score a six composantes : régularité, progression, performance, endurance, qualité, tolérance.

Sur `d12fa47` :

- la qualité vaut `avecRpe / recentes.length`, donc un RPE absent baisse la qualité au lieu de la rendre indisponible ;
- la tolérance devient `null` dès qu’un RPE manque dans la quinzaine ou la période d’avant ;
- le score reste un nombre.

Sur `feature/benex-revue-moteurs` à `633d146` :

- une qualité, une progression ou une tolérance manquante rend `valeur = null` ;
- le contrat `envelopperScore` marque alors `indisponible`.

## 2. Pondération

| Composante  | Poids |
| ----------- | ----- |
| Régularité  | 0,25  |
| Progression | 0,20  |
| Performance | 0,20  |
| Endurance   | 0,15  |
| Qualité     | 0,10  |
| Tolérance   | 0,10  |

Somme des poids : 1.

Sur `d12fa47`, si la tolérance est `null`, le calcul devient :

```
score = round(100 × somme pondérée des autres composantes / 0,9)
```

La tolérance sort du numérateur et le dénominateur passe de 1 à 0,9.

## 3. Confiance

Sur `d12fa47`, dès que le journal a au moins trois courses retenues :

- moins de 8 courses : `moyenne` ;
- 8 courses ou plus : `elevee`.

Cette confiance ne dépend pas de la disponibilité de la tolérance.

Sonde rejouée le 26 décembre 2026 sur `d12fa47`, jour `2026-12-26`. Journal exact : 8 courses, une par jour du 10 au 17 décembre, chacune 8 000 m, 2 400 s, RPE 5, sauf le 17 décembre où le RPE est `null`. Résultat : score `76`, confiance `elevee`, tolérance `null`, qualité `0,875`. Le même journal avec tous les RPE donne `72`, confiance `elevee`, tolérance `0,3`.

Un autre journal de 8 courses peut donner un autre score. Le chiffre `73` n’a pas été reproduit sur `d12fa47` avec le journal ci-dessus, ni avec les variantes 3 000 m, 5 000 m, 10 000 m et 12 000 m aux mêmes dates. Il n’est pas retenu.

Sur la branche de revue à `9d41686`, un score `null` portait déjà la confiance `insuffisante`. Un RPE manquant rendait le score incomparable. Une **durée** manquante pouvait encore faire basculer `chargeFenetre` vers une somme de RPE : le journal de hausse passait alors de **72** à **78**, confiance `moyenne`. Cette hausse artificielle est le défaut corrigé ici.

## 4. Calcul exécuté de renormalisation

Journal de hausse, jour `2026-12-26` :

- 1, 4 et 8 déc. : 5 000 m, 1 800 s, RPE 4
- 16, 20 et 24 déc. : 12 000 m, 3 600 s, RPE 8

Composantes communes lorsque tous les RPE sont présents :

- régularité 0,5
- progression 1
- performance 1
- endurance 0,4
- qualité 1
- tolérance 0,3

Somme pondérée hors tolérance : 0,685.

| Lecture                                            | Score  | Confiance    |
| -------------------------------------------------- | ------ | ------------ |
| Tolérance connue et basse, `d12fa47`               | 72     | moyenne      |
| Mêmes composantes, tolérance omise, ÷ 0,9          | 76     | —            |
| Même journal sauf RPE absent le 24 déc., `d12fa47` | 74     | moyenne      |
| Même journal complet, branche courante             | 72     | moyenne      |
| RPE absent le 24 déc., branche courante            | `null` | insuffisante |

À composantes identiques par ailleurs, retirer la tolérance basse 0,3 et renormaliser fait passer le score de **72 à 76**. L’absence de donnée améliore donc artificiellement le score de 4 points.

Le journal où seul le dernier RPE manque n’est pas strictement identique sur `d12fa47`, parce que la qualité tombe à 0,833. Même dans ce cas, le score passe de 72 à **74**. L’amélioration artificielle reste visible.

Si la tolérance connue vaut 1, le score complet serait 78. La renormalisation à 76 resterait alors sous ce plafond, mais elle resterait au-dessus du score à tolérance basse. Deux athlètes ne sont plus comparables : celui dont la tolérance manque peut afficher plus que celui dont la hausse de charge est mesurée.

## 5. Défaut de comparabilité

La renormalisation de `d12fa47` est un défaut de comparabilité. Une donnée absente ne doit pas produire un score plus haut qu’une tolérance connue et basse, ni conserver une confiance moyenne ou élevée.

## 6. Règle appliquée

Cette règle est exprimée dans `lib/science/score.ts` **et** dans le moteur natif `scorePerformance`.

1. Couverture complète exigée : les six composantes connues.
2. Si une composante manque, le score est `indisponible` et `valeur = null`.
3. Aucune division par `0,9` ni par un autre poids restant.
4. `valeurComparable` n’accepte le score que si l’état est `complete`.
5. La confiance est `insuffisante` dès que le score est incomparable. Elle ne peut pas rester `moyenne` ou `elevee`.
6. La tolérance n’utilise que des charges Foster comparables (`complete`). Une durée absente ne produit ni 5, ni une somme de RPE.

Sonde rejouée après correction, même journal de hausse, jour `2026-12-26` :

| Lecture                      | Score  | Confiance    | État           |
| ---------------------------- | ------ | ------------ | -------------- |
| Journal complet              | 72     | moyenne      | `complete`     |
| RPE absent le 24 déc.        | `null` | insuffisante | `indisponible` |
| Durée absente le 24 déc.     | `null` | insuffisante | `indisponible` |
| Même journal + sortie Strava | 72     | moyenne      | `complete`     |

Ajouter une donnée manquante ne peut plus augmenter le score.

## 7. Intégration serveur

`lib/serveur/science.ts` expose :

- `lireContratIntelligenceDe`
- `lireContratLabDe`
- `lireContratDomaineDe`

Les pages `/mon-espace/intelligence` et `/mon-espace/performance` appellent encore les lectures historiques. `lireIntelligenceDe` assemble désormais via `assemblerIntelligenceEtContrat` et ne rend que l’instantané historique. `lib/performance-lab/` reste en place. `chargeFenetre` n’additionne plus les RPE seuls. `semainesDe` n’écrit plus un zéro pour une charge manquante. `syntheseHebdo` conserve le champ persisté non nullable, mais `suffisant` devient faux dès que la couverture est incomplète. Compatibilité PR nº 36 : `tests/unit/compatibilite-pr36-charges.test.ts`. Convergence Intelligence / Lab : `tests/unit/convergence-intelligence-lab.test.ts`.
