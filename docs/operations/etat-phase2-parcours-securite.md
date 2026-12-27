# Phase II — Pôles D et B : parcours inter-espaces et protections

Date : 26 décembre 2026.  
Branche : `cursor/phase2-parcours-securite`.  
Base actualisée : `feature/challenges-and-recap` (`f204dcc`, PR nº 40 fusionnée).  
Correctifs conservés : PR nº 27 (`64e756e`) et PR nº 31 (`6c447b2`).  
Consultation en lecture seule : `codex/benex-parcours-espaces` (`653e237`, PR nº 33). Aucune poussée vers `codex/*`, `main` ou `gh-pages`.

## Périmètre

- Priorité 5 : parcours navigateur et lectures serveur entre Athlète, Entraîneur, Laboratoire, Intelligence, Administration et coaching humain à 35 $ CA HT, paiement verrouillé.
- Priorité 6 : isolation des comptes, RBAC, TOTP, refus des faux IPv6 dans `X-Forwarded-For`, non-exposition Strava, absence de secret dans le dépôt.

Les quatre drapeaux `SHOPIFY_CHECKOUT_ENABLED`, `SHOPIFY_PRODUIT_PUBLIE`, `SHOPIFY_PLAN_MENSUEL_VERIFIE` et `STRIPE_PAYMENTS_ENABLED` restent à `false`. Même avec une configuration Shopify complète, `checkoutShopify` répond `{ ouvert: false, url: null, raison: 'activation-interdite' }`. Le brouillon de facture reste `statut: 'non-emise'`, `htCents: 3500`.

## Contrôles exécutés après actualisation sur `f204dcc`

| Commande                                | Résultat                          |
| --------------------------------------- | --------------------------------- |
| `npm run lint`                          | réussi                            |
| `npm run typecheck`                     | réussi                            |
| `npm run format:check`                  | réussi                            |
| `npm test`                              | 157 fichiers, 2039 tests réussis  |
| `npm run verif`                         | réussi (prix 35 $ CA HT conforme) |
| `npm run build`                         | réussi (103 pages)                |
| `npm run test:postgres`                 | 33 fichiers, 556 tests réussis    |
| Playwright JSON, bureau et mobile       | 400 réussis, 18 ignorés           |
| Playwright PostgreSQL, bureau et mobile | 416 réussis, 2 ignorés            |

Les parcours `tests/e2e/parcours-espaces.spec.ts`, `tests/e2e/coaching.spec.ts` et `tests/e2e/coaching-commercial-ferme.spec.ts` ont réussi sur les deux stockages, bureau et mobile.

## Tests Playwright ignorés (20 exécutions)

Chaque ligne est une exécution ignorée : un titre de test × un projet (`chromium` ou `mobile`). Les 18 ignores JSON et les 2 ignores PostgreSQL viennent tous d’un `test.skip` lié au stockage, jamais d’un échec masqué.

