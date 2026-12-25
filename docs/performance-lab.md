# Performance Lab

Laboratoire numérique de performance : mesurer, comprendre et suivre sa progression, puis préparer ses courses avec son entraîneur. Plan de travail : `docs/plans/2026-12-25-performance-lab.md`. Branche `feature/performance-lab`. Rien n'est en ligne.

## Trois natures, toujours dites

| Nature       | Ce que c'est                                                                                                | Exemple                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Mesurée**  | Lue par un instrument ou relevée par un laboratoire                                                         | FC maximale d'un capteur, VO₂ max d'une épreuve d'effort |
| **Déclarée** | Donnée par la personne, sans preuve                                                                         | « Ma FC de repos est de 48 »                             |
| **Estimée**  | Calculée par une formule, sur le site ou dans une montre ; elle a une méthode, une source et une fourchette | Allure au seuil tirée d'un 10 km, VO₂ max d'une montre   |

Le serveur décide de la nature, d'après l'indicateur et sa source. Personne ne la choisit dans une liste.

## Audit : ce qui existait le 25 décembre 2026

| Demandé                | Existant                                                                            | Ce qui change                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Profil de performance  | Profil du coureur, records, charge et volumes, chacun sur sa page                   | Une page qui les réunit, avec la nature, la date et la source de chaque nombre           |
| Mesures physiologiques | Fréquence cardiaque moyenne et maximale d'une sortie importée, avec accord          | Historique des mesures, chiffré, avec un accord propre                                   |
| Tests sportifs         | Aucun                                                                               | Protocoles approuvés par un professionnel, tests, comparabilité                          |
| Comparaison de séances | Prévu et réalisé d'une séance à répétitions                                         | Deux sorties côte à côte, avec ce qui empêche de les comparer                            |
| Allures                | Calculées à chaque lecture, d'après la dernière sortie proche d'une distance connue | Une référence en vigueur, expliquée, versionnée, que la personne accepte et peut annuler |
| Proposition d'un coach | Un écart en secondes, accepté ou refusé, sans raison ni retour                      | Une raison obligatoire, l'historique des versions et un retour exact                     |
| Espace du coach        | Programmes, alertes, plans d'une personne suivie                                    | Tableau des athlètes, données à examiner, revue des tests et des propositions            |
| Courses                | Événements de la communauté, aucune course personnelle                              | Calendrier, scénarios d'allure, ravitaillement, bilan d'après-course                     |
| Professionnels         | Aucun                                                                               | Accès par rubrique, à durée choisie, que la personne ouvre et ferme                      |
| Données sensibles      | Accord exprès, effacement au retrait ; valeurs en clair en base                     | Chiffrement des mesures, des résultats et des rapports                                   |

## Modèles demandés et leur place

| Modèle de la directive      | Ici                                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `AthletePerformanceProfile` | Vue calculée à la lecture (`profilPerformance`) : elle suit une sortie corrigée ou supprimée                           |
| `PerformanceSnapshot`       | L'état figé dans un rapport (`rapports`) ; aucune copie automatique, pour qu'une donnée supprimée disparaisse vraiment |
| `TestProtocol`              | `protocoles`                                                                                                           |
| `TestSession`               | `tests_sportifs`                                                                                                       |
| `Measurement`               | `mesures`                                                                                                              |
| `ActivityComparison`        | `comparaisons`                                                                                                         |
| `CoachReview`               | `revues`                                                                                                               |
| `RaceStrategy`              | `strategies_course`                                                                                                    |
| `PerformanceReport`         | `rapports`                                                                                                             |

## Méthodes et sources

Relues le 25 décembre 2026. Chaque estimation affichée cite la sienne.

