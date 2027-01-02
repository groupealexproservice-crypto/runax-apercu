# SEC-P0-B — Clés et conservation

2 janvier 2027. Données fictives seulement. SEC-P0-B reste ouvert.

Cette page dit ce que le dépôt peut prouver sans personne, et ce qu’il ne peut pas.

## Prouvé par les essais automatisés

- Une entrée du témoin est chiffrée (AES-256-GCM). Sans la bonne clé, elle est illisible.
- Une rotation simulée avec des clés de test garde les anciennes entrées lisibles et empêche l’ancienne clé d’écrire la suite.
- Une purge d’essai n’a lieu qu’après 35 jours au total (30 + 5), dans un dossier marqué `synthetique`, hors production, sous double contrôle.
- Sans levée d’essai de la finalité, rien n’expire : la validation professionnelle reste requise avant activation.
- Le journal d’accès n’écrit pas la clé.

## Non prouvé ici

- Qu’un gardien existe, est joignable, ou garde la clé hors du dépôt.
- Qu’une copie hors hébergeur est en place.
- Que 35 jours au total (30 + 5) sont la durée juridiquement retenue.
- Qu’une instance réelle peut démarrer sur un journal raccourci : elle refuse encore un journal troué, ce qui reste le comportement sûr.

Procédures : `docs/operations/sec-p0b-gestion-cles.md`, `docs/operations/sec-p0b-support-et-conservation.md`,
`docs/operations/sec-p0b-finalisation.md`.
