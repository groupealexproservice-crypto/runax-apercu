# Inventaire fonctionnel de RUNAX

## Douze domaines, au 28 décembre 2026

Ce que chaque domaine a, ce qui est prouvé par un test, ce qui manque, et le chemin jusqu'à sa validation. **Rien n'est en
service** : « fonctionne » veut dire testé avec des données fictives, en JSON et en PostgreSQL. Les critères comptés, avec
leurs preuves : `docs/maturite.md`.

| Domaine           | Existe                                                                                                                                                                                                                                      | Fonctionne, avec preuve                                                                                                                                                                          | Manque                                                        | Chemin jusqu'à la validation                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Athlete           | Compte, profil, journal, import GPX, TCX et FIT, suivi en direct, plans, objectifs, saison au calendrier, zones d'allure, équipement, passeport de carrière, récap, export                                                                  | `journal.spec.ts`, `objectifs.spec.ts`, `saison.spec.ts`, `zones-terrain.spec.ts`, `equipement.spec.ts`, `premier-parcours.spec.ts`, `parcours-donnees.spec.ts`                                  | Aucune fonction de la feuille de route                        | Essai du GPS sur de vrais téléphones ; relecture par une personne qualifiée                         |
| Coach             | Suivi accepté par l'athlète, partages par catégorie, programmes, messages, avis, alertes                                                                                                                                                    | `coaching.spec.ts`, `tests/partages/{coaching-serveur,sec-p1c-coach-revocation}.ts`                                                                                                              | Paiement (fermé) ; durée de garde d'un suivi terminé          | Décision sur la durée de garde ; contrat ; premier suivi réel avec accord                           |
| Performance Lab   | Records, tests validés, seuils mesurés et zones d'allure, charge, monotonie, course visée, temps visé réparti selon la montée, prédictions, comparaison de deux sorties, tests ou périodes, rapports figés partagés un par un avec le coach | `laboratoire.spec.ts`, `zones-mesures.spec.ts`, `strategie.spec.ts`, `lab-rapports.spec.ts`, `tests/partages/{performance-lab-serveur,mesures-lab,lab-rapports-serveur,lab-comparer-serveur}.ts` | Une stratégie de course ne se garde pas                       | Relecture par une personne qualifiée en sciences du sport                                           |
| Health & Recovery | Bilans relus sur 7 ou 28 jours, fréquence cardiaque sous accord, alertes, retrait à tout moment                                                                                                                                             | `recuperation.spec.ts`, `consentement-intelligence.spec.ts`, `tests/partages/{tendance-recuperation,versions-accord-recuperation,sec-p0a-consentement-alertes}.ts`                               | Deux lectures de la récupération à départager ; aucune montre | Relecture par une personne qualifiée en santé ; SEC-P0-B fermé                                      |
| Nutrition         | Outil de calcul sur ce que la personne déclare ; la liste se garde dans un fichier de son appareil, jamais chez RUNAX                                                                                                                       | `calendrier-nutrition.spec.ts`, `nutrition.spec.ts`                                                                                                                                              | Historique dans le compte ; conseils personnels               | Relecture par une ou un nutritionniste, puis un accord particulier avant de garder quoi que ce soit |
| Academy           | Six cours, méthodes, repères santé, modules et quiz gardés pour la personne seule, vidéothèque annoncée vide                                                                                                                                | `academie.spec.ts`, `langues.spec.ts`                                                                                                                                                            | Vidéos à tourner                                              | Relecture des contenus ; tournage                                                                   |
| Community         | Fil, bravos, commentaires, clubs, challenges, blocage, signalement, modération avec contestation                                                                                                                                            | `clubs.spec.ts`, `challenges-collectifs.spec.ts`, `social-suivi.spec.ts`                                                                                                                         | Équipe de modération nommée                                   | Décision d'ouverture ; règles pour les mineurs                                                      |
| Events            | Événements de clubs, calendrier personnel, objectifs avec compte à rebours et résultat                                                                                                                                                      | `calendrier-nutrition.spec.ts`, `objectifs.spec.ts`                                                                                                                                              | Calendrier officiel des courses ; inscription à une course    | Source officielle autorisée et tenue à jour                                                         |
| Camps             | Catalogue, page d'un stage, demande d'intérêt, écriture et suivi par l'équipe                                                                                                                                                               | `stages.spec.ts`, `tests/partages/stages-serveur.ts`                                                                                                                                             | Un stage réel ; inscription ferme ; paiement (fermé)          | Lieu, assurance et contrat ; relecture juridique de l'accord et des 90 jours                        |
| Marketplace       | Partenaires avec accord signé et preuves, codes, tirages d'essai, avis                                                                                                                                                                      | `partenaires.spec.ts`, `tests/partages/partenaires-serveur.ts`                                                                                                                                   | Catalogue, stock, commandes ; aucun partenaire réel           | Contrats de vente ; décision d'ouvrir le paiement                                                   |
| Enterprise        | Règles, tables, service et écrans d'une organisation : créer, inviter, rôles, départs, journal. Espace fermé par défaut : une page le dit                                                                                                   | `tests/partages/organisations-serveur.ts`, `sec2-reprise.ts`, `organisations.spec.ts`, `organisations-ouvertes.spec.ts`                                                                          | Courriel d'invitation ; rapports d'organisation               | Besoin réel d'un client ; isolation entre organisations ; contrat                                   |
| Data Hub          | Import de fichiers, doublons entre sources, provenance, écran d'état des montres, connecteur d'essai                                                                                                                                        | `connecteurs.spec.ts`, `ingest01-fichiers-tronques.spec.ts`, `tests/partages/connecteurs-serveur.ts`                                                                                             | Aucune montre reliée ; accès pour des tiers                   | Accord et clés de chaque fabricant ; respect de leurs conditions                                    |

