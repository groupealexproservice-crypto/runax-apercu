# Fiches des huit moteurs d’intelligence

Date : 26 décembre 2026.  
Branche lue : `feature/benex-revue-moteurs`, tête `7f8a6b14d191a3ee9a5212e45da03797f06fe77e`.  
Comparaison : `feature/grok-super-lab-a` à `8dfd4228618b55f03e8f6a59e4a50d4bf1746c89` (« Harmoniser les moteurs après la fusion de la PR 24 »).  
Nature : estimation d’entraînement. Aucun moteur n’est un avis médical, un diagnostic, ni une prédiction de blessure.

Aucun des huit moteurs n’est terminé. Une fonction pure testée ne suffit pas. La validation définitive exige aussi la lecture des données persistées et un parcours utilisateur observé. Aucun test de bout en bout n’exerce `/mon-espace/intelligence`.

Les preuves citées ici viennent du code lu et de sondes exécutées le 26 décembre 2026 sur cette branche. Les séances des tests sont fictives.

## Comparaison avec `8dfd422`

À `8dfd422`, l’assembleur `lib/intelligence/moteur.ts` importait encore Digital Athlete, Data Hub, Race Predictor et Risk Monitor depuis `lib/performance-lab/`. Les versions étaient toutes à 1. La charge additionnait `s.rpe ?? 0`. La prédiction prenait seulement la dernière sortie. `docs/intelligence-moteurs.md` déclarait les huit moteurs incomplets (`termine: false`).

Sur `feature/benex-revue-moteurs`, les huit moteurs vivent dans `lib/intelligence/`. La page Performance continue d’appeler `lib/performance-lab/` via `lireMoteursLab()`. Deux piles restent donc en service.

| Point                        | `8dfd422`                                                                                              | Branche actuelle                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Emplacement des huit moteurs | Score, récupération et adaptation dans `lib/intelligence/` ; quatre autres dans `lib/performance-lab/` | Les huit dans `lib/intelligence/`                                                        |
| Versions                     | toutes à 1                                                                                             | intelligence 3, récupération 3, hub 3, les autres moteurs 2, coach 1                     |
| Charge                       | somme des RPE, RPE absent compté 0                                                                     | Foster si durées présentes ; RPE absent ignoré dans `chargeFenetre`                      |
| Prédiction                   | dernière sortie seulement, sans refus d’allure ni de distance courte                                   | test validé, puis meilleur équivalent 10 km ; refus sous 1 500 m ou hors 2:30–12:00 / km |
| Hub                          | compte séances, doublons, sources ; Strava non exclu dans `lireHub`                                    | exclut Strava ; totaux mètres et secondes ; total `null` si une mesure manque            |
| Page Intelligence            | affichait encore un texte d’inachèvement                                                               | ce texte n’est plus dans `lib/i18n/textes/intelligence.ts`                               |
| Tests moteurs                | 5 cas dans `intelligence-moteurs.test.ts`                                                              | 27 cas dans le même fichier, plus 6 dans `intelligence.test.ts` et 1 serveur             |

`lib/serveur/intelligence.ts` est inchangé sur les entrées critiques : `distanceCibleM: course?.distanceM ?? 10_000` et `seancesManquees: 0`.

## Données absentes devenues un nombre

Règle contrôlée : une donnée physiologique manquante ne doit pas être remplacée par une valeur inventée. Les cas ci-dessous ont été lus dans le code et, lorsqu’une sonde est citée, exécutés.

