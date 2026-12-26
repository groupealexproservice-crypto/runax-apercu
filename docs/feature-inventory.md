# Inventaire fonctionnel — phase 0

Date : 26 décembre 2026. Branche de travail : `cursor/benex-ecosysteme-p0-p1-20f1`.  
Base : `feature/challenges-and-recap` (`e89caba`), plus le commit coach `878a49f` de `feature/grok-super-lab-a`.  
Directive : MASTER ENGINEERING & ECOSYSTEM CONSTRUCTION DIRECTIVE.  
Les huit espaces déjà décidés restent la carte du produit (`docs/architecture-benex.md`).

Statuts de la section 02 : `EXISTING — VALIDATED`, `EXISTING — IMPROVE`, `EXISTING — INCOMPLETE`, `EXISTING — DEFECTIVE`, `MISSING — BUILD`, `BLOCKED — EXTERNAL`, `DEPRECATED — REVIEW`.

Une fonctionnalité n’est `EXISTING — VALIDATED` que si le code existe et qu’un test ou une commande l’a exercée. Une simulation n’est pas une intégration.

## Dépôt au moment de l’inventaire

| Élément                            | Valeur                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| `main`                             | `f0ab6e4` — marque BENEX et huit espaces seulement                            |
| `feature/challenges-and-recap`     | `e89caba` — branche produit la plus complète                                  |
| `feature/grok-super-lab-a`         | `878a49f` — PR #22 ouverte vers challenges                                    |
| `claude/benex-direction-technique` | `4c1aeee` — 3 commits hors challenges ; cherry-pick en conflit, laissé intact |
| Autres branches                    | Claude, Codex, Cursor, archives, `plateforme-*` : intactes                    |
| PR ouvertes                        | #22, #19, #18, #17, #16, #14, #13, #9, #8, #7, #6, #5, #3, #2                 |
| Issues hors PR                     | aucune                                                                        |

## Huit espaces existants

| Espace       | Entrée                                            | Statut                | Écart                                                                                   |
| ------------ | ------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------- |
| Athlète      | `/mon-espace`, `/espaces/athlete`                 | EXISTING — VALIDATED  | Journal, profil, export, suppression. Tableau de bord enrichi par le lien Intelligence. |
| Entraîneurs  | `/mon-espace/coach`, `/espaces/pro`               | EXISTING — INCOMPLETE | Suivi, programmes, messages, séances Lab partagées. Pas de facturation coach.           |
| Pilotage     | `/administration`, `/espaces/admin`               | EXISTING — INCOMPLETE | Signalements, comptes, journal, challenges. Pas d’administration commerciale complète.  |
| Aide au plan | `/entrainement/plans`, `/espaces/ai`              | EXISTING — IMPROVE    | Plans d’exemple. Coach déterministe branché au journal autorisé. Aucun modèle externe.  |
| Académie     | `/apprendre`, `/espaces/academy`                  | EXISTING — INCOMPLETE | Cours et méthodes. Catalogue vidéo sans vidéo publiée.                                  |
| Communauté   | `/communaute`, `/espaces/communaute`              | EXISTING — VALIDATED  | Fil, clubs, challenges, modération, en aperçu non ouvert.                               |
| Stages       | `/espaces/camps`                                  | EXISTING — INCOMPLETE | Moteur de places, catalogue vide.                                                       |
| Charge       | `/mon-espace/performance`, `/espaces/performance` | EXISTING — VALIDATED  | Charge, monotonie, ACWR, lectures Lab. L’ACWR n’est pas un prédicteur de blessure.      |

## Matrice des écarts

| Id  | Élément                                                | Statut               | Priorité | Preuve ou blocage                                               |
| --- | ------------------------------------------------------ | -------------------- | -------- | --------------------------------------------------------------- |
| A1  | Comptes, sessions, second facteur, export, suppression | EXISTING — VALIDATED | P0       | Tests de compte. Secret TOTP chiffré dès qu’une clé est réglée. |
| A2  | Journal, dédoublonnage, import GPX/TCX/FIT             | EXISTING — VALIDATED | P0       | `lib/serveur/journal.ts`, `lib/domain/doublons.ts`              |
| A3  | Exclusion Strava (partage, IA, classements)            | EXISTING — VALIDATED | P0       | `usageIaAutorise`, hub et coach                                 |
| A4  | Paiement réel                                          | BLOCKED — EXTERNAL   | P2       | Drapeau Stripe coupé, aucune dépense. Délai d’appel ajouté.     |
| A5  | Connecteurs montres                                    | BLOCKED — EXTERNAL   | P1       | Aucune clé ; matrice `non_connecte`                             |
| A6  | Score, récupération, prédiction, signaux, athlète, hub | EXISTING — VALIDATED | P1       | `/mon-espace/intelligence`, tests unitaires                     |
| A7  | Coach déterministe et mémoire                          | EXISTING — VALIDATED | P1       | Questions, réponses, export, suppression                        |
| A8  | Modèle conversationnel externe                         | BLOCKED — EXTERNAL   | P2       | Aucune clé ; le fournisseur reste `regles`                      |
| A9  | Nutrition                                              | MISSING — BUILD      | P3       | Contenus seulement                                              |
| A10 | Marketplace                                            | MISSING — BUILD      | P3       | Boutique Shopify hors dépôt, non touchée                        |
| A11 | Applications natives                                   | BLOCKED — EXTERNAL   | P3       | Non publiées                                                    |
| A12 | DNS `runax.ca`                                         | BLOCKED — EXTERNAL   | P2       | Aucune modification DNS depuis ce dépôt                         |
| A13 | `docs/directive-internationale.md`                     | DEPRECATED — REVIEW  | P4       | Audit du 12 décembre 2026, conservé comme historique            |
| A14 | Nom RUNAX dans les variables                           | EXISTING — VALIDATED | —        | Identifiant technique                                           |

## Backlog priorisé

| Id   | Priorité | Tâche                                                        | État                                         |
| ---- | -------- | ------------------------------------------------------------ | -------------------------------------------- |
| P0-1 | P0       | Chiffrer le secret du second facteur                         | Fait sur cette branche                       |
| P0-2 | P0       | Délai maximal des appels Stripe                              | Fait                                         |
| P0-3 | P0       | Garder Strava hors IA, partages et classements               | Conservé et étendu au coach                  |
| P1-1 | P1       | Huit moteurs nommés, versionnés, testés                      | Fait pour la lecture et la page Intelligence |
| P1-2 | P1       | Coach déterministe branché aux données autorisées            | Fait                                         |
| P1-3 | P1       | Tableau de bord : lien vers score, récupération, estimation  | Fait                                         |
| P1-4 | P1       | Connecteurs réels                                            | Bloqué : accès fournisseurs                  |
| P2-1 | P2       | Paiement Stripe                                              | Bloqué : clés et autorisation                |
| P2-2 | P2       | Fournisseur IA externe                                       | Bloqué : clé et évaluation                   |
| P3-1 | P3       | Nutrition, marketplace, mobile natif                         | Non commencé comme modules complets          |
| P4-1 | P4       | Internationalisation restante, charge, dossier investisseurs | Partiel                                      |

Voir aussi `docs/backlog-benex.md`, `docs/known-limitations.md` et `docs/valuation/`.