| #   | Stockage   | Projet   | Fichier                       | Titre exact                                                                                                                                                         | Condition                                                         | Raison technique                                                                                                                                                                                                               |
| --- | ---------- | -------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | JSON       | chromium | `tests/e2e/langues.spec.ts`   | communauté en anglais : une sortie partagée avec consentement apparaît dans le fil ; sa page se lit, se salue et se commente en anglais, puis son auteur est bloqué | `test.skip(!enPostgres(), …)`                                     | Le second serveur (`RUNAX_LANGUES=fr,en`) ne traite pas la file des courriels. Sans PostgreSQL, l’adresse ne peut pas être confirmée, donc le partage est impossible.                                                          |
| 2   | JSON       | mobile   | `tests/e2e/langues.spec.ts`   | communauté en anglais : une sortie partagée avec consentement apparaît dans le fil ; sa page se lit, se salue et se commente en anglais, puis son auteur est bloqué | `test.skip(!enPostgres(), …)`                                     | Même raison que la ligne 1.                                                                                                                                                                                                    |
| 3   | JSON       | chromium | `tests/e2e/langues.spec.ts`   | Mes plans en anglais : un plan que le générateur ne redonne plus est montré tel quel, en français, et la page le dit                                                | `test.skip(!enPostgres(), …)`                                     | Le scénario modifie le plan enregistré directement dans PostgreSQL. Le stockage JSON n’expose pas cette écriture.                                                                                                              |
| 4   | JSON       | mobile   | `tests/e2e/langues.spec.ts`   | Mes plans en anglais : un plan que le générateur ne redonne plus est montré tel quel, en français, et la page le dit                                                | `test.skip(!enPostgres(), …)`                                     | Même raison que la ligne 3.                                                                                                                                                                                                    |
| 5   | JSON       | chromium | `tests/e2e/langues.spec.ts`   | Mon coaching et espace coach en anglais : proposition, avertissement accepté, programme rédigé, corrigé et publié, fin du suivi et refus                            | `test.skip(!enPostgres(), …)`                                     | L’équipe doit confirmer son adresse. Le second serveur n’envoie pas les courriels ; avec PostgreSQL, la file est commune et le premier serveur l’envoie. Le parcours français `tests/e2e/coaching.spec.ts` s’exécute sur JSON. |
| 6   | JSON       | mobile   | `tests/e2e/langues.spec.ts`   | Mon coaching et espace coach en anglais : proposition, avertissement accepté, programme rédigé, corrigé et publié, fin du suivi et refus                            | `test.skip(!enPostgres(), …)`                                     | Même raison que la ligne 5.                                                                                                                                                                                                    |
| 7   | JSON       | chromium | `tests/e2e/langues.spec.ts`   | Clubs, challenges et événements en anglais : création, refus, modification, départ et suppression sans quitter la langue                                            | `test.skip(!enPostgres(), …)`                                     | Créer un club demande une adresse confirmée ; la file des courriels n’est traitée que par le premier serveur, joignable via la base commune PostgreSQL.                                                                        |
| 8   | JSON       | mobile   | `tests/e2e/langues.spec.ts`   | Clubs, challenges et événements en anglais : création, refus, modification, départ et suppression sans quitter la langue                                            | `test.skip(!enPostgres(), …)`                                     | Même raison que la ligne 7.                                                                                                                                                                                                    |
| 9   | JSON       | chromium | `tests/e2e/langues.spec.ts`   | Modération en anglais : décision écrite en anglais par l’équipe, lue et contestée dans la langue, puis levée                                                        | `test.skip(!enPostgres(), …)`                                     | Partager une sortie et décider exigent une adresse confirmée ; même contrainte de file SMTP que la ligne 7.                                                                                                                    |
| 10  | JSON       | mobile   | `tests/e2e/langues.spec.ts`   | Modération en anglais : décision écrite en anglais par l’équipe, lue et contestée dans la langue, puis levée                                                        | `test.skip(!enPostgres(), …)`                                     | Même raison que la ligne 9.                                                                                                                                                                                                    |
| 11  | JSON       | chromium | `tests/e2e/langues.spec.ts`   | nouvel accord à la politique en anglais, puis sur la page française : le retour est entièrement en anglais                                                          | `test.skip(!enPostgres(), …)`                                     | Le scénario remet `politique_version` à une version antérieure par `UPDATE` PostgreSQL.                                                                                                                                        |
| 12  | JSON       | mobile   | `tests/e2e/langues.spec.ts`   | nouvel accord à la politique en anglais, puis sur la page française : le retour est entièrement en anglais                                                          | `test.skip(!enPostgres(), …)`                                     | Même raison que la ligne 11.                                                                                                                                                                                                   |
| 13  | JSON       | chromium | `tests/e2e/langues.spec.ts`   | mot de passe oublié en anglais : demande, lien reçu, nouveau mot de passe, retour à la connexion anglaise                                                           | `test.skip(!enPostgres(), …)`                                     | Le second serveur ne traite pas la file des courriels ; le lien de réinitialisation n’est envoyé que si le premier serveur voit la même base.                                                                                  |
| 14  | JSON       | mobile   | `tests/e2e/langues.spec.ts`   | mot de passe oublié en anglais : demande, lien reçu, nouveau mot de passe, retour à la connexion anglaise                                                           | `test.skip(!enPostgres(), …)`                                     | Même raison que la ligne 13.                                                                                                                                                                                                   |
| 15  | JSON       | chromium | `tests/e2e/politique.spec.ts` | un compte qui avait accepté une version antérieure de la politique doit accepter la nouvelle, et garde ses droits entre-temps                                       | `test.skip(process.env.RUNAX_STOCKAGE?.trim() !== 'postgres', …)` | Le scénario modifie la version acceptée directement dans la base PostgreSQL.                                                                                                                                                   |
| 16  | JSON       | mobile   | `tests/e2e/politique.spec.ts` | un compte qui avait accepté une version antérieure de la politique doit accepter la nouvelle, et garde ses droits entre-temps                                       | `test.skip(process.env.RUNAX_STOCKAGE?.trim() !== 'postgres', …)` | Même raison que la ligne 15.                                                                                                                                                                                                   |
| 17  | JSON       | chromium | `tests/e2e/recap.spec.ts`     | en anglais, le récap et son image se lisent en anglais                                                                                                              | `test.skip(process.env.RUNAX_STOCKAGE !== 'postgres', …)`         | Avec les fichiers JSON, le serveur bilingue a son propre dossier de données : le récap créé sur le serveur principal n’y apparaît pas.                                                                                         |
| 18  | JSON       | mobile   | `tests/e2e/recap.spec.ts`     | en anglais, le récap et son image se lisent en anglais                                                                                                              | `test.skip(process.env.RUNAX_STOCKAGE !== 'postgres', …)`         | Même raison que la ligne 17.                                                                                                                                                                                                   |
| 19  | PostgreSQL | chromium | `tests/e2e/langues.spec.ts`   | communauté en anglais, membre sans sortie partagée : fil vide, liens vers Mon espace en anglais                                                                     | `test.skip(enPostgres(), …)`                                      | Sur PostgreSQL, la base est commune aux deux serveurs : le fil contient déjà les sorties partagées par les autres parcours, donc l’état « fil vide » n’est plus vrai. Ce cas s’exécute sur JSON.                               |
| 20  | PostgreSQL | mobile   | `tests/e2e/langues.spec.ts`   | communauté en anglais, membre sans sortie partagée : fil vide, liens vers Mon espace en anglais                                                                     | `test.skip(enPostgres(), …)`                                      | Même raison que la ligne 19.                                                                                                                                                                                                   |