| Cas                                                          | Fichier                                | Résultat observé                                                           | Nature                                                               |
| ------------------------------------------------------------ | -------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Bilan partiel, sommeil seul 450 min                          | `recovery-index.ts`                    | indice `null`                                                              | corrigé : un champ physiologique absent laisse l’indice indisponible |
| Bilan partiel, fatigue seule 2                               | même fichier                           | indice `null`                                                              | corrigé                                                              |
| Sommeil 300 min, sans historique, autres champs absents      | même fichier                           | indice `null`                                                              | corrigé : le bilan incomplet n’est plus calculé depuis la base 50    |
| Trois courses sans RPE                                       | `performance-score.ts`                 | qualité `null`, score `null`                                               | corrigé : le RPE absent ne devient plus une qualité 0                |
| Trois courses notées, aucune charge sur les 14 jours d’avant | même fichier                           | progression `null`, tolérance `null`, score `null`                         | corrigé : plus de 0,6 ni de 0,7 inventés                             |
| Journal vide                                                 | `moteur.ts`                            | `metres7 = 0`, `joursSansSeance = null`                                    | totaux vides à 0 ; jours sans séance désormais indisponibles         |
| `seancesManquees` ou `joursSansSeance` non finis             | `adaptatif.ts`                         | proposition `indisponible`                                                 | corrigé : `NaN` n’est plus traité comme 0                            |
| Course Lab absente                                           | `lib/serveur/intelligence.ts`          | cible `null`, estimation vide                                              | corrigé : plus de 10 000 m inventés                                  |
| Séances manquées côté serveur                                | même fichier                           | `seancesManquees: null`                                                    | corrigé : aucune source persistée, valeur indisponible               |
| Sport absent dans Digital Athlete                            | `athlete-numerique.ts`                 | séance non comptée                                                         | corrigé : le sport absent n’est plus assimilé à `course`             |
| `joursSansSeance` omis dans la prédiction                    | `prediction-course.ts`                 | confiance au plus `moyenne`                                                | corrigé : plus de confiance élevée sans cette donnée                 |
| Page Intelligence, fourchette                                | `app/mon-espace/intelligence/page.tsx` | texte d’indisponibilité si une borne manque                                | corrigé : plus de `basS ?? 0` ni `hautS ?? 0`                        |
| Jour sans séance dans la monotonie                           | `moteur.ts`                            | charge quotidienne **indisponible**                                        | l’absence de saisie n’atteste pas un repos ; pas de monotonie        |
| Hub sans aucune séance                                       | `hub.ts`                               | `metres = 0`, `dureeS = 0`                                                 | journal vide, pas une distance manquante                             |
| Hub, séance retenue sans distance                            | `hub.ts`                               | `metres = null`                                                            | corrigé sur cette branche                                            |
| Bilan complet, base de calcul 50                             | `recovery-index.ts`                    | indice chiffré seulement si fatigue, sommeil et qualité sont tous présents | constante de formule, plus un remplacement de donnée manquante       |

Cas où l’absence reste vide : `chargeFenetre` sans RPE rend `null` ; ACWR sans 28 jours rend `null` ; score sous trois courses ou composante manquante rend `null` ; indice sans accord ou bilan incomplet rend `null` ; prédiction sans effort ou sans cible rend `null`.

À `8dfd422`, la charge de l’assembleur et du score faisait `s.rpe ?? 0`. Un RPE absent devenait alors un zéro de charge. Ce remplacement n’est plus dans `chargeFenetre`.

---

## 1. BENEX Intelligence Engine

Fichier : `lib/intelligence/moteur.ts`. Version : 3.

### Fonctionnalités attendues

Assembler les sept autres moteurs à partir du journal autorisé. Exclure Strava avant tout calcul. Fournir un instantané déterministe, les versions, les charges, l’ACWR s’il est calculable, et l’avertissement non médical. Lire les données persistées de l’athlète connecté.

### Fonctionnalités développées

`assemblerIntelligence` filtre Strava via `usageIaAutorise`, retient les courses autorisées, calcule charges 7/28, ACWR, monotonie, puis appelle score, récupération, prédiction, signaux, athlète, hub et adaptation. `lireIntelligenceDe` lit sorties, accords, bilans, profil Lab, tests et course. La page `/mon-espace/intelligence` affiche l’instantané.

### Algorithmes implémentés

