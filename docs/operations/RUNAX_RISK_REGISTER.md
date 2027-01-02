# RUNAX — Registre des risques

Relevé : 2 janvier 2027. Risques fondés sur l’inventaire. Pas de score inventé.

| Id  | Risque                                            | Preuve                                   | Effet                                 | Mitigation                           | État                              |
| --- | ------------------------------------------------- | ---------------------------------------- | ------------------------------------- | ------------------------------------ | --------------------------------- |
| R1  | Ouverture de données réelles avant SEC-P0         | `docs/passation.md`                      | Fuite ou restauration d’accès retirés | NO-GO maintenu                       | Testé comme risque ouvert         |
| R2  | Deux têtes de release concurrentes                | `d6f39b32` et `2388b009`                 | Recette incohérente                   | Un SHA commun                        | À faire                           |
| R3  | Écart documentaire passation vs registre #46      | `docs/passation.md` vs commentaires #46  | Mauvaise décision de bascule          | Relire le live ; marquer à vérifier  | En cours                          |
| R4  | CI annulée prise pour un vert                     | PR #74–#77, run postgres `92ecab83`      | Faux 4/4                              | Relire les jobs du SHA exact         | Validé comme règle                |
| R5  | Chevauchement de fichiers agents                  | PR #75 vs WEB-BUREAU-01                  | Perte de travail                      | Périmètres disjoints                 | En cours                          |
| R6  | Activation accidentelle des paiements             | drapeaux                                 | Encaissement non autorisé             | Drapeaux `false` ; P0 n’y touche pas | Validé                            |
| R7  | Présenter un moteur comme scientifiquement validé | `docs/feature-inventory.md`              | Promesse trompeuse                    | Interdit ; relecture externe         | Validé comme règle                |
| R8  | Choisir 67 plutôt que 45 sans départage           | PR #43                                   | Indicateur faux pour l’athlète        | Personne qualifiée                   | À faire                           |
| R9  | Connecteur simulé présenté comme réel             | `integrations-readiness-2027.md`         | Fausse intégration                    | Badge interdit sans preuve           | Validé comme règle                |
| R10 | Donnée Strava dans l’IA ou un partage             | règle AGENTS.md                          | Violation de conditions               | Exclusion maintenue                  | Testé                             |
| R11 | Secret ou donnée réelle dans git                  | règle dépôt                              | Incident de confidentialité           | Revue avant commit                   | Validé comme règle                |
| R12 | Dépense Railway / hébergement sans accord         | dossier GO                               | Coût non autorisé                     | Aucune dépense en P0                 | Validé comme règle                |
| R13 | DNS ou boutique modifiés depuis ce dépôt          | AGENTS.md                                | Coupure mail ou boutique              | Interdit ici                         | Validé comme règle                |
| R14 | Documents historiques pris pour l’état actuel     | passation 30 décembre                    | Décision périmée                      | Tableau de commande P0               | En cours                          |
| R15 | Application native relancée trop tôt              | directive 31 décembre                    | Dispersion                            | Natif différé                        | Validé comme règle                |
| R16 | Fusion de PR diagnostiques #45 / #73              | titres « ne pas fusionner »              | Intégration non voulue                | Laisser ouvertes, ne pas fusionner   | Validé comme règle                |
| R17 | `main` ou `gh-pages` écrasés                      | SHAs gelés                               | Perte de l’aperçu historique          | Aucune écriture                      | Validé comme règle                |
| R18 | Veille Railway / réveil lent                      | commentaires #46 ; **à vérifier**        | Première visite lente                 | Mesure live avant promesse           | Bloqué par une dépendance externe |
| R19 | CI rouge le 1er du mois                           | `pages-academie.test.ts` ; `1er` ≠ `\d+` | Faux échec de qualité sur tout SHA    | Autoriser un correctif de test       | Testé                             |

## Tâche

| Champ                 | Valeur                                              |
| --------------------- | --------------------------------------------------- |
| Identifiant           | P0-RSK-01                                           |
| Priorité              | P0                                                  |
| Responsable           | GROK-00 / GROK-01                                   |
| Description           | Tenir le registre des risques vérifiés              |
| État                  | Développé                                           |
| Dépendances           | Inventaire P0                                       |
| Branche               | `grok/runax-master-finalization-production`         |
| Commit exact          | base `40e88079bf2db1178805debbca239fbb92a28c53`     |
| Résultat des tests    | Sans objet                                          |
| Preuve de livraison   | ce fichier                                          |
| Critère de validation | Chaque risque a une preuve ou la mention à vérifier |
| Prochaine action      | Réviser après D4 et le SHA commun                   |