## Huit moteurs, au 28 décembre 2026

Chaque moteur dit ses formules (`docs/science/formules-huit-moteurs.md`), sa version, ses limites, et s'abstient quand une
donnée manque. **Aucun n'est validé scientifiquement** : les tests prouvent que le code calcule ce que la formule annonce, pas
que la formule dit vrai d'un athlète (`docs/science/sci03-scenarios-executables.md`).

| Moteur            | Ce qu'il lit                           | Prouvé                                                                               | Manque                                | Chemin jusqu'à la validation                               |
| ----------------- | -------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------- | ---------------------------------------------------------- |
| Intelligence      | Les sept autres                        | Même réponse à la même date, dans tout ordre de saisie                               | Mêmes manques que les sept autres     | Validation des sept autres                                 |
| Digital Athlete   | Journal, profil, tests validés         | Habitudes calculées sans donnée inventée ; doublons ignorés                          | Contraintes et préférences            | Comparaison à des athlètes réels, avec accord              |
| Race Predictor    | Performances récentes et tests validés | Riegel vérifié à la main ; abstention hors domaine ; chaque baisse de confiance dite | Dénivelé, météo, terrain              | Comparaison à des résultats réels                          |
| Performance Score | Journal avec effort ressenti           | Borné, monotone ; chaque composante absente est dite                                 | Tests validés et discipline           | Choix des poids par une personne qualifiée                 |
| Recovery Index    | Bilans sous accord                     | Confiance limitée par les mesures vraiment remplies                                  | Fréquence cardiaque et variabilité    | Relecture en santé ; protocole de mesure                   |
| Risk Monitor      | Charge, effort, bilans sous accord     | Signaux sans diagnostic ni probabilité ; abstention                                  | Antécédents, volontairement non lus   | Relecture en santé ; seuils comparés à des données réelles |
| Adaptive Training | Séances prévues, charge, bilans        | Ordre des règles contradictoires ; ne change jamais le plan                          | Lecture du contenu du plan enregistré | Décision du coach dans la boucle, puis essai accompagné    |
| Data Hub          | Journal et imports                     | Unités, sources, doublons, jour civil, changement d'heure                            | Montres                               | Accord de chaque fabricant                                 |

## Preuves de la reprise Codex

Les résultats suivants ont été obtenus localement avec des comptes et des activités fictifs. Chaque contribution a sa
propre révision. La référence d’intégration reste la [CI du candidat e3a1d45d](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52422744884).