Fenêtres glissantes de 7, 14 et 28 jours. Charge de Foster (RPE × minutes, arrondie). L’ACWR = charge 7 j / (charge 28 j / 4) requiert 28 journées de charge calculable dans le journal autorisé. La monotonie de Foster requiert 7 journées de charge calculable. Un jour sans séance retenue est inconnu, pas un repos attesté ; un vrai zéro calculé reste valide. Les sommes des séances enregistrées restent visibles sans prétendre mesurer une journée entière. Les bilans postérieurs au jour du calcul sont écartés.

### Sources scientifiques

Foster 2001 (session-RPE). Foster 1998 (monotonie). Banister 1991 comme cadre, sans modèle impulsion-réponse. Gabbett 2016 et critiques Impellizzeri 2020, Lolli 2019 pour l’ACWR, explicitement non prédictif de blessure. Détail : `docs/science/validation-scientifique-moteurs.md`.

### Données nécessaires

Date du jour fournie par l’appelant. Sorties : date, distance, durée, RPE, doublon, sport, origine. Accord récupération. Bilans. Distance cible. Profil. Tests. Nombre de séances manquées.

### Dépendances techniques

`lib/domain/sorties.ts`, les sept autres moteurs, `lib/serveur/intelligence.ts`, dépôts JSON ou PostgreSQL, `dateDuJour`.

### Tests unitaires

`tests/unit/intelligence-moteurs.test.ts` : assemblage, Strava, déterminisme, journal vide, bilan futur, jour sans RPE. `tests/unit/intelligence.test.ts` : exclusion Strava.

### Tests d’intégration

`tests/unit/intelligence-serveur.test.ts` : compte créé, une sortie saisie, une sortie Strava, `lireIntelligenceDe` rend `stravaExclues = 1` et `metres7 = 10_000`. Stockage JSON temporaire. Aucun test PostgreSQL dédié aux moteurs. Aucun test e2e de la page.

### Défauts connus

`seancesManquees` toujours 0 côté serveur. Cible 10 km si aucune course Lab. Journal vide : `joursSansSeance = 0`. Hub assemblé reçoit déjà les sorties sans Strava, donc `hub.stravaExclues` vaut 0 même si `instantane.stravaExclues` est positif. Page Performance branchée sur l’autre pile. Pas de preuve e2e.

### Critères de validation définitive

Lecture persistée de chaque entrée réelle, y compris séances manquées et distance cible sans valeur de repli inventée. Parcours connecté observé sur `/mon-espace/intelligence`. Mêmes résultats en JSON et PostgreSQL. Aucune donnée physiologique absente convertie en nombre. Strava absent de tous les totaux. Instantané déterministe.

---

## 2. BENEX Performance Score

Fichier : `lib/intelligence/performance-score.ts`. Version : 2.

### Fonctionnalités attendues

Indice de progression 0–100 à partir du journal autorisé. Rester vide sans assez de séances. Distinguer un niveau descriptif. Ne pas classer la santé.

### Fonctionnalités développées

Sous trois courses sur 28 jours, `valeur` reste `null`. Sinon six composantes pondérées. Niveau `debutant` / `regulier` / `avance` / `indetermine`. Facteurs FR/EN. `diagnostic: false`.

### Algorithmes implémentés

Régularité = min(1, séances/12), poids 25 %. Progression = volume 14 j contre 14 j d’avant, poids 20 %. Performance = 1 s’il existe une sortie ≥ 3 km, sinon 0,3, poids 20 %. Endurance = 1 s’il existe une sortie ≥ 15 km, sinon 0,4, poids 15 %. Qualité = part des séances avec RPE 1–10, poids 10 %. Tolérance = 0,3 si hausse de charge > 30 %, 1 si stable, **0,7 si la charge d’avant est absente**, poids 10 %.

### Sources scientifiques

Aucune régression clinique. Les poids sont des choix d’ingénierie documentés dans le fichier et dans la validation scientifique. La charge sous-jacente suit Foster lorsque les durées existent.

### Données nécessaires

Courses autorisées sur 28 jours : date, distance, durée facultative, RPE, doublon, sport, origine.

