# RUNAX — Matrice des 23 parcours utilisateur cibles

Relevé : 2 janvier 2027. Base lue : `feature/claude-runax-candidat-2027` à `40e88079bf2db1178805debbca239fbb92a28c53`.

Les états ci-dessous décrivent le code et les tests du candidat. Ils ne prouvent pas qu’un parcours est ouvert au public. `docs/maturite.md` indique qu’aucun domaine n’est en service. L’ouverture réelle de `runax.ca` est **à vérifier** hors dépôt.

États autorisés : À faire, En cours, Développé, Testé, Intégré, Validé, Déployé en recette, Déployé en production, Bloqué par une dépendance externe.

## Matrice

| #   | Parcours              | État                              | Preuve fichier / test                                                                                                                              | Écart                                                                                  |
| --- | --------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | Découverte            | Testé                             | `app/page.tsx`, `app/espaces/`, `tests/e2e/accueil.spec.ts`, `tests/e2e/visiteur-public.spec.ts`                                                   | Pages publiques encore réservées à Claude (PUBLIC)                                     |
| 2   | Compte                | Testé                             | `app/compte/inscription/page.tsx`, `app/compte/connexion/page.tsx`, `tests/e2e/comptes.spec.ts`                                                    | Comptes réels fermés tant que SEC-P0 ouvert                                            |
| 3   | Confirmation courriel | Testé                             | `app/compte/verifier/page.tsx`                                                                                                                     | Envoi production : Amazon SES non ouvert dans le dépôt (`docs/passation.md`)           |
| 4   | Profil sportif        | Testé                             | `app/mon-espace/profil/page.tsx`, `app/mon-espace/onboarding/page.tsx`, `tests/e2e/premier-parcours.spec.ts`                                       | Relecture qualifiée absente                                                            |
| 5   | Objectifs             | Testé                             | `app/mon-espace/objectifs/`, `tests/e2e/objectifs.spec.ts`                                                                                         | Réservation Claude                                                                     |
| 6   | Équipements           | Testé                             | `app/mon-espace/equipement/page.tsx`, `tests/e2e/equipement.spec.ts`, migration `0030_equipement.sql`                                              | —                                                                                      |
| 7   | Import                | Testé                             | `tests/e2e/ingest01-fichiers-tronques.spec.ts`, `tests/e2e/journal.spec.ts`, `lib/domain/fit.ts`                                                   | Aucune montre réelle                                                                   |
| 8   | Programme             | Testé                             | `app/mon-espace/plans/`, `tests/e2e/saison.spec.ts`                                                                                                | Plan d’exemple encore cité comme incomplet dans l’inventaire historique                |
| 9   | Entraînements         | Testé                             | `app/mon-espace/sorties/`, `tests/e2e/journal.spec.ts`, `tests/e2e/parcours-athlete.spec.ts`                                                       | GPS réel sur téléphone : à vérifier                                                    |
| 10  | Analyse               | Testé                             | `app/mon-espace/intelligence/page.tsx`, `app/mon-espace/performance/page.tsx`                                                                      | Deux lectures de récupération                                                          |
| 11  | Recommandations       | Testé                             | `lib/intelligence/adaptatif.ts`, `app/mon-espace/intelligence/page.tsx`                                                                            | Estimation, pas un avis médical                                                        |
| 12  | Récupération          | Testé                             | `app/mon-espace/recuperation/page.tsx`, `tests/e2e/recuperation.spec.ts`, `lib/intelligence/recovery-index.ts`, `lib/intelligence/recuperation.ts` | Écart 45 vs 67 non tranché                                                             |
| 13  | Entraîneur            | Testé                             | `app/mon-espace/coach/`, `tests/e2e/coaching.spec.ts`                                                                                              | Paiement fermé                                                                         |
| 14  | Performance Lab       | Testé                             | `tests/e2e/laboratoire.spec.ts`, `tests/e2e/parcours-laboratoire.spec.ts`                                                                          | Rapport composé par le coach manquant (`docs/feature-inventory.md`)                    |
| 15  | Académie              | Testé                             | `app/mon-espace/academie/`, `tests/e2e/academie.spec.ts`                                                                                           | Vidéothèque vide                                                                       |
| 16  | Communauté            | Testé                             | `app/communaute/`, `tests/e2e/clubs.spec.ts`, `tests/e2e/challenges-collectifs.spec.ts`                                                            | Équipe de modération non nommée                                                        |
| 17  | Compétitions / stages | Testé                             | `tests/e2e/stages.spec.ts`, `tests/e2e/calendrier-nutrition.spec.ts`, `tests/e2e/objectifs.spec.ts`                                                | Pas de calendrier officiel ni stage réel                                               |
| 18  | Abonnement            | Testé                             | `app/abonnement/page.tsx`, `tests/e2e/coaching-commercial-ferme.spec.ts`                                                                           | Seule l’offre 35 $ CA est codée                                                        |
| 19  | Paiement              | Bloqué par une dépendance externe | `.env.example`, `infra/preproduction/compose.yml`, `lib/domain/checkout-shopify.ts`                                                                | Quatre drapeaux `false` ; activation interdite                                         |
| 20  | Facturation           | Testé                             | `docs/preproduction/facturation.md`, `lib/domain/facturation-coaching.ts`                                                                          | Statut `non-emise` ; aucune facture réelle                                             |
| 21  | Multi-appareil        | Testé                             | `tests/e2e/pwa.spec.ts`, `tests/e2e/petits-ecrans.spec.ts`                                                                                         | Natif différé ; PWA de recette désactivée dans `docs/preproduction/railway-recette.md` |
| 22  | Export de données     | Testé                             | `tests/e2e/export-lisible.spec.ts`, `tests/e2e/parcours-donnees.spec.ts`                                                                           | Export production avec comptes réels : bloqué par SEC-P0                               |
| 23  | FR / EN               | Testé                             | `tests/e2e/langues.spec.ts`, `tests/e2e/recette-langue.spec.ts`                                                                                    | Correctif langue dans `40e88079` ; état servi en recette **à vérifier**                |

