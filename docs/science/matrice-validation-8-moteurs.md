# Matrice de validation technique et scientifique des huit moteurs

Relevé : 27 décembre 2026. Branche d’audit : `cursor/phase2-audit-8-moteurs-841a`. Référence opérationnelle : `feature/challenges-and-recap` à `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`. PR nº 39 lue en lecture seule : `origin/cursor/phase2-scientific-core-moteurs` à `c8cf19c517ae05f21623db3653404b59e2b07fba`, qui contient le commit migration `0028` `7a3d4272c05e73665ea1ff209b299435238ec041`.

Aucun moteur n’est déclaré terminé. `termine: false` reste le contrat (`lib/intelligence/contrat.ts`, lignes 21-26). Une fonctionnalité n’est opérationnelle que si le code et un test exécuté la prouvent.

## Versions d’aujourd’hui

Le reste de ce document décrit les commits audités le 27 décembre : une version citée à côté d’un commit est celle de ce commit. Depuis, les moteurs ont changé. Règles actuelles : [formules](formules-huit-moteurs.md) et [fiches](fiches-huit-moteurs.md). Relecture par une personne qualifiée : [dossier de validation](dossier-validation-externe.md).

| Moteur            | Fichier                | Version |
| ----------------- | ---------------------- | ------- |
| Intelligence      | `moteur.ts`            | 7       |
| Performance Score | `performance-score.ts` | 5       |
| Recovery Index    | `recovery-index.ts`    | 6       |
| Adaptive Training | `adaptatif.ts`         | 4       |
| Digital Athlete   | `athlete-numerique.ts` | 6       |
| Race Predictor    | `prediction-course.ts` | 6       |
| Risk Monitor      | `risque.ts`            | 3       |
| Data Hub          | `hub.ts`               | 5       |

## Périmètre et non-duplication avec la PR nº 39

Les 23 fichiers en réconciliation n’ont pas été modifiés dans cet audit :

- pages : `app/mon-espace/coach/page.tsx`, `app/mon-espace/intelligence/page.tsx`, `app/mon-espace/performance/page.tsx`
- domaine : `lib/domain/charge.ts`, `lib/domain/fenetres.ts`, `lib/domain/pilotage.ts`
- textes : `lib/i18n/textes/intelligence.ts`, `lib/i18n/textes/performance.ts`
- intelligence : `lib/intelligence/adaptatif.ts`, `coach.ts`, `moteur.ts`, `performance-score.ts`, `recovery-index.ts`
- Lab : `lib/performance-lab/moteurs.ts`, `prediction.ts`
- serveur : `lib/serveur/intelligence.ts`, `lib/serveur/performance-lab.ts`
- tests en conflit réel avec `e2ec3f66` (`git merge-tree`) : `tests/unit/comptage.test.ts`, `fenetres.test.ts`, `intelligence-moteurs.test.ts`, `pages-moderation-coach.test.ts`, `performance-lab-moteurs.test.ts`. Le sixième fichier de test souvent cité (`intelligence.test.ts`, `intelligence-serveur.test.ts` ou `pages-journal.test.ts`) fusionne sans conflit de contenu ; il n’a pas été modifié non plus.

Ce que la PR nº 39 corrige déjà, et que cet audit ne réécrit pas :

- contrat scientifique à quatre états (`vide`, `indisponible`, `partielle`, `complete`) dans `lib/science/`
- charge Foster `RPE × minutes` via `charge-interne.ts`, au lieu de la somme des RPE
- score sans renormalisation : composante absente → `valeur = null`
- convergence Intelligence / Performance Lab sur les mêmes jeux
- exclusion Strava dans `lireMoteursDe` et dans `hub.ts` de cette branche
- distinction charge partielle / comparable

Ce que cet audit corrige hors des 23 fichiers, sur la référence `e2ec3f66` :

| Correctif                                                            | Fichier                                                          | Preuve                                                                        |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Hub du contrat : Strava exclu avant `lireHub`                        | `lib/intelligence/assemblage.ts` lignes 83-86                    | `tests/unit/audit-8-moteurs-correctifs.test.ts`                               |
| Score contrat : pas de renormalisation                               | `lib/intelligence/score.ts` lignes 30-58                         | même fichier de tests ; sonde : score affiché encore 62, fiche contrat `null` |
| Récupération contrat : accord exigé, fatigue 1-5 seulement           | `lib/intelligence/recuperation.ts`                               | `audit-8-moteurs-correctifs.test.ts`                                          |
| Distinction fatigue déclarée / indice composite                      | `lib/intelligence/recuperation.ts`, `assemblage.ts`              | `audit-8-moteurs-recuperation-distinction.test.ts`                            |
| Athlète numérique : marche et Strava écartés si sport/origine connus | `lib/performance-lab/athlete-numerique.ts` lignes 23-28          | même fichier de tests                                                         |
| Signaux : charge non finie ignorée ; allure seulement si `true`      | `lib/performance-lab/signaux.ts` lignes 25-26, 38-43, 64, 97-100 | même fichier de tests                                                         |
| Allure du contrat si les durées autorisées sont fournies             | `lib/intelligence/assemblage.ts` lignes 85-104                   | même fichier de tests                                                         |

