# Phase II — Correctif Codex consentement, risque et cache

**Branche indépendante :** `codex/phase2-consentement-risque` ; base combinée Grok `9681441382ba3ea9c6e865d9cdcdf84f33a0cfa8`, qui contient PR 39 `c8cf19c517ae05f21623db3653404b59e2b07fba` et PR 43 `a2958a1ed686583e6bab317457927dd79974b190`. Vérifié avant intervention : tête combinée identique à la référence. Passation terminée, mandat indépendant autorisé. Aucune écriture sur les branches Grok.

## Anomalies corrigées

- Le contrat historique acceptait un accord omis comme vrai et transmettait une fatigue brute au moniteur de risque malgré un refus explicite. Accord explicite vrai et fatigue entière de 1 à 5 partagés entre récupération, risque et adaptation; aucun signal dérivé de la fatigue sans droit.
- Le serveur utilisait `accordActif` (ancienne version acceptée), contrairement à l'enregistrement des bilans. Il exige désormais `accordEnCours` à la version actuelle.
- Le calcul d'une réponse du coach et son enregistrement sont faits sous le même verrou de compte que le retrait; pas de nouvelle réponse calculée avant retrait puis enregistrée après sans revérification.
- L'historique affiché des intentions récupération, risque et plan est filtré selon l'accord en cours et sa date. Les anciennes réponses dérivées ne redeviennent pas visibles après renouvellement. L'historique stocké et l'export de droits ne sont pas supprimés.
- Le cache de la page intelligence est invalidé après accord, retrait et enregistrement d'un bilan.
- La liste des dates utilisées pour compter les séances planifiées manquées réutilise les autorisations/filtres des moteurs : Strava n'efface plus une absence de séance autorisée.
- Les lectures 45 (composite) et 67 (fatigue déclarée) restent distinctes. Le test d'adaptation sans données exige désormais précisément `indisponible`, et non une alternative avec `aucune`.

## Vérifications réelles en clone isolé

Copie locale de dépendances installées avec verrou npm identique. Node v24.24.0. Données de test uniquement.

| Commande / étape                                                                                  | Résultat                                                                              |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Tests ciblés avant correction (2 fichiers)                                                        | 2 échoués, 7 réussis : accord omis rendait 67; ancienne mémoire visible après retrait |
| Tests ciblés après correction (6 fichiers du consentement, du serveur, du contrat et des actions) | 36 réussis, 6 fichiers                                                                |
| `npm test`                                                                                        | **2146 tests réussis, 169 fichiers**, 29,88 s                                         |
| `npm run typecheck`                                                                               | code 0                                                                                |
| `npm run lint`                                                                                    | code 0                                                                                |
| `npm run verif`                                                                                   | code 0, prix 35 CAD HT conforme                                                       |

Les tests des actions serveur utilisent des mocks de session, service et cache, dont un identifiant d'autre compte forgé dans le formulaire. La suite serveur utilise un vrai stockage JSON jetable, deux comptes fictifs, ancien accord/bilan, accord actuel, retrait, ré-accord et historique. Ce n'est pas une preuve de navigateur ni de stockage PostgreSQL.

PostgreSQL non exécuté : `pg_isready`, `psql`, `postgres`, `initdb`, `docker` et `RUNAX_TEST_DATABASE_URL` absents. Playwright non exécuté : navigateur Playwright non installé, lanceur système Chromium échoue faute de binaire; aucun build local lancé pour ce parcours. Les workflows push GitHub n'incluent pas `codex/**`, aucune CI ni PR demandée par ce lot.

## Intégration et risques résiduels

Porter la correction sur le futur candidat intégré après autorisation du fondateur, rejouer les tests PostgreSQL et le parcours conformité de retrait sur Chromium/mobile, y compris navigation vers intelligence. Vérifier la concurrence dans PostgreSQL et les accès directs via les routes authentifiées. Le dédoublonnage du journal avant filtrage Strava est un chantier indépendant, non corrigé ici. Ne pas présenter les tests comme validation scientifique des estimations. Le texte de consentement mentionne que l'assistant ne voit pas les données de récupération alors que le coach déterministe affiche un indice dérivé sous accord: décision produit/juridique distincte requise. Aucun moteur déclaré terminé, aucune fusion, aucune mise en production, aucun paiement, aucune dépense.