### Dépendances techniques

`filtres.ts`, `dates.ts`, `charge-interne.ts`, `facteurs.ts`. Appelé par `assemblerIntelligence`.

### Tests unitaires

Pondération unitaire, journal trop court, Strava/doublon/marche ignorés, niveaux, hausse > 30 %, déterminisme, sortie longue, RPE absent sur la qualité.

### Tests d’intégration

Le score arrive dans l’instantané serveur. Le test serveur actuel ne vérifie pas la valeur du score. Pas d’e2e.

### Défauts connus

Sonde : trois courses sans RPE → score 51, qualité 0, tolérance 0,7, facteur `tolerance-stable` alors que la charge d’avant est inconnue. Progression 0,6 si les 14 jours d’avant sont vides. Pas de preuve utilisateur.

### Critères de validation définitive

Score `null` sous trois courses persistées. Strava sans effet. RPE absent : qualité non calculée comme si l’effort valait 0, ou composante laissée vide. Charge d’avant absente : tolérance `null`, pas 0,7. Affichage page vérifié. Pondération toujours documentée comme choix d’ingénierie.

---

## 3. BENEX Recovery Index

Fichier : `lib/intelligence/recovery-index.ts`. Version : 3.

### Fonctionnalités attendues

Indice 0–100 seulement avec l’accord `recuperation`. Comparer le dernier bilan à la moyenne personnelle. Ne jamais lire un bilan sans accord. Ne pas inventer une valeur si les champs manquent.

### Fonctionnalités développées

Sans accord : `valeur = null`. Sans bilan utile : `null`. Bilan futur ignoré. Bilan sans aucun champ utilisable : `null` (corrigé sur cette branche). Sinon points bornés 0–100, référence personnelle ou aucune, confiance selon le nombre de bilans antérieurs.

### Algorithmes implémentés

Base **50**. Fatigue au-dessus de la moyenne + 0,5 : −15. Fatigue ≥ 4 sans ce dépassement : −12. Sinon +8. Sommeil ≥ 30 min sous la moyenne : −12. Sommeil ≥ 420 min : +10. Qualité ≤ 2 : −8. Qualité ≥ 4 : +4. Charge en hausse > 30 % : −10. Les champs absents ne sont pas ajoutés comme zéros, mais la base 50 reste.

### Sources scientifiques

Référence personnelle d’abord. Seuil 420 min : repère de population National Sleep Foundation / ACSM, seulement sans historique. Pas de fréquence cardiaque ni de VFC.

### Données nécessaires

Accord. Bilans : date, fatigue 1–5, sommeil en minutes, qualité 1–5, chacun pouvant être `null`. Charges récente et précédente, elles aussi `null` si incalculables.

### Dépendances techniques

`dates.ts`, `facteurs.ts`. Bilans lus par `lireIntelligenceDe` seulement si `accordActif(..., 'recuperation')`.

### Tests unitaires

Sans accord, sans bilan, bilan futur, référence personnelle, bilan entièrement vide → `null`, bilan mixte, fatigue forte sans historique, récupération favorable.

### Tests d’intégration

Le serveur ne lit les bilans qu’avec accord. Le test serveur actuel n’enregistre aucun bilan. Pas d’e2e.

### Défauts connus

Sondes : sommeil seul → 60 ; fatigue seule → 58 ; sommeil 300 min sans historique → 50. Un bilan persisté peut n’avoir qu’une note (`validerBilan`). La page afficherait alors un indice chiffré. Sommeil court sans historique ne baisse pas l’indice.

### Critères de validation définitive

Accord persisté exigé. Bilan incomplet : indice `null` ou composantes clairement séparées, sans base 50. Parcours réel : saisie du bilan, affichage, retrait d’accord, indice vide. Aucun champ absent converti en 0 ni en 50.

---

## 4. BENEX Adaptive Training

Fichier : `lib/intelligence/adaptatif.ts`. Version : 2.

### Fonctionnalités attendues

