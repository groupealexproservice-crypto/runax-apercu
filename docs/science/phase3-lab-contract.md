# SCI-03 — Contrat scientifique LAB, proposition v0.1

Base 937bbe30a32aa706906d29ee9a587b0e81dba5be. Mission attribuée par Dot dans #46 (8111744918). Document indépendant, aucune modification applicative. Références lues : lib/science/contrat.ts, docs/science/contrat-benex-scientific-core.md et architecture OPS au commit eb856fad1cd92670731fbef0124da1ad958fe6f8. Les inventaires historiques ne prouvent pas une anomalie sur la tête actuelle.

## Contrat commun

Réutiliser LectureScientifique : valeur, etat, unite, fenetre, sources, methode, provenance, connues, inconnues. Enveloppe interne proposée compatible OPS : contractVersion, methodVersion, asOf, reading, reasonCode. Ajouter conceptuellement nature (mesure déclarée, dérivé, estimation, recommandation), sans modifier le type existant. Une valeur dérivée ne devient pas une mesure. Couverture = connues/(connues+inconnues) si dénominateur positif, sinon null ; ne mesure pas l'exhaustivité du journal. Fenêtre civile Montréal, début exclus, fin incluse. Aucun accès réseau ou stockage dans la fonction pure. Autorisation et filtrage avant calcul ; aucune donnée sensible dans les motifs publics. Versionner tout changement de formule, filtre, arrondi ou fenêtre.

## Catalogue des huit moteurs — cibles, pas inventaire d'implémentation certifié

| Moteur | Lecture cible | Unité | Abstention / validation |
| --- | --- | --- | --- |
| Sport Intelligence | charge et volume | points-foster, m | couverture incomplète interdit comparaison ; parité des adaptateurs |
| Performance Score | score composite | score | composante requise absente : null ; pas de renormalisation |
| Recovery | indicateurs de récupération | unité par mesure, score si validé | consentement, fraîcheur, référence individuelle ; aucune HRV imputée |
| Adaptive Training | proposition de séance | durée s, allure s/km | pas d'intensification si entrées indispensables manquantes ; validation humaine |
| Digital Athlete | profil dérivé | m, s, nombre | provenance, sport, fenêtre ; pas de diagnostic |
| Race Predictor | durée estimée | s | effort admissible, cible valide ; pas de probabilité sans calibration |
| Risk Monitor | signal prudent | catégorie proposée | pas de risque clinique chiffré ; historique insuffisant explicite |
| Data Hub | couverture et provenance | nombre, ratio | déduplication, exclusions, pas de fuite intercompte |

Intelligence, Lab et domaine journal sont trois piles distinctes. Le contrat historique documente charge/volume/prédiction/athlète/hub/signaux dans plusieurs piles ; score/récupération/adaptation sont propres à Intelligence dans cet inventaire. Vérifier les fonctions actuelles avant d'affirmer une parité. Les vues journal personnel peuvent avoir un périmètre légitimement différent des lectures IA.

## Indicateur prioritaire : charge session-RPE enregistrée

Méthode existante foster-rpe-minutes : arrondir par séance RPE × durée_s / 60. RPE fini 1–10, durée finie strictement positive ; ne pas imposer une borne physiologique universelle. Périmètre canonique course, sources autorisées, Strava exclu, doublons ignorés après filtrage. Ne pas confondre charge enregistrée et charge totale réelle. Pas de somme RPE seule. Pour les cas de test ci-dessous, les séances sont distinctes sauf indication, date 24 décembre 2026, fenêtre (19,26] décembre, source saisie, sport course, distance valide. Une valeur partielle est une somme connue non comparable.

| Fixture | Entrées | Valeur | État | Connues/inconnues |
| --- | --- | --- | --- | --- |
| F01 | 2400s RPE7 + 3600s RPE4 | 520 | complete | 2/0 |
| F02 | F01 + 2400s RPE absent | 520 | partielle | 2/1 |
| F03 | 2400s RPE absent | null | indisponible | 0/1 |
| F04 | aucune séance | null | vide | 0/0 |
| F05 | 1s RPE1 | 0 | complete | 1/0 |
| F06 | 1800s RPE5 + durée absente RPE4 | 150 | partielle | 1/1 |
| F07 | 1800s RPE5 + 1800s RPE11 | 150 | partielle | 1/1 |
| F08 | F01 + copie exacte d'une séance | 520 | complete | 2/0 |
| F09 | F01 + Strava 3600s RPE10 | 520 | complete | 2/0 |
| F10 | séance valide le 19 et le 26, chacune 1800s RPE5 | 150 | complete | 1/0 |
| F11 | uniquement Strava | null | vide | 0/0 |
| F12 | 1800s RPE5 + durée NaN RPE4 | 150 | partielle | 1/1 |

F07/F12 sont des entrées internes hors contrat, pas des saisies utilisateur autorisées. F05 est un test numérique, pas une séance physiologiquement représentative. F08 exige la même identité de déduplication selon la règle existante. F06/F07/F12 supposent une séance retenue mais grandeur invalide ; si la projection actuelle exclut entièrement la séance, documenter la différence et décider avant changement. Couverture F02 = 2/3, F04 = null. F02 ne doit jamais alimenter une comparaison comme total complet.

## Recette et reproductibilité

1. Tests purs sur mêmes entrées normalisées, horloge explicite et version ; permutation des séances distinctes conserve valeur/état/comptages.
2. Tests de parité des trois adaptateurs sur même périmètre ; distinguer provenance spécifique de l'égalité métier. Vérifier explicitement sources et fuseau en plus de lecturesEquivalentes, qui ne compare pas ces champs.
3. Tests services JSON et PG, stockage invalide rejeté ou abstention documentée ; tests FR/EN mêmes valeurs et états, aucune donnée privée dans DTO non autorisé.
4. Vérifier retrait de consentement et changement de compte avant restitution, sans élargir les finalités. Aucun cache partagé.
5. Reproductibilité : SHA, version de méthode, fixtures synthétiques, commandes, résultats et limites. Aucun seuil clinique ni gain de performance revendiqué.

## Transmission OPS-III-01/02

Dot : relire enveloppe et frontières ; Codex : après réservation indépendante, transformer les fixtures en tests et relever écarts sans modifier les formules. Priorité à F02/F05/F07/F09. Les seuils de fraîcheur, modèles de récupération et calibrations restent à définir avec données autorisées et expertise. Aucun benchmark ni test du dépôt exécuté pour ce document. Aucune fusion ou activation autorisée.