| Périmètre                            | Preuve et limite                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Profil / Plus                        | [Parcours du menu des membres](../tests/e2e/menu-membre.spec.ts). Il vérifie que chaque destination offerte répond directement dans la langue sélectionnée, en français canadien et en anglais canadien.                                                                                                                                |
| Journal et import                    | [07655018](https://github.com/groupealexproservice-crypto/runax-apercu/commit/076550184c412ab72740d60a5bb182bc5f0546e2), sur le correctif `1651440a`. Après un refus de taille, le résumé précédent disparaît, le journal reste vide et une nouvelle sélection fonctionne. Quatre parcours réussis sur JSON et quatre sur PostgreSQL.   |
| Récapitulatif                        | [47119ee9](https://github.com/groupealexproservice-crypto/runax-apercu/commit/47119ee9a60af38df23c1989ffd81f8f6f189c6c). Le récapitulatif en anglais est couvert sur ordinateur et téléphone émulé, avec deux parcours réussis sur chacun des deux stockages.                                                                           |
| Consentements et récupération        | [c6e3e863](https://github.com/groupealexproservice-crypto/runax-apercu/commit/c6e3e863e53e267ed8f12c0a45e900d7a0eb4391). Sur les deux stockages, l’ancien partage est fermé et les bilans du propriétaire sont conservés au renouvellement. Le témoin ne confirme pas le remplacement de version. SEC-P0-A et SEC-P0-B restent ouverts. |
| Intelligence sportive et laboratoire | [Reproduction transmise au registre](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8175171823). Pour les tests fictifs à égalité de date et de protocole, le résultat dépend de l’ordre de lecture sur les deux stockages. Le correctif est traité dans le lot de tri réservé.                     |

## Relevé du 26 décembre 2026 (historique)

Date : 26 décembre 2026. Branche de travail : `feature/grok-super-lab-a`.  
Base : `feature/challenges-and-recap` (`e40afc7`), après la fusion de la PR #24.  
Directive : MASTER ENGINEERING & ECOSYSTEM CONSTRUCTION DIRECTIVE.  
Les huit espaces déjà décidés restent la carte du produit (`docs/architecture-benex.md`).

Statuts de la section 02 : `EXISTING — VALIDATED`, `EXISTING — IMPROVE`, `EXISTING — INCOMPLETE`, `EXISTING — DEFECTIVE`, `MISSING — BUILD`, `BLOCKED — EXTERNAL`, `DEPRECATED — REVIEW`.

Une fonctionnalité n’est `EXISTING — VALIDATED` que si le code existe et qu’un test ou une commande l’a exercée. Une simulation n’est pas une intégration.

## Dépôt au moment de l’inventaire

| Élément                         | Valeur                                                |
| ------------------------------- | ----------------------------------------------------- |
| `main`                          | `f0ab6e4`                                             |
| `feature/challenges-and-recap`  | `e40afc7` (PR #24 fusionnée par le propriétaire)      |
| `feature/grok-super-lab-a`      | `ded0c00` puis la fusion de `e40afc7`, PR #22 ouverte |
| `feature/grok-pro-experience-b` | absente                                               |
| Branches laissées intactes      | Claude, Codex, Cursor, archives, `plateforme-*`       |
| `gh-pages`                      | `8b8e227`, aperçu du 12 décembre 2026, non écrasé     |

## Huit espaces existants

| Espace       | Entrée                                                   | Statut                | Écart                                                                                                            |
| ------------ | -------------------------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Athlète      | `/mon-espace`, `/espaces/athlete`                        | EXISTING — IMPROVE    | Journal, profil, export, suppression. Le tableau de bord lit journal et profil. Page `/mon-espace/intelligence`. |
| Entraîneurs  | `/mon-espace/coach`, `/espaces/pro`                      | EXISTING — INCOMPLETE | Suivi, programmes, messages, séances Lab partagées. Pas de facturation coach.                                    |
| Pilotage     | `/administration`, `/espaces/admin`                      | EXISTING — INCOMPLETE | Signalements, comptes, journal, valorisation interne. Pas d’administration commerciale complète.                 |
| Aide au plan | `/entrainement/plans`, `/espaces/ai`                     | EXISTING — INCOMPLETE | Plan d’exemple. Coach déterministe de la PR #24, sans modèle externe.                                            |
| Académie     | `/espaces/academy`, `/mon-espace/academie`, `/apprendre` | EXISTING — INCOMPLETE | Six modules et leurs quiz (`docs/academie.md`), cours et méthodes écrits. Catalogue vidéo sans vidéo publiée.    |
| Communauté   | `/communaute`, `/espaces/communaute`                     | EXISTING — VALIDATED  | Fil, clubs, challenges, modération, en aperçu non ouvert.                                                        |
| Stages       | `/espaces/camps`                                         | EXISTING — INCOMPLETE | Catalogue, fiche, demande d’intérêt et gestion par l’équipe. Aucun stage publié, ni réservation ni paiement.     |
| Charge       | `/mon-espace/performance`, `/espaces/performance`        | EXISTING — IMPROVE    | Charge, monotonie, ACWR, lectures Lab. L’ACWR n’est pas un prédicteur de blessure.                               |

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

Le contrat de charge native Intelligence expose les sources sur sept jours. Les [preuves JSON et PostgreSQL](science/sci03-charge-fixtures-validation.md#provenance-de-la-charge-native-sur-sept-jours) portent sur la traçabilité et l’abstention du calcul.