Proposer `aucune`, `alleger`, `recuperer` ou `reprendre`. Ne jamais appliquer la proposition. Ne pas promettre un retour médical.

### Fonctionnalités développées

Priorité : ≥ 10 jours sans séance, puis fatigue ≥ 4, puis hausse de charge > 30 %, puis ≥ 2 séances manquées. `appliquee: false`, `reversible: true`, `diagnostic: false`. Textes FR/EN. Libellé débutant si hausse de charge.

### Algorithmes implémentés

Règles seuils, sans optimisation. `NaN` de séances manquées ou de jours sans séance devient 0. Fatigue non finie devient `null`.

### Sources scientifiques

Aucune formule publiée. Règle interne de prudence. La hausse de 30 % reprend le seuil déjà utilisé ailleurs dans le produit pour la charge, sans en faire un prédicteur de blessure.

### Données nécessaires

Séances manquées, charges récente et précédente, fatigue déclarée, jours sans séance, niveau facultatif.

### Dépendances techniques

Appelé par `assemblerIntelligence`. Côté serveur, séances manquées figées à 0. Fatigue lue seulement avec accord, sur le dernier bilan utile.

### Tests unitaires

Reprise, récupération, allègement débutant, séances manquées, `NaN`, `appliquee: false`. Assembleur : bilan futur n’entraîne plus `recuperer`.

### Tests d’intégration

Aucun test serveur ne vérifie la proposition. Pas d’e2e.

### Défauts connus

Le chemin des séances manquées est mort en production (`seancesManquees: 0`). Journal vide : `joursSansSeance = 0`, donc pas de reprise. `NaN` devient 0. La proposition ne lit aucun plan persisté.

### Critères de validation définitive

Séances manquées lues depuis un plan persisté, ou champ explicitement absent sans devenir 0. Journal vide distinct d’une interruption. Parcours : interruption de 10 jours observée sur la page. `appliquee` reste faux. Aucune modification automatique de séance.

---

## 5. BENEX Digital Athlete

Fichier : `lib/intelligence/athlete-numerique.ts`. Version : 2.

### Fonctionnalités attendues

Portrait statistique : séances, mètres, volumes, allure, niveau, dernier test validé. Pas un double biologique. Exclure Strava et les doublons.

### Fonctionnalités développées

Compte les courses autorisées, mètres connus, volumes 7 et 28 jours, allure médiane, niveau, dernier test humain valide. `nature: 'statistique'`. À `8dfd422`, la version Lab ne filtrait ni sport, ni date, ni Strava dans `assemblerAthleteNumerique` lui-même, et n’exposait pas volumes ni allure.

### Algorithmes implémentés

Filtres communs. Médiane des allures des 28 jours. Niveau via `niveauPratique`. Test le plus récent, puis protocole le plus petit en cas d’égalité.

### Sources scientifiques

Aucune. Agrégats descriptifs. Le niveau réutilise les seuils d’ingénierie du Performance Score.

### Données nécessaires

Date du jour, discipline, objectif, version de profil, séances, tests.

### Dépendances techniques

`filtres.ts`, `dates.ts`, `performance-score.ts`. Profil et tests lus par `lireIntelligenceDe`.

### Tests unitaires

Strava et doublon exclus, test non validé ignoré, allure médiane paire et impaire, test à distance nulle ignoré.

### Tests d’intégration

Profil et tests lus côté serveur. Le test serveur ne crée ni profil ni test. Pas d’e2e.

### Défauts connus

Sport absent devient `course`. Journal vide : mètres à 0, ce qui est un total vide. Habitudes, contraintes et préférences toujours absentes, comme à `8dfd422`. Page Performance utilise encore l’athlète Lab.

### Critères de validation définitive

Même portrait depuis le stockage réel. Sport manquant non assimilé à une course sans le dire. Test non validé jamais affiché. Parcours page vérifié. Pas de synchronisation montre présentée comme réelle.

---

## 6. BENEX Race Predictor

Fichier : `lib/intelligence/prediction-course.ts`. Version : 2.