## Deux chemins d’assemblage

La page `/mon-espace/intelligence` lit `lireIntelligenceDe()` → `lib/intelligence/moteur.ts`. Le contrat des huit fiches reste `lib/intelligence/assemblage.ts`, appelé par les tests. Ces deux chemins ne sont pas encore identiques.

Ordre d’évaluation observé dans `moteur.ts` (fichier PR nº 39, non modifié) :

1. exclusion Strava (`usageIaAutorise`)
2. courses dédoublonnées
3. score, récupération, prédiction, signaux, athlète, hub, adaptation
4. le coach lit l’instantané déjà assemblé

Dépendances : le score, les signaux et l’adaptation consomment une charge. La récupération affichée consomme aussi cette charge. La prédiction consomme un test validé ou la dernière course. Le hub et l’athlète consomment le journal autorisé. Le moteur central agrège doublons, confiance de prédiction, nombre de signaux et proposition d’adaptation.

## Protections transversales vérifiées

- Quatre drapeaux à `false` dans `infra/preproduction/compose.yml` lignes 32-35 et 55-58 : `STRIPE_PAYMENTS_ENABLED`, `SHOPIFY_CHECKOUT_ENABLED`, `SHOPIFY_PRODUIT_PUBLIE`, `SHOPIFY_PLAN_MENSUEL_VERIFIE`.
- `checkoutShopify` rend `{ ouvert: false, url: null, raison: 'activation-interdite' }` même si les réglages sont complets (`lib/domain/checkout-shopify.ts` lignes 70-74).
- Prix : `PRIX_ABONNEMENT_HT_CENTS = 3500` (`lib/domain/taxes.ts` ligne 12). `npm run verif` : `Prix : 35 $ CA HT conforme.`
- Strava : `usageIaAutorise` refuse `strava` (`lib/domain/sorties.ts` lignes 296-298). Tests `tests/securite/strava.test.ts`.
- Zéro réel contre donnée absente : `chargeSeance` rend `null` sans RPE (`lib/domain/charge.ts` lignes 31-34). Une fenêtre vide rend `0` dans `chargeComplete` (`lib/domain/fenetres.ts` lignes 83-85) : c’est un zéro réel de semaine sans séance, distinct d’un RPE manquant (`null`).

---

## 1. `intelligence`

### Fonctionnalités opérationnelles

- Agrège score, récupération, prédiction, signaux, athlète, hub et adaptation (`lib/intelligence/moteur.ts` `assemblerIntelligence`, lignes 49-149).
- Écarte Strava avant calcul (`moteur.ts` lignes 61-63) ; `stravaExclues` est exposé.
- N’applique aucune proposition (`adaptatif.ts` `appliquee: false`).
- Contrat : `moteurCentral` (`lib/intelligence/central.ts` lignes 18-39), `termine: false`.
- Page : `lireIntelligenceDe` (`lib/serveur/intelligence.ts` lignes 20-68).

### Fonctionnalités manquantes

- Pas de décision autonome, pas de fournisseur externe (`coach.ts` `fournisseurCoach`, `externePret: false`).
- Pas de contrat à quatre états sur la référence `e2ec3f66` (présent seulement sur la PR nº 39).
- `assemblage.ts` n’est pas le chemin de la page.

### Anomalies restantes

| Gravité | Fichier                                     | Constat                                                                                                                      | Correctif spécifié                                                         | Statut                                                                                              |
| ------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Haute   | `lib/intelligence/moteur.ts` lignes 68-76   | Charge = somme des RPE, sans durée. Écart Foster. Une séance de 20 min RPE 5 compte autant qu’une séance de 90 min RPE 5.    | Remplacer par `chargeSeance` / lecture `complete` seulement.               | Réservé PR nº 39 / Mission 2. PR nº 39 le corrige déjà sur sa branche.                              |
| Haute   | `lib/intelligence/moteur.ts` lignes 131-136 | L’athlète reçoit `{ distanceM, doublonDe }` sans `sport` ni `origine`. La marche autorisée entre encore dans `metresConnus`. | Passer `sport` et `origine`.                                               | Réservé PR nº 39.                                                                                   |
| Moyenne | `lib/intelligence/assemblage.ts` ligne 87   | L’effort de prédiction est fourni par l’appelant, sans origine. Un effort Strava passé ici entrerait dans Riegel.            | Ajouter l’origine de l’effort et refuser Strava.                           | Non corrigé ici : changer la signature casserait le test en conflit `intelligence-moteurs.test.ts`. |
| Basse   | `lib/intelligence/version.ts`               | Les clés (`performance`, `recuperation`) ne reprennent pas les ids du contrat (`performance-score`, `recovery-index`).       | Aligner les noms, sans incrémenter une version sans changement de formule. | Documenté.                                                                                          |

### Formules et références

Le moteur central n’a pas de formule propre. Il agrège. Référence interne : `docs/intelligence-moteurs.md`.

### Tests exécutés

Voir la section « Preuves brutes » en fin de document. Fichiers : `tests/unit/intelligence.test.ts`, `intelligence-moteurs.test.ts`, `intelligence-serveur.test.ts`, `audit-8-moteurs-correctifs.test.ts`.