| Méthode                             | Ce que dit la source                                                                                                                                                                                                                                                       | Ce que le Lab en fait                                                                |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Temps sur une autre distance        | [Vickers et Vertosick, 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5000509/) : 2 303 coureurs amateurs. La formule de Riegel est bien calée jusqu'au semi ; au marathon, elle est trop rapide d'au moins 10 min pour la moitié d'entre eux                              | Une fourchette, jamais un seul temps ; au marathon, l'avertissement est écrit à côté |
| Seuil sur le terrain                | [McGehee et coll., 2005](https://pubmed.ncbi.nlm.nih.gov/16095403/) : 27 coureurs et triathlètes. Contre-la-montre de 30 min : erreur type de 0,21 m/s et de 8 battements par minute                                                                                       | Valeur « estimée », avec cette erreur                                                |
| Écart entre deux courses            | [Hopkins et Hewson, 2001](https://pubmed.ncbi.nlm.nih.gov/11528349/) : de 1,2 à 4,2 % d'une course à l'autre chez les plus rapides, davantage chez les autres. [Laursen et coll., 2007](https://pubmed.ncbi.nlm.nih.gov/17762371/) : 2,0 % sur un contre-la-montre de 5 km | Sous 2 %, l'écran dit « variation habituelle », pas « progrès »                      |
| Fréquence cardiaque à allure égale  | [Lamberts et coll., 2004](https://pubmed.ncbi.nlm.nih.gov/15320683/) : 5 ± 2 battements par minute d'un jour à l'autre, même heure, même allure                                                                                                                            | Sous 7 battements, l'écran dit « variation habituelle »                              |
| Pente                               | [Minetti et coll., 2002](https://pubmed.ncbi.nlm.nih.gov/12183501/) : coût de la course de −45 à +45 %, 10 coureurs sur tapis                                                                                                                                              | Scénario « effort constant » ; le gain en descente est plafonné                      |
| Chaleur                             | [Mantzios et coll., 2022](https://pubmed.ncbi.nlm.nih.gov/34652333/) : 1 258 courses. Conditions favorables de 10 à 17,5 °C ; au-delà, 0,3 à 0,4 % par degré de l'indice WBGT                                                                                              | Un repère à côté du scénario, sans changer l'objectif de la personne                 |
| Taux de sudation                    | [Armstrong, 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8001428/) : masse perdue + eau bue − urine, par heure ; boire toujours moins que ce taux                                                                                                                        | Le calcul se fait à l'écran ; seul le taux est gardé, jamais le poids                |
| Glucides                            | [Burke et coll., 2011](https://pubmed.ncbi.nlm.nih.gov/21660838/) : 30 à 60 g par heure ; au-delà de 2 h 30, jusqu'à 90 g                                                                                                                                                  | Un repère à côté de ce que la personne a testé                                       |
| Charge ressentie                    | [Halson, 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4213373/) : effort de 1 à 10 × minutes, méthode de Foster                                                                                                                                                          | Déjà utilisée par la page Charge ; reprise pour comparer deux blocs                  |
| Charge récente et charge habituelle | [Impellizzeri et coll., 2020](https://pubmed.ncbi.nlm.nih.gov/32502973/) : le rapport entre les deux ne permet pas de prédire une blessure                                                                                                                                 | Aucune alerte de blessure n'en est tirée                                             |

Aucune de ces études ne porte sur les membres du site. Elles donnent un ordre de grandeur, pas une règle pour une personne.

## Références publiques

Lues le 25 décembre 2026 : [Campus Coach](https://www.campus.coach/), [Runna](https://www.runna.com/), [COROS](https://coros.com/), [Garmin](https://www.garmin.com/), [INSCYD](https://inscyd.com/), [TrainingPeaks](https://www.trainingpeaks.com/), [Precision Fuel & Hydration](https://www.precisionhydration.com/). Aucun code, texte ou visuel n'en est repris ; aucune n'est partenaire.

- **Repris comme besoin** : revoir le plan après une séance, un test guidé, la charge dans le temps, un rapport de laboratoire lisible, s'entraîner à se ravitailler, une fiche d'après-course.
- **Fait autrement** : plusieurs de ces outils donnent une estimation (VO₂ max, seuil, temps de course) sans toujours dire d'où elle vient. Ici, la nature, la date et la source sont écrites à côté de chaque nombre, et l'écran se tait quand les données ne suffisent pas.

## Décisions

1. **Un accord propre.** Les mesures et les tests demandent l'accord `performance-lab`, distinct de celui de la fréquence cardiaque des sorties. Le retirer efface les mesures, les tests et les essais de ravitaillement.
2. **Chiffrement.** Les valeurs de santé, les résultats et les rapports sont chiffrés (AES-256-GCM) avant d'atteindre la base ; la clé vit dans l'environnement du serveur. Un jeton n'est lisible que pour sa ligne.
3. **Le poids n'est pas gardé.** Il sert au taux de sudation, dans le navigateur, puis s'oublie. Le site n'en a pas besoin pour le reste, et son suivi peut nuire.
4. **Une correction n'efface pas l'histoire.** Corriger une mesure en crée une nouvelle ; l'ancienne reste visible dans l'historique, avec sa raison.
5. **Pas de note globale.** Ni « forme », ni « score » : des faits, leurs écarts et ce qui manque pour conclure.
6. **Protocoles sans fausse caution.** Le site fournit des brouillons, relus sur des sources publiques. Aucun n'est proposé à un athlète avant qu'un professionnel nommé l'ait approuvé.
7. **L'estimation part d'un vrai effort.** Une compétition, ou un effort noté 8 et plus, sur le plat, depuis moins de six mois. Une sortie facile dirait la personne plus lente qu'elle ne l'est. Au-delà de quatre fois et demie la distance courue, rien n'est estimé.
8. **Deux mesures se comparent si elles ont même nature, même source et même méthode.** Sinon, la page le dit et ne montre aucun écart.
9. **Un nombre inconnu n'est pas zéro.** Une semaine dont trop de séances n'ont pas d'effort noté n'a pas de charge : « Non noté ».
10. **Un rapport est figé.** Il garde l'état du jour, même si le journal change ensuite. S'il reprend une mesure, il part avec l'accord.
11. **Rien de Strava n'entre dans le Lab**, ni comparaison, ni estimation, ni rapport (`docs/connecteurs.md`).

## Phase 2 : ce qui fonctionne

| Page                         | Ce qu'elle fait                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `/performance-lab`           | Page publique : trois sortes de nombres, un exemple calculé, méthodes et sources, limites                   |
| `/mon-espace/lab`            | Temps et fourchettes, mesures, quatre dernières semaines, données à vérifier                                |
| `/mon-espace/lab/mesures`    | Accord, ajout, correction qui garde l'ancienne valeur, retrait, effacement, fichier CSV                     |
| `/mon-espace/lab/comparer`   | Deux sorties côte à côte : comparables, avec réserve ou non, et pourquoi ; comparaison gardée avec une note |
| `/mon-espace/lab/blocs`      | Deux périodes de même longueur : volumes, efforts, réserves                                                 |
| `/mon-espace/lab/rapports`   | Rapport figé d'une période, imprimable, avec son fichier CSV                                                |
| Page d'une sortie            | Température et vent, puis lien vers la comparaison                                                          |
| Mon espace › Confidentialité | Accord, nombre de mesures gardées, retrait qui efface                                                       |

- **Règles** : `lib/domain/` (`mesures.ts`, `estimations.ts`, `comparateur.ts`, `blocs.ts`, `qualite-donnees.ts`, `rapports.ts`). **Transactions** : `lib/serveur/lab.ts`. **Chiffrement** : `lib/serveur/coffre.ts` et `lib/serveur/rechiffrement.ts`. **Données** : `db/migrations/0026_performance_lab.sql`.
- **Essais** : `tests/partages/lab-serveur.ts` et `tests/partages/rechiffrement.ts` sur les deux stockages, `tests/unit/pages-lab.test.ts`, `tests/unit/actions-lab.test.ts`, parcours `tests/e2e/lab.spec.ts`.
- **Démonstration** : `npm run demonstration`, compte `demo-ana@example.test`. Ses mesures sont inventées, et chacune le dit.

## À relire avant d'ouvrir

- Le texte de l'accord et la fiche T29 du registre, par le juriste (`docs/juridique/registre-traitements.fr.md`).
- Les explications des mesures et les bornes admises (`lib/domain/mesures.ts`), par un professionnel de la physiologie de l'effort.
- La clé `RUNAX_CLE_DONNEES` : qui la crée, et où sont ses deux copies (`docs/sauvegardes.md`).
