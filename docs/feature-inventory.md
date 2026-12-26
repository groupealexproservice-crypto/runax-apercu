# Inventaire fonctionnel — phase 0

Date : 26 décembre 2026. Branche : `feature/grok-super-lab-a`.  
Directive : MASTER ENGINEERING & ECOSYSTEM CONSTRUCTION DIRECTIVE.  
Les huit espaces déjà décidés restent la carte du produit (`docs/architecture-benex.md`). La capture à dix espaces (Athlète, Coach, Club, Science, Health, Social, Nutrition, Market, Events, Enterprise) est une cible. Elle ne remplace pas ces huit espaces.

Statuts de la section 02 : `EXISTING — VALIDATED`, `EXISTING — IMPROVE`, `EXISTING — INCOMPLETE`, `EXISTING — DEFECTIVE`, `MISSING — BUILD`, `BLOCKED — EXTERNAL`, `DEPRECATED — REVIEW`.

Une fonctionnalité n’est `EXISTING — VALIDATED` que si le code existe et qu’un test ou une commande l’a exercée. Une simulation n’est pas une intégration.

## Dépôt au moment de l’inventaire

| Élément                         | Valeur                                                            |
| ------------------------------- | ----------------------------------------------------------------- |
| `main`                          | `f0ab6e4`                                                         |
| `feature/challenges-and-recap`  | `c914517` (PR #20 fusionnée par le propriétaire, pas dans `main`) |
| `feature/grok-super-lab-a`      | `0319b55`, PR #21 ouverte                                         |
| `feature/grok-pro-experience-b` | absente                                                           |
| Branches laissées intactes      | Claude, Codex, Cursor, archives, `plateforme-*`                   |
| PR ouvertes                     | #21, #19, #18, #17, #16, #14, #13, #9, #8, #7, #6, #5, #3, #2     |
| Issues hors PR                  | aucune dans la liste ouverte                                      |

## Huit espaces existants

| Espace       | Entrée                                            | Statut                | Écart                                                                                                       |
| ------------ | ------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------- |
| Athlète      | `/mon-espace`, `/espaces/athlete`                 | EXISTING — VALIDATED  | Journal, profil, export, suppression. Tableau de bord encore partiel face à la section 06.                  |
| Entraîneurs  | `/mon-espace/coach`, `/espaces/pro`               | EXISTING — INCOMPLETE | Suivi, programmes, messages. Pas de facturation coach, pas de calendrier glisser-déposer.                   |
| Pilotage     | `/administration`, `/espaces/admin`               | EXISTING — INCOMPLETE | Signalements, comptes, journal. Pas d’administration commerciale complète.                                  |
| Aide au plan | `/entrainement/plans`, `/espaces/ai`              | EXISTING — INCOMPLETE | Plans d’exemple. Pas un coach conversationnel branché aux données.                                          |
| Académie     | `/apprendre`, `/espaces/academy`                  | EXISTING — INCOMPLETE | Cours et méthodes. Catalogue vidéo sans vidéo publiée.                                                      |
| Communauté   | `/communaute`, `/espaces/communaute`              | EXISTING — VALIDATED  | Fil, clubs, challenges, modération, en aperçu non ouvert.                                                   |
| Stages       | `/espaces/camps`                                  | EXISTING — INCOMPLETE | Moteur de places, catalogue vide.                                                                           |
| Charge       | `/mon-espace/performance`, `/espaces/performance` | EXISTING — IMPROVE    | Charge, monotonie, ACWR déjà calculés. La page lit `lireLab()` et `lireMoteursLab()`, faute de livraison B. |

## Matrice des écarts prioritaires

| Id  | Élément                                                | Statut               | Priorité | Preuve ou blocage                                                            |
| --- | ------------------------------------------------------ | -------------------- | -------- | ---------------------------------------------------------------------------- |
| A1  | Comptes, sessions, second facteur, export, suppression | EXISTING — VALIDATED | P0       | Tests de compte et parcours existants                                        |
| A2  | Journal, dédoublonnage, import GPX/TCX/FIT             | EXISTING — VALIDATED | P0       | `lib/serveur/journal.ts`, `lib/domain/doublons.ts`                           |
| A3  | `lireLab()` par session                                | EXISTING — VALIDATED | P0       | Test de session daté du jour réel ; un refus ne rend aucune donnée           |
| A4  | Tables Lab 0026, export, cascade                       | EXISTING — VALIDATED | P0       | Tests JSON et PostgreSQL                                                     |
| A5  | Connecteurs montres                                    | BLOCKED — EXTERNAL   | P1       | Aucune clé ; matrice `non_connecte`                                          |
| A6  | Paiement réel                                          | BLOCKED — EXTERNAL   | P2       | Drapeau Stripe coupé, aucune dépense                                         |
| A7  | Prédiction Riegel                                      | EXISTING — VALIDATED | P1       | `lib/domain/riegel.ts`, outil d’allure                                       |
| A8  | Charge RPE, monotonie, ACWR                            | EXISTING — VALIDATED | P1       | `charge.ts`, `fenetres.ts` ; l’ACWR n’est pas un prédicteur de blessure      |
| A9  | Race Lab 10 km, semi, marathon                         | EXISTING — VALIDATED | P1       | Passages, fourchette et confiance dans `lireMoteursLab()`                    |
| A10 | Registre des méthodes scientifiques                    | EXISTING — VALIDATED | P1       | `lib/performance-lab/methodes.ts`                                            |
| A11 | Athlète numérique                                      | EXISTING — VALIDATED | P1       | Lecture statistique, tests non validés exclus                                |
| A12 | Signaux de risque prudents                             | EXISTING — VALIDATED | P1       | `diagnostic: false` ; aucun avis médical                                     |
| A13 | Hub de données sportives                               | EXISTING — VALIDATED | P1       | Sources, doublons, mètres, secondes, America/Montreal                        |
| A14 | Huit moteurs nommés de la section 10                   | MISSING — BUILD      | P2       | Ne pas les déclarer terminés                                                 |
| A15 | Nutrition                                              | MISSING — BUILD      | P3       | Aucun module                                                                 |
| A16 | Marketplace                                            | MISSING — BUILD      | P3       | Aucun catalogue commercial                                                   |
| A17 | Applications natives                                   | BLOCKED — EXTERNAL   | P3       | Non publiées                                                                 |
| A18 | Pages et design                                        | EXISTING — IMPROVE   | P1       | B absente : `/mon-espace/performance` affiche le Lab, sans refaire le design |
| A19 | `docs/directive-internationale.md`                     | DEPRECATED — REVIEW  | P4       | Audit du 12 décembre 2026, état dépassé ; conservé comme historique          |
| A20 | Nom RUNAX dans les variables                           | EXISTING — VALIDATED | —        | Identifiant technique, documenté dans `architecture-benex.md`                |

## Ce que cette branche construit ensuite

P0 : test de session indépendant du jour réel.  
P1 : registre des méthodes, prédiction avec fourchette, signaux prudents, athlète numérique, hub, et lecture sur `/mon-espace/performance`. Sans second journal, sans connecteur simulé.