### Critères d’acceptation avant toute déclaration de maturité

- Un seul assemblage page / contrat.
- Charge Foster comparable, quatre états.
- Strava, doublons et autres sports exclus de toutes les lectures IA.
- Aucune proposition appliquée.
- `termine` reste `false` tant que ces critères ne sont pas tous prouvés.

### Dépendances

Entrées : journal, bilans, tests Lab, course cible, séances prévues. Sorties : instantané lu par la page et par `repondreCoach`.

---

## 2. `performance-score`

### Fonctionnalités opérationnelles

- Pondération documentée : régularité 25 %, progression 20 %, performance 20 %, endurance 15 %, qualité 10 %, tolérance 10 % (`performance-score.ts` lignes 16-22). Somme = 1, testée.
- Sous trois courses dédoublonnées sur 28 jours, `valeur = null` (lignes 79).
- Progression `null` sans volume sur les 14 jours d’avant (ligne 85).
- Tolérance `null` si un RPE manque (lignes 90-103). Un RPE 0 n’est pas un RPE absent (test `intelligence.test.ts`).
- Fiche contrat : `lib/intelligence/score.ts`. Après cet audit, une composante absente rend `score = null` (lignes 41-58).

### Fonctionnalités manquantes

- Tests validés et discipline absents de la pondération.
- Pas une validation scientifique (`docs/sports-science-methodology.md`).
- Quatre états absents du score affiché sur `e2ec3f66`.

### Anomalies restantes

| Gravité                   | Fichier                                                | Constat                                                                                                                                                                                                                                                              | Correctif spécifié                                                                     | Statut                                                                                                                                                             |
| ------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bloquante pour la science | `lib/intelligence/performance-score.ts` lignes 110-124 | Renormalisation : `poidsConnus` retire progression et/ou tolérance, puis divise. Sonde du 27 décembre 2026, jour `2026-12-25`, trois courses toutes après le 14 décembre : composantes `progression: null`, `tolerance: 0.7`, **`valeur: 62`**, confiance `moyenne`. | Exiger les six composantes. Sinon `valeur = null`. Ne pas diviser par un poids réduit. | Fiche contrat corrigée ici (`score.ts`). Score **affiché** non modifié : fichier réservé PR nº 39. La PR nº 39 pose déjà `valeur = null` si une composante manque. |
| Haute                     | `performance-score.ts` lignes 91-97                    | Tolérance = somme des RPE, pas Foster.                                                                                                                                                                                                                               | `RPE × minutes`.                                                                       | Réservé PR nº 39.                                                                                                                                                  |
| Haute                     | `performance-score.ts` ligne 58                        | N’écarte pas Strava lui-même. L’appelant `moteur.ts` filtre ; un autre appelant pourrait oublier.                                                                                                                                                                    | Filtrer `origine` dans le score, comme la PR nº 39 (`seancesAutorisees`).              | Réservé PR nº 39.                                                                                                                                                  |
| Moyenne                   | `performance-score.ts` lignes 86-87                    | Performance 0,3 et endurance 0,4 sont des planchers d’ingénierie, pas des mesures.                                                                                                                                                                                   | Documenter ; ne pas les présenter comme normes.                                        | Documenté.                                                                                                                                                         |

### Formules réellement codées

Pour chaque composante bornée dans `[0, 1]` :

- régularité = `min(1, n_courses_28j / 12)`
- progression = `borne(0,5 + (m_14j − m_14j_avant) / (2 × m_14j_avant))` si `m_14j_avant > 0`, sinon `null`
- performance = `1` si une course ≥ 3 000 m, sinon `0,3`
- endurance = `1` si une course ≥ 15 000 m, sinon `0,4`
- qualité = part des courses avec RPE non nul
- tolérance = `0,3` si charge récente > 1,3 × charge d’avant ; `0,7` si charge d’avant ≤ 0 ; sinon `1` ; `null` si un RPE manque

Score affiché actuel : `round(100 × Σ (c_i × p_i) / poidsConnus)`. Ce n’est pas Foster, ni une norme ACSM.

Écart : renormalisation artificielle encore active sur la page.

### Tests exécutés

`tests/unit/intelligence.test.ts` (score), `intelligence-moteurs.test.ts`, `audit-8-moteurs-correctifs.test.ts`.

### Critères d’acceptation

- Six composantes présentes, sinon score `null`.
- Charge Foster.
- Strava exclu dans le moteur, pas seulement chez l’appelant.
- Même valeur Intelligence et Lab pour le même journal.
- Aucune déclaration « terminé ».

### Dépendances

Entrée : séances autorisées. Sortie : page intelligence, coach (`intention === 'score'`), fiche contrat.

---

## 3. `recovery-index`

Aucun des deux calculs n’est déclaré scientifiquement validé. Les tests informatiques prouvent seulement le comportement du code.

### Deux concepts distincts

Les valeurs 45 et 67 du jeu identique ne mesurent pas le même indicateur. Aucune source canonique unique n’est établie. La valeur 67 n’est pas retenue parce qu’elle serait plus favorable.

