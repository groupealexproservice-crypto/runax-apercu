# Inventaire fonctionnel — phase 0

Date : 26 décembre 2026. Branche de travail : `feature/benex-reconciliation`.  
Base : `feature/challenges-and-recap` (`e40afc7`, PR nº 24 fusionnée), plus `feature/grok-super-lab-a` (`ded0c00`, PR nº 22).  
Directive : MASTER ENGINEERING & ECOSYSTEM CONSTRUCTION DIRECTIVE.  
Les huit espaces déjà décidés restent la carte du produit (`docs/architecture-benex.md`).

Statuts de la section 02 : `EXISTING — VALIDATED`, `EXISTING — IMPROVE`, `EXISTING — INCOMPLETE`, `EXISTING — DEFECTIVE`, `MISSING — BUILD`, `BLOCKED — EXTERNAL`, `DEPRECATED — REVIEW`.

Une fonctionnalité n’est `EXISTING — VALIDATED` que si le code existe et qu’un test ou une commande l’a exercée. Une simulation n’est pas une intégration.

## Dépôt au moment de l’inventaire

| Élément                            | Valeur                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| `main`                             | `f0ab6e4` — marque BENEX et huit espaces seulement                            |
| `feature/challenges-and-recap`     | `e40afc7` — intelligence, second facteur chiffré, valorisation interne        |
| `feature/grok-super-lab-a`         | `ded0c00` — PR nº 22 ouverte, divergente depuis `d5ea6a0`                     |
| `feature/benex-reconciliation`     | fusion normale de `ded0c00` dans une branche partie de `e40afc7`              |
| `claude/benex-direction-technique` | `4c1aeee` — 3 commits hors challenges ; cherry-pick en conflit, laissé intact |
| Autres branches                    | Claude, Codex, Cursor, archives, `plateforme-*` : intactes                    |
| `gh-pages`                         | aperçu du 12 décembre 2026, non écrasé                                        |
| PR nº 22                           | dirty (`mergeable: false`) tant que la réconciliation n’est pas fusionnée     |

Le commit coach `878a49f` est présent des deux côtés.

## Huit espaces existants

| Espace       | Entrée                                            | Statut                | Écart                                                                                                                                                  |
| ------------ | ------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Athlète      | `/mon-espace`, `/espaces/athlete`                 | EXISTING — IMPROVE    | Journal, profil, export, suppression. Tableau de bord branché au journal, au profil et au Lab. Lien vers `/mon-espace/intelligence`.                   |
| Entraîneurs  | `/mon-espace/coach`, `/espaces/pro`               | EXISTING — INCOMPLETE | Suivi, programmes, messages, séances Lab partagées. Pas de facturation coach.                                                                          |
| Pilotage     | `/administration`, `/espaces/admin`               | EXISTING — INCOMPLETE | Signalements, comptes, journal, challenges, état réel du paiement et des connecteurs, valorisation interne. Pas d’administration commerciale complète. |
| Aide au plan | `/entrainement/plans`, `/espaces/ai`              | EXISTING — INCOMPLETE | Plan d’exemple prérempli par le journal et le profil. Coach déterministe branché au journal autorisé. Aucun modèle externe.                            |
| Académie     | `/apprendre`, `/espaces/academy`                  | EXISTING — INCOMPLETE | Cours et méthodes. Catalogue vidéo sans vidéo publiée.                                                                                                 |
| Communauté   | `/communaute`, `/espaces/communaute`              | EXISTING — VALIDATED  | Fil, clubs, challenges, modération, en aperçu non ouvert.                                                                                              |
| Stages       | `/espaces/camps`                                  | EXISTING — INCOMPLETE | Moteur de places, catalogue vide.                                                                                                                      |
| Charge       | `/mon-espace/performance`, `/espaces/performance` | EXISTING — VALIDATED  | Charge, monotonie, ACWR, lectures Lab. L’ACWR n’est pas un prédicteur de blessure.                                                                     |

## Matrice des écarts

