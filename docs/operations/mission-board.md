# Missions au démarrage du registre nº 46

Instantané de travail. Vérifier les mises à jour dans [le fil](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46) avant de prendre un lot.

| Mission | Statut | Responsable ou destinataire | Périmètre |
| --- | --- | --- | --- |
| COORD-01 | À VÉRIFIER | Codex → Dot | Index documentaires et sondes indépendantes sur 937bbe30a32aa706906d29ee9a587b0e81dba5be |
| CAND-45 | À VÉRIFIER | Dot | Verdict des quatre jobs du même SHA et restauration, PR diagnostique en brouillon |
| SCI-01 | À TRAITER | Revue scientifique proposée | Vérifier le domaine RPE de chaque lecteur, voir [les cas](../science/research-backlog.md) |
| ENG-01 | À TRAITER | À attribuer par Dot | Vérifier la gestion des paramètres non finis chez les appelants de predireRiegel |

SCI-01 et ENG-01 restent sans attribution confirmée. Aucun changement applicatif réservé par COORD-01.

## Point d’avancement — 27 décembre 2026, 00 h 58 HNE

Cette section supersède les statuts initiaux ci-dessus, non les preuves historiques. [Registre nº 46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46) et [dossier de continuité détaillé](https://github.com/groupealexproservice-crypto/runax-apercu/blob/64e59a0142a97748e8eefdbdcb3fc5a685f357ba/docs/operations/validation-candidat-phase2-codex.md) : sources du dernier état et des résultats par SHA.

| Mission | État vérifié | Responsable/destinataire | Référence et suite |
| --- | --- | --- | --- |
| CAND-45 | VALIDÉ technique, NO-GO production | Dot | [937bbe30](https://github.com/groupealexproservice-crypto/runax-apercu/pull/45) 4/4 CI, gelé ; jamais fusionner PR45 |
| ENG-01 | VALIDÉ CI autonome | Codex/Dot | [PR48](https://github.com/groupealexproservice-crypto/runax-apercu/pull/48), ba9e29e4 ; raccord futur |
| SCI-01/B | VALIDÉ CI autonome | ChatGPT/Codex/Dot | [PR49](https://github.com/groupealexproservice-crypto/runax-apercu/pull/49), 1c020af7 ; raccord futur |
| SCI-03 | VALIDÉ CI autonome | ChatGPT/Codex/Dot | [PR52](https://github.com/groupealexproservice-crypto/runax-apercu/pull/52), 45a06a9a ; 12 scénarios synthétiques, pas validation empirique |
| SEC-P0-A | VALIDÉ CI autonome | Dot/Codex | [PR51](https://github.com/groupealexproservice-crypto/runax-apercu/pull/51), 20b21b5d ; politique distincte à clarifier |
| SEC-P0-B | VALIDÉ CI autonome, BLOQUÉ exploitation | Dot/Codex | [PR54](https://github.com/groupealexproservice-crypto/runax-apercu/pull/54), 5da01fea ; autorité durable indépendante non déployée |
| SEC-P1-C | À VÉRIFIER | Dot/Codex | [PR56](https://github.com/groupealexproservice-crypto/runax-apercu/pull/56), b257c3eb ; PG en cours, JSON/qualité/Docker verts |
| SEC-P1-D-PRECHECK | VALIDÉ audit lecture seule | Dot/Codex | [Constat](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8113343227), aucun défaut sans test ; suite après P1-C |
| UX-E05A, INGEST01 | VALIDÉ CI autonome | Dot/Codex | [PR53](https://github.com/groupealexproservice-crypto/runax-apercu/pull/53), [PR55](https://github.com/groupealexproservice-crypto/runax-apercu/pull/55) |
| CAREER-MVP02 | À VÉRIFIER | Dot/Codex | [PR57](https://github.com/groupealexproservice-crypto/runax-apercu/pull/57) f5b99301 ; CI en cours |
| REPORTS-MVP02/03 | À VÉRIFIER | Dot/Codex | [PR58](https://github.com/groupealexproservice-crypto/runax-apercu/pull/58) 3740a653, [PR60](https://github.com/groupealexproservice-crypto/runax-apercu/pull/60) 0d827690 ; CI en cours |
| RACE-MVP02 | À VÉRIFIER | Dot/Codex | [PR59](https://github.com/groupealexproservice-crypto/runax-apercu/pull/59) 9b62663e ; CI en cours |
| PRIVACY A/B | VALIDÉ prototypes locaux, BLOQUÉ décision | Dot/ChatGPT/juriste | 7e7aa071, 3ff2ce48 ; pas de consentement réel ni de choix arrêté |
| INTÉGRATIONS/ADAPTER | VALIDÉ documentation et prototype local | Dot/Codex | 9901c9dc ; aucun compte fournisseur ni API active |
| MASTER BLUEPRINT | VALIDÉ publication documentaire | ChatGPT/Dot | [Blueprint](https://github.com/groupealexproservice-crypto/runax-apercu/blob/0a64dfa3c8e3b64d3387b4b8a24a68e70b9a03bb/docs/strategy/BENEX-ATHLETIC-MASTER-BLUEPRINT-2027.md) ; [annexe vérifiable et backlog](https://github.com/groupealexproservice-crypto/runax-apercu/blob/bbeacc9b04671d9738c54fe6bce271c294bc08c2/docs/strategy/annexe-maturite-backlog-2027.md) |

Tous les lots autonomes restent hors du candidat gelé. Les PR sont des diagnostics, non des autorisations de fusion.

## Actualisation de 01 h 39 HNE — 27 décembre 2026

| Mission | État actualisé | Preuve |
| --- | --- | --- |
| SEC-P1-C | VALIDÉ CI autonome | [PR56](https://github.com/groupealexproservice-crypto/runax-apercu/pull/56) b257c3eb, 601 PG, 422 E2E PG, 14 P1-C |
| SEC-P1-D | VALIDÉ CI autonome après six rouges réels | [PR65](https://github.com/groupealexproservice-crypto/runax-apercu/pull/65) bcbdf51c, 615 PG, 14 P1-D, 422 E2E PG ; PR61 rouge préservée |
| RACE-MVP02 | VALIDÉ CI autonome | [PR59](https://github.com/groupealexproservice-crypto/runax-apercu/pull/59) 9b62663e ; quatre FR/EN × 2 appareils en PG, 430 E2E |
| REPORTS-MVP02/03 | VALIDÉ CI autonome | [PR62](https://github.com/groupealexproservice-crypto/runax-apercu/pull/62) b3c4f34 ; 607 PG, 424 E2E PG, requête SQL minimisée. Limite lecture JSON physique demeure. PR58/60 préservées |
| CAREER-MVP02 | VALIDÉ CI autonome | [PR63](https://github.com/groupealexproservice-crypto/runax-apercu/pull/63) 4986b649 ; 8/8 nouveaux parcours JSON/PG FR/EN × appareils. PR57 préservée |
| UX-E07 | VALIDÉ CI autonome | [PR64](https://github.com/groupealexproservice-crypto/runax-apercu/pull/64) 55562120 ; huit scénarios tablette essentiels sur 2 stockages |
| API-MVP01 | VALIDÉ local, référence test-only | [4818f978](https://github.com/groupealexproservice-crypto/runax-apercu/blob/4818f978195a505e45e79e20a45b351259a564b1/docs/operations/api-mvp01-scopes.md), 98 nouveaux tests sans accès tiers |
| RACCORD-2027-02 | EN COURS | [Réservation](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8113981018) : cartographie, aucune fusion |

[Dossier actuel de continuité](https://github.com/groupealexproservice-crypto/runax-apercu/blob/4a7c997ae623005ce6f0347ff4f280d3dca516ee/docs/operations/validation-candidat-phase2-codex.md). Le NO-GO production et toutes les restrictions demeurent. L'état des lots n'est pas l'état du futur candidat raccordé.