## Scénarios critiques non masqués

Aucun des ignores ci-dessus ne porte sur l’isolation multi-comptes, le RBAC, le TOTP, le verrou commercial, les parcours athlète / coach / laboratoire / intelligence / administration, ni la non-exposition Strava.

- Isolation, RBAC, TOTP, laboratoire, intelligence, administration : `tests/e2e/parcours-espaces.spec.ts` (JSON et PostgreSQL, bureau et mobile) et `tests/partages/isolation-rbac.ts`.
- Parcours coach en français : `tests/e2e/coaching.spec.ts` (les deux stockages).
- Verrou commercial : `tests/e2e/coaching-commercial-ferme.spec.ts`, `tests/unit/checkout-shopify.test.ts`, `tests/unit/facturation-coaching.test.ts`.
- Non-exposition Strava : `tests/securite/strava.test.ts` et `tests/partages/isolation-rbac.ts`.
- Faux IPv6 : `tests/securite/entrees.test.ts`.

Aucun `test.skip` n’a été retiré : chaque ignore correspond à une contrainte réelle de stockage ou de file SMTP, et le même besoin est couvert ailleurs lorsque c’est un scénario critique.

## Fichiers

- `tests/e2e/parcours-espaces.spec.ts`
- `tests/partages/isolation-rbac.ts`
- `tests/securite/isolation-rbac.test.ts`
- `tests/securite/secrets.test.ts`
- `tests/postgres/isolation-rbac.test.ts`
- `playwright.config.ts` (comptes équipe de test `admin-espaces-…`)
