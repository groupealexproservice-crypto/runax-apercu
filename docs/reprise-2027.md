# RUNAX — reprise du 28 décembre 2026

Responsable ChatGPT. Branche `chatgpt/runax-reprise-2027`, départ `e3a1d45daaae95b4542fc862ad74b2dd0c89b71a`. Décision NO-GO. Les SHA de livraison et CI exactes sont à rattacher dans [le registre](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46). Les lignes sans livraison restent sans commit. Les fichiers des travaux à venir sont des périmètres à confirmer avant réservation.

| Mission                             | État et dépendance                                      | Fichiers                                                                                               | Recette attendue                                                                     |
| ----------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| P0-A                                | Ouvert, inventaire des lectures                         | tests/partages/sec2-lectures-tiers.ts                                                                  | JSON et PostgreSQL, rôles, retrait, API, export                                      |
| P0-B                                | Ouvert, scénario étendu dans ce lot                     | tests/partages/coexistence-charge-reprise.ts                                                           | 520 points, deux stockages, trois jeux de clés, témoin et ancre                      |
| P0-C                                | Simulation dans ce lot, dépend de B                     | lib/serveur/revocations/simulation-conservation.ts et test unitaire                                    | 20 cas fictifs. Vérification du point signé à réaliser, aucune purge                 |
| SEC-ACCORD-VERSION-JOURNAL          | À reproduire, vérifier migrations et règles applicables | lib/serveur/revocations et db/migrations                                                               | renouvellement distinct du retrait, rollback, recul de l’heure, preuve durable       |
| P0-E/F                              | Bloqué sur destination indépendante autorisée           | docs/operations et scripts de restauration                                                             | support distinct, clés historiques, droits, reprise et migrations répétées           |
| P1 Risk Monitor et Data Hub         | Rapprochement de 6bfef92b et 9df5d040 dans ce lot       | lib/intelligence/risque.ts, lib/performance-lab/signaux.ts, lib/domain/{traces,confidentialite-gps}.ts | abstention, segments GPX/TCX, tours, neutralité GPS                                  |
| P1 SCI-ORDRE-TESTS-VALIDES et SCI03 | Vérifier les derniers travaux                           | lib/science                                                                                            | ordre des mesures valides, résultats reproductibles                                  |
| P1 QA-RECAP-EN-JSON                 | Vérifier la couverture existante                        | tests/e2e                                                                                              | récapitulatif anglais sur JSON                                                       |
| P1 DATAHUB-IMPORT-REFUS-TAILLE      | Vérifier les limites en vigueur                         | lib/domain et tests/e2e                                                                                | refus avant lecture, aucun enregistrement                                            |
| P1 Boucle de lancement et interface | Après confidentialité et intégrité                      | app, tests/e2e                                                                                         | plan, séance, sortie, analyse et partage révocable FR/EN, clavier et quatre largeurs |
| P2 Extension                        | Après preuves et autorisations externes                 | tests/maturite.ts, docs/maturite.md                                                                    | douze domaines et huit moteurs, validation qualifiée séparée                         |

## Recette et limites

Lancer `npm test -- tests/unit/tours-tcx.test.ts tests/unit/datahub-trace-segments.test.ts tests/unit/risk-abstention.test.ts tests/unit/simulation-conservation.test.ts tests/unit/coexistence-charge-reprise.test.ts` puis `npm run test:postgres -- tests/postgres/coexistence-charge-reprise.test.ts` sur base jetable isolée avec les outils PostgreSQL.

Sur JSON, l’ancre de 10 h ne prouve rien après 10 h. Le témoin intact contient le retrait de 10 h 01. Seule la seconde ancre valide couvre la coupure fixée à 10 h 02. Le témoin tronqué ou une clé requise absente empêche la validation complète. Les ancres sont simulées, aucun support indépendant réel n’est certifié.

TCX conserve le temps écoulé entre horodatages, sans le qualifier de temps actif. Un kilomètre traversant une rupture reste sans allure. La continuité entre tours est estimée selon le pas temporel précédent dans une même activité, elle reste incertaine en cas d’échantillonnage irrégulier.

Grille déclarative recalculée sur tests/maturite.ts, 86/129 et 56/80, total 142/209, variation nulle. En service 0/12, validation scientifique 0/8. Aucune extrapolation à la production.

## Rapprochement avec `claude/busy-pasteur-tz72ra` (29 décembre)

La règle des tours TCX avait été écrite des deux côtés. La version retenue compare l'attente entre deux tours au plus long intervalle
que le fichier contient à l'intérieur d'une piste : une montre qui n'écrit pas à intervalle fixe ne perd donc rien. Une piste vide,
un tour vide ou un point sans position à la frontière gardent la rupture. Les deux jeux de tests sont réunis dans
`tests/unit/tours-tcx.test.ts`.