## Douze domaines (rappel)

Source : `docs/feature-inventory.md`, `docs/maturite.md`. Aucun domaine n’est marqué en service.

| Domaine           | Preuve principale                                            | Manque nommé                          |
| ----------------- | ------------------------------------------------------------ | ------------------------------------- |
| Athlete           | `journal.spec.ts`, `objectifs.spec.ts`, `equipement.spec.ts` | Relecture qualifiée ; rien en service |
| Coach             | `coaching.spec.ts`                                           | Paiement fermé                        |
| Performance Lab   | `laboratoire.spec.ts`                                        | Rapport composé par le coach          |
| Health & Recovery | `recuperation.spec.ts`                                       | Deux lectures à départager ; SEC-P0-B |
| Nutrition         | `nutrition.spec.ts`                                          | Historique compte ; relecture         |
| Academy           | `academie.spec.ts`                                           | Vidéos                                |
| Community         | `clubs.spec.ts`                                              | Modération nommée                     |
| Events            | `objectifs.spec.ts`                                          | Calendrier officiel                   |
| Camps             | `stages.spec.ts`                                             | Stage réel ; paiement                 |
| Marketplace       | `partenaires.spec.ts`                                        | Catalogue et commandes                |
| Enterprise        | `organisations.spec.ts`                                      | Courriel d’invitation                 |
| Data Hub          | `connecteurs.spec.ts`                                        | Aucune montre reliée                  |

## Tâche de matrice

| Champ                 | Valeur                                                          |
| --------------------- | --------------------------------------------------------------- |
| Identifiant           | P0-FEAT-01                                                      |
| Priorité              | P0                                                              |
| Responsable           | GROK-00 / GROK-01                                               |
| Description           | Établir l’état réel des 23 parcours avec preuve fichier ou test |
| État                  | Développé                                                       |
| Dépendances           | Lecture du candidat `40e88079`                                  |
| Branche               | `grok/runax-master-finalization-production`                     |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                      |
| Résultat des tests    | CI 4/4 du candidat ; cette matrice ne rejoue pas les tests      |
| Preuve de livraison   | ce fichier                                                      |
| Critère de validation | 23 lignes, chacune avec preuve et état autorisé                 |
| Prochaine action      | Rejouer les parcours sur le SHA commun après raccord            |
