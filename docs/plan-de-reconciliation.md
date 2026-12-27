# Plan de réconciliation avec le candidat intégré

_27 décembre 2026. Ce document propose, il n'autorise rien : ni fusion, ni migration d'une vraie base, ni mise en ligne.
Le candidat `codex/phase2-candidat-integre` (`937bbe3`) n'a pas été modifié. Depuis l'accord écrit du fondateur, l'essai
est publié sur une branche à part, `claude/benex-candidat-unifie` : ce n'est pas une mise en ligne. Les sections 1 à 5
décrivent l'essai d'origine (`83ab402`) ; la section 9 dit ce qui a changé depuis._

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

## 6. Les douze domaines et les huit moteurs

Critère par critère, avec les fichiers qui le prouvent : [tableau de maturité](maturite.md).

Aucun domaine n'est en service. États à ne pas confondre : **intégré** (une page, des données gardées, des tests),
**aperçu fermé** (page réservée aux essais), **règles seules** (calcul testé, sans page ni données). Un modèle d'essai ne vit
que dans les tests.

| Domaine           | État             | Au lancement | Ce qui manque                                                                                          |
| ----------------- | ---------------- | ------------ | ------------------------------------------------------------------------------------------------------ |
| Athlete           | Intégré          | Oui          | Équipement et zones ; passeport de carrière en aperçu fermé                                            |
| Coach             | Intégré          | Oui          | Paiement, coupé ; durée de garde d'un suivi terminé                                                    |
| Performance Lab   | Intégré          | Oui          | Écran des mesures ; stratégie de course en aperçu fermé                                                |
| Health & Recovery | Intégré          | Oui          | Relecture par une personne qualifiée ; deux lectures de récupération à réunir                          |
| Data Hub          | Intégré, partiel | Oui          | Accès réels aux montres : contrats et décision ; accès pour des tiers : modèle d'essai                 |
| Community         | Intégré          | Oui          | Décision d'ouverture et de modération                                                                  |
| Academy           | Intégré, partiel | Oui          | Vidéos, aucune publiée ; suivi des compétences : règles seules                                         |
| Events            | Intégré, partiel | Ensuite      | Une seule course visée à la fois ; aucun calendrier officiel relié                                     |
| Nutrition         | Intégré, partiel | Ensuite      | Addition d’étiquettes seulement, rien de gardé ; historique : accord particulier et personne qualifiée |
| Camps             | Règles seules    | Ensuite      | Lieu, dates, prix ; inscription                                                                        |
| Marketplace       | Intégré, partiel | Ensuite      | Partenaires et offres seulement ; aucune vente, paiement interdit                                      |
| Enterprise        | Modèle d'essai   | Ensuite      | Rôles d'organisation : dans les tests seulement, rien dans l'application                               |

Les moteurs ont trois validations distinctes :

| Validation   | Question                                                | État                                                                                                 |
| ------------ | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Mathématique | Le calcul suit-il la formule citée ?                    | Cas de référence pour les formules citées (Riegel, charge par effort, monotonie, rapport 7/28 jours) |
| Logicielle   | Refuse-t-il les données absentes, et reste-t-il juste ? | Tests automatiques                                                                                   |
| Scientifique | La règle convient-elle à de vraies personnes ?          | **Aucune, pour aucun moteur**                                                                        |

Les huit moteurs (Intelligence, Digital Athlete, Race Predictor, Performance Score, Recovery Index, Risk Monitor,
Adaptive Training, Data Hub) restent donc `termine: false`. Performance Score donne un score quand ses six composantes
existent, avec des poids choisis par le projet, sans étude à l'appui ([formules](science/formules-huit-moteurs.md)). Une séance prévue faite seulement sur Strava compte encore comme manquée, parce que Strava est exclu de ces calculs ; la phrase affichée le dit.

## 7. Ordre proposé, avec votre accord

1. ~~Autoriser une branche dédiée pour y pousser l'essai et obtenir sa CI.~~ Fait, avec l'accord écrit du 27 décembre.
2. Relecture par ChatGPT et Dot, sur cette branche seulement.
3. ~~Raccorder ensuite les lots réservés du registre n° 46.~~ Fait dans l'essai (section 9). Les demandes marquées « ne pas
   fusionner » restent ouvertes et intactes : leur contenu est repris ici, elles ne sont pas fusionnées.
4. ~~Écrire une migration après 0028.~~ Fait : 0029 (section 9).
5. Répéter la migration sur une copie de sauvegarde, avec une restauration réussie, avant toute vraie base.
6. Décider alors de la fusion dans `main`, par écrit.

## 8. Retour arrière

- **Avant fusion** : supprimer la branche d'essai suffit ; le candidat et cette branche n'ont pas bougé.
- **Après migration d'une base** : il n'existe pas de migration inverse. Le retour passe par la sauvegarde prise juste
  avant, puis par `npm run sauvegarde:suppressions` (`docs/sauvegardes.md`).

## 9. Depuis la publication de l'essai

- **Lots repris** : 25 branches `codex/…` (calculs, imports, garde de migration, essais SEC-P0-B, aperçus carrière et
  course, règles nutrition, camps, événements, académie, entreprise, accès API, notices des polices). Leurs branches n'ont
  pas bougé.
- **Non repris** : `benex-donnees-absentes`, `benex-ecosysteme-p0-p1`, `phase2-*`, `pole-e-operations`,
  `pole-c-infra-mobile`. À trier un par un.
- **Migration 0029** : identifiants de suivi et d'accord, table `partages_suivi`. Voir `docs/decisions.md`. Une base passée
  en 0029 ne revient pas en 0028.
- **CI de `c997cf9`** : tâche PostgreSQL rouge, 672 tests réussis mais un refus non observé. Cause établie : le test du
  laboratoire lançait trois actes ensemble et n'attendait leur refus qu'un par un. Rejoué 12 fois sur PostgreSQL :
  6 passages touchés avant, 0 après ; sur JSON, 0 sur 6 avant et après. Le contrôle d'accès n'était pas en cause.
- **SEC-P0-B n'est pas validé durablement** : les essais repris sont des scénarios fictifs. La mise en ligne reste refusée.