| Lecture             | Fichier                              | Fonction                                                                              | Appellation désormais portée par le contrat                                                                                                                               | Finalité                                                                                    |
| ------------------- | ------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Page / intelligence | `lib/intelligence/recovery-index.ts` | `indiceRecuperation({ accord, bilans, aujourdhui, chargeRecente, chargePrecedente })` | Indice composite du dernier bilan. Titre de page encore « Indice de récupération » : `page.tsx` et `textes/intelligence.ts` appartiennent aux 23 fichiers de la PR nº 39. | Instantané du dernier bilan : fatigue, sommeil, qualité, hausse de charge.                  |
| Contrat             | `lib/intelligence/recuperation.ts`   | `indiceRecuperation(bilans, aujourdhui, accord)`                                      | `appellation: 'Indice de fatigue déclarée'`, `concept: 'fatigue-declaree'`                                                                                                | Fatigue déclarée récente contre moyenne personnelle sur 28 jours. Sommeil et charge exclus. |

L’identifiant de fiche reste `recovery-index` pour le contrat des huit moteurs (`contrat.ts`). L’assemblage expose `recoveryIndex.appellation`.

### Formule de la page — indice composite du dernier bilan

Référence lue : PR nº 39 à `c8cf19c5` (contient `7a3d4272`), `recovery-index.ts` version 5. Sur `e2ec3f66`, la version 1 utilise les mêmes ajustements principaux ; la version 5 refuse en plus un bilan partiel et ajoute +4 si la qualité est ≥ 4.

Variables : dernier bilan à date ≤ aujourd’hui ; historiques = bilans strictement antérieurs ; `points` part de 50.

| Facteur | Condition                                                  | Points |
| ------- | ---------------------------------------------------------- | ------ |
| Fatigue | `fatigue > moyenneHistorique + 0,5`                        | −15    |
| Fatigue | sinon si `fatigue ≥ 4`                                     | −12    |
| Fatigue | sinon, fatigue présente                                    | +8     |
| Sommeil | `sommeilMin + 30 < moyenneHistorique`                      | −12    |
| Sommeil | sinon si `sommeilMin ≥ 420`                                | +10    |
| Qualité | `qualiteSommeil ≤ 2`                                       | −8     |
| Qualité | `qualiteSommeil ≥ 4` (version 5)                           | +4     |
| Charge  | `chargeRecente > chargePrecedente × 1,3` et précédente > 0 | −10    |

`valeur = clamp(round(points), 0, 100)`. Sans accord : `null`. Version 5 : une des trois mesures absente → `null`.

Jeu identique, dernier bilan 22 déc. : fatigue 3, sommeil 420, qualité 3. Historique fatigue moyenne 2, sommeil moyen 445. `3 > 2 + 0,5` → −15. Sommeil 420 ≥ 420 → +10. Qualité 3 : aucun ajustement. Charge 525 ≯ 700 × 1,3. `50 − 15 + 10 = 45`.

Domaine de validité : estimation d’ingénierie du dernier bilan déclaré. Pas de fréquence cardiaque, pas de VFC, pas d’avis médical. Les seuils +0,5, 420 min, qualité ≤ 2, charge × 1,3 ne sont pas des seuils cliniques publiés.

### Formule du contrat — indice de fatigue déclarée

Fichier `lib/intelligence/recuperation.ts`. Fenêtre : 28 jours, date ≤ aujourd’hui, fatigue finie dans [1, 5]. Moins de 3 bilans valides → `indice = null`.

- `fatigueRecente` = moyenne des 3 bilans valides les plus récents
- `moyenne` = moyenne de toutes les fatigues valides de la fenêtre
- `brut = 100 − ((fatigueRecente − 1) / 4) × 100`
- `ajuste = brut + (moyenne − fatigueRecente) × 10`
- `indice = clamp(round(ajuste), 0, 100)`

Jeu identique : fatigues 2, 2, 3. `moyenne = fatigueRecente = 7/3`. `brut = 100 − ((7/3 − 1) / 4) × 100 = 66,6…`. Ajustement personnel nul. `round = 67`.

Domaine de validité : lecture de fatigue déclarée seulement. Elle ignore sommeil, qualité et charge, donc elle ne peut pas remplacer l’indice composite. Hooper et les questionnaires de récupération publiés ne sont pas implémentés. Référence interne : `docs/sports-science-methodology.md`.

### Conséquence sur l’entraînement adaptatif

`proposerAdaptation` et `entrainementAdaptatif` (`adaptatif.ts`) ne lisent ni 45 ni 67. Ils lisent `fatigueDeclaree`, les charges, les jours sans séance et les séances manquées.

- fatigue 3, charges 525 / 700 : `aucune`
- fatigue ≥ 4 : `recuperer`
- charge récente > 1,3 × précédente : `alleger`
- charges ou fatigue absentes : pas de récupération inventée
- assemblage sans accord : `fatigueDeclaree` forcée à `null`, proposition `aucune` même si une fatigue 4 était fournie
- `appliquee: false`, aucune séance ni semaine modifiée

### Fonctionnalités manquantes

