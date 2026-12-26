# Inventaire fonctionnel — phase 0

Date : 26 décembre 2026. Branche : `feature/grok-super-lab-a`.  
Directive : MASTER ENGINEERING & ECOSYSTEM CONSTRUCTION DIRECTIVE.  
Les huit espaces déjà décidés restent la carte du produit (`docs/architecture-benex.md`). La capture à dix espaces (Athlète, Coach, Club, Science, Health, Social, Nutrition, Market, Events, Enterprise) est une cible. Elle ne remplace pas ces huit espaces.

Statuts de la section 02 : `EXISTING — VALIDATED`, `EXISTING — IMPROVE`, `EXISTING — INCOMPLETE`, `EXISTING — DEFECTIVE`, `MISSING — BUILD`, `BLOCKED — EXTERNAL`, `DEPRECATED — REVIEW`.

Une fonctionnalité n’est `EXISTING — VALIDATED` que si le code existe et qu’un test ou une commande l’a exercée. Une simulation n’est pas une intégration.

## Dépôt au moment de l’inventaire

| Élément                         | Valeur                                                           |
| ------------------------------- | ---------------------------------------------------------------- |
| `main`                          | `f0ab6e4`                                                        |
| `feature/challenges-and-recap`  | `e89caba` (PR #21 fusionnée par le propriétaire, tête `d5ea6a0`) |
| `feature/grok-super-lab-a`      | `bfee2d2` puis le lot de valorisation, PR #22 ouverte            |
| `feature/grok-pro-experience-b` | absente                                                          |
| Branches laissées intactes      | Claude, Codex, Cursor, archives, `plateforme-*`                  |
| `gh-pages`                      | `8b8e227`, aperçu du 12 décembre 2026, non écrasé                |

Le commit coach `878a49f` n’est pas dans la fusion de la PR #21.

## Huit espaces existants

| Espace       | Entrée                                            | Statut                | Écart                                                                                                                   |
| ------------ | ------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Athlète      | `/mon-espace`, `/espaces/athlete`                 | EXISTING — IMPROVE    | Journal, profil, export, suppression. Le tableau de bord lit journal et profil. Équipements et zones absents du modèle. |
| Entraîneurs  | `/mon-espace/coach`, `/espaces/pro`               | EXISTING — INCOMPLETE | Suivi, programmes, messages, séances Lab partagées. Pas de facturation coach.                                           |
| Pilotage     | `/administration`, `/espaces/admin`               | EXISTING — INCOMPLETE | Signalements, comptes, journal, état réel du paiement et des connecteurs. Pas d’administration commerciale complète.    |
| Aide au plan | `/entrainement/plans`, `/espaces/ai`              | EXISTING — INCOMPLETE | Plan d’exemple prérempli par le journal et le profil. Pas un coach conversationnel, pas un plan validé par un humain.   |
| Académie     | `/apprendre`, `/espaces/academy`                  | EXISTING — INCOMPLETE | Cours et méthodes. Catalogue vidéo sans vidéo publiée.                                                                  |
| Communauté   | `/communaute`, `/espaces/communaute`              | EXISTING — VALIDATED  | Fil, clubs, challenges, modération, en aperçu non ouvert.                                                               |
| Stages       | `/espaces/camps`                                  | EXISTING — INCOMPLETE | Moteur de places, catalogue vide.                                                                                       |
| Charge       | `/mon-espace/performance`, `/espaces/performance` | EXISTING — IMPROVE    | Charge, monotonie, ACWR déjà calculés. La page lit `lireLab()` et `lireMoteursLab()`, faute de livraison B.             |

## Matrice des écarts prioritaires

| Id  | Élément                                                | Statut                | Priorité | Preuve ou blocage                                                                   |
| --- | ------------------------------------------------------ | --------------------- | -------- | ----------------------------------------------------------------------------------- |
| A1  | Comptes, sessions, second facteur, export, suppression | EXISTING — VALIDATED  | P0       | Tests de compte et parcours existants                                               |
| A2  | Journal, dédoublonnage, import GPX/TCX/FIT             | EXISTING — VALIDATED  | P0       | `lib/serveur/journal.ts`, `lib/domain/doublons.ts`                                  |
| A3  | `lireLab()` par session                                | EXISTING — VALIDATED  | P0       | Test de session daté du jour réel ; un refus ne rend aucune donnée                  |
| A4  | Tables Lab 0026, export, cascade                       | EXISTING — VALIDATED  | P0       | Tests JSON et PostgreSQL                                                            |
| A5  | Connecteurs montres                                    | BLOCKED — EXTERNAL    | P1       | Aucune clé ; matrice `non_connecte`                                                 |
| A6  | Paiement réel                                          | BLOCKED — EXTERNAL    | P2       | Stripe coupé. Produit Shopify à 35 $ en brouillon ; checkout préparé, non ouvert    |
| A7  | Prédiction Riegel                                      | EXISTING — VALIDATED  | P1       | `lib/domain/riegel.ts`, outil d’allure                                              |
| A8  | Charge RPE, monotonie, ACWR                            | EXISTING — VALIDATED  | P1       | `charge.ts`, `fenetres.ts` ; l’ACWR n’est pas un prédicteur de blessure             |
| A9  | Race Lab 10 km, semi, marathon                         | EXISTING — VALIDATED  | P1       | Passages, fourchette et confiance dans `lireMoteursLab()`                           |
| A10 | Registre des méthodes scientifiques                    | EXISTING — VALIDATED  | P1       | `lib/performance-lab/methodes.ts`                                                   |
| A11 | Athlète numérique                                      | EXISTING — VALIDATED  | P1       | Lecture statistique, tests non validés exclus                                       |
| A12 | Signaux de risque prudents                             | EXISTING — VALIDATED  | P1       | `diagnostic: false` ; aucun avis médical                                            |
| A13 | Hub de données sportives                               | EXISTING — VALIDATED  | P1       | Sources, doublons, mètres, secondes, America/Montreal                               |
| A14 | Huit moteurs nommés de la section 10                   | EXISTING — INCOMPLETE | P2       | `lib/intelligence/` ; aucun moteur terminé ; pages non branchées                    |
| A15 | Nutrition                                              | MISSING — BUILD       | P3       | Aucun module                                                                        |
| A16 | Marketplace                                            | MISSING — BUILD       | P3       | Aucun catalogue commercial                                                          |
| A17 | Applications natives                                   | BLOCKED — EXTERNAL    | P3       | Non publiées                                                                        |
| A18 | Pages et design                                        | EXISTING — IMPROVE    | P1       | B absente : `/mon-espace/performance` affiche le Lab, sans refaire le design        |
| A19 | `docs/directive-internationale.md`                     | DEPRECATED — REVIEW   | P4       | Audit du 12 décembre 2026, état dépassé ; conservé comme historique                 |
| A20 | Nom RUNAX dans les variables                           | EXISTING — VALIDATED  | —        | Identifiant technique, documenté dans `architecture-benex.md`                       |
| A21 | Tableau de bord athlète, section 06.2                  | EXISTING — IMPROVE    | P1       | `lib/domain/tableau-athlete.ts` ; `/mon-espace` lit le journal, le profil et le Lab |
| A22 | Aide au plan branchée au journal                       | EXISTING — INCOMPLETE | P1       | `lib/domain/aide-plan.ts` ; le plan reste un exemple                                |

## Ce que cette branche construit ensuite

Le profil sportif de la section 06.1 montre désormais disponibilités, historique et volume déclaré. Équipements et zones restent absents du modèle : ils ne sont pas inventés.  
Les huit moteurs de la section 10 ont une interface dans `lib/intelligence/`. Aucun n’est terminé. Le score de performance et l’entraînement adaptatif restent non construits.  
Le dossier de valorisation est dans `docs/valuation/`. La cible de 500 000 $ CA n’est pas une valeur acquise.  
La mise en ligne sur `runax.ca` est préparée dans `docs/mise-en-ligne-runax-ca.md` et n’est pas faite.  
Sans second journal, sans connecteur simulé, sans paiement simulé.
