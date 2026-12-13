# Passation de la plateforme

_Mise à jour : 13 décembre 2026, 04 h 40 UTC, après la clôture d'A2 (A2.6). Ce document se suffit à lui-même : il permet
de reprendre le travail sans l'historique des conversations. Il est mis à jour à la fin de chaque étape._

Le nom de travail est RUNAX. La plateforme sera internationale : le nom et le domaine définitifs seront choisis à la
mise en ligne (voir la section 8, tâche suivante).

## 1. État du dépôt

| Élément                           | Valeur                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------- |
| Dépôt                             | `groupealexproservice-crypto/runax-apercu` (public : tout ce qui est poussé est lisible par tous) |
| Branche de travail                | `claude/runax-audit-dev-8k40nr`, la seule branche modifiée                                        |
| `main`                            | Non modifiée ; aucune demande de fusion ouverte                                                   |
| Dernier commit                    | `git log -1` ; avant ce document : `35a6680` (A2.5)                                               |
| Intégration continue              | `.github/workflows/plateforme-ci.yml`, jobs `qualite`, `parcours` et `postgres`, à chaque envoi   |
| Archive de l'ancienne application | Branche `archive-avant-refonte-application` (`36ebab7`), étiquette `archive-avant-refonte`        |

**Rien n'est en production.** Aucune base hébergée, aucun compte créé chez un fournisseur, aucun paiement, aucun
courriel réel envoyé, aucune donnée réelle migrée. Le domaine `runax.ca`, le DNS et la boutique Shopify actuelle n'ont
pas été touchés.

## 2. Cadre de travail

**Autorisé (13 décembre 2026)** : construire la plateforme en autonomie, sur la branche de travail seulement, dans cet
ordre : terminer A2, puis A1 (2e partie), A3 et A5 ; intégrer la conformité (RGPD, qui couvre aussi la Loi 25) ; préparer
les brouillons juridiques en français et en anglais ; puis tout ce qui reste pour être prêt à la mise en ligne. Le nom
et le domaine vont dans la configuration, jamais en dur.