| Id  | Élément                                                | Statut                | Priorité | Preuve ou blocage                                                                                           |
| --- | ------------------------------------------------------ | --------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| A1  | Comptes, sessions, second facteur, export, suppression | EXISTING — VALIDATED  | P0       | Tests de compte. Secret TOTP chiffré dès qu’une clé est réglée.                                             |
| A2  | Journal, dédoublonnage, import GPX/TCX/FIT             | EXISTING — VALIDATED  | P0       | `lib/serveur/journal.ts`, `lib/domain/doublons.ts`                                                          |
| A3  | Exclusion Strava (partage, IA, classements)            | EXISTING — VALIDATED  | P0       | `usageIaAutorise`, hub et coach                                                                             |
| A4  | `lireLab()` par session                                | EXISTING — VALIDATED  | P0       | Test de session daté du jour réel ; un refus ne rend aucune donnée                                          |
| A5  | Tables Lab 0026, intelligence 0027, export, cascade    | EXISTING — VALIDATED  | P0       | Tests JSON et PostgreSQL ; migration `0027_coach_intelligence.sql`                                          |
| A6  | Paiement réel                                          | BLOCKED — EXTERNAL    | P2       | Stripe coupé. Produit Shopify à 35 $ en brouillon ; checkout préparé, non ouvert                            |
| A7  | Connecteurs montres                                    | BLOCKED — EXTERNAL    | P1       | Aucune clé ; matrice `non_connecte`                                                                         |
| A8  | Score, récupération, prédiction, signaux, athlète, hub | EXISTING — VALIDATED  | P1       | `/mon-espace/intelligence`, tests unitaires de la PR nº 24                                                  |
| A9  | Coach déterministe et mémoire                          | EXISTING — VALIDATED  | P1       | Questions, réponses, export, suppression                                                                    |
| A10 | Modèle conversationnel externe                         | BLOCKED — EXTERNAL    | P2       | Aucune clé ; le fournisseur reste `regles`                                                                  |
| A11 | Huit moteurs nommés de la section 10                   | EXISTING — INCOMPLETE | P2       | Lectures de la PR nº 24 et interfaces de l’équipe A dans `lib/intelligence/` ; aucun moteur déclaré terminé |
| A12 | Tableau de bord athlète, section 06.2                  | EXISTING — IMPROVE    | P1       | `lib/domain/tableau-athlete.ts` ; `/mon-espace` lit le journal, le profil et le Lab                         |
| A13 | Aide au plan branchée au journal                       | EXISTING — INCOMPLETE | P1       | `lib/domain/aide-plan.ts` ; le plan reste un exemple                                                        |
| A14 | Nutrition                                              | MISSING — BUILD       | P3       | Contenus seulement                                                                                          |
| A15 | Marketplace                                            | MISSING — BUILD       | P3       | Boutique Shopify hors dépôt, non touchée                                                                    |
| A16 | Applications natives                                   | BLOCKED — EXTERNAL    | P3       | Non publiées                                                                                                |
| A17 | DNS `runax.ca`                                         | BLOCKED — EXTERNAL    | P2       | Aucune modification DNS depuis ce dépôt                                                                     |
| A18 | `docs/directive-internationale.md`                     | DEPRECATED — REVIEW   | P4       | Audit du 12 décembre 2026, conservé comme historique                                                        |
| A19 | Nom RUNAX dans les variables                           | EXISTING — VALIDATED  | —        | Identifiant technique                                                                                       |

## Backlog priorisé

| Id   | Priorité | Tâche                                                        | État                                                                  |
| ---- | -------- | ------------------------------------------------------------ | --------------------------------------------------------------------- |
| P0-1 | P0       | Chiffrer le secret du second facteur                         | Fait sur `feature/challenges-and-recap`                               |
| P0-2 | P0       | Délai maximal des appels Stripe                              | Fait                                                                  |
| P0-3 | P0       | Garder Strava hors IA, partages et classements               | Conservé et étendu au coach                                           |
| P1-1 | P1       | Huit moteurs nommés, versionnés, testés                      | Lectures et page Intelligence livrées ; interfaces encore incomplètes |
| P1-2 | P1       | Coach déterministe branché aux données autorisées            | Fait                                                                  |
| P1-3 | P1       | Tableau de bord : journal, profil, Lab, lien Intelligence    | Fait pour la lecture ; équipements et zones absents du modèle         |
| P1-4 | P1       | Connecteurs réels                                            | Bloqué : accès fournisseurs                                           |
| P2-1 | P2       | Paiement Stripe et checkout Shopify                          | Bloqué : clés, autorisation, produit encore en brouillon              |
| P2-2 | P2       | Fournisseur IA externe                                       | Bloqué : clé et évaluation                                            |
| P3-1 | P3       | Nutrition, marketplace, mobile natif                         | Non commencé comme modules complets                                   |
| P4-1 | P4       | Internationalisation restante, charge, dossier investisseurs | Partiel                                                               |

Le profil sportif de la section 06.1 montre disponibilités, historique et volume déclaré. Équipements et zones restent absents du modèle : ils ne sont pas inventés.  
Les huit moteurs de la section 10 ont des lectures sur `/mon-espace/intelligence` et des interfaces dans `lib/intelligence/`. Aucun n’est déclaré terminé.  
Deux dossiers de valorisation restent distincts : `docs/valuation/` (PR nº 24, 213 750 $ CA) et `docs/valuation/equipe-a-ded0c00/` (équipe A, 125 000 $ CA). Ces montants ne s’additionnent pas. On ne retient pas le plus élevé. Les revenus vérifiés sont 0 $. La cible de 500 000 $ CA n’est pas une valeur acquise.  
La mise en ligne sur `runax.ca` est préparée dans `docs/mise-en-ligne-runax-ca.md` et n’est pas faite.  
Sans second journal, sans connecteur simulé, sans paiement simulé.

Voir aussi `docs/backlog-benex.md`, `docs/known-limitations.md` et `docs/valuation/`.
