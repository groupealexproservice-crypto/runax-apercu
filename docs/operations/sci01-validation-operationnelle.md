# DOT-SCI-VALIDATION — contrôle opérationnel contradictoire

Registre de coordination [#46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8111642921) ; réservations des preuves de stockage et navigateur [8111679979](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8111679979) et [8111695749](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8111695749).

Copie de validation `codex/sci01-validation-operationnelle` uniquement. Candidat gelé `937bbe30a32aa706906d29ee9a587b0e81dba5be` ; SCI-01 `74eca73fc4ee0e391492e434021bc53eca4df17a` et SCI-01B `d6e370876aa0a7f52dabced3a933087ab836491b` (arbre `e5730065af2a7436443585af0da25b07f7488c73`). Le diff des deux commits scientifiques est de 7 chemins distincts (6 puis 2, un fichier commun), +174/-21. La contribution est relue sans modification du code applicatif : garde du RPE dans les quatre compteurs, seuils 7/8 inchangés, sélection des courses par le filtre Intelligence partagé pour les signaux du Lab. Aucun changement de formule, de clinique, de journal ou de workflow sur la copie de validation.

## Contrôle de réalité indépendant

Les suites de ChatGPT/Codex SCI-01 (14 cas) et SCI-01B (13 cas) passent toutes. SCI-01B utilise les moteurs et le service Lab réels, mais simule le dépôt, la projection du journal et l'horloge.

La nouvelle suite partagée `tests/partages/sci01-services-stockes.ts` exerce les services `creerSortie`, `lireIntelligenceDe`, `lireMoteursDe` et les dépôts réels, sans mock, avec comptes fictifs et horloge fournie. Quatre cas : un/deux RPE de 8, injection interne de RPE 11, distance zéro, distance NaN (dans JSON une sérialisation non finie devient null ; dans PostgreSQL le double precision peut conserver NaN). La charge attendue reste de 240 pour les cas corrompus acceptés par stockage, et 480 pour deux 8 valides. Le journal est comparé avant/après lecture pour attester l'absence de réécriture. Sur PostgreSQL, la contrainte `sorties_rpe_check` doit refuser le 11 (code 23514), contrairement au stockage JSON interne. Aucun contournement utilisateur n'est revendiqué : les fixtures appellent intentionnellement le service typé hors du contrat de saisie.

- Sur une copie **locale détachée** exacte de `937bbe30`, le nouveau test réel de journal JSON produit 3 échecs/1 succès : 8+11 donne un faux signal dans Intelligence ; distance 0 ou NaN/null donne un faux signal dans le Lab, contrairement à Intelligence.
- Sur `d6e37087`, les quatre cas réels JSON passent. Avec les 27 tests d'origine, 31/31 ciblés. L'invariant de zéro arrondi est conservé par la suite SCI-01, sans transformer un RPE absent/invalide en zéro.
- Les quatre cas PostgreSQL sont préparés dans la même suite : sans serveur local ils sont correctement sautés. Aucune validation PostgreSQL locale revendiquée.

Le nouveau parcours `tests/e2e/sci01-signaux-rpe.spec.ts` utilise le formulaire d'inscription réel et les écrans Intelligence/Performance Lab. Séquence : une sortie RPE 8, refus formulaire d'une distance zéro/RPE 11, seconde sortie valide RPE 8, présence du signal dans les deux espaces, correction en 7, disparition dans les deux espaces. Deux gabarits Playwright découverts (ordinateur et mobile). Chromium système est absent (wrapper code 127), installation officielle déjà bloquée 403 sur ce même environnement lors d'ENG-01. Pas de preuve d'exécution navigateur locale. Les quatre contrôles standards de la CI publique sur la tête de validation sont la preuve attendue ; une réussite du candidat précédent ne les remplace pas.

## Régression locale et restrictions

- `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` : verts ; 2 219 tests/179 fichiers, aucun échec. Le parcours E2E ajouté après lancement des contrôles a été vérifié séparément par Prettier, ESLint, TypeScript et découverte Playwright.
- `npm run verif` et `npm run build` : verts ; 103 routes ; quatre flags commerciaux false au build, pas d'action de migration d'hébergement. `git diff --check` vert.
- PostgreSQL, Docker et navigateur : absence locale de binaires appropriés, validation CI à effectuer. Aucun secret ni donnée personnelle utilisé.

La base diagnostique existante `codex/eng01-diagnostic-base` a été vérifiée à la référence `937bbe30` et peut être réutilisée sans modification. PR strictement brouillon NE PAS FUSIONNER, aucun merge. Le candidat #45, la branche ChatGPT, ENG-01, branches officielles, données et sauvegardes restent intacts. Aucune dépense, activation, mise en production ou modification d'automatisation. Toute conclusion d'intégration exige décision humaine et contrôle CI exact ; aucun seuil clinique validé par ces tests.
