# REPORTS-E2E-SELECTEURS — diagnostic du premier timeout navigateur

Branche indépendante `codex/reports-e2e-selecteurs`, parent exact `0d827690671c081ac96f229ab8d279278d9d3db0` (PR60). [Échec signalé](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8113442034), [réserve et diagnostic](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8113482866). Aucun changement de PR58/60, produit, garde, requête SQL, compte réel ni candidat.

## Preuve du premier point d'échec

[Job JSON PR58](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52064605862/job/160985214196) sur head 3740a6531a03407569d23c80fbd03f62103ca305 : 406 parcours réussis, 18 exclus et deux rouges (desktop, mobile), deux tentatives chacune, timeout 120 s. La fermeture de contexte échoue secondairement après le timeout. Les deux traces de retry et snapshots accessibles dans [l'artefact CI nº 17959040860](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52064605862/artifacts/17959040860) ont été examinés en lecture, sans republier de données de test.

Les inscriptions A et B et la navigation vers `/mon-espace/sorties/nouvelle` sont terminées avec succès sur chaque trace. La dernière opération bloquée est `call@67 fill` dans les deux traces navigateur, sélecteur exact `internal:label="Date"s` ; il n'existe aucun contrôle de ce nom exact sur les snapshots. Le formulaire est affiché, la date du jour déjà présente dans le véritable champ intitulé « Date de la sortie ». Aucun téléchargement ni appel à la route du rapport n'a encore été atteint. Le snapshot montre aussi le bouton exact « Enregistrer la sortie » (second sélecteur latent erroné, non encore atteint) et le titre « Titre (facultatif) ».

| Contrôle       | Ancien sélecteur            | Libellé exact observé |
| -------------- | --------------------------- | --------------------- |
| Date           | Date                        | Date de la sortie     |
| Titre          | Titre (recherche partielle) | Titre (facultatif)    |
| Enregistrement | Enregistrer                 | Enregistrer la sortie |

Le [job PostgreSQL PR58](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52064605862/job/160985214174) a terminé à 600/600 tests de dépôt/service sur 37 fichiers, dont les 19/19 REPORTS-MVP-02 ; parcours PG 422 réussis, 2 rouges, 2 exclus. Même dernier call@67 exact Date sur les deux traces retry de [l'artefact PG 17958921357](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52064605862/artifacts/17958921357). La cause est donc identique sur les deux stockages et deux appareils.

Cette preuve situe la première cause dans les sélecteurs du test ; elle ne prouve ni succès ni défaut de la route de téléchargement qui n'avait pas encore été exécutée.

## Correction et preuves attendues

Seul `tests/e2e/reports-mvp02-prive.spec.ts` est modifié côté code : noms accessibles exacts constatés, attente explicite de la visibilité et délais locaux bornés (10 s actions, 20 s événement de téléchargement), sans augmenter le timeout global de 120 s. Le téléchargement et le clic restent une opération attendue conjointement ; aucune exception n'est ignorée et les fermetures de contexte demeurent. Aucun skip, mock de téléchargement, inversion d'oracle ni réduction de périmètre. Tous les contrôles de fichier téléchargé, valeur zéro complète, partiel zéro, vide B, route directe, no-store, filename fixe, anti-fuite, FR/EN, compte forgé, origine et anonyme demeurent strictement inchangés. Les suites unité/PG du service, de la projection minimale et de la session restent intactes.

Au diagnostic : PR58 qualité+Docker verts, JSON et PG navigateur rouges sur le même premier sélecteur ; PR60 qualité+Docker verts, PG/navigateur en cours. Régression locale 2 271/2 271 (179 fichiers), TypeScript, ESLint ciblé, Prettier et diff verts, deux tests Playwright découverts. Le binaire Chromium local est absent derrière le wrapper ; exécution navigateur non revendiquée. Les quatre contrôles standards existants sur une nouvelle PR diagnostique au parent figé doivent prouver l'exécution réelle. Si une anomalie ultérieure survient après ces sélecteurs, la diagnostiquer à son point réel (ne pas déclarer E2E réussie avant la totalité des assertions).

Aucun correctif produit ni conclusion de conformité. Le NO-GO production, la réserve de minimisation physique JSON et les prérequis juridiques/produit/sécurité de REPORTS-MVP-03 restent inchangés. Aucune dépense, fusion, activation, production ni modification d'automatisation.
