# Registre des incidents et des blocages

Relevé : 26 décembre 2026, 15 h 42 HNE. Relecture : 15 h 44 HNE. Contrôle : 15 h 54 HNE. Relecture de cet agent : 15 h 56 HNE. Contrôle : 16 h 04 HNE. Contrôle : 16 h 13 HNE. Contrôle : 16 h 31 HNE. Contrôle : 16 h 33 HNE. Contrôle : 16 h 41 HNE. Contrôle : 16 h 44 HNE. Contrôle : 16 h 50 HNE. Contrôle : 16 h 56 HNE. Contrôle : 17 h 02 HNE. Contrôle : 17 h 06 HNE. Contrôle : 17 h 17 HNE. Reprise : 31 décembre 2026, 10 h 07 HNE. Relecture : 10 h 26 HNE. Un blocage externe est écrit ici. Les missions indépendantes continuent.

## Ouverts

### INC-001 — Divergence des branches A et challenges après la PR nº 24

- Gravité : la PR nº 22 a été lue fusionnée le 26 décembre 2026 à 18 h 55 HNE, commit `e2ec3f66`. Le pôle E n’a pas fusionné. Cette branche E reste basée sur `ded0c00` et n’a pas `abcdc01f` comme ancêtre.
- Reprise du 31 décembre 2026 : l’intégration de la mémoire E vers A n’est pas faite. La base API de la PR nº 25 est encore `089605c0`.
- Fait à 15 h 44 HNE : PR nº 22 ouverte, `mergeable: false`, `mergeable_state: dirty`, tête `ded0c00`. `feature/grok-super-lab-a` encore `ded0c00`.
- Contrôle de 15 h 54 HNE : pôle A `RUNNING`, branche encore lue à `ded0c00`, PR nº 22 ouverte.
- Relecture de cet agent à 15 h 56 HNE : `feature/grok-super-lab-a` à `8dfd4228618b55f03e8f6a59e4a50d4bf1746c89`. `ded0c00` et `e40afc7` sont ancêtres de `8dfd4228`. PR nº 22 ouverte, `mergeable: true`, `mergeable_state: unstable`. Contrôles de `8dfd4228` encore queued ou in_progress. Aucun succès de cette tête n’est déclaré.
- Action interdite ici : fusionner, réécrire `feature/challenges-and-recap` ou `feature/grok-super-lab-a`.
- Suite : le pôle A et le fondateur décident de la suite. Le pôle E n’écrit pas sur ces branches.

### INC-002 — PR nº 23, contrôles en échec

- Gravité : bloquant pour `main`.
- Fait : brouillon `docs/asset-value-assurance` vers `main`. Jobs `qualite`, `postgres` et `parcours` en échec le 26 décembre 2026 vers 15 h 04–15 h 05 HNE.
- Suite : le pôle D peut lire les journaux. Personne ne fusionne cette PR depuis ce registre.

### INC-003 — `runax.ca` n’est pas une production autorisée constatée

- Gravité : bloquant pour déclarer la plateforme en production.
- Fait au 26 décembre 2026 à 15 h 42 HNE : `https://runax.ca` répondait 200 avec `powered-by: Shopify`.
- Fait au 31 décembre 2026 vers 10 h 07 HNE : l’accueil répond 200, serveur `railway-hikari`, titre RUNAX, sans Shopify dans le HTML lu. `/legal/licences` répond 401, `Basic realm="Recette RUNAX"`. `https://www.runax.ca` répond 301 vers l’accueil avec encore des en-têtes Shopify. Le pôle E n’a pas déployé.
- Action interdite ici : modifier le site, le DNS ou la boutique.

### INC-004 — Contrôle toutes les cinq minutes : passages consignés, surveillance non déclarée vérifiée

