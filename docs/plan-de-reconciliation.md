# Plan de réconciliation avec le candidat intégré

_27 décembre 2026. Ce document propose, il n'autorise rien : ni fusion, ni migration d'une vraie base, ni mise en ligne.
Le candidat `codex/phase2-candidat-integre` (`937bbe3`) n'a pas été modifié. L'essai vit dans une copie locale, sans
lien avec GitHub (tête `83ab402`)._

## 1. Point de départ

| Élément           | Cette branche                              | Candidat                                                          |
| ----------------- | ------------------------------------------ | ----------------------------------------------------------------- |
| Tête comparée     | `6bb0888`                                  | `937bbe3`                                                         |
| Ancêtre commun    | `e1f8cf9`                                  | `e1f8cf9`                                                         |
| Commits propres   | 6                                          | 107, fusions comprises                                            |
| Schéma de la base | 0020                                       | 0028                                                              |
| Apport principal  | Fin de suivi, accès du coach, cinq défauts | Challenges, clubs, partenaires, connecteurs, laboratoire, moteurs |

**Ne jamais lancer cette branche sur une base au schéma 0028.** Le sens est unique : nos corrections vont dans le
candidat, le candidat ne revient pas ici.

## 2. Migrations 0021 à 0028

| Migration | Contenu                         |
| --------- | ------------------------------- |
| 0021      | Challenges collectifs           |
| 0022      | Connecteurs                     |
| 0023      | Clubs                           |
| 0024      | Partenaires                     |
| 0025      | Avis des challenges             |
| 0026      | Laboratoire de performance      |
| 0027      | Coach d'entraînement et mémoire |
| 0028      | Synthèse de charge facultative  |

Essai de 0020 à 0028 sur une base de données fictives : 34 tables et 122 lignes, contenu identique avant et après, hors
`schema_migrations`. Un second passage n'applique rien. Cela ne prouve rien sur le volume ni sur de vraies données.

## 3. Conflits

Dix fichiers entraient en conflit, plus un test (`tests/unit/pages-moderation-coach.test.ts`) :

- `lib/domain/` : `activite-fusion.ts`, `records.ts`, `tours.ts`, `traces.ts`, `xml.ts` ;
- `lib/serveur/` : `comptes.ts`, `journal.ts`, `pilotage.ts` ;
- `app/mon-espace/coach/athletes/[id]/page.tsx` et `docs/decisions.md`.

Règle suivie : garder le comportement des deux côtés, avec les tests des deux côtés. Pour l'accès du coach, la règle la
plus stricte l'emporte : suivi en cours, relu sous verrou, à date égale refusé.

## 4. Ce que l'essai a corrigé en plus

Ces défauts sont dans le candidat, pas ici : ils touchent des fichiers que cette branche n'a pas. Chaque correction a
son test, rouge avant.

| Défaut du candidat                                                                                       | Correction dans l'essai                                                                   |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Un avis du laboratoire écrit pendant un ancien suivi se publiait pendant le nouveau                      | Refusé ; la fin du suivi est relue sous verrou                                            |
| 13 questions de santé sur 16 essayées recevaient une réponse d'entraînement, et une aucune réponse utile | 16 sur 16 reconnues, puis 12 autres tournures ajoutées. La liste de mots reste incomplète |
| Page Intelligence en anglais avec des textes français, des codes internes et des secondes brutes         | Textes dans la langue de la page, temps lisibles                                          |
| Les séances manquées étaient comptées sans limite de temps                                               | 14 derniers jours seulement                                                               |
| Le laboratoire enregistrait des données, mais aucun écran ne permettait de les saisir                    | Écrans de la demande n° 34, repris par le lot 3 et raccordés                              |
| Ces écrans, une fois repris : brouillons d'un ancien suivi visibles ; validation d'un test sans verrou   | Même règle de suivi que le reste                                                          |
| Séances cochées pour un coach encore visibles du coach suivant                                           | Le choix s'efface quand un nouveau suivi est accepté                                      |
| Aucune façon de retirer une saisie ; distance sans limite et test daté dans le futur acceptés            | Bouton « Retirer » ; mêmes bornes que le journal                                          |

