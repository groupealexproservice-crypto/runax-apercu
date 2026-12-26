# Architecture du coach et des moteurs

## Fournisseur

`fournisseurCoach()` rend toujours `regles` dans cette version. Un fournisseur externe n’est pas branché : aucune clé n’est demandée, aucun appel réseau n’est fait.

## Données autorisées

Le moteur lit le journal de la personne connectée, après exclusion des sorties `strava`. La fréquence cardiaque n’est pas lue. Les bilans de récupération ne sont lus qu’avec l’accord `recuperation`.

## Mémoire

Chaque question et sa réponse sont enregistrées dans `coach_echanges` (migration 0027), au plus 40 échanges. La personne les voit, les exporte et peut tout effacer.

## Calculs

Les chronos, charges, scores et indices viennent de fonctions testées (`lib/intelligence/`, `lib/performance-lab/`, `lib/domain/`). Le texte du coach ne invente pas ces chiffres.

## Garde-fous

Une question de santé reçoit une orientation vers un professionnel, sans diagnostic. Le débit est limité. Un accès sans session est refusé.