- Pas de fréquence cardiaque ni de VFC.
- Pas un avis médical.
- Titre de page encore commun aux deux lectures, tant que les fichiers d’interface de la PR nº 39 ne sont pas rouverts.

### Anomalies restantes

| Gravité | Fichier                                      | Constat                                                                              | Correctif spécifié                                                                                      | Statut                                                               |
| ------- | -------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Haute   | `recovery-index.ts` version 1 sur `e2ec3f66` | Un bilan partiel peut encore produire un indice.                                     | Refuser les données partielles.                                                                         | PR nº 39 à `c8cf19c5` refuse déjà `donnees-recuperation-partielles`. |
| Haute   | `recovery-index.ts`                          | Base 50 même sans historique.                                                        | Envisager `valeur = null` sans référence personnelle.                                                   | Réservé PR nº 39.                                                    |
| Moyenne | Deux formules                                | 45 et 67 ne sont pas le même indicateur.                                             | Distinguer appellations, finalités, interprétations. Ne pas fusionner vers la valeur la plus favorable. | Fait dans le contrat. Titre de page réservé aux 23 fichiers.         |
| Moyenne | Interface                                    | La page affiche encore « Indice de récupération » pour l’indice composite seulement. | Renommer le titre de page en « Indice composite du dernier bilan » après intégration de la PR nº 39.    | Documenté. Fichiers d’interface non modifiés ici.                    |

### Tests exécutés

`intelligence.test.ts`, `intelligence-moteurs.test.ts`, `audit-8-moteurs-correctifs.test.ts`, `audit-8-moteurs-recuperation-distinction.test.ts`.

### Critères d’acceptation

- Accord obligatoire.
- Mesure absente ≠ 0 et ≠ 50.
- Deux concepts nommés distinctement ; aucune substitution d’une valeur par l’autre.
- L’adaptation ne consomme aucun des deux indices.
- Charge Foster pour le facteur `charge-en-hausse` de l’indice composite.
- `diagnostic: false`.
- Aucune déclaration de validation scientifique sur la seule base des tests.

### Dépendances

Entrées de l’indice composite : accord, bilans, charge récente/précédente. Entrées de l’indice de fatigue déclarée : accord, fatigues 1-5 sur 28 jours. L’adaptation dépend de la fatigue brute, pas de ces indices.

---

## 4. `adaptive-training`

### Fonctionnalités opérationnelles

- `proposerAdaptation` (`adaptatif.ts` lignes 29-86) : reprise si ≥ 10 jours sans séance ; récupérer si fatigue ≥ 4 ; alléger si charge > 1,3 × précédente ou ≥ 2 séances manquées.
- `appliquee: false`, `reversible: true`.
- `compterSeancesManquees` : séance prévue avant aujourd’hui, sans sortie le même jour (lignes 89-96).
- Contrat `entrainementAdaptatif` : `seanceModifiee: false`, `semaineReplanifiee: false`.

### Fonctionnalités manquantes

- Ne modifie ni séance ni semaine.
- N’utilise pas le niveau de pratique, le sommeil ni l’ACWR.

### Anomalies restantes

| Gravité | Fichier                     | Constat                                                                                                                                                                    | Correctif spécifié                            | Statut                                             |
| ------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------- |
| Haute   | `moteur.ts` lignes 139-145  | La hausse de charge comparée est une somme de RPE.                                                                                                                         | Foster comparable.                            | Réservé PR nº 39.                                  |
| Moyenne | `adaptatif.ts` lignes 36-44 | `joursSansSeance >= 10` : le texte dit « Plus de dix jours », le code inclut 10.                                                                                           | Aligner texte et seuil (`>` ou `>=`).         | Réservé : `adaptatif.ts` est dans les 23 fichiers. |
| Moyenne | `adaptatif.ts` lignes 55-68 | Si la charge est `null`, la hausse n’est pas évaluée ; une fatigue ou des séances manquées peuvent encore proposer. C’est prudent, mais la charge inconnue n’est pas dite. | Exposer l’état de charge dans la proposition. | Réservé PR nº 39.                                  |

### Formules et références

Seuil 30 % : même constante d’ingénierie que `HAUSSE_CHARGE` (`charge.ts` ligne 15). Ce n’est pas un seuil clinique. Foster 2001 porte sur la monotonie, pas sur cette règle d’allègement.

### Tests exécutés

`intelligence.test.ts`, `intelligence-moteurs.test.ts`, `intelligence-serveur.test.ts`, `audit-8-moteurs-recuperation-distinction.test.ts`.

### Critères d’acceptation

- Jamais d’application automatique.
- Charge Foster complète ou aucune comparaison de charge.
- Texte et seuil des dix jours alignés.
- `termine: false`.
- Ni l’indice composite ni l’indice de fatigue déclarée n’entrent dans `proposerAdaptation`.
- Sans accord de récupération, l’assemblage du contrat n’utilise pas la fatigue déclarée.

### Dépendances

Entrées : charge, fatigue, jours sans séance, séances manquées. Sortie : page, coach, moteur central.

---

## 5. `digital-athlete`

### Fonctionnalités opérationnelles

