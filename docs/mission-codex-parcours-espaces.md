# Mission 02 — Parcours et intégration entre espaces (Codex)

Base vérifiée : `feature/grok-super-lab-a`, `8dfd4228618b55f03e8f6a59e4a50d4bf1746c89` (PR 22). Registre lu sur `feature/benex-pole-e-operations` (`0abfe78`, PR 25) : fichiers tests coordonnés avec la direction. PR 22, 25–30 examinées du point de vue des chemins de tests. Aucune correction applicative, aucune modification d'une branche Grok, du checkout ou du déploiement.

## Parcours

- `tests/e2e/intelligence-espaces.spec.ts` : visite protégée sans session et retour après authentification ; mauvais mot de passe ; navigation depuis Mon espace ; données insuffisantes lisibles ; vraie séance privée saisie dans le journal puis lecture du hub, de l'athlète numérique et du coach déterministe ; erreur de question vide ; mémoire persistante et effacement ; deuxième membre isolé ; refus 404 et **titre de page et lien de retour visibles** pour l'accès à une sortie privée, au coach et à l'administration. Aucune simulation réseau ni donnée réelle.
- `tests/e2e/coaching.spec.ts` : le compte équipe déjà confirmé ouvre Pilotage, rejoint Coachs et affectations et accorde le rôle. Le coach rejoint son espace depuis son tableau de bord. Toutes les assertions préexistantes restent en place. L'ensemble couvre l'affectation, l'acceptation, la publication du programme, la confidentialité entre comptes et les permissions retirées.

## Validation réellement observée le 26 décembre 2026

Sur un clone isolé de la base demandée :

- `npm ci --cache <cache-local> --no-audit --no-fund` : 417 paquets installés, code retour 0. Le cache par défaut n'était pas accessible lors du premier essai.
- `prettier --write tests/e2e/intelligence-espaces.spec.ts tests/e2e/coaching.spec.ts` : les deux fichiers ont été formatés ; aucun test d'exécution associé.
- `npm run build` (JSON local, variables DB retirées, Stripe désactivé) : Next.js a compilé avec succès en 27,5 secondes ; phase TypeScript encore en cours à la perte du serveur. **Build complet non confirmé.**
- `playwright test --config=playwright.local.config.ts --list tests/e2e/intelligence-espaces.spec.ts tests/e2e/coaching.spec.ts` : six cas découverts (3 bureau + 3 mobile), code retour 0. La configuration locale temporaire ne modifiait que le chemin de Chromium ; elle n'est pas livrée.
- `playwright install chromium` : téléchargement CDN refusé HTTP 403 (« Site Unavailable ») ; le binaire système associé au wrapper /usr/bin/chromium manquait également.
- `npm run e2e` : **aucun parcours réussi n'est attesté** : l'exécuteur a perdu sa connexion avant le lancement des navigateurs.

Le rattachement suivant a présenté un workspace vide en lecture seule ; les changements ont été reconstruits sur **la branche neuve** via le connecteur GitHub. Les résultats listés concernent le clone avant reconstruction ; ils ne sont pas des résultats de CI pour le nouveau commit. Il reste à exercer les six cas reconstruits, puis la suite complète. Une simple découverte Playwright n'est pas un succès de navigateur.

## Intégration avec Grok

1. Rejouer sur la tête exacte de cette PR : `npm ci`, `npx playwright install --with-deps chromium`, `npm run build`, `npm run e2e -- tests/e2e/intelligence-espaces.spec.ts tests/e2e/coaching.spec.ts`, puis `npm run e2e` et contrôles du workflow.
2. Le workflow existant exerce JSON et PostgreSQL local fictif sur bureau et mobile. Aucune base réelle.
3. Le refus d'administration exige le statut 404 et le rendu complet ; le pôle A a la propriété du correctif. Si ce cas est rouge, préserver l'assertion et corriger côté A avant de réunir les branches.
4. La mission 1 est indépendante : maintenir les preuves de données absentes et remplacer les valeurs artificielles par une absence explicite. Si ses textes d'interface sont précisés, mettre les sélecteurs à jour uniquement conformément au nouveau contrat validé, sans relâcher le sens du test. Le hub à zéro est un comptage avéré d'absence de sorties dans un compte neuf, pas un score ni une mesure physiologique inventée.
5. Les six cas ne prouvent pas une certification de sécurité complète ; les accès directs, l'isolement des données et les permissions restent obligatoires dans la CI complète. Aucun feu vert de fusion, aucune publication, aucun paiement.

