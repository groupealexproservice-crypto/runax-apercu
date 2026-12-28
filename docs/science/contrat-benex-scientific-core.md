# BENEX SCIENTIFIC CORE — contrat et adaptateurs

Date : 26 décembre 2026.  
Branche : `feature/benex-revue-moteurs`, départ `decd190fb259bd5b3d33ca886597438da59ca2c3`.  
PR nº 36 lue seulement : `codex/benex-donnees-absentes` à `f7bc620ce21948d14d62bc2283c4eabba22a1d95`.  
Aucun moteur n’est déclaré terminé. `lib/performance-lab/` n’est pas supprimé. `lib/intelligence/performance-score.ts` n’est pas modifié : le défaut `s.rpe ?? 0` de ce fichier est attribué au pôle A.

Les chiffres viennent de sondes exécutées le 26 décembre 2026. Athlète fictif, jour `2026-12-26`, stockage JSON temporaire. Même jeu que l’inventaire `docs/science/benex-scientific-core.md`.

## 1. Contrat

Module : `lib/science/contrat.ts`.

Chaque lecture rend :

```ts
{
  (valeur, etat, unite, fenetre, sources, methode, provenance, connues, inconnues);
}
```

| État           | Sens                                                  | `valeur`                                     |
| -------------- | ----------------------------------------------------- | -------------------------------------------- |
| `complete`     | Toutes les séances retenues sont mesurées             | nombre, y compris un zéro réellement calculé |
| `partielle`    | Au moins une séance mesurée et au moins une inconnue  | somme connue seulement                       |
| `indisponible` | Des séances retenues existent, aucune n’est mesurable | `null`                                       |
| `vide`         | Aucune séance retenue dans la fenêtre                 | `null`                                       |

