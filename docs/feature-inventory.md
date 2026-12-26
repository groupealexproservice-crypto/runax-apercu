# Inventaire fonctionnel — phase 0

Date : 26 décembre 2026. Branche de travail : `cursor/benex-ecosysteme-p0-p1-20f1`.  
Base : `feature/challenges-and-recap` (`e89caba`), plus le commit coach `878a49f` de `feature/grok-super-lab-a`.  
Directive : MASTER ENGINEERING & ECOSYSTEM CONSTRUCTION DIRECTIVE.  
Les huit espaces déjà décidés restent la carte du produit (`docs/architecture-benex.md`).

Statuts de la section 02 : `EXISTING — VALIDATED`, `EXISTING — IMPROVE`, `EXISTING — INCOMPLETE`, `EXISTING — DEFECTIVE`, `MISSING — BUILD`, `BLOCKED — EXTERNAL`, `DEPRECATED — REVIEW`.

Une fonctionnalité n’est `EXISTING — VALIDATED` que si le code existe et qu’un test ou une commande l’a exercée. Une simulation n’est pas une intégration.

## Dépôt au moment de l’inventaire

| Élément                         | Valeur                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `main`                          | `f0ab6e4`                                                                                 |
| `feature/challenges-and-recap`  | `e40afc7` (PR #24 fusionnée par le propriétaire)                                          |
| `feature/grok-super-lab-a`      | `ded0c00` puis la fusion de `e40afc7`, PR #22 ouverte                                     |
| `feature/grok-pro-experience-b` | absente                                                                                   |
| Branches laissées intactes      | Claude, Codex, Cursor, archives, `plateforme-*`                                           |
| `gh-pages`                      | `8b8e227`, aperçu du 12 décembre 2026, non écrasé                                         |

## Huit espaces existants

| Espace       | Entrée                                            | Statut                | Écart                                                                                                                |
| ------------ | ------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Athlète      | `/mon-espace`, `/espaces/athlete`                 | EXISTING — IMPROVE    | Journal, profil, export, suppression. Le tableau de bord lit journal et profil. Page `/mon-espace/intelligence`.     |
| Entraîneurs  | `/mon-espace/coach`, `/espaces/pro`               | EXISTING — INCOMPLETE | Suivi, programmes, messages, séances Lab partagées. Pas de facturation coach.                                        |
| Pilotage     | `/administration`, `/espaces/admin`               | EXISTING — INCOMPLETE | Signalements, comptes, journal, valorisation interne. Pas d’administration commerciale complète.                     |
| Aide au plan | `/entrainement/plans`, `/espaces/ai`              | EXISTING — INCOMPLETE | Plan d’exemple. Coach déterministe de la PR #24, sans modèle externe.                                                |
| Académie     | `/apprendre`, `/espaces/academy`                  | EXISTING — INCOMPLETE | Cours et méthodes. Catalogue vidéo sans vidéo publiée.                                                               |
| Communauté   | `/communaute`, `/espaces/communaute`              | EXISTING — VALIDATED  | Fil, clubs, challenges, modération, en aperçu non ouvert.                                                            |
| Stages       | `/espaces/camps`                                  | EXISTING — INCOMPLETE | Moteur de places, catalogue vide.                                                                                    |
| Charge       | `/mon-espace/performance`, `/espaces/performance` | EXISTING — IMPROVE    | Charge, monotonie, ACWR, lectures Lab. L’ACWR n’est pas un prédicteur de blessure.                                   |

## Matrice des écarts

| Id  | Élément                                                | Statut                | Priorité | Preuve ou blocage                                                                   |
| --- | ------------------------------------------------------ | --------------------- | -------- | ----------------------------------------------------------------------------------- |
| A1  | Comptes, sessions, second facteur, export, suppression | EXISTING — VALIDATED  | P0       | Tests de compte. Secret chiffré dès qu’une clé est réglée, depuis la PR #24.        |
| A2  | Journal, dédoublonnage, import GPX/TCX/FIT             | EXISTING — VALIDATED  | P0       | `lib/serveur/journal.ts`, `lib/domain/doublons.ts`                                  |
| A3  | `lireLab()` par session                                | EXISTING — VALIDATED  | P0       | Test de session daté du jour réel ; un refus ne rend aucune donnée                  |
| A4  | Tables Lab 0026, export, cascade                       | EXISTING — VALIDATED  | P0       | Tests JSON et PostgreSQL                                                            |
| A5  | Connecteurs montres                                    | BLOCKED — EXTERNAL    | P1       | Aucune clé ; matrice `non_connecte`                                                 |
| A6  | Paiement réel                                          | BLOCKED — EXTERNAL    | P2       | Stripe coupé. Délai d’appel ajouté. Produit Shopify en brouillon.                   |
| A7  | Prédiction Riegel                                      | EXISTING — VALIDATED  | P1       | `lib/domain/riegel.ts`, outil d’allure                                              |
| A8  | Charge RPE, monotonie, ACWR                            | EXISTING — VALIDATED  | P1       | `charge.ts`, `fenetres.ts` ; l’ACWR n’est pas un prédicteur de blessure             |
| A9  | Race Lab 10 km, semi, marathon                         | EXISTING — VALIDATED  | P1       | Passages, fourchette et confiance dans `lireMoteursLab()`                           |
| A10 | Registre des méthodes scientifiques                    | EXISTING — VALIDATED  | P1       | `lib/performance-lab/methodes.ts`                                                   |
| A11 | Athlète numérique                                      | EXISTING — VALIDATED  | P1       | Lecture statistique, tests non validés exclus                                       |
| A12 | Signaux de risque prudents                             | EXISTING — VALIDATED  | P1       | `diagnostic: false` ; aucun avis médical                                            |
| A13 | Hub de données sportives                               | EXISTING — VALIDATED  | P1       | Sources, doublons, mètres, secondes, America/Montreal                               |
| A14 | Huit moteurs nommés de la section 10                   | EXISTING — INCOMPLETE | P2       | Page et lectures présentes. Aucun moteur n’est déclaré terminé.                     |
| A15 | Nutrition                                              | MISSING — BUILD       | P3       | Aucun module                                                                        |
| A16 | Marketplace                                            | MISSING — BUILD       | P3       | Aucun catalogue commercial                                                          |
| A17 | Applications natives                                   | BLOCKED — EXTERNAL    | P3       | Non publiées                                                                        |
| A18 | Pages et design                                        | EXISTING — IMPROVE    | P1       | B absente : `/mon-espace/performance` affiche le Lab, sans refaire le design        |
| A19 | `docs/directive-internationale.md`                     | DEPRECATED — REVIEW   | P4       | Audit du 12 décembre 2026, état dépassé ; conservé comme historique                 |
| A20 | Nom RUNAX dans les variables                           | EXISTING — VALIDATED  | —        | Identifiant technique, documenté dans `architecture-benex.md`                       |
| A21 | Tableau de bord athlète, section 06.2                  | EXISTING — IMPROVE    | P1       | `lib/domain/tableau-athlete.ts` ; `/mon-espace` lit le journal, le profil et le Lab |
| A22 | Aide au plan branchée au journal                       | EXISTING — INCOMPLETE | P1       | `lib/domain/aide-plan.ts` ; le plan reste un exemple                                |
| A23 | Coach déterministe et mémoire                          | EXISTING — INCOMPLETE | P1       | Migration `0027`, règles internes, aucun modèle externe                             |
| A24 | Exclusion Strava                                       | EXISTING — VALIDATED  | P0       | `usageIaAutorise`                                                                   |

## Backlog priorisé

Le profil sportif de la section 06.1 montre désormais disponibilités, historique et volume déclaré. Équipements et zones restent absents du modèle : ils ne sont pas inventés.  
Les huit moteurs de la section 10 ont une page `/mon-espace/intelligence`. Aucun n’est déclaré terminé.  
Le dossier de valorisation détaillé reste dans `docs/valuation/`. L’estimation 213 750 $ de la PR #24 n’est pas additionnée à 125 000 $. La cible de 500 000 $ CA n’est pas une valeur acquise.  
La mise en ligne sur `runax.ca` est préparée dans `docs/mise-en-ligne-runax-ca.md` et n’est pas faite.  
Sans second journal, sans connecteur simulé, sans paiement simulé.
