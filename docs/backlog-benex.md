# Backlog BENEX ATHLETIC

Chaque tâche a un identifiant, une priorité (section 41) et un critère vérifiable. Ce fichier suit l’état réel du code.

## P0 — sécurité et intégrité

| Id   | Département | Description                                                   | Critère                                                | État     |
| ---- | ----------- | ------------------------------------------------------------- | ------------------------------------------------------ | -------- |
| P0-1 | Sécurité    | Secret TOTP chiffré (AES-256-GCM)                             | Avec une clé, la base ne garde plus le secret en clair | Fait     |
| P0-2 | Sécurité    | Production refuse de démarrer sans `RUNAX_CLE_SECOND_FACTEUR` | `verifierDemarrage` arrête le processus                | Fait     |
| P0-3 | Données     | Strava hors IA, partage et classements                        | Tests `usageIaAutorise` et coach                       | Fait     |
| P0-4 | Paiement    | Aucun paiement sans drapeau et clés                           | `STRIPE_PAYMENTS_ENABLED` reste faux                   | Conservé |

## P1 — produit central

| Id   | Département  | Description                                                  | Critère                                  | État     |
| ---- | ------------ | ------------------------------------------------------------ | ---------------------------------------- | -------- |
| P1-1 | Athlète      | Journal, profil, export, suppression                         | Parcours existants                       | Conservé |
| P1-2 | Intelligence | Score, récupération, prédiction, signaux, athlète, hub       | Page `/mon-espace/intelligence` et tests | Fait     |
| P1-3 | Coach        | Questions déterministes, mémoire consultable et suppressible | Test serveur JSON                        | Fait     |
| P1-4 | Plan         | Plans d’exemple, validation coach                            | Existant                                 | Conservé |
| P1-5 | Intégrations | Garmin, COROS, Polar, Suunto, Strava                         | Connecteur réel                          | Bloqué   |

## P2 — différenciation

| Id   | Description                                   | État                                   |
| ---- | --------------------------------------------- | -------------------------------------- |
| P2-1 | Fournisseur IA externe derrière l’abstraction | Bloqué : aucune clé, aucune évaluation |
| P2-2 | Paiement commercial                           | Bloqué                                 |
| P2-3 | Science Lab avancé (VO2, seuils mesurés)      | Incomplet                              |

## P3 — écosystème

Nutrition, marketplace, applications natives, enterprise : hors de ce cycle, sans simulation présentée comme réelle.

## P4 — optimisation

Charge, i18n restante, dossier investisseurs : documentation commencée, mesures d’hébergement à refaire après publication.