Une journée sans séance retenue n’atteste pas un repos : `lireChargeQuotidienne` rend `null` et `vide`, y compris si les seules sorties sont exclues. Le modèle courant ne stocke pas d’attestation de repos. Une charge de séance valide arrondie à zéro reste `0` et `complete`. Une comparaison n’utilise `valeur` que si `etat = complete` (`valeurComparable`). La monotonie et la contrainte requièrent 7 journées avec charge enregistrée calculable ; le rapport aigu/chronique requiert 28 journées couvertes. Cette règle ne certifie pas que toutes les activités ont été consignées : les sommes restent des charges enregistrées. Voir Foster (1998, https://pubmed.ncbi.nlm.nih.gov/9662690/), Foster et al. (2001, https://pubmed.ncbi.nlm.nih.gov/11708692/) et l’étude sur les données manquantes (2021, https://pubmed.ncbi.nlm.nih.gov/33971793/). Le ratio n’est pas un prédicteur de blessure (https://pubmed.ncbi.nlm.nih.gov/32502973/).

Méthode canonique de charge : `foster-rpe-minutes` (`chargeSeance`, RPE × minutes, arrondi). Pas de somme de RPE. Pas de `?? 0`.

Filtres canoniques : Strava exclu, doublon compté une fois, sport `course` exigé. Un sport absent n’est pas une course. Les origines `saisie` sont manuelles ; `fichier`, `direct` et `connecteur` sont importées.

La charge native Domaine décrit le journal personnel sur sept jours, du jour suivant la borne basse jusqu’au jour courant
à Montréal. Elle considère tous les sports et applique le dédoublonnage du journal personnel. Sa provenance couvre les
séances retenues, y compris celles dont la charge est inconnue, et compte les doublons ignorés dans la fenêtre. Les sorties
Strava du journal personnel peuvent figurer dans cette provenance. La lecture canonique destinée aux calculs IA continue
d’exclure ces sorties avant son propre dédoublonnage. Un [cas commun aux deux stockages](../../tests/partages/sci03-charge-fixtures.ts)
vérifie ces périmètres et leurs métadonnées sur des données fictives.

Chaque contrat serveur Intelligence ou Lab assemble ses lectures natives et canoniques dans un seul instantané du
stockage. La page Performance lit son journal, Lab v1, les moteurs et l’atelier dans le même instantané et fixe une
seule date civile. Les filtres du journal personnel et des calculs IA continuent de s’appliquer à leurs projections
respectives. Une écriture terminée pendant la première lecture devient visible à la lecture suivante. La
[suite de régression](../../tests/partages/science-lecture-coherente.ts) intercale une modification ou une suppression
réelle pendant la construction des réponses sur JSON et PostgreSQL. Elle vérifie aussi l’isolation des comptes et le
retrait du consentement.

Le même banc vérifie la sélection explicite d’une activité pour le coach avec un témoin fictif. Pendant la lecture de
Performance, une modification suivie d’une désélection conserve l’activité du propriétaire. Une suppression volontaire
la retire. Dans les deux cas, la nouvelle lecture du coach ne rend plus l’activité et le témoin confirme la révocation
de la sélection. Une charge sans effort noté reste indéterminée et conserve sa provenance.

## 2. Adaptateurs

| Fonction                       | Rôle                                                            |
| ------------------------------ | --------------------------------------------------------------- |
| `lireCanoniqueDepuisSeances`   | Même méthode, mêmes filtres                                     |
| `adapterDepuisIntelligence`    | Lit les séances, provenance `intelligence`                      |
| `adapterDepuisLab`             | Lit les séances, provenance `performance-lab`                   |
| `adapterDepuisDomaine`         | Lit les séances, provenance `domaine`                           |
| `adapterPerformanceLab`        | Garde `MoteursLab` intact et ajoute charge / volume contrat     |
| `envelopperChargeIntelligence` | Enveloppe la valeur native actuelle, sans la recalculer         |
| `envelopperSemaineDomaine`     | Enveloppe `semainesDe` actuel, sans changer la page Performance |

`assemblerIntelligence` applique le contrat au score : un score chiffré dont une composante manque devient `null`. `assemblerIntelligenceEtContrat` rend aussi la charge et le volume canoniques. `lireIntelligenceDe` passe par cet assembleur et ne rend que l’instantané historique. Les pages restent sur leurs fonctions actuelles.

Le score suit `docs/science/score-comparabilite.md`. Une composante absente rend le score contrat incomparable. Aucune renormalisation.

## 3. Sondes rejouées

### 3.1 Athlète de l’inventaire

- 24 déc. : 10 000 m, 2 400 s, RPE 7, saisie
- 22 déc. : 10 000 m, 3 600 s, RPE 4, saisie
- 20 déc. : 8 000 m, 2 400 s, RPE absent, saisie
- 18 déc. : marche 4 000 m, saisie
- 25 déc. : 21 000 m, 7 000 s, RPE 5, origine Strava

Aucune course Lab enregistrée.

| Indicateur                           | `decd190` cette branche                         | `f7bc620` PR 36                               |
| ------------------------------------ | ----------------------------------------------- | --------------------------------------------- |
| Intelligence `metres7` / séances     | 28 000 / 3                                      | 28 000 / 3                                    |
| Intelligence `charge7`               | 520                                             | 520, `charge7Etat = partielle`                |
| Intelligence athlète                 | 3 séances, 28 000 m                             | 3 séances, 28 000 m                           |
| Intelligence hub                     | 4 séances, 32 000 m, `stravaExclues = 0`        | identique                                     |
| Lab athlète                          | 5 séances, 53 000 m                             | 5 séances, 53 000 m                           |
| Lab hub                              | 5 séances                                       | 5 séances                                     |
| Semaine domaine, 7 jours             | 4 courses, 49 000 m, charge 1103, `sansRpe = 1` | mêmes nombres, `chargeEtat = partielle`       |
| `chargeCumulee` 7 j, courses         | fonction absente                                | valeur 1103, partielle, 3 connues, 1 inconnue |
| `chargeFenetre` sans durée           | 9                                               | 9                                             |
| `chargeFenetre` mixte                | 9                                               | 9                                             |
| `syntheseHebdo` une séance RPE 6     | `{ charge: 0, suffisant: false }`               | `{ charge: 0, suffisant: false }`             |
| Monotonie domaine                    | 0,759, contrainte 836,6                         | `donnees-incompletes`, monotonie `null`       |
| ACWR domaine et Intelligence         | `null`, historique court                        | `null`, historique court                      |
| Prédiction sans cible                | `null`                                          | `null`                                        |
| Prédiction Intelligence, cible 10 km | 2 400 s, effort du 24 déc.                      | 2 400 s                                       |
| Score Intelligence                   | `null`                                          | `null`                                        |

Foster des deux courses notées autorisées : 280 + 240 = 520. La marche du 18 déc. est hors fenêtre 7 jours (`date > 2026-12-19`).

### 3.2 Ajouts de provenance, même jour

Une sortie `fichier` le 24 déc. (5 000 m, 1 500 s, RPE 6) : Intelligence `metres7 = 33 000`, `charge7 = 670`, hub sources `{ saisie: 4, fichier: 1 }`. Lab compte 6 séances et 58 000 m. Semaine domaine : 5 courses, 54 000 m, charge 1253.

Prédiction Lab vers 10 km, cible fournie à la fonction : 3 188 s, source la sortie Strava du 25 déc. (`retenues[0]`). Intelligence : 2 400 s, meilleur équivalent 10 km autorisé.

Un doublon passé aux fonctions pures : Lab athlète 6 séances / 58 000 m ; Intelligence 4 / 33 000 m, facteur `doublon-ignore`.

## 4. Différences légitimes de périmètre

- Le journal domaine additionne la durée et, aujourd’hui, la charge de toutes les activités une fois, parce qu’une marche fatigue aussi (`lib/domain/comptage.ts`). Le volume en mètres reste limité aux courses.
- Le hub Intelligence compte les activités autorisées, marche comprise. Digital Athlete Intelligence ne compte que les courses autorisées.
- La semaine Performance est une fenêtre glissante de 7 jours, distincte de la semaine civile de `syntheseCharge`.
- Lab n’a ni ACWR ni monotonie. Score, récupération et adaptation n’existent que dans Intelligence.
- `fichier` est une origine autorisée, distincte de Strava.

## 5. Incohérences algorithmiques encore ouvertes

Indépendantes du score, laissé au pôle A :

1. `chargeFenetre` additionne encore les RPE seuls si une durée manque (`9` au lieu d’une lecture indisponible). Présent sur `decd190` et sur `f7bc620`.
2. `lireMoteursDe` et `semainesDe` de cette branche font `chargeSeance(...) ?? 0`. Une séance sans RPE devient une charge nulle. La semaine de l’athlète fictif affiche 1103, Strava compris.
3. Lab athlète, Lab hub et la prédiction Lab n’excluent pas Strava. La prédiction Lab prend la course la plus récente, Strava compris.
4. Intelligence `charge7 = 520` ignore la séance sans RPE sans exposer d’état partiel sur cette branche. PR 36 ajoute `partielle` mais garde la valeur 520.
5. `semainesDe` de PR 36 étiquette `partielle` tout en gardant 1103, Strava et marche de charge inclus.
6. `syntheseHebdo` rend encore `charge: 0` quand la semaine n’est pas suffisante, sur les deux têtes.
7. Hub Intelligence : `instantane.stravaExclues = 1` et `hub.stravaExclues = 0`, parce que l’assembleur retire déjà Strava avant `lireHub`.
8. Monotonie domaine actuelle traite un RPE absent comme une charge de jour 0. PR 36 refuse ce calcul. Intelligence annule déjà la monotonie si un jour actif n’a aucune charge calculable.
9. Totaux Intelligence `metres7 = 0` pour une fenêtre vide, alors que le contrat dit `vide` et `null`.

## 6. Résolution progressive

Sans reconstruire les huit moteurs, sans brancher encore les pages :

1. Contrat et adaptateurs : ce livrable.
2. Adaptateurs serveur branchés : `lib/serveur/science.ts`. Les pages historiques restent inchangées.
3. Retirer Strava et le `?? 0` des sommes Lab / domaine, derrière ces adaptateurs.
4. Unifier le choix d’effort de prédiction : autorisé, non doublon, course.
5. Corriger `chargeFenetre` : durée manquante → indisponible, plus de somme de RPE.
6. Distinguer le zéro sentinelle de `syntheseHebdo` par un champ d’état, sans migration générale du schéma dans ce jalon.
7. Aligner les compteurs Strava du hub.
8. Score : hors de cette branche, pôle A.

## 8. Suite pôle A — convergence native

Branche `cursor/phase2-scientific-core-moteurs`. `chargeFenetre` n’additionne plus les RPE. Une fenêtre incomplète n’est plus comparable. Le score natif exige les six composantes. `lireMoteursDe` exclut Strava, retient les courses, et n’utilise plus `chargeSeance(...) ?? 0`. `semainesDe` expose `chargeEtat` et n’écrit plus un zéro pour un RPE manquant. `syntheseHebdo` garde le zéro sentinelle persisté, avec `suffisant: false` dès que la semaine n’est pas complète. Voir aussi `docs/science/strava-exclusion.md`.

## 7. Ce qui n’est pas prouvé

- Aucun parcours navigateur.
- Sondes et tests serveur sur JSON temporaire, pas PostgreSQL.
- Les pages Performance et Intelligence n’appellent pas encore le contrat. Les lectures serveur dédiées l’exposent.
- PR 36 n’a pas été fusionnée ni modifiée.
