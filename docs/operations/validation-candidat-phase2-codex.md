# BENEX ATHLETIC — dossier de validation du candidat intégré

Autorisation du fondateur du 26 décembre 2026 à 21 h 53 HNE : construction et validation isolées, jamais intégration officielle ni production. **Statut : construction en cours, aucun SHA commun final ni verdict n'est encore attesté.**

## Périmètre et branches

- Base initiale officielle gelée : `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`.
- Branche de construction unique : `codex/phase2-candidat-integre`.
- Base diagnostique isolée : `codex/phase2-candidat-base` créée à e2ec3f66. La future PR diagnostique ne sera jamais fusionnée.
- Têtes originales vérifiées : #41 c7fc6d7e43c29177fc97d008a0af6bba50957d90 ; #39 c8cf19c517ae05f21623db3653404b59e2b07fba ; #43 a2958a1ed686583e6bab317457927dd79974b190 ; #44 27624a5bcf892f5a7cbe4fc4040c249f61d257ed. #44 reste brouillon, base archive 9681441, jamais fusion sur archive.
- Appliquer corrections dédupliquées et aligner second assembleur selon [matrice décision](https://github.com/groupealexproservice-crypto/runax-apercu/blob/925474d1f097e39043a447ba9c3fb840b2b47137/docs/operations/matrice-decision-phase2-codex.md).
- Écrivain unique : Codex, clone isolé. Contrôles indépendants scientifiques et QA en parallèle. Pas de nouvelle fonctionnalité.

## Critères et comparaison attendue (inventaire, pas résultats)

| Contrôle | Référence autonome | Attendu candidat avant tests supplémentaires | Résultat commun |
| --- | --- | --- | --- |
| Unitaires qualité | #44 2146/169 | 2188/176, plus tests d'alignement/régression | À exécuter |
| PostgreSQL | #44 556/33 | 581/36, plus tests de régression | À exécuter |
| Parcours JSON | #44 402/18 exclus, #41 404/18 | 406/18, 0 échec | À exécuter |
| Parcours PG | #44 418/2, #41 420/2 | 422/2, 0 échec | À exécuter |
| Huit espaces | #41 32 checks route 200 / WCAG, FR/EN, desktop/mobile | 32/32 | À exécuter |
| Consentement | #44 nouveau parcours 4/4 | 4/4 ; absence/refus/autorisation/retrait/réaccord, rejeu serveur, export 401/no-store, isolation A/B | À exécuter |
| Autorisation et TOTP | #41 quatre comptes, récap 401/0, accès 404, rôle et affectation | Rejouer scénarios desktop/mobile × JSON/PG, faux TOTP refusé | À exécuter |
| Docker/restore | Docker 9681441 et #44 verts | exact 0001–0028 avant/après, manifestes/lignes concordants, santé, noindex, 4 flags false, deux webhooks 404, smoke, rollback dry-run | À exécuter |

Comptes attendus calculés par inventaire des tests distincts, non des résultats combinés. 2188 = #44 2146 +8 #41 +11 Strava +4 couverture +5 fraîcheur +6 prédicteur +8 raccord. PG 581 = 556 +7 RBAC +11 non-interférence +7 parité services. Les tests ajoutés pour correction de régression peuvent augmenter les comptes ; expliquer tout écart, ne pas supprimer/affaiblir. Exclusions 18/2 sont la partition de stockage documentée (9+1 scénarios × deux navigateurs). Contrôler présence exacte des suites migration-0028, verifier-schema-migrations, consentement-intelligence, parcours-espaces, isolation-rbac, non-interference-strava-ia, couverture-charge, fraicheur-bilan, prediction-parite, parite-prediction-services, tests risque/cache.

## Risques et critères scientifiques

- Préserver distinction 45 composite vs 67 fatigue déclarée; consentement obligatoire et date du jour pour recommandation de fatigue. Second assembleur test-only aligné sur contrat du jour; aucune fusion de valeurs. Pas de preuve clinique.
- Charge Foster RPE×minutes, états vide/indisponible/partiel/complet, zéro réellement mesuré préservé, absence de journée pas repos : monotonie et ACWR seulement couverture suffisante, pas prédiction clinique de blessure.
- Exclusion Strava avant dédoublonnage autorisé ; préserver journal propriétaire et vérifier non-interférence sur lectures natives **et canoniques**, tests réels. Risque détecté : `lib/serveur/science.ts` lit peut-être `versJournal` avant filtre; corriger seulement si reproduit dans candidat/test, projection IA uniquement.
- Riegel version commune avec source réelle et jours sans séance exclusifs ; marges 3/6/8 % heuristiques, pas probabilité/diagnostic; parité deux services sur JSON, PG et candidat.
- Migration 0028 : vierge et transition 0027→0028, zéro/positif historique intact, NULL ≠ 0, trou 0027 détecté même MAX 0028, sauvegarde/restaure 0/NULL/>0. Aucun accès aux données réelles.
- Lancer build dans environnement sans DATABASE_URL/RUNAX_DATABASE_URL ou secret de prod ; workflow contient script migration hébergement, la préproduction CI ne vise que bases fictives.

## Protocole final de preuves

Conserver le SHA candidat et arbre exact, comparaison des têtes/parents/deltas, conflits résolus. Pour CI PR draft, checkout peut être merge-ref GitHub virtuel ; si base ancêtre, arbre de la tête et arbre testé doivent être identiques, vérifier et consigner. Aucun merge effectif de la PR diagnostique. Sur dépôt public GitHub runners Ubuntu standard gratuits (sans ressources payantes), exécuter 4 jobs existants et suivre les logs exacts. Rejouer restauration sur base distincte jetable, pas production. Vérifier les quatre drapeaux commerciaux, montant 35 CAD HT, webhooks refusés. Toute anomalie réellement reproduite doit être corrigée, nouveau SHA et reprise intégrale CI. Les validations autonomes précédentes ne remplacent pas la preuve finale intégrée.

Référence : [matrice d'autorisation](./matrice-decision-phase2-codex.md) ; [dossier Phase II](./dossier-phase2-codex.md) ; [passation](./handover-chatgpt-codex.md).

**Décision actuelle : pas encore de GO technique du candidat, NO-GO absolu production.** Une fois preuves sur arbre commun, recommandation d'intégration officielle soumise à nouvelle autorisation expresse.

## Relevé 22 h 00 — construction locale

Agent unique rapporte les trois merges réalisés dans le clone du candidat : #41 sans conflit ; #39 fusion automatique performance/page ; #43 conflits handover-log et athlete-numerique résolus, conservation des deux passations et contraintes finitude/course/non-Strava. Tête locale intermédiaire `5b7ac8c`. Vérification rapportée `git diff --stat 9681441 HEAD` : exactement 11 fichiers et 625 ajouts/12 retraits de #41, donc combinaison scientifique intacte et delta sécurité intégral. Huit cherry-picks des correctifs et du test E2E/NBSP sans conflit, tête locale intermédiaire `36f02ae`. Ces SHA ne sont pas encore publiés sur GitHub ; pas de CI commune déclarée.

Régressions constatées sur candidat par tests rouges réels : 6 échecs/11 réussis, dont cinq lectures canoniques masquant séance autorisée à cause Strava et un conseil du second assembleur déclenché par bilan ancien. Correction ciblée dans `lib/serveur/science.ts` (préfiltrage des projections canoniques seulement) et `lib/intelligence/assemblage.ts` (fatigue du jour consentie), tests partagés et distinctions renforcés. Réexécution en cours, ne pas annoncer vert avant preuve. Aucune branche d'origine modifiée.

### Validation locale prépublication

Agent Codex rapporte 5 fichiers/31 tests ciblés réussis après corrections (avant : 6 échecs/11 réussis), puis **176 fichiers/2 188 tests `npm test` réussis**, typecheck, format et lint verts ; `npm run verif` et build en cours. Environnement d'exécution `env -i`, stockage JSON et quatre flags false, aucune URL DB ni secret de production. Publication Git directe impossible : dry-run HTTPS erreur d'authentification 128. Le connecteur GitHub autorisé doit créer les arbres et commits correspondants avec mêmes arbres et parents historiques, puis la seule ref candidate finale. Aucun SHA distant candidat n'est encore déclaré. Le comptage unitaires correspond à l'inventaire attendu, vérifier que les nouvelles régressions renforcent des cas existants ou documenter les écarts ; pas de suppression ni skip. QA CI : merge-ref synthétique peut avoir SHA différent de tête, vérifier identité de l'arbre sur les quatre jobs. Baseline #44 sauvegarde exercice 50 000 sorties (50 333 lignes en 1,21s), répétition deux fois même empreinte, Docker 67 tables/32 lignes ; le candidat doit comparer l'empreinte intra-run nouvelle, et non exiger mêmes chronos/tailles. Les messages ERROR PostgreSQL de tests contraintes négatifs sont attendus si assertions et job verts.

## Candidat publié — 22 h 03 HNE

Tête exacte [b47a4f32d97725fa11f816d89e9a7d5e0a60e414](https://github.com/groupealexproservice-crypto/runax-apercu/commit/b47a4f32d97725fa11f816d89e9a7d5e0a60e414), branche [codex/phase2-candidat-integre](https://github.com/groupealexproservice-crypto/runax-apercu/tree/codex/phase2-candidat-integre). Arbre `0d0be530feda309aa90492f39ea3b0416c3371a6` strictement identique à l'arbre local testé f2909cb9c3adda6f784fb53b4a27322e617b2703, confirmé par agent avec git fetch et diff exit0. API GitHub a reconstruit individuellement 12 commits avec arbre identique et parents historiques exacts ; merges distants 9071134→ea6baad→9c36d81. Vérification indépendante par compare GitHub : base e2ec3f66 +39 / 0 derrière ; #41 +33/0, #39 +23/0, #43 +34/0, donc toutes trois ancêtres. 121 fichiers dans diff total. L'autorisation d'intégration est respectée. [Détails et preuves locales](https://github.com/groupealexproservice-crypto/runax-apercu/blob/b47a4f32d97725fa11f816d89e9a7d5e0a60e414/docs/operations/etat-candidat-integre-phase2.md).

Tous contrôles locaux code 0 : 31/31 ciblés (cinq fichiers), 2188/2188 tests unitaires, 176 fichiers, typecheck, lint, format, verif marque, build 103 pages. Les régressions nouvelles renforcent assertions/scénarios existants, 6 tests distinction et 11 non-interférence, aucun test retiré/skip ; aucune migration distante ni secret hérité. Dossier local propre. Tests PostgreSQL et navigateur intégrés non exécutés local faute services/navigateur, transférés à GitHub Actions.

[PR45 diagnostic DRAFT](https://github.com/groupealexproservice-crypto/runax-apercu/pull/45) tête b47a4f32, base isolée `codex/phase2-candidat-base` e2ec3f66, 39 commits et 121 fichiers. Non fusionnée, auto-merge reste faux. Merge-ref synthétique `1d711b43ddd4647480855f33550a8d5db006f5c1` : compare GitHub tête → merge-ref = +1, 0 derrière, **aucun fichier changé**, donc identité d'arbre. Aucun merge de branche réelle par PR. CI authentiquement lancée sur runners standard public gratuits : [qualité/PG/parcours 52048095095](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52048095095) et [Docker 52048095073](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52048095073). Jobs en cours ; aucune preuve de réussite CI commune à ce relevé. Ne jamais fusionner PR45 (base diagnostique), aucune mise en production. Contrôler log checkout exact sur chaque job, tous les critères unitaires/PG/E2E/restore et verrous ; toute régression confirmée doit être corrigée sur candidat seul et nouvelle CI.

### 22 h 05 — relecture indépendante avant CI

Nouvelle directive fondateur : continuer dans ce périmètre autorisé sans arrêt intermédiaire, ne modifier candidat qu'en cas d'anomalie techniquement documentée, maintenir PR45 en brouillon jamais fusionnée. Références protégées revérifiées : intégration e2ec3f66, main f0ab6e4e47bceef0ec535086a06dfbde30572519, gh-pages 8b8e227e7917ba36f2532be692d7c9b796210271, base candidate e2ec3f66, cinq archives et têtes #39/41/43/44 identiques, toutes non fusionnées. QA indépendant : workflow qualité et Docker, package.json et compose identiques à PR44 ; config Playwright et parcours espaces identiques PR41 ; test consentement NBSP identique PR44 ; test parité services identique raccord 1e4b8db. Non-interférence Strava partagé préserve tous les expects et ajoute trois services canoniques (charge/volume complets, vide sans autorisé), distinction récupération préserve 67 historique sans conseil actuel, fatigue quotidienne valide seulement (absent/invalide/futur/ancien n'en déclenche pas). Aucun test E2E affaibli observé. Ces régressions restent soumises à la validation complète PostgreSQL/JSON et navigateur du candidat. Les quatre jobs sont en cours, IDs qualité 160932378078, PostgreSQL 160932378354, JSON 160932378437, Docker 160932378000.

### 22 h 06 — première moitié de CI commune validée

Sur tête b47a4f32, merge-ref virtuel 1d711b43 (arbre identique), [qualité job 160932378078](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52048095095/job/160932378078) : 176 fichiers et 2188 tests réussis, typecheck/lint/format/verif 35 CAD HT/build 103 pages verts. 7 RBAC, 1 secrets, Strava11, parité services8, couverture4, fraîcheur5, récupération6. [Docker job 160932378000](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52048095073/job/160932378000) : versions exactes 0001..0028 avant et après, santé healthy, 4 drapeaux false, webhooks404, smoke navigateur 1 réussi (2,1s), sauvegarde 67 tables/32 lignes (218,6 Kio), restauration identique manifeste, simulation rollback au SHA virtuel sans déploiement. Les logs checkout des deux jobs montrent exactement 1d711b43ddd4647480855f33550a8d5db006f5c1 ; compare GitHub confirme zéro différence de fichiers avec tête b47a4f32. PG et parcours JSON encore en cours. 2/4 CI vertes, le verdict final attend les deux autres jobs. Aucune fusion effective.


### 22 h 21 — candidat b47a4f32 non validé : parcours JSON en échec

[Job JSON 160932378437](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52048095095/job/160932378437) : 404 réussis, 18 exclusions techniques prévues, 2 échecs reproductibles avec retry (desktop et mobile), même scénario `tests/e2e/parcours-espaces.spec.ts:95`, même ligne 144. La carte « Score de progression » affiche effectivement « Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché. » au lieu du libellé ancien « Pas encore assez de séances ». Diagnostic Codex en cours : vérifier que le comportement métier correspond bien à la règle d'insuffisance scientifique, examiner toutes les assertions suivantes du parcours pour éviter des corrections à l'aveugle, conserver vérification stricte de l'absence de score artificiel. Ne modifier aucun moteur ni test sans justification documentée. PostgreSQL : migrations, tests PG, exercice restauration et répétition migration déjà verts au niveau des étapes ; navigateur PG encore en cours. Qualité et Docker restent verts sur **ce SHA seulement**. Dossier NO-GO, aucun résultat transféré à une future tête. Avant publication du correctif, examiner le job PG du candidat initial; après publication, exiger les quatre jobs sur le nouveau SHA/identité d'arbre. PR45 brouillon, jamais fusionnée. Aucun service réel touché, aucun coût engagé.
