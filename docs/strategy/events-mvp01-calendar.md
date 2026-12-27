# EVENTS-MVP01 — calendrier compétition déclaratif

Parent exact 937bbe30a32aa706906d29ee9a587b0e81dba5be. Inventaire : `app/communaute/evenements/page.tsx`
et `EvenementSportifStocke` (lib/serveur/modele.ts) concernent création/visibilité sociale et
participation ; l'API clubs concerne les événements de groupe. `lib/domain/calendrier-plan.ts`
date les séances d'un plan d'exemple (sans fuseau), tandis que `lib/domain/plan.ts` porte
les objectifs du générateur. Le nouveau contrat ne remplace ni ne raccorde ces composants.

## Contrat

Prototype indépendant de données fictives ou déclaratives, sans effet de bord ni dépendance
runtime. ID local ASCII, titre (fixture uniquement lors des essais), date civile ISO et fuseau
IANA explicite (UTC ou nom avec slash, validation réutilisée de lib/domain/fuseaux.ts, résolution canonique Intl). Pas d'heure : pas de conversion UTC
de minuit, pas de prétention à connaître un instant ou les chevauchements horaires réels.
Date inconnue explicite via null, jamais pour un statut confirmé. Annulation et report conservés,
sans inventer de nouvelle date. Confirmation signifie « confirmation déclarée », pas vérification
d'un organisateur ; source fixture ou déclaration uniquement. Distance m/km ramenée au demi-mètre
exact, bornée 0,5–1 000 000 m ; objectif facultatif représenté par null ou secondes entières positives
(1–259 200 s), seulement avec distance connue. Bornes de calcul, non physiologiques.
Aucune prédiction, recommandation, performance calculée ni inscription.

La date d'observation UTC est déclarée, éventuellement absente (null). Le jour de référence
et la fenêtre de fraîcheur (0–365 jours) sont explicitement fournis, sans horloge locale.
Une observation future est refusée. « Récente » ne veut jamais dire vérifiée ; l'âge reste null
si inconnu. Fraîcheur sans effet sur le statut. Contexte invalide ou corpus >1000 refusé.
Les lignes invalides sont rapportées par index et exclues ; seules clés attendues admises,
sans données de compte ni URL. Ce n'est pas un validateur pour objets JavaScript hostiles
ou données personnelles ; le contrat est réservé à des objets JSON synthétiques.

Dédoublonnage : représentations normalisées identiques d'un même ID sont regroupées, variations
contradictoires mises en quarantaine sans priorité arbitraire (pas de dernière écriture gagnante).
Les lignes invalides restent signalées par index. Deux ID distincts ne sont jamais fusionnés
implicitement. Collision potentielle signalée uniquement pour confirmations déclarées au même
jour civil et même fuseau canonique, pas entre fuseaux ni annulations/reports/inconnus.
Sortie ordonnée par date puis ID ; dates absentes en dernier. Libellés FR/EN, format mètre local.
Le résultat vide est explicite, pas un événement artificiel.

## Validation et suite

Tests synthétiques de date bissextile, DST (jour civil inchangé), fuseau invalide, unité,
absence, objectifs hors domaine, provenance, fraîcheur, dédoublonnage et conflits de statut,
collisions et ordre stable, libellés FR/EN. Un raccordement futur demanderait une décision
séparée sur le consentement, la provenance officielle, les droits d'accès et l'actualisation.
Aucun calendrier externe, connexion réseau, persistance, inscription, paiement ou donnée réelle.

Exécution : `npx vitest run tests/unit/competition-calendar.test.ts`.