L'accord de récupération renouvelé (registre n° 46, CLAUDE-P0-04) est corrigé sur cette branche et reporté dans l'essai :
le candidat a le même défaut.

## 5. Preuves

| Contrôle                   | Résultat                                                                                                                                 |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Cette branche, `6c0ba3b`   | CI `52134093986` verte, trois jobs                                                                                                       |
| Essai, tests unitaires     | 2 332 réussis, 191 fichiers                                                                                                              |
| Essai, tests PostgreSQL    | 672 réussis, 47 fichiers, schéma 0028                                                                                                    |
| Essai, parcours navigateur | Série complète sur `7077a57` : PostgreSQL 432 réussis, 2 ignorés ; JSON 416 réussis, 18 ignorés. Ensuite, seulement les parcours touchés |
| Essai, CI                  | Aucune : la copie n'est pas poussée                                                                                                      |

## 6. Les huit espaces et les huit moteurs

« Fonctionne » veut dire : le code existe, un test l'exerce. Aucun espace n'est ouvert au public.

| Espace       | État dans l'essai                                   | Ce qui manque                                                             |
| ------------ | --------------------------------------------------- | ------------------------------------------------------------------------- |
| Athlète      | Fonctionne                                          | Équipement et zones, absents du modèle                                    |
| Entraîneurs  | Fonctionne ; avis et tests du laboratoire raccordés | Paiement, coupé                                                           |
| Pilotage     | Fonctionne                                          | Alerte de même code le jour d'un nouveau suivi (section 7)                |
| Aide au plan | Fonctionne, comme exemple                           | Validation du plan par un coach                                           |
| Académie     | Cours et modules                                    | Vidéos : aucune n'est publiée                                             |
| Communauté   | Fonctionne                                          | Décision d'ouverture                                                      |
| Stages       | Calcul des places seulement, aucun stage            | Lieu, dates, prix, puis inscription ; chantier réservé par un autre agent |
| Charge       | Fonctionne ; laboratoire saisissable                | Profil et mesures du laboratoire : services sans écran                    |

Aucun des huit moteurs n'est déclaré terminé (`termine: false`). Ils calculent et sont testés, mais **aucune personne
qualifiée n'a validé leurs règles**. Deux points restent ouverts : deux lectures de la récupération coexistent sans
source de référence, et une séance prévue faite seulement sur Strava compte comme manquée, parce que Strava est exclu de
ces calculs.

## 7. Ordre proposé, avec votre accord

1. Autoriser une branche dédiée pour y pousser l'essai et obtenir sa CI.
2. Relecture par ChatGPT et Dot, sur cette branche seulement.
3. Raccorder ensuite les lots réservés du registre n° 46. Les branches `sec-p0b-reprise-failclosed`,
   `sec-deploy-migration-guard` et `sec-deploy-startup-errors` se fusionnent chacune sans conflit avec la tête de l'essai ; **elles ne sont pas intégrées**, et leurs demandes marquées « ne pas fusionner » le restent.
4. Écrire une migration après 0028 : identifiant de suivi sur les alertes et nouvel index, pour lever la limite de
   `alertes_suivi_ouverte_key`.
5. Répéter la migration sur une copie de sauvegarde, avec une restauration réussie, avant toute vraie base.
6. Décider alors de la fusion dans `main`, par écrit.

## 8. Retour arrière

- **Avant fusion** : supprimer la branche d'essai suffit ; le candidat et cette branche n'ont pas bougé.
- **Après migration d'une base** : il n'existe pas de migration inverse. Le retour passe par la sauvegarde prise juste
  avant, puis par `npm run sauvegarde:suppressions` (`docs/sauvegardes.md`).