- Gravité : deux passages réels sont écrits. Cela ne déclare pas la surveillance vérifiée au-delà des passages lus.
- Briefing initial : programmé, aucun passage à 15 h 41 HNE.
- Premier passage consigné : automatisation « BENEX ATHLETIC — disponibilité toutes les 5 minutes », identifiant `6e85dbc8-4385-5e46-a1b2-7f7f606fd1c0`, déclenchée le 26 décembre 2026 à 15 h 47 min 15 s HNE (20:47:15 UTC).
- Second passage consigné : contrôle du 26 décembre 2026 à 15 h 54 HNE. Les faits ci-dessous sont ceux lus à ce contrôle.
- Troisième passage consigné : contrôle du 26 décembre 2026 à 16 h 04 HNE. Pôles A, B, C et D `RUNNING`. Pôle C lu sur `cursor/benex-pole-c-infra-ce58` à `9f9c20929b0d`, PR nº 29 ouverte. Branches prévues B, C et D encore absentes. Session nouvelle `bc-f8d5415a-a309-5727-b0c7-6efd43a9d0c4` `RUNNING`. Pôle E terminé à 16 h 01 HNE après `e72e7258`. Doublons non lancés.
- Quatrième passage consigné : contrôle du 26 décembre 2026 à 16 h 13 HNE. Pôle A terminé, tête `150133d0`, PR nº 22 ouverte. Pôle B `RUNNING` sur `cursor/benex-pole-b-produit-c4ab` à `8254904fb318`, PR nº 34 ouverte. Pôle C terminé à 16 h 05 HNE, tête `ff5cd74a`, PR nº 29 ouverte. Pôle D `RUNNING`, branche prévue absente. Pôle E terminé à 16 h 08 HNE après `0abfe789`. Doublons non lancés.
- Cinquième passage consigné : contrôle du 26 décembre 2026 à 16 h 16 HNE. Pôle A `RUNNING`, tête encore `150133d0`. Pôle B `RUNNING`, tête encore `8254904fb318`. Pôle C terminé à 16 h 17 HNE après `fcbb8ee3`, PR nº 29 ouverte. Pôle D `RUNNING`, aucune branche lue. Pôle E terminé à 16 h 15 HNE après `f7cfcb3e`. Quatre branches Codex présentes, non fusionnées. Doublons non lancés.
- Sixième passage consigné : contrôle du 26 décembre 2026 à 16 h 27 HNE. Pôle A `RUNNING`, tête `3fe8e66d`. Pôle B `RUNNING`, tête `36f61d54`. Pôle C `RUNNING`, tête `d3524263`. Pôle D `RUNNING`, aucune branche lue. Pôle E terminé à 16 h 24 HNE après `bb6f25a9`. Codex inchangé depuis 16 h 23 HNE. Doublons non lancés. Réconciliation Codex non lancée.
- Septième passage consigné : contrôle du 26 décembre 2026 à 16 h 31 HNE. Pôle A terminé à 16 h 30 HNE, tête `d12fa476`. Pôle B `RUNNING`, tête encore `36f61d54`. Pôle C `RUNNING`, tête `715852af`. Pôle D `RUNNING`, aucune branche lue. Pôle E terminé à 16 h 30 HNE après `4afcbb22`. Codex inchangé depuis 16 h 23 HNE. Doublons non lancés. Réconciliation Codex non lancée.
- Huitième passage consigné : contrôle du 26 décembre 2026 à 16 h 33 HNE. Pôle A `RUNNING`, tête encore `d12fa476`. Pôle B `RUNNING`, tête encore `36f61d54`. Pôle C `RUNNING`, tête `6202fad5`. Pôle D `RUNNING`, aucune branche lue. Pôle E terminé à 16 h 34 HNE après `5752a2d1`. Codex inchangé depuis 16 h 23 HNE. Doublons non lancés. Réconciliation Codex non lancée.
- Neuvième passage consigné : contrôle du 26 décembre 2026 à 16 h 41 HNE. Pôle A `RUNNING`, tête encore `d12fa476`. Pôle B `RUNNING`, tête encore `36f61d54`. Pôle C `RUNNING`, tête encore `6202fad5`. Pôle D `RUNNING`, aucune branche lue. Pôle E terminé à 16 h 36 HNE après `cff99eb5`. Revue scientifique terminée à `9d416866`. Revue sécurité terminée, tête encore `6c447b27`. Tests d’intégration terminés sur `feature/benex-tests-integration`. Réconciliation toujours `RUNNING`. Codex inchangé depuis 16 h 23 HNE. Doublons non lancés. Réconciliation Codex non lancée.
- Dixième passage consigné : contrôle du 26 décembre 2026 à 16 h 44 HNE. Pôle A terminé à 16 h 42 HNE, tête `73b9c7f`. Pôle B `RUNNING`, tête encore `36f61d54`. Pôle C terminé à 16 h 43 HNE, tête encore `6202fad5`. Pôle D `RUNNING`, aucune branche lue. Pôle E terminé à 16 h 43 HNE après `c5b3ca44`. Réconciliation `RUNNING` sur `feature/benex-reconciliation` à `ce184f05`. Codex inchangé depuis 16 h 23 HNE. Doublons non lancés. Réconciliation Codex non lancée.
- Onzième passage consigné : contrôle du 26 décembre 2026 à 16 h 50 HNE. Pôle A `RUNNING`, tête encore `73b9c7f`. Pôle B terminé à 16 h 50 HNE, tête `47b691e0`. Pôle C `RUNNING`, tête encore `6202fad5`. Pôle D `RUNNING`, aucune branche lue. Pôle E terminé à 16 h 46 HNE après `0ea38884`. Réconciliation terminée sur `feature/benex-reconciliation` à `71e5335a`. Codex inchangé depuis 16 h 23 HNE. Doublons non lancés. Réconciliation Codex non lancée. Cette branche n’est pas fusionnée.
- Douzième passage consigné : contrôle du 26 décembre 2026 à 16 h 56 HNE. Pôle A terminé à 16 h 55 HNE, tête `8fa81acf`. Pôle B `RUNNING`, tête encore `47b691e0`. Pôle C terminé à 16 h 52 HNE, tête `5cc36ac3`. Pôle D `RUNNING`, aucune branche lue. Pôle E terminé à 16 h 53 HNE après `b17653c4`. Réconciliation `RUNNING` sur `feature/benex-reconciliation` à `08548cf3`. M2 Codex avancée à `18c3a3b7` ; M1, M3 et M4 inchangées. Doublons non lancés. Réconciliation Codex non lancée. Cette branche n’est pas fusionnée.
- Treizième passage consigné : contrôle du 26 décembre 2026 à 17 h 02 HNE. Pôle A `RUNNING`, tête encore `8fa81acf`. Pôle B `RUNNING`, tête encore `47b691e0`. Pôle C `RUNNING`, tête encore `5cc36ac3`. Pôle D `RUNNING`, aucune branche lue, transcript arrêté à 16 h 49 HNE. Pôle E terminé à 16 h 59 HNE après `a47ee906`. Réconciliation terminée à 17 h 01 HNE sur `feature/benex-reconciliation` à `08548cf3`. Doublons non lancés. Réconciliation Codex non lancée. Cette branche n’est pas fusionnée. Relecture de cet agent vers 17 h 04 HNE : pôle C terminé, tête `367c269f`.
- Quatorzième passage consigné : contrôle du 26 décembre 2026 à 17 h 06 HNE. Pôle A `RUNNING`, tête encore `8fa81acf`. Pôle B `RUNNING`, tête encore `47b691e0`. Pôle C terminé à 17 h 03 HNE, tête `367c269f`. Pôle D `RUNNING`, aucune branche lue, transcript arrêté à 16 h 49 HNE. Pôle E terminé à 17 h 06 HNE après `36862f44`. Réconciliation terminée au contrôle, tête `08548cf3`. Doublons non lancés. Réconciliation Codex non lancée. Cette branche n’est pas fusionnée. Relecture de cet agent vers 17 h 07 HNE : réconciliation `RUNNING`, tête `6190cc40` ; pôle C `RUNNING`, tête encore `367c269f`.
- Quinzième passage consigné : contrôle du 26 décembre 2026 à 17 h 17 HNE. Pôle A `RUNNING`, tête `089605c0`. Pôle B terminé à 17 h 09 HNE, tête `89a3b9a1`. Pôle C terminé à 17 h 10 HNE, tête `f32f00c8`. Pôle D `RUNNING`, aucune branche lue, transcript repris à 17 h 14 HNE. Pôle E terminé à 17 h 09 HNE après `391a44bc`. Réconciliation terminée à 17 h 15 HNE, tête `6190cc40`. Doublons non lancés. Réconciliation Codex non lancée. Cette branche n’est pas fusionnée. Relecture de cet agent vers 17 h 18 HNE : pôle A `IDLE`, tête `4b50826a` ; pôles B et C `RUNNING`, têtes encore `89a3b9a1` et `f32f00c8`.
- Arrêt consigné à la reprise : la consigne du 31 décembre 2026 indique que les cinq pôles se sont arrêtés en erreur le 26 décembre vers 17 h 19 HNE. Le dernier commit de cette branche est `1040ddee` à 17 h 19 HNE. Aucun passage de contrôle n’a été relu entre 17 h 19 HNE le 26 décembre et la reprise.
- Relecture antérieure de cet agent : `get-automation` pour `6e85dbc8-4385-5e46-a1b2-7f7f606fd1c0` avait répondu « Automation not found (or not accessible to this run's principal) ».
- Pôle A : `bc-3ef4c87e-2ba0-5f51-b856-be4c15cb4f84`, `RUNNING`, `feature/grok-super-lab-a` à `ded0c00` à 15 h 54 HNE, PR nº 22 ouverte. Doublon non lancé.
- Pôle B : `bc-e7b49bc6-fc01-5606-a625-d4b83727c4ab`, `RUNNING` ; `feature/benex-pole-b-produit` absente du distant. Doublon non lancé.
- Pôle C : `bc-8c6ac24d-717d-5be7-ba0c-002979dace58`, `RUNNING` ; `feature/benex-pole-c-infra` absente du distant. Doublon non lancé.
- Pôle D : `bc-9d9f0da0-c49c-5ebc-b389-6bd51f5691a0`, `RUNNING` ; `feature/benex-pole-d-qualite` absente du distant. Doublon non lancé.
- Pôle E : `bc-4bc2c7dd-c725-5d6a-ae19-e3cbdeed37a0`, terminé à 15 h 50 HNE après `212404ea`, PR nº 25 ouverte, non fusionnée. La mission de 15 h 54 HNE est la reprise.
- Sessions hors pôles, `RUNNING` depuis 15 h 52 HNE, sans branche lue : `bc-3b53f31b-960f-5b0a-9615-3328cf33e98d`, `bc-9720076c-04f2-5d23-9b76-f9970e111a9b`, `bc-c16a22a7-60b0-53ec-a910-9e0a2dce2516`.
- Branches observées, non modifiées : `cursor/pole-a-moteurs-science` à `cc5dd6979db66492897195e48b6967f41feb634e` ; `cursor/pole-d-qualite-securite-perf-d2c6` à `64e756e87f1815d4510973617da0638247a07c86`.
- Relecture de cet agent à 15 h 56 HNE : `feature/grok-super-lab-a` alors à `8dfd4228` ; branches B, C et D toujours absentes.

### INC-005 — Estimations internes de valorisation non consolidables en un seul chiffre

- Gravité : bloquant pour tout discours de valorisation unique.
- Fait : 125 000 $ sur `ded0c00` ; 213 750 $ sur `e40afc7` ; « Non estimé » sur `3e142bc` (PR nº 23).
- Action : les garder séparées. Ne pas additionner. Ne pas présenter 500 000 $ comme acquis. Détail : `docs/valuation/consolidation-sources.md`.

### INC-006 — Branches des pôles B, C et D absentes au lancement

- Gravité : suivi, pas un échec de mission.
- Fait : sessions B, C et D `RUNNING` au relevé de 15 h 42 HNE. Relecture `git ls-remote` à 15 h 44 HNE, puis aux contrôles jusqu’à 17 h 17 HNE, puis à la reprise du 31 décembre 2026 à 10 h 05 HNE : `feature/benex-pole-b-produit`, `feature/benex-pole-c-infra` et `feature/benex-pole-d-qualite` toujours non poussées. À 16 h 04 HNE, le pôle C était lu sur `cursor/benex-pole-c-infra-ce58`. À 16 h 13 HNE, le pôle B était lu sur `cursor/benex-pole-b-produit-c4ab`. À 10 h 05 HNE, le pôle B était encore à `89a3b9a1` et le pôle C encore à `f32f00c8`. À 10 h 08 HNE, le pôle C était à `812a1e94`. À 10 h 10 HNE, le pôle B était à `f27e7b6d`, et la PR nº 34 était `dirty`.
- Suite : chaque pôle pousse sa propre branche. Le pôle E ne les crée pas à leur place.

### INC-007 — Arrêt en erreur des cinq pôles le 26 décembre vers 17 h 19 HNE

- Gravité : la coordination s’est interrompue. La reprise est demandée le 31 décembre 2026.
- Fait : dernier commit de cette branche à 17 h 19 HNE. À 10 h 05 HNE, les sessions A, B, C, D et E étaient `RUNNING`. Les têtes A, B et C n’avaient pas encore avancé. À 10 h 08 HNE, le pôle C avait poussé `812a1e94`.
- Suite : chaque pôle reprend sur sa branche. Le pôle E n’écrit pas sur les autres branches et ne relance pas de doublon.

### INC-008 — Notices OFL absentes de la tête de coordination

- Gravité : les cinq fichiers de polices sont dans cette branche ; les textes OFL n’y sont pas.
- Fait : notices présentes, mêmes blobs, sur `codex/ip-fonts-notices-2027` et `feature/claude-runax-candidat-2027`. `/legal/licences` sur `runax.ca` répond 401.
- Suite : le pôle E n’importe pas ces fichiers et ne fusionne pas ces branches. L’intégration reste une décision hors de ce lot.

### INC-009 — PR nº 34 en conflit après la reprise

- Gravité : bloquant pour intégrer la contribution du pôle B tant que le conflit n’est pas résolu par ce pôle.
- Fait : le 31 décembre 2026 à 10 h 10 HNE, PR nº 34 ouverte, tête `f27e7b6d`, `mergeable: false`, `mergeable_state: dirty`. Base API `150133d0`. Relecture à 10 h 41 HNE : B à `6b1808c9`, A à `7a82bd71`. `git merge-tree` signale encore un conflit dans `app/mon-espace/intelligence/page.tsx` et `lib/i18n/textes/intelligence.ts`. Les blobs de ces deux fichiers n’ont pas changé depuis 10 h 33 HNE. Le pôle E ne conclut pas que B a fini d’examiner le conflit.
- Suite : le pôle B traite le conflit sur sa branche. Une proposition est écrite dans `plan-integration.md`. Le pôle E ne l’applique pas et ne fusionne pas.

### INC-010 — Brouillons juridiques sans titulaire établi

- Gravité : bloquant pour présenter un texte juridique comme adopté ou pour nommer un titulaire.
- Fait : le 31 décembre 2026 à 10 h 16 HNE, `docs/juridique/` contient onze fichiers. Tous portent une mention de brouillon ou d’index de brouillons. La dénomination légale et le NEQ restent `[À COMPLÉTER]`. Les pages courtes du site restent des modèles à faire valider.
- Suite : le pôle E n’adopte aucun texte et ne choisit pas de titulaire.

### INC-011 — Deux versions de `docs/a-confirmer.md`

- Gravité : à relire avant toute intégration de C. Ce n’est pas un conflit Git lu entre A et C à 10 h 26 HNE.
- Fait : blob `93c7c822` sur E, A et B ; blob `25fb8b9c` sur C et `feature/challenges-and-recap`. La différence lue porte sur la case du délai Stripe. Le fichier n’est pas un brouillon de `docs/juridique/`.
- Suite : le pôle E ne réécrit pas ce fichier hors de `docs/operations/`. L’intégration reste une décision hors de ce lot.

## Clos dans ce lot

Aucun incident de production n’a été clos. La création de `docs/operations/` traite le manque de mémoire commune ; elle ne clôt pas INC-001 à INC-011. La fusion lue de la PR nº 22 ne clôt pas à elle seule INC-001, parce que cette branche E n’a pas repris la tête de A.
