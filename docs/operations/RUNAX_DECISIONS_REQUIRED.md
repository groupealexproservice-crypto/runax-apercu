# RUNAX — Décisions requises du propriétaire

Relevé : 2 janvier 2027. Une seule liste. Chaque ligne exige réellement le propriétaire. Recommandation jointe.

## Liste

| Id  | Décision                                                            | Pourquoi le propriétaire                                                       | Recommandation                                                                                                        |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| D1  | Confirmer le SHA de travail après P0                                | Plusieurs têtes 4/4 coexistent                                                 | Garder `40e88079` comme base documentaire ; n’élire un SHA de release qu’après raccord 4/4 de `d6f39b32` + `2388b009` |
| D2  | Autoriser ou refuser le raccord du lot Codex Aujourd’hui            | Fichiers réservés WEB-BUREAU-01                                                | Autoriser le raccord sur une branche d’intégration indépendante, sans fusion                                          |
| D3  | Trancher le chevauchement PR #75 / Aujourd’hui                      | Deux lots touchent le même écran                                               | Conserver `2388b009` pour Aujourd’hui ; isoler PR #75 hors de ces quatre fichiers                                     |
| D4  | Confirmer ou infirmer l’état live Railway / `runax.ca`              | Hors dépôt                                                                     | Faire relire le SHA servi, HTTPS et refus anonymes avant tout nouveau changement                                      |
| D5  | Appliquer ou abandonner le changement Railway concernant `40e88079` | Confirmation fournisseur                                                       | N’appliquer qu’après relecture D4 ; ne pas servir deux têtes                                                          |
| D6  | Nommer deux gardiens de clés et un support hors hébergeur           | SEC-P0-B                                                                       | Nommer avant toute donnée réelle                                                                                      |
| D7  | Valider la durée de garde du journal des révocations                | Proposition : 35 jours au total (30 jours de copies + 5 de marge), non validée | Faire relire par la personne vie privée avant d’activer                                                               |
| D8  | Ouvrir ou reporter Amazon SES et les identités légales              | Production refuse de démarrer sans eux                                         | Reporter tant que SEC-P0 est ouvert                                                                                   |
| D9  | Mandater les relectures juriste, santé, sciences du sport           | Aucune relecture consignée                                                     | Mandater avant production ; budget à part                                                                             |
| D10 | Départager les lectures de récupération 45 vs 67                    | Aucune source canonique                                                        | Faire trancher par la personne qualifiée ; ne pas choisir 67 parce qu’il est plus haut                                |
| D11 | Grille FREE / PLUS / PERFORMANCE / HUMAN COACH                      | Code actuel : 35 $ CA seulement                                                | Garder l’offre unique 35 $ CA tant que la grille n’est pas décidée ; paiements fermés                                 |
| D12 | Ouvrir un jour les paiements                                        | Drapeaux `false`                                                               | Laisser fermé jusqu’après production gratuite et décision écrite                                                      |
| D13 | Hébergeur de production et dépense                                  | Toute dépense exige un accord                                                  | Ne rien dépenser en P0 ; relire `docs/operations/dossier-go-runax-2027.md`                                            |
| D14 | Rouvrir ou laisser différé le mobile natif                          | Directive du 31 décembre 2026                                                  | Laisser différé ; garder le web mobile                                                                                |
| D15 | Nommer l’auditeur indépendant                                       | P8                                                                             | Nommer après le SHA commun et P1                                                                                      |
| D16 | Fusion éventuelle vers `main`                                       | Interdit sans accord                                                           | Ne pas fusionner maintenant                                                                                           |
| D17 | Premier fabricant de montre                                         | Accès externe                                                                  | N’ouvrir aucun compte fournisseur avant P5 et accords écrits                                                          |
| D18 | Cession des réservations Claude encore citées                       | Chevauchement d’agents                                                         | Demander à Claude de confirmer ou céder PUBLIC, SEC2, LAB2, ECO avant la vague 1                                      |

## Tâche

| Champ                 | Valeur                                                                    |
| --------------------- | ------------------------------------------------------------------------- |
| Identifiant           | P0-DEC-01                                                                 |
| Priorité              | P0                                                                        |
| Responsable           | Propriétaire                                                              |
| Description           | Répondre à D1–D18                                                         |
| État                  | À faire                                                                   |
| Dépendances           | Lecture de ce tableau de commande                                         |
| Branche               | `grok/runax-master-finalization-production`                               |
| Commit exact          | base `40e88079bf2db1178805debbca239fbb92a28c53`                           |
| Résultat des tests    | Sans objet                                                                |
| Preuve de livraison   | ce fichier                                                                |
| Critère de validation | Réponse écrite, même courte, par décision                                 |
| Prochaine action      | Le propriétaire répond ; aucun agent n’interprète un silence comme un oui |
