# Score de performance — couverture, pondération, confiance, comparabilité

Date : 26 décembre 2026.  
Branche de ce document : `feature/benex-revue-moteurs`.  
Référence lue seulement : `feature/grok-super-lab-a` à `d12fa476fec7cd757c44619747a29be0b6561d8e`.  
Cette branche du pôle A n’a pas été modifiée. `lib/intelligence/performance-score.ts` de la branche courante n’a pas été reconstruit.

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

Sur la branche courante, un score `null` porte la confiance `insuffisante`.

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

## 6. Règle recommandée

Cette règle est exprimée dans `lib/science/score.ts`. Elle ne recalcule pas le score natif.

1. Couverture complète exigée : les six composantes connues.
2. Si une composante manque, le score contrat est `indisponible` et `valeur = null`.
3. Aucune division par `0,9` ni par un autre poids restant.
4. `valeurComparable` n’accepte le score que si l’état est `complete`.
5. La confiance ne peut pas être `elevee` tant que la couverture est incomplète. Tant que le moteur natif n’applique pas cette règle, le contrat refuse simplement la comparaison.

## 7. Intégration serveur

`lib/serveur/science.ts` expose :

- `lireContratIntelligenceDe`
- `lireContratLabDe`
- `lireContratDomaineDe`

Les pages `/mon-espace/intelligence` et `/mon-espace/performance` appellent encore les lectures historiques. `lireIntelligenceDe` assemble désormais via `assemblerIntelligenceEtContrat` et ne rend que l’instantané historique. `lib/performance-lab/` reste en place. `chargeFenetre` et `syntheseHebdo` ne sont pas corrigés ici.
