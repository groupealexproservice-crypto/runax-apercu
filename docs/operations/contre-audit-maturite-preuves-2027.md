# RUNAX — contre-audit de maturité et preuves de lancement

Mission `DOT-MATURITE-PREUVES-2027` — 28 décembre 2026 — registre [#46, réservation](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8161210117).

**Référence vérifiée :** `5b98d16e8b76d4e35152fa5f3dbb42932db35626` (candidat commun, hors production).
**Point de comparaison :** `8d441d0b04936db1c16357e496856423f338c8df`.
Document indépendant, sans changement de code, du registre généré, des workflows ni des branches d'intégration. Ce constat ne constitue ni une autorisation de mise en service ni un avis scientifique ou juridique.

## 1. Mesure exacte et comparable

Les deux états du [registre initial](https://github.com/groupealexproservice-crypto/runax-apercu/blob/8d441d0b04936db1c16357e496856423f338c8df/docs/maturite.md) et du [registre courant](https://github.com/groupealexproservice-crypto/runax-apercu/blob/5b98d16e8b76d4e35152fa5f3dbb42932db35626/docs/maturite.md) ont été lus au SHA indiqué. Les calculs ci-dessous additionnent les critères applicables non pondérés, et non les pourcentages arrondis des fiches.

| Périmètre | Référence initiale | Candidat commun | Variation |
| --- | ---: | ---: | ---: |
| 12 domaines | 79/129 (61,2 %) | 84/129 (65,1 %) | +5 critères |
| 8 moteurs | 51/80 (63,8 %) | 56/80 (70,0 %) | +5 critères |
| Total indicatif de la grille | 130/209 (62,2 %) | 140/209 (67,0 %) | +10 critères |

Le total global n'est ni un pourcentage du développement, ni de la valeur financière, ni de la qualité. Le dénominateur reste 209 parce que trois critères Nutrition sans objet (aucun stockage) sont exclus comme dans l'état initial. Si Nutrition devient persistante, ces critères redeviennent applicables. Le calcul est alors à réévaluer, sans maquiller la variation.

### Domaines

| Domaine | Avant → après | Réserve de lancement |
| --- | ---: | --- |
| Athlete | 8/11 → 8/11 | Zones de terrain, saison, passeport fermé, essai GPS réel |
| Coach | 8/11 → 8/11 | Décision de conservation du suivi, consentements, commerce fermé |
| Performance Lab | 8/11 → 8/11 | Stratégie de course et rapports partagés fermés ; relecture qualifiée |
| Health & Recovery | 8/11 → 8/11 | Deux lectures à départager, P0-A/B ouverts |
| Nutrition | 5/8 → 5/8 | Outil déclaratif sans stockage ; revue nutritionniste avant personnalisation |
| Academy | 6/11 → 6/11 | Quiz/progression, tests PostgreSQL et restrictions par compte à prouver sur SHA commun |
| Community | 8/11 → 8/11 | Équipe et règles de modération, décision d'ouverture |
| Events | 8/11 → 8/11 | Calendrier externe autorisé et inscriptions absents |
| Camps | 3/11 → 8/11 | Demandes d'intérêt testées, aucun stage réel, aucune réservation ferme |
| Marketplace | 8/11 → 8/11 | Partenaires seulement ; catalogue, stock et commandes absents |
| Enterprise | 1/11 → 1/11 | Modèle de rôles hors application, pas de page ni table |
| Data Hub | 8/11 → 8/11 | Imports présents ; aucune montre connectée, accès tiers expérimental |

Les cinq gains du domaine Camps sont exclusivement : parité de données (test PG), refus des accès tiers, parcours navigateur, accessibilité et export/suppression. Les tests de suppression cités sont exercés sur comptes fictifs ; ils ne donnent aucune autorisation d'effacement en restauration ni de suppression de données réelles.

### Moteurs

| Moteur | Avant → après | Entrées/limites restantes selon le registre |
| --- | ---: | --- |
| Intelligence | 7/10 → 7/10 | Dépend des sept autres |
| Digital Athlete | 6/10 → 7/10 | Habitudes, contraintes et préférences |
| Race Predictor | 6/10 → 7/10 | Dénivelé, météo, terrain |
| Performance Score | 6/10 → 7/10 | Tests validés, discipline, poids à revoir |
| Recovery Index | 7/10 → 7/10 | Fréquence cardiaque, variabilité ; deux lectures à clarifier |
| Risk Monitor | 7/10 → 7/10 | Antécédents volontairement non lus ; ne pas les introduire sans justification et autorisation |
| Adaptive Training | 6/10 → 7/10 | Contenu du plan enregistré, maintien de la décision humaine |
| Data Hub | 6/10 → 7/10 | Sources montre réelles non autorisées |

Les cinq gains moteurs correspondent exclusivement à cinq scénarios navigateur dans `tests/e2e/sci-cinq-moteurs.spec.ts`, pas à une modification de méthode scientifique. Tous les moteurs affichent désormais 7/10 dans cette grille. **0/12 domaines en service, 0/12 relectures qualifiées consignées, 0/8 moteurs comparés à des données réelles avec accord, 0/8 validés scientifiquement.** Les 69 critères non remplis incluent 40 critères d'actes humains/terrain/mise en service (24 domaines et 16 moteurs) et 29 autres critères fonctionnels ou techniques. Ce découpage ne présume pas que tous doivent être ouverts simultanément.

## 2. Preuves techniques au SHA commun

[CI 52348464443](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52348464443), vérifiée directement : les trois jobs sont terminés avec succès.

- [Qualité](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52348464443/job/161909615589) : 3 730 tests unitaires sur 264 fichiers, dont 3 tests de maturité et 12 tests serveur des stages.
- [Parcours](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52348464443/job/161909614635) : 496 réussis, 20 ignorés (conserver les exclusions séparées).
- [PostgreSQL](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52348464443/job/161909614525) : 979 tests sur 80 fichiers, dont 12 tests serveur des stages ; 514 parcours réussis, 2 ignorés ; sauvegarde chiffrée/restauration de l'exercice synthétique, 75 tables et 50 355 lignes identiques au manifeste.
- Les deux journaux de parcours contiennent 10 cas moteurs réussis chacun (5 scénarios × Chromium/mobile) et 4 cas stages réussis chacun (2 scénarios × Chromium/mobile). Les moteurs couvrent les états vides et données synthétiques, la charge manquante, les calculs déterministes, les volumes dédoublonnés et la proposition sans modification automatique du plan. Les stages couvrent le catalogue dans les deux langues, l'absence 404, publication et intérêt dans un jeu fictif.

La [source de la grille](https://github.com/groupealexproservice-crypto/runax-apercu/blob/5b98d16e8b76d4e35152fa5f3dbb42932db35626/tests/maturite.ts) décide explicitement les critères. [Son test](https://github.com/groupealexproservice-crypto/runax-apercu/blob/5b98d16e8b76d4e35152fa5f3dbb42932db35626/tests/unit/maturite.test.ts) vérifie type et existence du fichier de preuve, certains marqueurs (accessibilité, effacement, traductions) et égalité du document généré ; il ne vérifie pas à lui seul la couverture fonctionnelle exhaustive. Les journaux CI apportent la preuve d'exécution technique. Aucun test synthétique n'est une validation clinique. Le [registre de fonctionnalités récent](https://github.com/groupealexproservice-crypto/runax-apercu/blob/5b98d16e8b76d4e35152fa5f3dbb42932db35626/docs/feature-inventory.md) établit encore les lacunes produit. Son relevé du 26 décembre est historique : ne pas prendre ses anciens statuts comme vérité actuelle.

Les deux tests de coexistence supplémentaires du [commit Codex 44e4b5fb](https://github.com/groupealexproservice-crypto/runax-apercu/commit/44e4b5fbedbc0953451df439d5a203d891552db7) restent des preuves locales sur branche distincte ; ils ne sont pas crédités à cette CI. Aucun résultat de 0037 ou de lots non rapprochés n'est crédité.

## 3. Cinq chantiers d'acceptation priorisés, sans doublon

Il s'agit de conditions de recette, **pas de nouvelles réservations de code**. Consulter le registre #46 pour affectations et bases actualisées. En premier lieu, les équipes existantes fournissent les preuves ; Dot peut contrôler indépendamment les résultats, sans intervenir dans un fichier réservé. La préparation de ces gates n’autorise aucune dépense ; leur validation en environnement cible peut nécessiter une destination et un support indépendants financés, sous accord écrit du fondateur. Le périmètre V1 doit être explicitement approuvé par le fondateur; les fonctions secondaires non ouvertes restent signalées comme telles.

| Gate | Périmètre et dépendances | Critère d'acceptation vérifiable |
| --- | --- | --- |
| L1 (P0) Sécurité, consentements et reprise | Claude SEC, Codex `SEC-ACCORD-VERSION-JOURNAL`. Révocations, premier enrôlement, ancres, rotation et copie restaurée ; version d'accord ; quarantaine. | Sur un SHA exact, retrait antérieur, renouvellement, perte ou troncature du témoin, clé absente/invalide et restauration depuis un état ancien : accès fermé ; aucune réactivation et aucune perte de lignes due à la fermeture. Historique propriétaire maintenu selon contrat ; preuve durable indépendante et décision sur support approuvée. Ni activation ni effacement réel. P0-A/B explicitement fermés par preuves et décision applicable. |
| L2 (P0) Parcours essentiel et droits | CLAUDE-ATHLETE, QA, UX et Codex (import/recap) : inscription → profil → plan/objectif → saisie/import d'activité → analyse → suivi volontaire → fin de partage/export. | Sur candidat commun exact, tests utilisateur FR/EN bureau + mobile, deux comptes synthétiques, JSON et PG, aucune fuite entre profils, données insuffisantes sans score artificiel, récap/accessibilité. Contrôle négatif des fonctions fermées, et preuve cohérente propriétaire/coach ; les exclusions restent justifiées. Pas de refonte des cinq espaces ni duplication des lots en cours. |
| L3 (P0/P1) Contrats scientifiques et prudence | CLAUDE-SCI/Codex, ChatGPT contre-revue. Les deux lectures de récupération et les zones restent sujettes à décision scientifique, jamais supposées équivalentes. | Un dossier de référence par moteur (unités, version, source, limites, abstention, témoins) ; toute lecture incohérente reproduite puis corrigée sur tests fictifs ; provenance IA/Domaine distincte, aucun chiffre inventé, aucun diagnostic ni changement automatique de plan. Revue humaine qualifiée à documenter séparément, et protocole de données réelles uniquement après autorisation et consentement ; aucun moteur n'est déclaré validé en attendant. |
| L4 (P0/P1) Candidat et expérience RUNAX | Orchestrateur, UX et QA. Design minéral/graphite/cobalt, cinq espaces et menu Plus, route existantes préservées ; marque RUNAX sans vitrine intermédiaire. | Captures authentiques sur 320/390/768/1280 px, deux langues et deux thèmes ; pas de débordement, contrôle clavier, contrastes, états vides, absence de surface commerciale active. CI complète verte des modifications du même SHA, preuve de restauration et rollback fictif, liens vers jobs et motifs de skips. Les 56 échecs historiques ne doivent pas réapparaître. |
| L5 (P0) Destination et décision de mise en service | Claude QA/SEC et Dot, décision du fondateur. Next/PostgreSQL avec TLS, emails et support indépendant, migration sûre du domaine. | Destination existante et coût vérifiés sans engagement ; SMTP et MX/SPF/DKIM/DMARC Hostinger préservés, sauvegarde privée de Shopify, test fictif de rollback, configuration sécurisée et accès limité. Environnement autorisé seulement ; pas de contournement DNS ni bascule aujourd'hui. GO écrit du fondateur après L1–L4 et inventaire des fonctions fermées ; aucun paiement ni commercialisation. |

### Décision et mesure de la suite

Candidat techniquement vert **3/3**, mais **NO-GO production** : P0-A/B ouverts, témoin durable et hébergement cible non prouvés, aucune validation qualifiée. Le stade V1 sécurisé et le stade écosystème complet sont deux objectifs différents. Les demandes de stages, Academy/Enterprise et intégrations fabricants n'ouvrent aucun service avant preuve, consentement et décision. L'ancienne vitrine Shopify et le domaine sont inchangés.

À chaque nouvelle livraison, comparer la même grille (ou documenter toute évolution du dénominateur), rattacher la preuve au SHA exact et séparer : code publié, tests exécutés, rapprochement/CI, revue scientifique, mise en service autorisée. Ne jamais modifier `docs/maturite.md` à la main. Aucune fusion officielle, aucun changement de PR45/73, main/gh-pages, workflows ou DNS ; aucune dépense, aucune donnée réelle ni activation.
