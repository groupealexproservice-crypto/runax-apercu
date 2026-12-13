# Plan de fusion de la branche de travail dans `main`

_Proposition du 13 décembre 2026. **Aucune fusion n'est faite** : elle demande l'accord écrit de RUNAX. Ce document dit
ce que la fusion changerait, comment la faire et comment revenir en arrière._

## 1. État constaté

Mesures du 13 décembre 2026, sur le commit `1459957` de la branche :

| Élément                                 | Constat                                                                                                                                                                          |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`                                  | `36cf38f` (2 décembre 2026), fusion de la première demande de fusion ; branche par défaut du dépôt, qui est public                                                               |
| Branche `claude/runax-audit-dev-8k40nr` | 68 commits de plus que `main` ; elle contient déjà les deux parents de `36cf38f` (`44c16e6` et `2299cba`) : seul le commit de fusion lui-même manque                             |
| Simulation de la fusion                 | `git merge-tree --write-tree origin/main HEAD` : aucun conflit, et l'arbre obtenu est identique à celui de la branche. La fusion donnerait exactement le contenu testé par la CI |
| Écart avec `main`                       | 602 fichiers, 52 163 lignes ajoutées et 146 617 retirées : l'ancienne application est remplacée par la plateforme Next.js                                                        |
| Archive de l'état actuel                | Étiquette `archive-avant-refonte`, qui désigne `36cf38f`, l'état actuel de `main` ; branche `archive-avant-refonte-application` (`36ebab7`)                                      |
| Intégration continue                    | `.github/workflows/plateforme-ci.yml` tourne sur les demandes de fusion et sur les envois vers `main` et `claude/**`                                                             |

## 2. Ce que la fusion changerait

1. **Contenu de `main`** : la plateforme Next.js et sa documentation remplacent l'ancienne application. Le dépôt étant
   public, rien ne devient lisible qui ne l'est déjà sur la branche.
2. **GitHub Pages** : `main` contient aujourd'hui `.github/workflows/publier-apercu.yml`, qui, à chaque envoi sur `main`,
   reconstruit l'ancien aperçu et **écrase** la branche `gh-pages` (`git push -f`). La branche de travail ne contient
   plus ce fichier : après la fusion, plus aucune publication automatique vers `gh-pages`. Le site actuellement
   publié (dernière publication de `gh-pages` le 12 décembre 2026, « Aperçu de la plateforme RUNAX sous /plateforme »)
   reste en ligne tel quel. Ne pas remettre ce fichier : un envoi sur `main` effacerait cet aperçu.
3. **Déploiement** : aucun fichier du dépôt ne déploie la plateforme. Un hébergeur relié au dépôt (Hostinger, Vercel,
   Netlify ou autre) pourrait toutefois déployer `main` automatiquement : la fusion vaudrait alors mise en production.
   Ce réglage n'est pas visible depuis le dépôt ; il est à vérifier chez chaque hébergeur avant la fusion.
4. **Autres branches** (`plateforme-v1`, `plateforme-internationale`, `cursor/…`, etc.) : non touchées.

## 3. Méthode proposée : commit de fusion

- **Retenue** : une demande de fusion de `claude/runax-audit-dev-8k40nr` vers `main`, fusionnée avec « Create a merge
  commit ». Tous les commits de la branche entrent dans l'historique de `main` sans être réécrits.
- **Écartée : la fusion écrasée (« squash »)**. Les rapports, `docs/passation.md` et `docs/decisions.md` citent les
  commits par leur empreinte (`69b7f1d`, `f788e7f`…) ; un seul commit écrasé les rendrait introuvables depuis `main`,
  et l'historique de la CI par étape serait perdu.
- **Écartée : le rebasage**. Il réécrirait les 68 commits et changerait toutes leurs empreintes.

## 4. Étapes, une fois l'accord écrit donné

1. **Vérifier les hébergeurs** : aucun ne déploie `main` automatiquement, ou ce déploiement est coupé pendant la
   fusion (section 2, point 3).
2. **Décider du sort de GitHub Pages** : garder l'aperçu publié tel quel, ou le retirer (désactiver Pages dans les
   réglages du dépôt). Ce choix est indépendant de la fusion mais doit être fait en connaissance de cause.
3. **Contrôler que rien n'a bougé** : `main` est toujours `36cf38f` (sinon refaire la simulation de la section 1) et
   la CI du dernier commit de la branche est verte.
4. **Ouvrir la demande de fusion**, sans la fusionner ; la CI tourne sur la demande. Pour la relecture, lire d'abord
   `docs/passation.md`, `docs/mise-en-ligne.md` et `docs/decisions.md`, puis l'onglet des fichiers modifiés par
   dossier.
5. **Fusionner** avec « Create a merge commit », puis vérifier que la CI tourne et passe sur `main`.
6. **Mettre à jour** `docs/passation.md` (section « État du dépôt » : `main` contient la plateforme) par un nouveau
   commit. Garder la branche de travail jusqu'à ce que `main` soit vérifiée.

## 5. Revenir en arrière

- **Recommandé** : `git revert -m 1 <commit de fusion>` sur `main`, envoyé par une demande de fusion. Un nouveau commit
  remet le contenu d'avant ; l'historique n'est pas réécrit et la plateforme reste sur la branche de travail.
- **Dernier recours, avec accord écrit** : remettre `main` sur l'étiquette `archive-avant-refonte` (`36cf38f`), ce qui
  demande un envoi forcé sur `main` et réécrit son historique public.

## 6. Ce que la fusion ne fait pas

Elle ne met rien en production, ne touche ni au DNS, ni au domaine `runax.ca`, ni à la boutique Shopify, et n'active
aucun service. La mise en ligne suit sa propre liste (`docs/mise-en-ligne.md`).