### Fonctionnalités attendues

Estimer un chrono, jamais le promettre. Préférer un test validé. Refuser un effort trop court, trop lent, trop rapide, futur, doublon, autre sport ou Strava.

### Fonctionnalités développées

Riegel 1981. Fourchette 3 %, 6 % ou 8 %. Confiance élevée, moyenne ou insuffisante. Source `test-valide` ou `effort-journal`. À `8dfd422`, `predireCourse` acceptait toute distance positive et prenait la dernière sortie.

### Algorithmes implémentés

T2 = T1 × (D2 / D1)^1,06. Distance minimale 1 500 m. Allure retenue 150 à 720 s/km. Marge 3 % si le rapport des distances est entre 0,5 et 2, sinon 6 % ; 8 % si l’effort a plus de 90 jours. Après 10 jours sans séance, la confiance élevée redescend à moyenne. Choix du meilleur équivalent 10 km.

### Sources scientifiques

Riegel PS. Athletic records and human endurance. _American Scientist._ 1981. Daniels / VDOT cité comme équivalent non calculé.

### Données nécessaires

Effort : distance, durée, date, origine, doublon, sport. Tests validés. Distance cible. Date du jour. Jours sans séance facultatifs.

### Dépendances techniques

`lib/domain/riegel.ts`, `dates.ts`, `filtres.ts`. Cible serveur : course Lab ou 10 000 m.

### Tests unitaires

Identité 10 km → 2 400 s, 800 m refusé, allure trop rapide refusée, Strava refusé, test validé préféré, effort ancien, reprise, bornes de fourchette.

### Tests d’intégration

Tests Lab lus côté serveur. Le test serveur ne crée aucun test ni course cible. Pas d’e2e.

### Défauts connus

Cible 10 km inventée si aucune course Lab. `joursSansSeance ?? 0` : sonde sans option → confiance élevée. `predireCourseIntelligence` seul ne revérifie pas doublon, sport ni date future ; l’assembleur passe par `choisirEffortPrediction`. Page : `basS ?? 0`.

### Critères de validation définitive

Cible lue ou estimation refusée, sans 10 km par défaut. Effort source persisté autorisé. Parcours page : estimation, refus, test validé. Fourchette jamais affichée à 0 par repli. Riegel reste une estimation.

---

## 7. BENEX Risk Monitor

Fichier : `lib/intelligence/risque.ts`. Version : 2.

### Fonctionnalités attendues

Signaux prudents, jamais un diagnostic. L’absence de signal n’est pas une assurance. L’ACWR n’est pas un prédicteur de blessure.

### Fonctionnalités développées

Sept codes : historique court, hausse de charge, RPE élevé, fatigue déclarée, ACWR > 1,5, reprise après interruption, monotonie ≥ 2. `diagnostic: false`. Textes FR/EN. À `8dfd422`, quatre codes seulement, sans ACWR, reprise ni monotonie.

### Algorithmes implémentés

Seuils fixes : 28 jours, hausse 1,3, deux séances à RPE ≥ 8, fatigue ≥ 4, ACWR 1,5, 10 jours, monotonie 2. Un entrée `null` n’allume pas le signal correspondant, sauf `joursJournal < 28`.

### Sources scientifiques

Mêmes références de charge que l’Intelligence Engine. Les textes disent que l’ACWR n’est pas un prédicteur fiable de blessure et que la monotonie n’est pas une fatigue physiologique.

### Données nécessaires

Charges, nombre de séances à RPE élevé, fatigue, jours de journal, ACWR, jours sans séance, monotonie.

### Dépendances techniques

`facteurs.ts`. Entrées préparées par `assemblerIntelligence`.

### Tests unitaires

Les sept codes, `diagnostic: false`, absence de signal, journal vide → `historique-court`.

### Tests d’intégration

Signaux présents dans l’instantané serveur. Non assertés par le test serveur. Pas d’e2e.

### Défauts connus

