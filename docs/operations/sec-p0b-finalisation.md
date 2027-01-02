# SEC-P0-B — Finalisation GROK-03

Relevé : 2 janvier 2027. Base : `40e88079bf2db1178805debbca239fbb92a28c53`. Branche : `grok/sec-p0b-finalisation`.
SEC-P0-B reste ouvert. NO-GO données réelles.

## Définition et critères

SEC-P0-B : empêcher qu’une copie restaurée rouvre un accès retiré. Critères de validation
(`RUNAX_SECURITY_STATUS.md`, `docs/operations/sec-p0b-journal-revocations.md`, `docs/passation.md`) :

1. Journal activé.
2. Ancre récente.
3. Copie hors hébergeur vérifiée.
4. Durée de garde validée.
5. Deux gardiens de clés et un support hors hébergeur.

## Décisions appliquées ici

| Id  | Décision                                  | Application                                                                       |
| --- | ----------------------------------------- | --------------------------------------------------------------------------------- |
| D6  | Préparer la procédure de gestion des clés | `sec-p0b-gestion-cles.md` ; gardiens « à désigner »                               |
| D7  | 35 jours au total (30 + 5), provisoire    | Purge d’essai seulement ; « validation professionnelle requise avant activation » |

D7 n’est pas 35 + 5. Aucune durée n’est validée. Rien n’est activé ni effacé en service.

## Critères automatisés

| Critère                            | État             | Preuve                                                                                  |
| ---------------------------------- | ---------------- | --------------------------------------------------------------------------------------- |
| Chiffrement AES-256-GCM du témoin  | Testé localement | `tests/unit/sec-p0b-cles-retention.test.ts`                                             |
| Rotation simulée avec clés de test | Testé localement | même fichier ; `rotation-essai`                                                         |
| Purge d’essai après 35 jours       | Testé localement | `tests/partages/sec-p0b-purge-essai.ts` sur JSON et PostgreSQL                          |
| Gardes de purge                    | Testé localement | refus hors essai, production, dépôt, données, témoin de service, marque non synthétique |
| Mutations après purge              | Testé localement | entrée restante altérée illisible ; départ resigné refusé                               |
| Journalisation d’accès sans clé    | Testé localement | `journal-acces.ts`                                                                      |
| Double contrôle                    | Testé localement | refuse un gardien manquant, identique ou « à désigner »                                 |
| Journal non activé                 | Conservé         | `RUNAX_REVOCATIONS_*` restent vides dans `.env.example`                                 |

## Bloqué par une dépendance humaine

| Blocage                | Action humaine exacte                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------- |
| Gardiens               | Désigner deux personnes distinctes. Ne pas les nommer dans ce dépôt public si la direction le préfère.   |
| Poste de copie         | Désigner le poste hors hébergeur et qui s’en occupe.                                                     |
| Support hors hébergeur | Choisir et brancher le support de la copie. Aucune dépense n’est faite ici.                              |
| Durée de garde         | Faire valider 35 jours au total (30 + 5) par une personne qualifiée en vie privée, puis revue juridique. |
| Essai des gardiens     | Réussir l’essai de `sec-p0b-gardiens-de-cles.md` sur données fictives, chaque gardien seul.              |
| Activation             | Après ces points seulement, saisir les clés chez l’hébergeur. Pas avant.                                 |
| Intégration            | Coordonner PR 87 (délai 45, correctif récap) et la réservation SEC2.                                     |

Le serveur en service exige encore un journal entier. La purge d’essai raccourcit un dossier marqué, pas le témoin d’une instance réelle.