## Résultats GitHub CI nº 227 — 27f6b0de

Exécution réelle du workflow sur les deux stockages, avec navigateur Chromium et assertions. Le job qualité a réussi ; ces résultats ne sont pas une validation intégrale.

- [Run GitHub Actions nº 227](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52009413511), JSON : 390 réussis, 5 en échec, 1 instable après reprise, 18 ignorés.
- PostgreSQL : 406 réussis, 5 en échec, 1 instable après reprise, 2 ignorés.
- Les mêmes défauts des sélecteurs ressortent dans les deux stockages : deux liens « Espace coach » (bouton du tableau de bord et menu) et deux alertes (message de formulaire et annonceur Next).
- Le test de connexion mobile est resté sur la page de connexion après la tentative correcte ; bureau a réussi à la reprise. Le test attendait une alerte quelconque, y compris l'annonceur de navigation, avant de remplir à nouveau le formulaire. L'adresse IP n'était pas isolée comme dans les autres fixtures. Ce sont des défauts du test constatés dans son code ; les logs ne permettent pas d'attribuer avec certitude la cause de la connexion à l'un d'eux.
- Correction : cibler le bouton exact du tableau de bord, le message du formulaire d'intelligence, le message exact « Courriel ou mot de passe incorrect. » du formulaire de connexion, attendre le bouton activé, réserver des adresses réseau fictives par projet et reprise, et joindre le message du formulaire si la connexion correcte échoue encore. Les assertions d'accès, de résultat et d'isolation restent inchangées.
- [Rapport JSON](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52009413511/artifacts/17935514541) et [rapport PostgreSQL](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52009413511/artifacts/17937381863) incluent traces et contexte d'échec ; conservation annoncée jusqu'au 9 janvier 2027. Les logs des deux jobs ont été lus. Le contenu des archives n'a pas été ouvert dans cette session : leur taille dépasse 32 Mio pour la matérialisation disponible.
- Les résultats du commit corrigé sont à vérifier dans sa propre CI. Aucun test supprimé, aucun réglage de paiement, aucun changement applicatif.

## Résultats GitHub CI nº 281 — 18c3a3b7

[Run GitHub Actions nº 281](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/52014240803) : qualité réussie ; JSON 398 réussis / 2 échecs / 18 ignorés ; PostgreSQL 414 réussis / 2 échecs / 2 ignorés. Aucun cas instable signalé. Les logs complets des jobs 160823467169 et 160823467199 ont été consultés ; les deux scénarios de connexion et les deux parcours d'affectation sont désormais réussis dans chacun des stockages.

Les deux échecs restants, bureau et mobile, dans les deux stockages, surviennent à la même assertion : le texte réellement rendu est « 1 séances autorisées, 5,5 km connus », avec espace insécable après le nombre. Les valeurs attendues 1 et 5,5 sont bien présentes. Correction limitée aux expressions régulières du test : espaces ordinaires/insécables acceptés, compte entier exact (11 ne satisfait pas 1), distance 5,5 km et libellé inchangés. Les assertions du hub et de la réponse du coach suivent le même contrat de typographie, vérifié dans les textes d'interface et leur traitement. Les étapes ultérieures du scénario ne sont pas considérées exécutées avec succès tant que la nouvelle CI n'est pas terminée. Aucun changement de produit, de configuration ou de paiement ; pas de fusion.