Journal vide : `joursJournal = 0` donc historique court, mais `joursSansSeance = 0` donc pas de reprise. Fatigue d’un bilan futur : corrigée dans l’assembleur. Page Performance utilise encore les signaux Lab, sans ACWR ni monotonie.

### Critères de validation définitive

Signaux calculés depuis le journal persisté. ACWR seulement après 28 jours réels. Textes sans diagnostic. Parcours page. Aucune donnée manquante transformée en signal positif ou en zéro de charge.

---

## 8. BENEX Data Hub

Fichier : `lib/intelligence/hub.ts`. Version : 3.

### Fonctionnalités attendues

Lecture canonique du journal : mètres, secondes, jour civil `America/Montreal`. Compter sources, doublons, séances retenues. Exclure Strava même si l’appelant l’a laissé passer. Ne pas transformer une mesure absente en zéro.

### Fonctionnalités développées

Exclut Strava. Compte séances, retenues, doublons, sources. Totaux mètres et secondes. Si une séance retenue n’a pas de distance ou de durée valide, le total correspondant est `null`. À `8dfd422`, le hub Lab ne lisait ni distance ni durée et ne comptait pas Strava à part.

### Algorithmes implémentés

Parcours linéaire. Doublon : compté, non additionné. Origine `saisie`, `fichier`, sinon `autre`. Pas de filtre de date ni de sport dans le hub lui-même.

### Sources scientifiques

Aucune. Convention d’unités et de fuseau du produit.

### Données nécessaires

Origine, doublon, distance et durée facultatives.

### Dépendances techniques

`filtres.ts`, `facteurs.ts`. L’assembleur passe déjà les sorties sans Strava, avec distance et durée obligatoires dans `SortieIntelligence`.

### Tests unitaires

Strava exclu, doublons, sources, totaux, séance sans distance ni durée → `null`, distance présente et durée absente → durée `null`.

### Tests d’intégration

Hub présent dans l’instantané serveur. Non asserté par le test serveur. Pas d’e2e. La page n’affiche que le nombre de séances et les doublons.

### Défauts connus

Dans l’instantané assemblé, `hub.stravaExclues` reste 0 parce que Strava a déjà été retiré. Le hub ne filtre pas les dates futures ni les autres sports. Pas de synchronisation montre. Pas de preuve utilisateur.

### Critères de validation définitive

Lecture persistée. Strava visible dans `stravaExclues` même après assemblage, ou exclusion documentée à un seul endroit. Mesure absente → total `null`. Parcours page. Unités et fuseau inchangés.

---

## Synthèse

| Moteur              | Code présent | Tests unitaires | Données persistées                          | Parcours utilisateur         | Terminé |
| ------------------- | ------------ | --------------- | ------------------------------------------- | ---------------------------- | ------- |
| Intelligence Engine | oui          | oui             | oui, avec replis inventés                   | page présente, pas d’e2e     | non     |
| Performance Score   | oui          | oui             | via l’assembleur                            | affichage page, pas d’e2e    | non     |
| Recovery Index      | oui          | oui             | oui si accord                               | affichage page, pas d’e2e    | non     |
| Adaptive Training   | oui          | oui             | séances manquées figées à 0                 | affichage page, pas d’e2e    | non     |
| Digital Athlete     | oui          | oui             | profil et tests lus                         | affichage partiel, pas d’e2e | non     |
| Race Predictor      | oui          | oui             | tests et course lus, cible 10 km par défaut | affichage page, pas d’e2e    | non     |
| Risk Monitor        | oui          | oui             | via l’assembleur                            | affichage page, pas d’e2e    | non     |
| Data Hub            | oui          | oui             | via l’assembleur                            | affichage partiel, pas d’e2e | non     |

La PR nº 30 n’est pas une validation définitive. Elle corrige quatre défauts : bilan vide à 50, jour sans RPE compté 0 dans la monotonie, bilan futur utilisé pour l’adaptation, totaux hub à 0 si une mesure manque. Les cas inventés restants sont listés plus haut.
