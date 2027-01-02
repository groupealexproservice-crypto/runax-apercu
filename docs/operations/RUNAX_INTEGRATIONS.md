# RUNAX — Intégrations

Relevé : 2 janvier 2027. Base : `40e88079bf2db1178805debbca239fbb92a28c53`.

Aucune intégration sportive réelle n’est active. Le connecteur d’essai n’est pas une montre réelle.

## Ce qui existe dans le dépôt

| Intégration            | État                              | Preuve                                                                                      |
| ---------------------- | --------------------------------- | ------------------------------------------------------------------------------------------- |
| Import FIT / GPX / TCX | Testé                             | `lib/domain/fit.ts`, `lib/domain/traces.ts`, `tests/e2e/ingest01-fichiers-tronques.spec.ts` |
| Connecteur d’essai     | Développé                         | `lib/domain/connecteurs.ts`, `docs/connecteurs.md`, `RUNAX_CONNECTEUR_ESSAI_SECRET`         |
| Dédoublonnage          | Testé                             | `lib/domain/doublons.ts`                                                                    |
| Exclusion Strava       | Testé                             | `docs/science/strava-exclusion.md`                                                          |
| Courriel console / SES | Développé                         | `.env.example` ; production exige SES `ca-central-1`                                        |
| Stripe                 | Bloqué par une dépendance externe | `STRIPE_PAYMENTS_ENABLED=false`                                                             |
| Shopify                | Bloqué par une dépendance externe | trois drapeaux Shopify `false`                                                              |
| Supabase               | Développé, non connecté           | variables vides dans `.env.example`                                                         |
| Vidéo                  | Développé                         | `VIDEO_PROVIDER=local`                                                                      |

## Fournisseurs sportifs

Source : `docs/operations/integrations-readiness-2027.md` (revue documentaire du 27 décembre 2026). Aucune clé, aucun compte, aucun appel API n’a été fait dans ce P0.

| Voie                    | État RUNAX                        | Note                                                                 |
| ----------------------- | --------------------------------- | -------------------------------------------------------------------- |
| Garmin                  | Bloqué par une dépendance externe | Candidat cloud après accord                                          |
| COROS                   | Bloqué par une dépendance externe | Critère de base d’utilisateurs                                       |
| Apple Santé / HealthKit | Bloqué par une dépendance externe | Natif différé                                                        |
| Android Health Connect  | Bloqué par une dépendance externe | Natif différé                                                        |
| Polar                   | Bloqué par une dépendance externe | Revue v3/v4 à faire                                                  |
| Suunto                  | Bloqué par une dépendance externe | Accord partenaire                                                    |
| Fitbit / Google Health  | Bloqué par une dépendance externe | Ne pas construire l’API Fitbit historique                            |
| WHOOP                   | Bloqué par une dépendance externe | Étape ultérieure                                                     |
| Strava                  | Validé comme exclusion            | NO-GO API ; fichiers personnels seulement selon règles de provenance |

## Tâche

| Champ                 | Valeur                                                                  |
| --------------------- | ----------------------------------------------------------------------- |
| Identifiant           | P5-INT-01                                                               |
| Priorité              | P2                                                                      |
| Responsable           | GROK-21 non lancé                                                       |
| Description           | Cartographier les intégrations sans en activer aucune                   |
| État                  | Développé                                                               |
| Dépendances           | Accords fabricants                                                      |
| Branche               | `feature/claude-runax-candidat-2027`                                    |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                              |
| Résultat des tests    | Import et connecteur d’essai couverts ; fournisseurs réels non branchés |
| Preuve de livraison   | ce fichier ; `docs/operations/integrations-readiness-2027.md`           |
| Critère de validation | Aucun connecteur simulé présenté comme réel                             |
| Prochaine action      | Décision propriétaire sur le premier fabricant, hors P0                 |