**Interdit sans accord écrit** : modifier le DNS, créer des comptes, payer ou souscrire, migrer des données réelles,
mettre en production, fusionner dans `main` (un plan de fusion doit d'abord être proposé).

**Règles permanentes** (extrait ; la liste complète est dans `README.md` et `docs/a-confirmer.md`) :

- aucun secret, mot de passe, jeton ou clé dans le code : variables d'environnement côté serveur seulement ;
- prix inchangés : abonnement affiché à 35 $ CA HT par mois ; coaching à 109 et 199 $ CA par mois ; formations à
  129 $ CA au plus ;
- aucun faux membre, aucune fausse photo, aucun faux témoignage ; aucun titre ni performance inventés ; le coach est
  présenté comme « athlète et coach », jamais comme « fondateur » ;
- santé : information ou auto-déclaration, jamais un diagnostic ; allures cibles confirmées seulement après validation
  du coach ;
- rien n'est publié sans consentement ; la position en direct n'est partagée qu'après autorisation explicite ;
- données Strava : jamais affichées à d'autres personnes, jamais utilisées par l'IA ;
- comptes et contenus de test identifiables (`test-…`, domaines `.test` et `@example.test`) ;
- ne présenter comme mesuré que ce qui l'a été ; un GPS simulé ne vaut pas un test sur téléphone.

**Rapports** : après chaque étape, un court rapport (commit, tests, temps passé). Les choix techniques sont consignés
dans `docs/decisions.md`.

## 3. Architecture

- **Application** : Next.js 16 (App Router), React 19, TypeScript 6 strict, Node 22. Toutes les pages sont rendues à
  la requête (nonce CSP). Détails : `docs/architecture.md`.
- **Stockage** : une interface de dépôts (`lib/serveur/depots/`), deux adaptateurs : fichier JSON (par défaut,
  `RUNAX_DATA_DIR`) et PostgreSQL (`RUNAX_STOCKAGE=postgres`, `RUNAX_DATABASE_URL`). Schéma dans `db/migrations/`,
  appliqué par `npm run db:migrer`. Le serveur refuse de démarrer si la base ne répond pas ou n'est pas à jour.
- **Migration des données** : `npm run donnees:migrer` (`docs/migration-donnees.md`), données fictives seulement.
- **Courriels** : couche d'envoi testable (`lib/serveur/courriel/` : console, mémoire, SMTP). En production, seul
  Amazon SES région Canada (Centre) est permis, depuis un sous-domaine d'envoi dédié. Aucune fonction ne l'utilise
  encore (A1, 2e partie).
- **Sécurité** : CSP stricte avec nonce, en-têtes de sécurité, mots de passe scrypt, sessions dont seule l'empreinte
  est gardée, limitation des tentatives en mémoire, contrôle des droits dans chaque action serveur.
- **Tests** : Vitest (unitaires et PostgreSQL), Playwright avec axe-core (bureau et mobile émulé, WCAG 2.2 AA).

## 4. Travail fait et à faire (lot A et suite)

| Étape                                        | État                                                        | Commits                                                     |
| -------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------- |
| A4 · Parcours navigateur dans la CI          | Fait                                                        | `3281a7c` (essai d'échec `fbc7d54`, annulé par `8a8c841`)   |
| A1 (1re partie) · Couche d'envoi testable    | Fait                                                        | `4e60638`                                                   |
| A2 · PostgreSQL local et en CI               | Fait (A2.1 à A2.6)                                          | `a0122f3`, `aec0cfe`, `b41c678`, `8b75484`, `35a6680`, A2.6 |
| Nom et domaine configurables                 | À faire (suivante)                                          |                                                             |
| A1 (2e partie) · Mot de passe, adresse, file | À faire                                                     |                                                             |
| A3 · Sauvegarde chiffrée et restauration     | À faire                                                     |                                                             |
| A5 · Application installable (PWA)           | À faire                                                     |                                                             |
| Conformité dans le code                      | À faire (une partie existe déjà, voir `docs/conformite.md`) |                                                             |
| Brouillons juridiques FR et EN               | À faire                                                     |                                                             |
| Préparation à la mise en ligne               | À faire, avec la liste de contrôle ordonnée                 |                                                             |
| Plan de fusion dans `main`                   | À proposer (aucune fusion sans accord écrit)                |                                                             |

Ce qui existait avant le lot A (contenus, outils, comptes, journal, communauté, modération, plans, rôle coach) est
décrit dans `README.md` et `docs/feuille-de-route.md`.

## 5. Tests et résultats (dernière mesure : 13 décembre 2026, sur `35a6680`)

| Suite                                                  | Résultat                                                  |
| ------------------------------------------------------ | --------------------------------------------------------- |
| Lint, typage, formatage, vérification de marque        | Conformes                                                 |
| Tests unitaires (`npm test`)                           | 310 réussis, 22 fichiers                                  |
| Tests PostgreSQL (`npm run test:postgres`)             | 77 réussis, 9 fichiers (PostgreSQL 16 local)              |
| Contrôle de démarrage (`npm run verif:demarrage`)      | 13 cas sur 13 conformes, base migrée comprise             |
| Parcours navigateur (`npm run e2e`)                    | 92 réussis sur le fichier JSON, 92 réussis sur PostgreSQL |
| Répétition de migration (`npm run donnees:repetition`) | 2 répétitions, 5 empreintes identiques chacune            |

CI de `35a6680` : exécution 49066998916, verte (qualite, parcours, postgres), avec la même empreinte de migration
qu'en local. La CI de chaque commit poussé est visible dans l'onglet Actions du dépôt.

## 6. Décisions

**Prises** (dossier du lot A, validées le 12 décembre 2026) : D3, envoi des courriels par Amazon SES, région Canada
(Centre) ; D4, PostgreSQL géré hébergé à Montréal, fournisseur choisi après l'EFVP ; D16, envoi depuis un sous-domaine
dédié, jamais depuis le domaine principal.

**En attente (à trancher par RUNAX)** :

- nom et domaine définitifs (la configuration les attend) ;
- prix : le forfait affiché à 35 $ CA remplace-t-il les offres de coaching à 109 et 199 $ CA, ou s'y ajoute-t-il ?
  Aucun prix n'a été modifié ;
- fournisseur PostgreSQL, après l'EFVP ; hébergeur de l'application ;
- responsable de la protection des renseignements personnels (nom et courriel), adresse de contact publique ;
- relecture juridique des politiques ; relecture des contenus de santé par un physiothérapeute ; validation du
  palmarès par le coach ;
- paiements (Stripe, mode test d'abord), fournisseur de vidéo, connecteurs de montres, application mobile.

## 7. Risques

- **Limitation des tentatives en mémoire** : elle repart de zéro au redémarrage et n'est pas partagée entre instances.
- **Stockage fichier** : un seul processus et un dossier persistant ; pas d'hébergement sans état tant que PostgreSQL
  n'est pas hébergé.
- **Changement de nom ou de domaine** : les variables `NEXT_PUBLIC_*` sont figées au build ; un changement demande un
  nouveau build. Le sous-domaine d'envoi et ses enregistrements DNS (SPF, DKIM, DMARC) dépendent du domaine final.
- **Aucun test sur téléphone réel** (GPS, installation de l'application, écran verrouillé).
- **Brouillons juridiques non relus** : ils ne valent pas avis juridique.
- **Conflit de prix non tranché** (35 $ CA contre 109 et 199 $ CA).
- **Dossier du lot A** : la ligne de risque d'A4 « quota de minutes GitHub Actions à surveiller » est inexacte : le
  dépôt est public, les exécuteurs standard y sont gratuits.

## 8. Tâche suivante exacte

**Rendre le nom et le domaine de la plateforme configurables** (tâche #82), avant A1 (2e partie), parce que les
gabarits de courriel en dépendent :

1. un module de configuration de marque, lu dans l'environnement, avec « RUNAX » comme valeur par défaut tant que rien
   n'est choisi ;
2. l'adresse publique vient déjà de `NEXT_PUBLIC_SITE_URL` (`lib/config.ts`) ; le sous-domaine d'envoi des courriels,
   aujourd'hui fixé à `courriel.runax.ca`, devient une variable, avec la règle D16 vérifiée de façon générique
   (sous-domaine du domaine public, jamais le domaine principal) ;
3. les textes de l'interface et des contenus prennent le nom dans la configuration ; les scripts de vérification
   (`scripts/verif-marque.mjs`, `scripts/verifier-demarrage.mjs`) suivent ;
4. tests, documentation, commit, CI, rapport.

## 9. Reprendre le travail

```bash
npm ci
npm run qualite                          # lint, typage, tests unitaires, marque, build
# PostgreSQL local (16) : démarrer le serveur, puis
RUNAX_TEST_DATABASE_URL='postgresql://…/runax_test' RUNAX_EXIGER_POSTGRES=1 npm run test:postgres
RUNAX_VERIF_DATABASE_URL='postgresql://…/runax_e2e' npm run verif:demarrage   # base migrée requise
npm run e2e                              # parcours sur le fichier JSON
RUNAX_STOCKAGE=postgres RUNAX_DATABASE_URL='postgresql://…/runax_e2e' npm run e2e
RUNAX_REPETITION_DATABASE_URL='postgresql://…/postgres' npm run donnees:repetition
```

Les bases de test locales doivent avoir un nom qui finit par `_test` ou `_e2e` : elles sont vidées à chaque série.
