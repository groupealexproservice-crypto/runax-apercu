# Préproduction et retour arrière

Date : 26 décembre 2026. Ce document prépare la chaîne. Il n’exécute aucun déploiement.

## Chaîne prévue

1. Contrôles du dépôt : format, lint, types, tests unitaires, marque, construction, PostgreSQL, parcours.
2. Sauvegarde vérifiée, selon `docs/sauvegardes.md`.
3. Préproduction sur un hébergeur Node, avec des données séparées, `NEXT_PUBLIC_INDEXABLE=false`, paiement fermé.
4. Vérifier connexion, journal, export, suppression, et `/mon-espace/intelligence`.
5. Production seulement après décision écrite, et seulement si le remplacement est opérationnel.

## Retour arrière

1. Ne pas supprimer la boutique Shopify ni ses données.
2. Si le DNS a été changé, rétablir les enregistrements précédents.
3. Restaurer la sauvegarde vérifiée.
4. Garder `gh-pages` intact.

## État

Aucune préproduction de cette branche n’est en ligne. `runax.ca` sert encore Shopify. Le remplacement n’est pas opérationnel. Rien ici n’affirme un service continu 24 heures sur 24.
