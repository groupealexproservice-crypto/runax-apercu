# RUNAX — État de déploiement

Relevé : 2 janvier 2027. Ce fichier ne retient que ce qui est vérifiable depuis le dépôt, plus les affirmations datées du registre #46 clairement marquées comme telles.

Aucun déploiement n’est fait par cette mission P0.

## Dépôt

| Élément                               | Fait                                                   | Preuve                                                                  |
| ------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------- |
| `main`                                | `f0ab6e4e47bceef0ec535086a06dfbde30572519`             | git                                                                     |
| `gh-pages`                            | `8b8e227e7917ba36f2532be692d7c9b796210271`             | git                                                                     |
| Candidat                              | `40e88079bf2db1178805debbca239fbb92a28c53`             | git                                                                     |
| Recette Railway préparée dans le code | Dockerfile, portail, PostgreSQL privé                  | `docs/preproduction/railway-recette.md`, `infra/preproduction/railway/` |
| Indexation                            | `NEXT_PUBLIC_INDEXABLE=false`                          | `.env.example`                                                          |
| Paiements                             | fermés                                                 | `compose.yml`                                                           |
| Plan de bascule DNS                   | écrit, marqué non exécuté dans le fichier              | `docs/operations/bascule-runax-ca.md` (état au 27 décembre 2026)        |
| Passation candidat                    | dit encore « Rien n’est en ligne » au 30 décembre 2026 | `docs/passation.md`                                                     |

## Railway et runax.ca

Le dépôt **ne contient pas** l’état live du service Railway, ni une preuve DNS à jour.

| Affirmation                                   | Statut P0                                                                          |
| --------------------------------------------- | ---------------------------------------------------------------------------------- |
| SHA servi en recette                          | **à vérifier** hors dépôt                                                          |
| `40e88079` en attente de confirmation Railway | **à vérifier** hors dépôt ; affirmé dans le registre #46 jusqu’au 1er janvier 2027 |
| `92ecab83` comme version de recette hébergée  | SHA et CI vérifiés dans git/GitHub ; service live **à vérifier**                   |
| Certificat, veille, coût Trial                | **à vérifier** hors dépôt                                                          |
| DNS `runax.ca`                                | **à vérifier** hors dépôt ; ce P0 n’interroge pas Hostinger                        |

Les commentaires #46 des 30 décembre 2026 au 1er janvier 2027 décrivent une recette Railway et une bascule DNS. Ces commentaires ne remplacent pas une relecture fournisseur. Ils mentionnent aussi un changement Railway concernant `40e88079` encore non appliqué au dernier commentaire lu.

Le 2 janvier 2027, un commentaire de contre-vérification sur la [PR #80](https://github.com/groupealexproservice-crypto/runax-apercu/pull/80#issuecomment-8298546978) affirme une relecture Railway : staging, déploiement `8772ab9c-482b-4f6d-8235-bcf30f8dd7e1` SUCCESS, source `92ecab83`, domaine `runax.ca`, `40e88079` encore STAGED, facture 0 $, offre Trial. Cet agent n’a pas relu Railway. Le même commentaire précise que cette lecture n’est pas un contrôle HTTP/DNS. Recette et production réelle restent distinctes.

## CI des SHA de déploiement candidats

Voir `RUNAX_EXECUTIVE_STATUS.md`. `40e88079`, `d6f39b32` et `2388b009` sont 4/4. Ils ne sont pas le même SHA.

## Tâche

| Champ                 | Valeur                                                              |
| --------------------- | ------------------------------------------------------------------- |
| Identifiant           | P9-DEP-01                                                           |
| Priorité              | P0                                                                  |
| Responsable           | Dot pour lecture recette ; propriétaire pour tout GO                |
| Description           | Constater l’état de déploiement sans rien changer                   |
| État                  | Bloqué par une dépendance externe                                   |
| Dépendances           | Accès Railway / DNS en lecture par le titulaire                     |
| Branche               | `feature/claude-runax-candidat-2027`                                |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                          |
| Résultat des tests    | CI 4/4 du candidat ; live **à vérifier**                            |
| Preuve de livraison   | ce fichier                                                          |
| Critère de validation | SHA servi relu chez l’hébergeur, hors de ce P0                      |
| Prochaine action      | Le propriétaire ou Dot relit Railway et DNS ; aucun déploiement ici |