- Nature `statistique` (`athlete-numerique.ts`).
- Dédoublonne. Dernier test `valideHumain` seulement.
- Contrat : `absents: ['habitudes', 'contraintes', 'preferences']`, `termine: false`.
- Après cet audit : si `sport` ou `origine` sont fournis, marche et Strava sont écartés.

### Fonctionnalités manquantes

- Habitudes, contraintes, préférences.
- Pas de charge, pas d’allure, pas de récupération dans la fiche.

### Anomalies restantes

| Gravité | Fichier                                     | Constat                                                                                                           | Correctif spécifié                               | Statut            |
| ------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------- |
| Haute   | `moteur.ts` lignes 131-136                  | N’envoie ni `sport` ni `origine`. La marche compte dans `seancesJournal` et `metresConnus`.                       | Passer les deux champs.                          | Réservé PR nº 39. |
| Moyenne | `lib/serveur/performance-lab.ts` lignes 102 | Envoie `origine` mais pas `sport`. Après cet audit, Strava est écarté côté athlète Lab ; la marche compte encore. | Passer `sport`.                                  | Réservé PR nº 39. |
| Basse   | `athlete-numerique.ts`                      | Si `sport` est omis, le filtre course ne s’applique pas, pour ne pas casser les appelants historiques.            | Rendre `sport` obligatoire après réconciliation. | Documenté.        |

### Formules

Comptages seulement. Pas de modèle physiologique.

### Tests exécutés

`performance-lab-moteurs.test.ts`, `intelligence-moteurs.test.ts`, `audit-8-moteurs-correctifs.test.ts`.

### Critères d’acceptation

- Courses autorisées seulement.
- Tests non validés exclus.
- Absents déclarés.
- `termine: false`.

### Dépendances

Entrées : profil Lab, journal, tests. Sortie : page intelligence, Lab.

---

## 6. `race-predictor`

### Fonctionnalités opérationnelles

- Formule de Riegel : `T2 = T1 × (D2 / D1)^1,06` (`lib/domain/riegel.ts` lignes 9 et 36-40).
- Fourchette 3 % si le rapport des distances est dans `[0,5 ; 2]`, sinon 6 % (`prediction.ts` lignes 37-40).
- Confiance élevée si effort ≤ 90 jours et rapport dans `[0,7 ; 1,5]` ; le dénivelé enregistré baisse une confiance élevée (`prediction.ts` lignes 66-70).
- Sans cible, `estimeS = null` : aucun 10 km inventé.
- Page intelligence : préfère un test validé (`moteur.ts` lignes 95-107).
- Passages à allure constante (`race.ts` `passagesObjectif`).

### Fonctionnalités manquantes

- Conditions de compétition, physiologie.
- Dénivelé non intégré au temps.
- Lab serveur, sur `e2ec3f66`, ne préfère pas le test validé.

### Anomalies restantes

| Gravité | Fichier                                       | Constat                                                                                                            | Correctif spécifié                                                     | Statut                                                        |
| ------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------- |
| Haute   | `lib/serveur/performance-lab.ts` lignes 67-70 | `retenues` n’écarte pas Strava. `retenues[0]` sert d’effort : l’ordre de `versJournal` décide, pas le test validé. | Filtrer `usageIaAutorise`, préférer un test validé, comme `moteur.ts`. | Réservé PR nº 39. La PR nº 39 le corrige déjà sur sa branche. |
| Moyenne | `prediction.ts`                               | Pas de refus si l’effort source est trop court ou trop ancien au-delà de la baisse de confiance.                   | Garder l’estimation, confiance `insuffisante` hors fenêtre documentée. | Réservé PR nº 39.                                             |
| Basse   | `assemblage.ts` ligne 87                      | Effort fourni sans origine.                                                                                        | Voir moteur intelligence.                                              | Documenté.                                                    |

### Formules et références

Riegel 1981, exposant 1,06, déjà dans `methodes.ts` (`riegel-1981`). Hypothèse : forme et conditions comparables. Ce n’est pas un chrono promis.

Écart : le Lab serveur peut prédire à partir d’une sortie Strava ou d’une séance quelconque, alors que l’intelligence préfère un test validé.

### Tests exécutés

`performance-lab-moteurs.test.ts` (Riegel, fourchette, dénivelé, cible absente), `intelligence.test.ts` (test validé, cible nulle).

### Critères d’acceptation

- Même effort source Intelligence et Lab.
- Strava exclu.
- Cible absente → pas d’estimation.
- Dénivelé hors formule, confiance bornée.
- `termine: false`.

### Dépendances

Entrées : test validé ou course, distance cible. Sortie : page, coach, passages.

---

## 7. `risk-monitor`

### Fonctionnalités opérationnelles

- Signaux : historique court, hausse de charge > 30 %, deux RPE élevés, fatigue ≥ 4, allure médiane ralentie d’au moins 8 % (`signaux.ts`).
- `diagnostic: false` partout.
- Allure : au moins deux sorties récentes et deux de référence, sinon `null` (`allureRalentie`).
- Après cet audit : charge non finie ignorée ; allure seulement si `=== true` ; le contrat calcule l’allure si les durées sont fournies.

### Fonctionnalités manquantes

- Pas d’ACWR ni de monotonie dans les signaux de la page intelligence sur `e2ec3f66` (la page performance les calcule à part via `fenetres.ts`).
- `fatigueDeclaree: null` toujours côté Lab serveur (`performance-lab.ts` ligne 97).
- `assemblerMoteurs` ne passe pas `allureRalentie` (`moteurs.ts` lignes 40-46).

### Anomalies restantes

| Gravité | Fichier                             | Constat                                                                                                                                                                                                                                                                                 | Correctif spécifié                                             | Statut                                                                |
| ------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| Haute   | `moteur.ts` lignes 68-76 et 123-125 | Hausse de « charge » = somme des RPE.                                                                                                                                                                                                                                                   | Foster.                                                        | Réservé PR nº 39.                                                     |
| Haute   | `performance-lab.ts` lignes 67, 97  | Strava peut entrer dans la charge Lab ; fatigue jamais lue.                                                                                                                                                                                                                             | Filtrer Strava ; lire la fatigue seulement avec accord.        | Réservé PR nº 39.                                                     |
| Moyenne | `moteurs.ts` lignes 40-46           | Lab n’évalue pas l’allure ralentie.                                                                                                                                                                                                                                                     | Passer `allureRalentie`.                                       | Réservé PR nº 39.                                                     |
| Moyenne | `signaux.ts` lignes 31-36           | `joursJournal === null` (journal vide) produit `historique-court`. Ce n’est pas un zéro de jours, mais le signal mélange vide et court.                                                                                                                                                 | Distinguer `vide` et historique court, contrat à quatre états. | Partiellement documenté. PR nº 39 passe `joursJournal` à `0` si vide. |
| Basse   | ACWR                                | `acwrDe` (`fenetres.ts` lignes 257-294) refuse historique < 28 jours, charge incomplète, chronique nulle. Les bornes 0,8 / 1,3 / 1,5 ne sont pas codées comme diagnostic. Conforme à `docs/sports-science-methodology.md` ligne 19 : l’ACWR n’est pas un prédicteur fiable de blessure. | Ne pas ajouter de feu tricolore.                               | Conservé.                                                             |

### Formules et références

- Hausse 30 % : règle d’ingénierie alignée sur `HAUSSE_CHARGE`.
- Foster 2001 : monotonie = moyenne / écart-type des 7 charges quotidiennes ; contrainte = somme × monotonie (`fenetres.ts` `monotonieDe`, lignes 202-243). Refus si charge incomplète, moins de 3 jours chargés, ou écart nul.
- Charge de séance Foster : `round(RPE × minutes)` (`charge.ts` lignes 31-34).
- Allure : médiane récente > 1,08 × médiane de référence. Choix d’ingénierie, pas un seuil clinique.

Écart : l’intelligence compare des sommes de RPE ; le domaine et le Lab serveur comparent Foster. Les deux lectures peuvent diverger pour le même journal.

### Tests exécutés

`performance-lab-moteurs.test.ts`, `intelligence.test.ts` (RPE manquant, allure), `fenetres.test.ts`, `audit-8-moteurs-correctifs.test.ts`.

### Critères d’acceptation

- Même charge Foster des deux côtés.
- Strava exclu.
- `diagnostic: false`.
- Absence de signal ≠ assurance.
- ACWR jamais présenté comme prédiction de blessure.

### Dépendances

Entrées : charges, RPE, fatigue, jours de journal, allures. Sortie : page, coach.

---

## 8. `data-hub`

### Fonctionnalités opérationnelles

- Unités `m`, `s`, fuseau `America/Montreal` (`hub.ts`).
- Compte séances, doublons, sources `saisie` / `fichier` / `autre`.
- Chemin page : `moteur.ts` ligne 138 passe déjà les sorties autorisées.
- Chemin contrat : après cet audit, `assemblage.ts` passe `utilisables`.

### Fonctionnalités manquantes

- Synchronisation montre, permissions fournisseur, historisation des corrections (`assemblage.ts` absents).
- Connecteurs `non_connecte` (`docs/known-limitations.md`).

### Anomalies restantes

| Gravité | Fichier                                                 | Constat                                                                                                                                                                                                         | Correctif spécifié                                                         | Statut                                                                                                                                                          |
| ------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Haute   | `lib/performance-lab/hub.ts` lignes 15-30               | `lireHub` compte encore Strava dans `seances` et `sources.autre`. Le test en conflit `performance-lab-moteurs.test.ts` lignes 77-91 **exige** `seances: 3` et `autre: 1` pour un jeu saisie + fichier + Strava. | Exclure `origine === 'strava'` dans `lireHub`, puis mettre à jour le test. | Non modifié ici : le test est en conflit PR nº 39. La PR nº 39 exclut déjà Strava dans son `hub.ts`. Les appelants page et contrat filtrent désormais en amont. |
| Haute   | `performance-lab.ts` ligne 102 et `moteurs.ts` ligne 54 | Le Lab serveur passe toutes les sorties, Strava compris, à `lireHub`.                                                                                                                                           | Filtrer avant l’appel, ou dans `lireHub`.                                  | Serveur réservé PR nº 39.                                                                                                                                       |
| Moyenne | `hub.ts`                                                | `direct` et `connecteur` tombent dans `autre`. Acceptable tant que les montres ne sont pas branchées.                                                                                                           | Distinguer les origines quand un connecteur réel existera.                 | Documenté.                                                                                                                                                      |

### Formules

Comptages. Pas de méthode scientifique.

### Tests exécutés

`performance-lab-moteurs.test.ts` (hub), `intelligence.test.ts` (`hub.seances === 1` après exclusion Strava côté moteur), `audit-8-moteurs-correctifs.test.ts` (hub du contrat).

### Critères d’acceptation

- Strava hors totaux IA.
- Doublons comptés une fois dans les lectures dérivées.
- Aucun connecteur simulé présenté comme réel.
- `termine: false`.

### Dépendances

Entrée : journal. Sortie : page intelligence, Lab, moteur central (`doublons`).

---

## Charge persistée du pilotage (hors maturité des huit moteurs, liée à la distinction zéro / absence)

`syntheseHebdo` rend `charge: null` si les données manquent (`lib/domain/pilotage.ts` lignes 96-100). L’écriture serveur fait `synthese.charge ?? 0` (`lib/serveur/pilotage.ts` ligne 86) parce que le champ persisté est un nombre (`lib/serveur/modele.ts` lignes 422-428, schéma `charge: nombre`). L’interface n’affiche la charge que si `suffisant` (`app/mon-espace/pilotage/page.tsx` lignes 45-56).

Correctif spécifié, non exécuté ici : migration coordonnée vers `charge: number | null`, sans convertir les zéros historiques en `null`. C’est le travail de la Mission 2. Aucune donnée historique n’a été modifiée.

`syntheseHebdo` filtre d’abord `rpe !== null` (ligne 87) : une séance sans RPE sort de la somme au lieu de rendre la semaine incomplète. Fichier réservé PR nº 39.

---

## Critères transversaux avant toute déclaration de maturité

1. Aucun `termine: true`.
2. Charge Foster partout où une charge est comparée.
3. Quatre états, sans renormalisation.
4. Zéro réel distinct de `null`.
5. Strava hors IA, partages et classements.
6. Intelligence et Lab : mêmes lectures pour le même journal.
7. Corrections PR nº 22 et nº 36 conservées (progression sans base indisponible, monotonie indisponible si une charge manque, RPE absent ≠ charge nulle).
8. Verrou commercial intact.
9. CI GitHub complète sur la tête candidate.

Tant que les anomalies des 23 fichiers restent ouvertes sur `e2ec3f66`, aucun moteur n’est mature.

---

## Preuves brutes

Contrôles locaux du 27 décembre 2026, après les correctifs de cet audit, sur `cursor/phase2-audit-8-moteurs-841a`.

```
> npm run lint
> eslint .
(exit 0)

> npm run typecheck
> tsc --noEmit
(exit 0)

> npm run format:check
All matched files use Prettier code style!

> npm run verif
Icône du site : conforme.
Termes interdits : 558 fichiers analysés.
Prix : 35 $ CA HT conforme.
Fichiers publics : 6 fichiers permis ; icônes : 4 contrôlées.
Vérifications de marque : OK.

> npm test
 Test Files  159 passed (159)
      Tests  2063 passed (2063)

> npm run build
✓ Compiled successfully in 10.0s
✓ Generating static pages using 3 workers (103/103)
(exit 0)
```

Sonde score, journal partiel, jour `2026-12-25` :

```
affiche {"version":1,"valeur":62,"confiance":"moyenne","composantes":{"regularite":0.25,"progression":null,"performance":1,"endurance":0.4,"qualite":1,"tolerance":0.7},...}
fiche {"id":"performance-score","etat":"insuffisant","termine":false,"score":null,"confiance":"insuffisante",...}
```

Tests ciblés des correctifs :

```
✓ refuse de renormaliser le score quand la progression n’a pas de base
✓ garde le score comparable quand les six composantes sont présentes
✓ laisse l’indice de récupération vide sans accord, même avec assez de bilans
✓ ignore une fatigue hors de l’échelle 1 à 5, sans la traiter comme un zéro
✓ écarte Strava du hub et de l’athlète numérique, et n’invente pas d’allure sans durée
✓ n’utilise aucun bilan de récupération dans l’assemblage sans accord
✓ signale une allure ralentie seulement quand les durées autorisées sont fournies
✓ ne compte ni la marche ni Strava dans l’athlète numérique quand le sport et l’origine sont connus
✓ ne compare pas une charge non finie, et distingue une allure nulle d’une allure absente
✓ nomme l’indice contrat comme fatigue déclarée, distinct de l’indice composite de la page
✓ ne fait pas converger 45 et 67 : ce sont deux concepts, pas un même indicateur
✓ laisse les deux lectures vides sans accord, sans substituer la valeur la plus favorable
✓ n’utilise ni 45 ni 67 pour l’entraînement adaptatif
```

Baseline avant correctifs, 9 fichiers moteurs / sécurité : `Test Files  9 passed (9)` / `Tests  70 passed (70)`.
