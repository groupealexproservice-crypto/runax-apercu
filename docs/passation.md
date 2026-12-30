# Passation de la plateforme

_Mise à jour : 30 décembre 2026. Cette première partie dit où en est RUNAX et comment reprendre. La suite, écrite le
24 décembre, reste pour l'historique : là où les deux se contredisent, c'est cette partie qui vaut._

## État au 30 décembre 2026

Le nom public est **RUNAX** et le domaine officiel, `https://runax.ca` (`docs/operations/marque-runax-01.md`). **Rien n'est en
ligne** : le domaine montre encore l'ancienne boutique. Rien n'est fusionné dans `main`.

| Élément            | Valeur                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Candidat rapproché | Branche `feature/claude-runax-candidat-2027`, partie de `56edd47b`, qui réunit `1781248d` et `0baa89d7`. Référence stable en CI : `764545d7` (4/4)                                                                                                                                                                                                                                                                      |
| Ce qu'il réunit    | Identité RUNAX, accueil public, cinq espaces et palette, objectifs, saison, stages, quiz, passeport, récupération dans le temps, zones, stratégies de course, parcours GPX et répétitions, rapports du laboratoire, vue d'ensemble du coach, moteurs expliqués, journal des révocations, organisations (espace fermé), fiches de mise en ligne et de retour ; les lots de ChatGPT (`1651440a`) et de Codex (`c6e3e863`) |
| Schéma             | Migrations jusqu'à la 0042 ; la 0035 est un numéro vide. La suivante : 0043                                                                                                                                                                                                                                                                                                                                             |
| Contrôles          | CI `plateforme-ci` : qualité, parcours JSON, PostgreSQL. Un résultat vaut pour un seul SHA et ne s'hérite pas. La tâche PostgreSQL dépasse ses 25 minutes sur une machine lente : le partage en deux est prêt, l'accord du fondateur est attendu (`docs/operations/ci-partage-parcours-postgres.md`)                                                                                                                    |
| Registre           | Demande n° 46 : agents, réservations, livraisons                                                                                                                                                                                                                                                                                                                                                                        |
| À ne pas toucher   | `main` (`f0ab6e4`), `gh-pages` (`8b8e227`), `937bbe30`, demandes n° 45 et n° 73, en brouillon                                                                                                                                                                                                                                                                                                                           |

**Où lire quoi** : les douze domaines et les huit moteurs dans `docs/feature-inventory.md` ; leurs critères comptés dans
`docs/maturite.md` ; les choix dans `docs/decisions.md` ; l'architecture des cinq espaces dans
`docs/ux-runax/architecture-sur-mesure-2027.md`.

### Ce qui empêche la mise en ligne

1. **SEC-P0-A** : chaque lecture du serveur, chaque page et chaque route sont classées, et jouées par treize personnes fictives,
   sur les deux stockages ; nombres, courriels, images et accès retiré pendant une lecture compris. Une adresse neuve et non
   classée fait échouer les tests. **Reste** : ce qu'un formulaire répond, une relecture par une autre personne, et le passage
   complet rejoué sur le candidat final (`docs/securite/acces-autrui.md`). NO-GO jusque-là.
2. **SEC-P0-B** : une copie restaurée reste fermée. Le journal qui prouverait les accords retirés depuis est construit et testé,
   pas activé. Sa dernière ancre a 26 heures au plus, sinon le serveur ne démarre pas ; `etat --alerter`, à planifier toutes les 15 minutes,
   prévient l'équipe avant. Il lui faut un support hors de l'hébergeur, deux gardiens de clé et une durée de garde validée
   (`docs/operations/sec-p0b-journal-revocations.md`, `docs/operations/sec-p0b-support-et-conservation.md`). NO-GO.
3. **Aucun hébergement ouvert** pour Next.js et PostgreSQL. Coûts et choix : `docs/cout-hebergement.md`. C'est une dépense, donc
   une décision. Une préproduction privée, avec des comptes fictifs, est prête à installer sur un serveur Docker existant, après
   un accord écrit (`docs/preproduction/serveur-existant.md`).
4. **Courriels** : en production, le serveur exige Amazon SES au Canada, depuis un sous-domaine d'envoi. Aucun compte n'est ouvert.
   Il exige aussi `CONTACT_EMAIL`, `PRIVACY_OFFICER_NAME` et `PRIVACY_OFFICER_EMAIL` : sans eux, il refuse de démarrer.
5. **Relectures** : juriste, personne qualifiée en santé, personne qualifiée en sciences du sport. Aucune n'est faite.
6. **Décision écrite** du dirigeant, sur le SHA exact à servir.

Ce que le fondateur doit décider, en quatre pages : `docs/operations/dossier-go-runax-2027.md`. La bascule, geste par geste :
`docs/operations/bascule-runax-ca.md`. Les retours, un par élément :
`docs/operations/retour-{application,dns,boutique,base}.md`. La répétition locale : `scripts/repeter-mise-en-ligne.mjs`.

### Reprendre

1. `git fetch`, puis lire les dernières réservations dans la demande n° 46.
2. Partir du candidat rapproché, sur une branche à soi. Ne jamais pousser sur `main`.
3. Les commandes sont à la section 9. Une série complète passe par la CI : la pousser suffit.
4. Une nouvelle table demande une ligne dans `EFFET_REPRISE` (`lib/serveur/sauvegarde/fermeture.ts`), l'export du compte, et les
   listes de tables des tests. La migration 0031 a allongé deux contraintes de `evenements_audit` : les garder.
5. Une base locale migrée le 28 décembre ou avant est à refaire : les migrations 0033, 0034 et 0035 y ont un autre contenu, et la
   commande refuse la base. Une fois une vraie base ouverte, un fichier appliqué ne change plus jamais.

---

# État du 24 décembre 2026 (historique)

_Mise à jour : 24 décembre 2026, après les étapes #140, #141, #137, #138, #133 et #136. Ce document se suffit à lui-même :
il permet de reprendre le travail sans l'historique des conversations. Il est mis à jour à la fin de chaque étape._

> **Avant de reprendre** : les six étapes du plan de reprise du 23 décembre sont faites et poussées. Un début de #140
> resté sur une autre machine (`0019_protection_donnees.sql`) ne doit pas être commité : cette migration est écrite,
> poussée et testée, et la suivante sera la 0021. Une seule session à la fois travaille sur cette branche ; commencer par
> `git fetch`. Contrôle du 27 décembre contre ce plan : l'accès du coach aux alertes de santé et après la fin d'un
> suivi est resserré, et cinq défauts de calcul ou de lecture de fichiers sont corrigés, repris des branches `codex/…`
> avec leurs tests (`docs/decisions.md`, deux dernières sections).
>
> **Réconciliation avec le candidat intégré** (`937bbe3`, schéma 0028) : essayée sur une copie locale seulement.
> Conflits, preuves, défauts trouvés, état des huit espaces et ordre proposé : `docs/plan-de-reconciliation.md`.
>
> **Module Challenges et récapitulatif** (demandé le 24 décembre) : il se construit à part, sur la branche
> `feature/challenges-and-recap`, partie de celle-ci. Les migrations à partir de la 0021 lui sont réservées tant que cette
> branche n'est pas réunie : ne pas en écrire une autre ici. Ses étapes 0 à 6 sont faites (25 décembre) : bilan dans
> `docs/livraison-challenges.md`, sur cette branche.

Le nom public est **BENEX ATHLETIC** (décision du 22 décembre 2026, qui remplace celle du 13 décembre). Les variables
gardent le préfixe `RUNAX_`, et le dépôt son adresse. Le domaine reste à choisir ; il se règle par
`NEXT_PUBLIC_SITE_URL`, sans modifier le code (`docs/deploiement.md`, section « Domaine »).

**Les deux versions de la plateforme sont réunies sur cette branche** : la nôtre, et celle de `main` avec les demandes
n° 13 à 19. Rien n'est fusionné dans `main`. Ce qui vient de chacune, ce qui n'a pas été repris et ce qui reste à
faire : `docs/plan-de-fusion.md`. Les sections 4 et 5 ci-dessous décrivent les étapes d'avant la réunion.

## 1. État du dépôt

| Élément                           | Valeur                                                                                                                                                     |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dépôt                             | `groupealexproservice-crypto/runax-apercu` (public : tout ce qui est poussé est lisible par tous)                                                          |
| Branche de travail                | `claude/runax-audit-dev-8k40nr`, la seule branche modifiée                                                                                                 |
| `main`                            | `f0ab6e4` (19 décembre) et six demandes de fusion ouvertes : leur travail est repris dans cette branche, qui ne les modifie pas (`docs/plan-de-fusion.md`) |
| Dernier commit                    | `git log -1` (les commits de chaque étape sont listés à la section 4)                                                                                      |
| Intégration continue              | `.github/workflows/plateforme-ci.yml`, jobs `qualite`, `parcours` et `postgres`, à chaque envoi                                                            |
| Archive de l'ancienne application | Branche `archive-avant-refonte-application` (`36ebab7`), étiquette `archive-avant-refonte`                                                                 |

**Rien de cette branche n'est en production.** Aucune base hébergée, aucun compte créé chez un fournisseur, aucun
paiement, aucun courriel réel envoyé, aucune donnée réelle migrée. Le domaine `runax.ca`, le DNS et la boutique Shopify
actuelle n'ont pas été touchés. La demande n° 19 prévoit un aperçu hébergé de l'autre version (`cursor-app.json`) : s'il
existe, il n'a pas été vérifié d'ici.

## 2. Cadre de travail

**Autorisé (13 décembre 2026)** : construire la plateforme en autonomie, sur la branche de travail seulement, dans cet
ordre : terminer A2, puis A1 (2e partie), A3 et A5 ; intégrer la conformité (RGPD, qui couvre aussi la Loi 25) ; préparer
les brouillons juridiques en français et en anglais ; puis tout ce qui reste pour être prêt à la mise en ligne. Le
domaine est réglable, dans la configuration, jamais en dur. Travail en continu, avec un court rapport après chaque étape
et la liste de contrôle de mise en ligne à la fin.

**Interdit sans accord écrit** : modifier le DNS, créer des comptes, payer ou souscrire, migrer des données réelles,
mettre en production, fusionner dans `main` (un plan de fusion doit d'abord être proposé).

**Règles permanentes** (extrait ; la liste complète est dans `README.md` et `docs/a-confirmer.md`) :

- aucun secret, mot de passe, jeton ou clé dans le code : variables d'environnement côté serveur seulement ;
- prix : coaching à 35 $ CA HT par mois, à la place de 109 et 199 $ (décision du 22 décembre 2026) ; formations à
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
- **Courriels** : couche d'envoi testable (`lib/serveur/courriel/` : console, mémoire, SMTP) ; file d'envoi en base
  (`courriels`), traitée par une tâche planifiée du processus (`lib/serveur/taches.ts`, `RUNAX_TACHES_INTERVALLE_S`) ;
  gabarits en français et en anglais. En production, seul Amazon SES région Canada (Centre) est permis, depuis un
  sous-domaine d'envoi dédié. Aucun envoi réel tant que D3-b et D16-b ne sont pas autorisés par écrit.
- **Comptes autonomes** : mot de passe oublié (même réponse et même délai pour toute adresse), changement du mot de
  passe, confirmation de l'adresse exigée pour partager et commenter, changement de l'adresse confirmé à la nouvelle
  adresse, avec un lien « Ce n'était pas moi » envoyé à l'ancienne. Liens à usage unique dont seule l'empreinte est
  gardée, jeton dans le fragment de l'adresse (`docs/architecture.md`, section « Comptes autonomes »).
- **Sauvegardes** : commandes `npm run sauvegarde:*` (`lib/serveur/sauvegarde/`) : copie chiffrée AES-256-GCM avec
  manifeste et empreintes, rotation (30 jours, 7 au moins), contrôle horaire avec alerte, restauration vérifiée dans une
  base vierge, sauvegarde obligatoire avant une migration en production. Rien n'est planifié chez un hébergeur
  (`docs/sauvegardes.md`).
- **Application installable** : manifeste, icônes provisoires (initiales du nom), service worker (`public/sw.js`)
  qui laisse toutes les pages au réseau et n'affiche que la page hors ligne quand la connexion manque. Aucune page,
  aucune donnée de compte n'est gardée sur l'appareil. Interrupteur de secours : `RUNAX_PWA_DESACTIVEE=true`
  (`docs/application-installable.md`).
- **Sécurité** : CSP stricte avec nonce, en-têtes de sécurité, mots de passe scrypt, sessions dont seule l'empreinte
  est gardée (toutes révoquées après une réinitialisation), limitation des tentatives, contrôle des droits dans chaque
  action serveur.
- **Tests** : Vitest (unitaires et PostgreSQL), Playwright avec axe-core (bureau et mobile émulé, WCAG 2.2 AA).

## 4. Travail fait et à faire (lot A et suite)

| Étape                                                                     | État                                                                 | Commits                                                                                |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| A4 · Parcours navigateur dans la CI                                       | Fait                                                                 | `3281a7c` (essai d'échec `fbc7d54`, annulé par `8a8c841`)                              |
| A1 (1re partie) · Couche d'envoi testable                                 | Fait                                                                 | `4e60638`                                                                              |
| A2 · PostgreSQL local et en CI                                            | Fait (A2.1 à A2.6)                                                   | `a0122f3`, `aec0cfe`, `b41c678`, `8b75484`, `35a6680`, `de3d77e`                       |
| Domaine réglable (le nom reste RUNAX)                                     | Fait                                                                 | voir `git log` (commit « Domaine réglable »)                                           |
| A1 (2e partie) · Mot de passe, adresse, file                              | Fait                                                                 | voir `git log` (commit « A1 (2e partie) »)                                             |
| A3 · Sauvegarde chiffrée et restauration                                  | Fait (planification et stockage externe : à la mise en ligne)        | voir `git log` (commit « A3 »)                                                         |
| A5 · Application installable (PWA)                                        | Fait (essais sur vrais téléphones : à faire par une personne)        | voir `git log` (commit « A5 »)                                                         |
| Conformité C1 · âge, accords, santé, témoins                              | Fait                                                                 | voir `git log` (commit « C1 »)                                                         |
| Conformité C2 · modération motivée                                        | Fait                                                                 | voir `git log` (commit « C2 »)                                                         |
| Conformité C3 · conservation, suppressions                                | Fait (garde des journaux chez l'hébergeur : à la mise en ligne)      | voir `git log` (commit « C3 »)                                                         |
| Conformité C4 · GPS à l'import                                            | Fait (essai sur un vrai téléphone : à faire par une personne)        | voir `git log` (commit « C4 »)                                                         |
| Brouillons juridiques FR et EN                                            | Fait (relecture par un juriste : à faire)                            | `f788e7f`                                                                              |
| Procédures de l'équipe (droits, incidents, modération)                    | Fait, en brouillon (validation et noms : à faire)                    | `9f6015c`                                                                              |
| Outils de l'équipe (suppression d'un compte, sessions)                    | Fait                                                                 | `69b7f1d`                                                                              |
| Liste de contrôle de mise en ligne                                        | Fait : `docs/mise-en-ligne.md`                                       | `1459957`                                                                              |
| Plan de fusion dans `main`                                                | Proposé : `docs/plan-de-fusion.md` (aucune fusion sans accord écrit) | `8ca6653`                                                                              |
| Route de santé (`/api/sante`)                                             | Fait                                                                 | `f994121`                                                                              |
| Nouvel accord à la politique                                              | Fait                                                                 | `35e407e`                                                                              |
| Passage de design (partie décidée)                                        | Fait (le reste attend des décisions de RUNAX)                        | `8631da7`                                                                              |
| Changement de l'adresse courriel                                          | Fait                                                                 | `f7da3cc`                                                                              |
| Avis d'incident de confidentialité (outil de l'équipe)                    | Fait                                                                 | `ddf2582`                                                                              |
| Suite donnée à un profil signalé                                          | Fait                                                                 | `2842254`                                                                              |
| Limitation des tentatives partagée                                        | Fait (avec PostgreSQL)                                               | `ff4a895`                                                                              |
| Interface en anglais (1re partie)                                         | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `577903d`                                                                              |
| Interface en anglais (2e partie) : comptes                                | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `95c65b7`                                                                              |
| Interface en anglais (3e partie) : pages légales                          | Fait, éteinte par défaut (D7 ; relecture : RUNAX et juriste)         | `4bf1e20`                                                                              |
| Interface en anglais (4e partie) : rubrique RUNAX                         | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `7d9a214`                                                                              |
| Interface en anglais (5e partie) : outils                                 | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `1e32eda`                                                                              |
| Interface en anglais (6e partie) : cours                                  | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `d6151ba`                                                                              |
| Interface en anglais (7e partie) : santé                                  | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `91dafef`                                                                              |
| Interface en anglais (8e partie) : communauté                             | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `658aed0`                                                                              |
| Interface en anglais (9e partie) : import d'une sortie                    | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `4f68cd2`                                                                              |
| Interface en anglais (10e partie) : générateur de plan                    | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `85f8bbb`                                                                              |
| Interface en anglais (11e partie) : Mon espace (début)                    | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `cf1697c`                                                                              |
| Interface en anglais (12e partie) : Mon espace (suite)                    | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `b952d7c`                                                                              |
| Interface en anglais (13e partie) : Mon espace (confidentialité)          | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `0ff4f69`                                                                              |
| Outil de migration : anciens signalements fermés                          | Fait (aucune donnée réelle concernée)                                | `e55021a`                                                                              |
| Générateur de plan : sortie longue du lundi                               | Fait (les plans enregistrés ne changent pas)                         | `4e40d95`                                                                              |
| Interface en anglais (14e partie) : Mon espace (plans, coaching)          | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `0f03920`                                                                              |
| Dates affichées : jour et heure de Montréal                               | Fait (une personne d'un autre pays lit l'heure de Montréal)          | `1e0176a`                                                                              |
| Interface en anglais (15e partie) : modération et espace coach            | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `6f41fb3`                                                                              |
| Interface en anglais (16e partie) : sortie partagée et profil d'un membre | Fait, éteinte par défaut (décision D7 et relecture : RUNAX)          | `75f97bc`                                                                              |
| Espacement des écrans (compte, Mon espace, communauté, équipe)            | Fait                                                                 | `8a7b9b9`                                                                              |
| Titres et zones de page                                                   | Fait (essai avec un vrai lecteur d'écran : à faire par une personne) | `6332452`                                                                              |
| Liste de mise en ligne et plan de fusion, revus                           | Fait ; attendent la décision sur le nom et la version                | `6332452`                                                                              |
| Bandeau de témoins dès la lecture de la page                              | Fait                                                                 | `20a50dd`                                                                              |
| Écrans étroits et espaces insécables                                      | Fait (texte agrandi à 200 % : à essayer sur un vrai téléphone)       | `20a50dd`                                                                              |
| Réunion des deux versions sous le nom BENEX ATHLETIC                      | Fait                                                                 | `92fc092`, `d6a5cd4`                                                                   |
| #140 · Protection des données : clubs, messages, bilans, alertes          | Fait (garde d'un suivi terminé : à décider)                          | `9ad6786`, `956e32b`, `6006574` ; relecture `fa87afa`                                  |
| #141 et #137 · Pages refaites dans les deux langues                       | Fait (Athlète et coach attend son palmarès)                          | `c516d53`, `3bc50dd`, `31f7f6d`, `ae022ad`, `db493ad` ; relecture `6d5f75e`, `8ad2aca` |
| #138 · Textes juridiques complets                                         | Fait, en brouillon (relecture par un juriste : à faire)              | `ca174d7` ; relecture `5fe3189`                                                        |
| #133 · Points à confirmer et liste de mise en ligne                       | Fait                                                                 | `f493d6a`                                                                              |
| #136 · Lighthouse sur la version réunie                                   | Fait en local (à refaire sur l'hébergement)                          | voir `git log` (commit « #136 »)                                                       |

Ce qui existait avant le lot A (contenus, outils, comptes, journal, communauté, modération, plans, rôle coach) est
décrit dans `README.md` et `docs/feuille-de-route.md`.

## 5. Tests et résultats (dernière mesure : 24 décembre 2026, commit `8ad2aca`)

Les tests unitaires et PostgreSQL du tableau ont été rejoués le 27 décembre, après les correctifs de cette date ; pour les
parcours navigateur, la CI du dernier commit fait foi.

Séries jouées sur le commit `8ad2aca` : contrôles rapides, base et construction en local, puis la CI complète (deux séries
navigateur, démarrage, répétition et exercice). Un parcours sur 370 est resté bloqué une fois en local : le contrôle
d'accessibilité attendait une transition de couleur que Chromium ne terminait pas. Le contrôle est corrigé et rejoué 120
fois sans blocage (`docs/decisions.md` ne change pas : le site n'était pas en cause).

| Suite                                                    | Résultat                                                                                                                                                                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, typage, formatage, vérification de marque          | Conformes                                                                                                                                                                                                                       |
| Tests unitaires (`npm test`)                             | 1 252 réussis, 85 fichiers                                                                                                                                                                                                      |
| Tests PostgreSQL (`npm run test:postgres`)               | 336 réussis, 29 fichiers (PostgreSQL 16 local et CI), dont une vraie restauration et une rafale de tentatives sur trois instances                                                                                               |
| Contrôle de démarrage (`npm run verif:demarrage`)        | 20 cas sur 20 conformes, base migrée comprise (migration 0020), dont trois cas de langue                                                                                                                                        |
| Parcours navigateur (`npm run e2e`)                      | 370 sur PostgreSQL, où un parcours propre au fichier JSON (2 essais) est sauté ; 356 sur le fichier JSON, où huit parcours propres à PostgreSQL (16 essais) sont sautés ; second serveur avec `fr,en` (CI)                      |
| Répétition de migration (`npm run donnees:repetition`)   | 2 répétitions, 5 empreintes identiques chacune, mesures sur des profils comprises (sans contestation, contestation ouverte, acceptée, rejetée)                                                                                  |
| Exercice de restauration (`npm run sauvegarde:exercice`) | 33 tables, 50 239 lignes : sauvegarde 0,65 s, restauration vérifiée 1,42 s, 3 refus attendus (volume de la CI, qui la refait à chaque envoi)                                                                                    |
| Lighthouse                                               | Vingt pages publiques, version de production locale : performance 100 sur ordinateur, 98 à 100 sur téléphone simulé ; accessibilité et bonnes pratiques 100 ; détail et liste des pages dans `docs/mise-en-ligne.md`, point 5.6 |

Pendant C1, une première série navigateur sur le fichier JSON a donné 113 réussites sur 114 : le parcours du coaching
sur Chromium a dépassé 180 s alors que le contrôle de démarrage tournait en même temps. Relancé seul, puis dans la
série complète sur la version finale, il réussit (114 sur 114). En C2, le parcours de modération a d'abord échoué sur
mobile : le tableau « Vos signalements » défilait sans pouvoir être atteint au clavier (règle axe
`scrollable-region-focusable`) ; la zone est maintenant focalisable et nommée, et les deux séries passent. En C3, un
test existant du contrat des dépôts lançait quatre lectures en parallèle sur une même connexion PostgreSQL
(avertissement de la bibliothèque `pg`, sans effet sur le code de production) : il les fait maintenant l'une après
l'autre. Avant le commit, des erreurs volontaires (limite de purge décalée, contestation ouverte ignorée, entrée
d'origine non réinscrite) ont fait échouer les nouveaux tests, qui détectent donc bien ces erreurs. En C4, les premiers
tests du masquage ont révélé qu'un masque de 0 m cachait quand même le premier et le dernier point : corrigé avant le
commit. Cinq erreurs volontaires (décalage du centre jusqu'au rayon entier, masque de 0 m actif, positions utilisées
sans accord, zones ignorées, nombre de zones non borné) font chacune échouer au moins un test. Pour les brouillons
juridiques, neuf écarts volontaires entre le code et les textes (durée, âge, code de pays, règle, texte d'accord, règle
en trop, mention de brouillon retirée, fichier cité absent, durée anglaise) font chacun échouer
`tests/unit/juridique.test.ts`, et `npm run verif` refuse un brouillon qui contient « founder ». Pour les outils de
l'équipe, cinq erreurs volontaires dans `lib/serveur/equipe.ts` (pseudo non vérifié, mauvais rôle au journal, compte de
l'équipe accepté, adresse renvoyée par la recherche, ligne du journal du serveur oubliée) font chacune échouer un test.
Pour la route de santé, cinq erreurs volontaires (délai ignoré, message complet journalisé, mémoire désactivée, échec
déclaré « ok », code recopié sans filtre) sont détectées. Pour le nouvel accord à la politique, quatre erreurs
volontaires (renvoi supprimé, export fermé, page Confidentialité fermée, disposition non recalculée après l'accord)
font chacune échouer le parcours navigateur. Pour l'avis d'incident, la première série navigateur a échoué sur une
attente du test lui-même : le faux serveur SMTP rendait le texte avec les fins de ligne CRLF du transport, et
l'attente portait sur deux lignes ; le décodeur de test (`tests/e2e/courriels.ts`) rend maintenant le texte en LF, tel
qu'il a été composé, et les deux séries passent. Huit erreurs volontaires (`ENVOYER` accepté en minuscules, version de
7 jours pile acceptée, avis envoyé à tous au lieu des comptes choisis, version préparée envoyée par la file, langue du
compte ignorée, texte gardé 30 jours au lieu de 60, liste des comptes gardée après l'envoi, ligne sans compte ignorée)
font chacune échouer au moins un test. Pour le profil signalé, la première série navigateur a échoué sur un défaut
ancien, commun à tous les formulaires : après un envoi refusé, une liste déroulante revenait à son premier choix (la
remise à zéro du formulaire par React reprend le choix présélectionné au premier affichage, pas la valeur renvoyée par
le serveur) ; après un enregistrement réussi, la liste de la langue des courriels montrait l'ancienne langue.
`ChampChoix` recrée maintenant la liste avec la valeur renvoyée, et trois parcours le vérifient (règle choisie par
l'équipe, pays à l'inscription, langue des courriels). Seize erreurs volontaires (pseudo retiré repris par le profil ou
à l'inscription, présentation écrasée à l'acceptation, pseudo rendu malgré un remplacement ou malgré un pseudo pris,
pseudo retiré gardé après l'acceptation, présentation gardée après le rejet, pseudo neutre déjà retiré attribué, une
seule décision par profil, purge des présentations contestées, signalements laissés ouverts, courriel d'avis non mis en
file, présentation non gardée, « Rétablir » accepté sur un profil, signalement déjà traité accepté, avis de Mon profil
qui parle du pseudo retiré quand seule la présentation l'a été) font chacune échouer au moins un test, et retirer la
correction des listes fait échouer les trois parcours. Pour la limitation partagée, dix erreurs volontaires (verrou
consultatif retiré ; refus comptés et fenêtre fermée, sur chaque stockage ; clé gardée en clair ; purge planifiée
retirée ; fenêtre de plus d'une heure acceptée ; tentatives copiées dans la sauvegarde ; empreintes calculées sur la
table non journalisée) font chacune échouer au moins un test. La clé en clair n'était d'abord vue que sur PostgreSQL :
un test unitaire la détecte maintenant sans base. Pour l'interface en anglais, dix-sept erreurs volontaires (onze
dans les tests unitaires, six dans des versions construites, parcours navigateur) font chacune échouer au moins un
test : langue posée seulement lors d'une réécriture (unitaire et parcours), préchargements anglais hors du proxy, motif
du proxy trop large (« /entrainement » pris pour de l'anglais), toute page anglaise réécrite, langue de la requête non
vérifiée, `robots.txt` sans les préfixes, langues non contrôlées au démarrage, plan du site sans versions liées, clé
anglaise manquante, lien traduit sans requête ni ancre, préfixe reconnu sans la barre, lien sans repli vers le
français, sélecteur publié sans anglais, déconnexion vers l'accueil français, gardien sans rechargement, ligne
« anglais à venir » laissée au pied de page. Deux essais n'ont rien détecté au départ : `/en:path*`, que Next.js
traite comme `/en/:path*` (mutation équivalente, remplacée), et le retrait du gardien, parce que la redirection après
une action rend de nouveau toute la page ; un nouveau parcours change l'adresse sans chargement et le détecte. Une
sonde sans repli ni gardien a confirmé la limite : après un lien `next/link` de `/en` vers `/apprendre`, `lang` reste
`en-CA`.

Pour les comptes en anglais, seize erreurs volontaires (onze dans les tests unitaires, cinq dans des versions
construites, parcours navigateur) font chacune échouer au moins un test : page du nouvel accord retirée des pages
traduites, balise retirée d'un texte anglais, erreur du serveur et validation de la connexion toujours en français, pays
toujours nommés en français, « Autre pays » trié avec les autres pays, nom anglais manquant pour un pays, liens des
courriels toujours vers les pages françaises, ou vers les pages anglaises même quand l'anglais n'est pas servi, balise
sans rendu affichée telle quelle, changements de la politique absents en anglais, inscription sans la langue de la page,
erreur du mot de passe non transmise à son champ, renvoi vers la connexion française depuis le nouvel accord, retour
vers la connexion française après un nouveau mot de passe, changements de la politique affichés en français sur la page
anglaise. Les tests des commandes de sauvegarde, lancées par Node, puis la première série navigateur se sont arrêtés au
chargement : ils importent des modules qui lisent maintenant les dictionnaires, et Node exige l'attribut `type: json`
pour charger un fichier JSON ; l'attribut est maintenant écrit dans `lib/i18n/messages.ts` (`docs/decisions.md`,
« Comptes en anglais »). Le parcours de connexion en anglais attendait ensuite le bandeau de témoins après l'effacement
des témoins, alors que le choix du bandeau est gardé dans le navigateur : l'attente a été retirée du test.

Pour les pages légales en anglais, seize erreurs volontaires (dix dans les tests unitaires, six dans des versions
construites, parcours navigateur) font chacune échouer au moins un test : page légale retirée des pages traduites, repli
sur la page française sous une adresse anglaise, paragraphe oublié dans la traduction, durées de conservation françaises
dans la page anglaise, règle anglaise différente du brouillon, paragraphe français laissé tel quel, prix écrit en dur,
lien vers la version française perdu dans la phrase de traduction, mention santé absente, négation perdue (« diagnosis »
affirmé), phrase de traduction absente, lien de la version française resté en anglais, lien de la mention santé vers la
page française, adresse canonique toujours française, page française servie sous l'adresse anglaise, accueil du fil
d'Ariane écrit en français. En préparant ces erreurs, un trou est apparu : le test des restes de français n'aurait pas
repéré un paragraphe français recopié tel quel, aucun mot de sa liste ne figurant dans « Le lieu d’hébergement sera
précisé au moment de la mise en ligne. » (vérifié sur la phrase) ; il compare maintenant chaque texte à la page
française et cherche plus de mots.

Pour la rubrique RUNAX en anglais, dix-neuf erreurs volontaires (onze dans les tests unitaires, huit dans des versions
construites, parcours navigateur) font chacune échouer au moins un test : questions fréquentes retirées des pages
traduites, titre anglais vide, titre anglais laissé en français, titre anglais d'une page traduite différent de sa page,
prix écrit en dur, taux de la TPS écrit à la française dans la page anglaise, montant anglais avec une virgule décimale,
taux français sans espace insécable, adresse de contact écrite en dur, réponse française laissée telle quelle, rubrique
du plan du site laissée en français ; titres français sur le plan du site anglais, montants écrits à la française,
adresse canonique française, liens du plan du site qui ne suivent pas la langue, titres français dans la recherche
de l'assistant, recherche de l'assistant sans les titres anglais, légende du tableau des prix en français, titre du document en
français.

Pour les outils en anglais, vingt-trois erreurs volontaires (treize dans les tests unitaires, dix dans des versions
construites, parcours navigateur) font chacune échouer au moins un test : calculateur d'allure retiré des pages
traduites, durée du plan écrite en dur dans la carte anglaise, ancienne carte française rétablie (« Quatre étapes »,
« douze semaines »), centièmes séparés par une virgule en anglais, vitesse écrite avec une virgule en anglais,
semi-marathon laissé en français, borne du minuteur écrite en dur dans le message anglais, texte anglais laissé en
français, nombre de répétitions perdu dans une phrase anglaise (marque `{n}`), carte de l'import oubliée sur la page
Outils anglaise, titre anglais de la carte du site différent de sa page, page anglaise sans sa langue, vitesse à
l'anglaise par défaut sur la page française ; centièmes à la française sur la page anglaise, message du minuteur en
français, distances nommées en français, fil d'Ariane et surtitre en français, adresse canonique française, titre du
document en français, vitesse à la française, libellés du minuteur en français, import d'une sortie traduit par erreur
(lien du plan du site), chronomètre retiré des pages traduites. En préparant le lot, le test du plan du site anglais de
la 4e partie supposait un chronomètre en français : il prend maintenant l'import d'une sortie, resté en français, comme
exemple de lien signalé.

Pour les cours et la vidéothèque en anglais, vingt-sept erreurs volontaires (dix-neuf dans les tests unitaires, huit
dans des versions construites, parcours navigateur) font chacune échouer au moins un test : thèmes nommés en français
sur la page anglaise, recherche sur le nom français du thème, catalogue anglais aux titres français, entrée du catalogue
sans traduction, résumé français recopié dans le catalogue anglais, fiche écrite introuvable, deux entrées vers la même
fiche (Méthodes du monde sans la sienne), adresse puis langue françaises dans les données structurées d'une fiche
anglaise, vidéothèque retirée des pages traduites, santé ajoutée aux pages traduites sans traduction, titre français
recopié dans une fiche anglaise, section oubliée dans une fiche anglaise, titre anglais de la carte du site différent de
sa page, marque perdue dans le compte anglais, texte français laissé dans la vidéothèque anglaise, deux thèmes anglais
au même nom, fil d'Ariane des fiches anglaises en français, carte de la vidéothèque oubliée sur la rubrique anglaise ;
lien de la fiche qui ne suit pas la langue, thèmes nommés en français, textes de l'écran en français, entrées françaises
sur la page anglaise, titre du document en français, données structurées d'une fiche de cours en français, lien de la
fiche sans description, adresse canonique française. En préparant le lot, les tests qui prenaient la rubrique Apprendre
comme exemple de page restée en français prennent maintenant la rubrique Santé.

Pour la rubrique Santé en anglais, vingt-huit erreurs volontaires (dix-neuf dans les tests unitaires, neuf dans des
versions construites, parcours navigateur) font chacune échouer au moins un test : fiche traduite mais retirée des pages
traduites, traductions retirées du registre, paragraphe français recopié, élément de liste oublié, marque « à valider
par un kinésithérapeute » changée en simple information, carte sans sa marque, fiche « physio » passée en mention
générale, « guarantee » ou « diagnosis » dans le texte anglais, titre différent de la carte du site, fil d'Ariane vers
une autre rubrique, deux sections au même titre, mot français laissé, espace avant les deux-points, rubrique retirée du
plan du site, adresse anglaise mal écrite, langue absente d'une fiche, Communauté servie en anglais sans traduction,
fiche de la vidéothèque non traduite ; mention « physio », marque des cartes et marque de la page absentes des pages
traduites, lien de la mention santé vers l'avertissement français, fiche listée sans traduction (404 au lieu de 200),
Communauté servie en anglais (200 au lieu de 404), lien « Health » de l'en-tête, résultat de l'assistant et lien de la
vidéothèque restés en français. En préparant le lot, les tests qui prenaient la rubrique Santé comme exemple de page
restée en français prennent maintenant la rubrique Communauté.

Pour la page Communauté et la sortie de Montréal en anglais, trente-quatre erreurs volontaires (vingt-trois dans les
tests unitaires, onze dans des versions construites, parcours navigateur) font chacune échouer au moins un test : page
ou sortie traduite mais retirée des pages traduites, traduction de la sortie retirée du registre, élément de liste
oublié, marque « à confirmer » changée en simple information, titre différent de la carte du site, mot français laissé,
règle de la communauté oubliée, pluriel oublié (« 2 comment »), autre mot que « kudos », marque `{pages}` oubliée, titre
resté en français, accord à la française en anglais (« 0 comment »), type de sortie ou type inconnu nommé en français,
date ou distance toujours écrite à la française, libellé de la carte écrit en dur, lien de la carte qui ignore la
langue, date de la carte sans la langue de la page, libellé anglais vide, « guaranteed » dans le texte anglais, fil
d'Ariane vers une autre page ; connexion qui ne ramène plus au fil, marque de la sortie écrite en dur en français, titre
et description de la page en français, adresse canonique française, lien vers la sortie de Montréal française, fil vide
annoncé en français, lien vers Mon espace non signalé, carte du fil sans la langue de la page, bravos comptés en
français, type nommé en français, lien « Community » de l'en-tête resté en français. En préparant le lot, les tests qui
prenaient la rubrique Communauté comme exemple de page restée en français prennent maintenant la page Athlète et coach
et, pour l'assistant, l'import d'une sortie.

Pour l'import d'une sortie en anglais, trente-sept erreurs volontaires (vingt-trois dans les tests unitaires, quatorze
dans des versions construites, parcours navigateur) font chacune échouer au moins un test : import retiré des pages
traduites, annonce restée en français, marque `{date}` ou balise d'un lien oubliée, « guaranteed » dans le texte
anglais, « 1 points », distances ou total du bilan écrits à la française, cas « aucune zone » oublié, raison du bilan
oubliée, description du profil en français, validation ou titre automatique toujours en français, marque `{max}`
remplacée par le nombre, message français changé, libellé du formulaire écrit en dur, types de sortie nommés en
français, bouton Annuler non signalé, nombre maximal oublié dans un indice, libellé anglais vide, titre égal à celui de
la carte du site, import retiré des chemins hors indexation, texte anglais oublié ; titre de la page en français,
consigne `noindex, follow` retirée, adresse canonique française, textes ou chiffres du composant en français, lien de
connexion ou vers l'accord santé qui ignore la langue, messages de l'action en français, validation appelée sans la
langue de la page, sortie ouverte sous `/en`, import retiré des pages traduites (l'assistant propose la page française), bilan
ou date d'une zone en français, texte français changé. En préparant le lot, les tests qui prenaient l'import d'une
sortie comme exemple de lien signalé « FR » prennent maintenant le générateur de plan.

Pour le générateur de plan en anglais, trente-cinq erreurs volontaires (vingt-deux dans les tests unitaires, treize dans
des versions construites, parcours navigateur) font chacune échouer au moins un test : générateur retiré des pages
traduites, phrase anglaise restée en partie en français, balise du lien de connexion oubliée, marque `{min}` ou `{max}`
remplacée par le nombre, mention « Sample » retirée, « guaranteed » dans le texte anglais, nom anglais d'un objectif
resté en français, objectifs ou jours toujours en français, titre ou description d'une séance restés en français,
vérification ou séances toujours en français, champs vérifiés sans la langue de la page, message français changé,
message anglais vide, affichage du plan ou jour des séances en français, objectifs du générateur nommés en français,
titre égal à celui de la carte du site, refus de la limite de plans écrit en dur en français ; titre de la page en
français, adresse canonique française, fil d'Ariane en français, lien de connexion ou « View my plans » qui ignore la
langue, jours à cocher en français, vérification, génération ou affichage du plan sans la langue de la page, messages de
l'action en français, champs vérifiés par l'action sans la langue de la page, refus de la limite affiché en français,
générateur retiré des pages traduites (l'assistant propose la page française). En préparant le lot, les tests qui prenaient le
générateur de plan comme exemple de lien signalé « FR » prennent maintenant la page Athlète et coach.

Pour la première partie de Mon espace en anglais, trente-six erreurs volontaires (vingt-quatre dans les tests unitaires,
douze dans des versions construites, parcours navigateur) font chacune échouer au moins un test : segment variable vide
accepté ou couvrant plusieurs segments, page d'une sortie retirée des pages traduites, page sœur retirée de la liste
mais couverte par le segment variable, page en cours du menu comparée à l'adresse affichée, menu toujours en français,
liens du menu qui ignorent la langue de la page, phrase anglaise restée en partie en français, balise du lien vers la
confidentialité oubliée, marque `{date}` oubliée, singulier anglais écrit au pluriel, consentement anglais qui tait les
notes, texte français changé, refus d'une sortie non partageable différent du message de l'action, « My journal » au
lieu de « My log », « guaranteed » dans le texte anglais, formulaire de partage toujours en français, choix « membres »
ouvert ou case de consentement montrée pour une sortie non partageable, message anglais du refus resté en français,
message français changé, refus du consentement ou sortie introuvable écrits en dur en français, refus d'une sortie
Strava oublié ; tableau de bord toujours en français ou ouvert à l'indexation, nombre de sorties du journal accordé en
français, type des sorties du journal en français, carte d'une sortie du journal sans la langue de la page, titre,
distance ou fil d'Ariane de la page d'une sortie en français, retour au journal français après une suppression, refus ou
confirmation du partage affichés en français, lien de la note santé qui ignore la langue. Le test du proxy laissait
passer le retrait de la page d'une sortie (deux autres fichiers le prenaient) : il vérifie maintenant sa réécriture.

Pour la deuxième partie de Mon espace en anglais, cinquante et une erreurs volontaires (quarante dans les tests
unitaires ou la vérification des types, onze dans des versions construites, parcours navigateur) font chacune échouer au
moins un test : sécurité, profil ou connexions retirés des pages traduites, confidentialité ajoutée aux pages traduites,
phrase anglaise restée en partie en français ou identique au français, balise `<adresse>` ou `<fort>` oubliée, marques
`{jours}`, `{date}`, `{min}` ou `{max}` oubliées ou remplacées par un nombre écrit, texte français changé, Strava sans
la mention de l'IA (dans chaque langue), « Import a file » ou « Get a new link » différents du tableau de bord,
« guaranteed » dans le texte anglais, Strava affiché « disponible », Garmin décrit comme l'import de fichiers, nom de
marque perdu, avis anglais des mesures faux ou toujours en français, avis français changé, page du profil qui oublie la
langue de l'avis (refusée par la vérification des types), déblocage qui revient à la page française ou accepte un retour
hors du site, chaque formulaire toujours en français, libellés écrits en dur en français, longueurs minimale et maximale
fausses dans les indices, libellé donné au bouton de renvoi ignoré, durée du lien de rétablissement écrite dans le
formulaire, suite de l'indice de la langue des courriels inversée ; page du profil, des connexions ou de la sécurité
toujours en français, page du profil ouverte à l'indexation, lien vers la page publique non signalé, déblocage qui
revient à la page française, lien de l'import qui ignore la langue, date de la demande en attente ou de la confirmation
de l'adresse écrite à la française, durée du lien de rétablissement tirée d'un autre lien, indice de la langue des
courriels qui ignore les langues servies. Avant ces essais, deux contrôles ont été ajoutés, faute de quoi deux de ces
erreurs passaient (la description de chaque carte des connexions, la durée du lien de rétablissement donnée au
formulaire), et l'avis des mesures exige maintenant sa langue : aucun parcours anglais ne passe par une mesure.

Pour la troisième partie de Mon espace en anglais, soixante-quatre erreurs volontaires (cinquante-cinq dans les tests
unitaires ou ceux de PostgreSQL, neuf dans des versions construites, parcours navigateur : huit avec le fichier JSON,
une avec PostgreSQL) font chacune échouer au moins un test : confidentialité retirée des pages traduites, modération
(non traduite) ajoutée aux pages traduites, phrase anglaise restée en partie en français ou identique au français,
marques `{date}` ou `{n}` oubliées ou remplacées par un nombre écrit, mot de suppression écrit dans le libellé anglais,
texte français changé, fil d'Ariane différent du menu, bouton de suppression différent du titre de sa section,
« guaranteed » dans le texte anglais, fréquence cardiaque oubliée dans ce que voient les autres membres ; texte ou titre
anglais de l'accord « santé » changé sans nouvelle version, avertissement du coaching changé ou sans le renvoi à un
professionnel ; mot anglais de la suppression resté en français, mot de l'autre langue accepté, majuscules ignorées, mot
français toujours vérifié ou donné dans le refus, retour à l'accueil français après la suppression ; accord enregistré
en français quelle que soit la page, erreur du registre non traduite (à l'accord ou au retrait), politique à accepter
annoncée comme une connexion manquante, accord donné sans case cochée, messages anglais de la case, de l'accord ou du
retrait faux ; double point après « a.m. », texte ou formulaire de l'accord toujours en français, sorties toujours au
pluriel, avertissement « texte changé » affiché avec un accord à jour, formulaire de suppression toujours en français ou
qui donne le mot français ; heure de l'accord en UTC, date toujours à la française, date invalide qui fait échouer la
page ; ancien accord relu comme anglais (par l'application ou par l'outil de migration), langue hors liste acceptée,
accord enregistré sans sa langue ou redonné dans l'autre langue, avertissement du coaching enregistré en anglais, export
sans la langue, avec le titre ou le texte toujours en français, ou avec le texte actuel pour une version remplacée ;
langue toujours écrite ou relue « fr » dans PostgreSQL, migration 0018 qui garde sa valeur par défaut ou n'a pas la
liste des langues, version du schéma restée à 0008 ; page toujours en français ou ouverte à l'indexation, dates de
l'historique à la française, tableau de l'historique hors de portée du clavier, titre de l'accord dans la langue du
texte lu au lieu de celle de la page, lien de la politique qui ignore la langue, date de l'accord à la française, accord
enregistré en français depuis la page anglaise, lien de la page du nouvel accord qui ignore la langue. Au premier
passage, deux de ces erreurs passaient (réponse du retrait quand le registre renvoie une erreur, avertissement « texte
changé » avec un accord à jour) : deux contrôles ont été ajoutés, et la relance les détecte.

Pour la correction de l'outil de migration, dix erreurs volontaires font chacune échouer au moins un test. Dans
l'outil : date de fermeture non complétée, signalement fermé ou classé relu sans date, signalement ouvert relu comme
fermé, date ajoutée aux sorties au lieu des signalements, langue des accords, âge minimal ou fréquence maximale
complétés autrement que par l'application. Dans l'application : un champ complété par elle seule, dans une collection
que l'outil complète déjà ou dans une autre. Les cinq qui touchent la date de fermeture font aussi échouer l'import dans
PostgreSQL ; sans la correction, cet import échoue sur la contrainte `signalements_ferme_si_traite`, sans rien écrire.

Pour la correction du générateur de plan, cinq erreurs volontaires font chacune échouer au moins un test : le lundi de
nouveau ignoré (tests unitaires et parcours navigateur) ; le générateur revenu à son ancienne condition, le premier jour
disponible pris au lieu du dernier, un jour choisi gardé alors qu'il n'est plus disponible (tests unitaires) ; la liste
du formulaire revenue au jour choisi même décoché (parcours navigateur).

Pour la quatrième partie de Mon espace en anglais, soixante-neuf erreurs volontaires (quarante-huit dans les tests
unitaires, vingt et une dans des versions construites, parcours navigateur sur PostgreSQL) font chacune échouer au moins
un test : liste, plan, calendrier, modification ou coaching retirés des pages traduites ; plan traduit sans vérifier que
le générateur le redonne, comparaison sensible à l'ordre des champs, titre d'autres paramètres ou fin de titre inconnue
acceptés, paramètres refusés qui font échouer la page, séances françaises dans le plan traduit, plan traduit annoncé
comme français, mention « (copie) » perdue en anglais ou enregistrée en anglais ; avis du coaching en français, code
d'avis emprunté aux propriétés de l'objet ; accord du coaching enregistré en français, langue non transmise par
l'action, avertissement, case ou bouton toujours en français ; refus non traduits (plan introuvable, proposition
introuvable, coach sans rôle, avertissement non lu, suivi terminé) ; réponses des actions, retours ou demande de
connexion en français ; plan ou séance en français non marqués, mention santé anglaise prise pour du français ; texte
anglais resté en français, marque `{max}` ou balise du lien vers l'espace coach perdues ; dans le navigateur : page
ouverte à l'indexation, note « tel qu'enregistré » absente, plan gardé en français montré sans traduction, dates, avis
ou titre de l'onglet en français, date impossible sans message, liste qui mène à la page française, lien vers l'espace
coach non signalé, retour de connexion vers une autre page. En préparant ces erreurs, un manque est apparu : aucun test
ne vérifiait que la page d'un plan, son calendrier et sa modification restent hors indexation ; un parcours le vérifie
maintenant.

Pour les dates affichées, cinquante erreurs volontaires (quarante-six dans les tests unitaires, quatre dans des versions
construites, parcours navigateur) font chacune échouer au moins un test : jour calculé en UTC ou avec un décalage fixe,
date sans heure lue comme un instant, texte invalide mal rendu ; jour UTC remis, une page à la fois, dans la modération,
les contestations, les signalements, les coachs, le compte trouvé par l'équipe, les programmes du coach, le coaching, la
sécurité, le partage d'une sortie, le profil d'un membre et un commentaire ; date en français sur une page anglaise ;
délai de contestation au jour seul ou sans fuseau ; courriels en heure UTC, sans fuseau ou avec celui de l'autre
langue ; accord, historique, journal et avis sans fuseau ; année du pied de page en UTC ; date lue à l'heure de la
machine ; dans le navigateur, zone de confidentialité et accord de l'import au jour UTC, historique anglais sans fuseau,
délai au jour seul.

Pour la modération et l'espace coach en anglais, quatre-vingt-seize erreurs volontaires (quatre-vingt-sept dans les
tests unitaires, neuf dans des versions construites, parcours navigateur sur PostgreSQL) font chacune échouer au moins
un test : page retirée des pages traduites ; règle, raison, état, statut, bouton ou avis en français sur la page
anglaise, ou en anglais dans l'administration ; règle ou raison inconnue mal nommée ; mention de la décision humaine,
recours aux tribunaux ou fuseau du délai tus en anglais ; contenu supprimé annoncé rétabli, délai passé et contenu
supprimé confondus, ancien pseudo annoncé alors qu'il n'est plus gardé ; refus, réponse ou retour d'une action en
français, saisie perdue après un refus ; langue de la personne visée oubliée par le serveur, par la page de l'équipe ou
par son formulaire, ou demandée à tort ; page du coach ouverte sans le rôle ou hors d'un suivi actif ; texte français
changé ; dans le navigateur : refus d'un champ tu, page non relue après un envoi, lien qui quitte la langue. La première
série en laissait passer six, que de nouveaux tests voient : contestation décrite en anglais à l'équipe, fil d'Ariane du
suivi, langue de la personne perdue entre la page et le formulaire de l'équipe (deux pages), recours aux tribunaux tu en
anglais, personne désignée par un genre.

Pour la page d'une sortie partagée et le profil d'un membre en anglais, soixante-treize erreurs volontaires
(soixante-deux dans les tests unitaires, onze dans des versions construites, parcours navigateur sur PostgreSQL) font
chacune échouer au moins un test : page retirée des pages traduites ; date, distance, type, titre de l'onglet, carte,
formulaire, raison ou refus en français sur la page anglaise ; lien vers une décision, vers Mon profil ou vers la page
d'où l'on vient, qui quitte la langue ; raison choisie d'avance, ou perdue après un refus ; refus sans champ, ou sous le
mauvais champ ; texte perdu à la limite des envois ou sans session ; commentaire vide compté dans la limite ; blocage
qui ramène à la page fermée, ou annoncé alors qu'il a été refusé ; avis montré sans session ou pour un autre code ;
décision montrée à d'autres que l'auteur, contenu à soi que l'on pourrait signaler, membre invité à se bloquer, profil
fermé montré vide, page indexée ; texte français changé ; dans le navigateur : raison ou commentaire perdus, refus tu,
page non relue après un commentaire ou un profil enregistré, bravo donné sans que le bouton le dise, bulles du
navigateur à la place des messages de la page.

Pour l'espacement des écrans, vingt-quatre erreurs volontaires (quatre dans le test unitaire, vingt dans des versions
construites, jouées dans un navigateur) font chacune échouer au moins un test : écran sans la règle, ou un seul de ses
conteneurs ; écart retiré entre deux blocs, autour d'une section, avant un titre ou un sous-titre, dans un encadré, une
semaine de plan, le minuteur, la vidéothèque ou l'en-tête anglais ; avis sans JavaScript collé au formulaire, ou qui
décale la page quand JavaScript marche ; chiffre décalé sous son libellé ; date d'un commentaire rejetée au bord de la
carte ; liste ou zone de texte à corriger sans bordure d'erreur.

Pour les titres et les zones de page, six erreurs volontaires, posées dans une même version construite, chacune sur un
écran différent, sont toutes signalées sur leur écran par au moins un parcours navigateur (17 essais sur 145 échouent,
tous à cause d'elles) : titre de carte de la vidéothèque, titre de semaine d'un plan, carte du fil et carte du journal
remis au niveau 3, une zone de navigation par rubrique sur le plan du site, zone « Contenu » rétablie. Celle du plan
échoue aussi dans un test unitaire, et une carte sans niveau ne passe pas le typage.

Pour le bandeau de témoins et les écrans étroits, vingt-six erreurs volontaires (dix dans les tests unitaires, seize
dans des versions construites, jouées dans un navigateur) font chacune échouer au moins un test. Pour le bandeau :
script retiré, sans nonce ou placé avant lui ; bandeau visible dès le serveur, remontré à qui a déjà répondu, ou remis à
la fin de la page ; choix gardé sans version, ou oublié quand le stockage est refusé ; boutons côte à côte sous 360 px ;
focus non donné au bandeau rouvert, ou non rendu ensuite. Pour les écrans étroits : étiquette ou bouton qui ne passe pas
à la ligne, ou plus large que son bloc ; grand titre trop grand sous 360 px, avec un mot coupé en deux ou sorti de
l'écran ; espaces ordinaires affichées dans les pages, la vidéothèque, le calculateur, le titre d'un plan, les nombres
ou après un guillemet ouvrant ; espaces insécables dans un titre enregistré ou dans les données structurées ; anglais
traité comme le français, dans une page ou dans le titre d'un plan. La largeur maximale des boutons ne se voit que dans
les écrans de compte et l'en-tête : les pages publiques seules ne la signalaient pas.

Dernière CI verte mesurée avant ce commit : `20a50dd`, bandeau de témoins et écrans étroits (exécution 51135105844 :
951 unitaires, 221 PostgreSQL, parcours 282 sur le fichier JSON et 294 sur PostgreSQL, démarrage 18 sur 18 et 20 sur
20, exercice de restauration réussi). La CI de chaque commit poussé est visible dans l'onglet Actions du dépôt.

Les parcours navigateur d'A1 (2e partie) reçoivent les courriels sur un faux serveur SMTP local (`tests/e2e/courriels.ts`,
port 2525, rien ne sort de la machine) : confirmation de l'adresse, mot de passe oublié, lien déjà servi, courriel en
anglais, changement du mot de passe.

Vérification manuelle du domaine (13 décembre 2026) : build fait sans adresse, serveur démarré avec
`NEXT_PUBLIC_SITE_URL=https://www.runax.example` ; `robots.txt`, `sitemap.xml`, l'URL canonique et la politique de
sécurité utilisent ce domaine, et aucune page ne contient plus `localhost`.

## 6. Décisions

**Prises** (dossier du lot A, validées le 12 décembre 2026) : D3, envoi des courriels par Amazon SES, région Canada
(Centre) ; D4, PostgreSQL géré hébergé à Montréal, fournisseur choisi après l'EFVP ; D16, envoi depuis un sous-domaine
dédié, jamais depuis le domaine principal.

**Prises le 22 décembre 2026** : nom public BENEX ATHLETIC ; coaching à 35 $ CA HT par mois, à la place de 109 et 199 $.

**En attente (à trancher par l'exploitant)** :

- nom de domaine (la configuration attend l'adresse) ;
- logo BENEX ATHLETIC, à fournir ; thème de départ, sombre ou clair ;
- fournisseur PostgreSQL, après l'EFVP ; hébergeur de l'application ;
- responsable de la protection des renseignements personnels (nom et courriel), adresse de contact publique ;
- relecture juridique des politiques ; relecture des contenus de santé par un physiothérapeute ; validation du
  palmarès par le coach ;
- paiements (Stripe, mode test d'abord), fournisseur de vidéo, connecteurs de montres, application mobile ;
- fusion dans `main` (`docs/plan-de-fusion.md`) et sort de l'aperçu publié sur GitHub Pages ;
- les choix de `docs/mise-en-ligne.md`, section 1, dans l'ordre où la liste les présente.

## 7. Risques

- **Deux outils de construction** : les deux versions sont réunies ici. Tout ajout fait en parallèle à `main` ou à une
  demande ouverte demanderait une nouvelle réunion : ne garder que cette branche (`docs/plan-de-fusion.md`). Le
  23 décembre, deux sessions ont écrit l'étape #140 chacune de son côté : une seule à la fois sur cette branche.
- **Fonctions venues de l'autre version** (messages, bilans, clubs, challenges, événements, rappels, second facteur) :
  les accords, l'export, les durées de conservation, les limites, la modération et les brouillons juridiques les
  couvrent depuis #140 et #138. Restent à régler avant d'ouvrir les comptes : les événements et les clubs ouverts aux
  mineurs (`docs/a-confirmer.md`) et le secret du second facteur, gardé tel quel (`docs/mise-en-ligne.md`, section 8).
  Une alerte de santé repère des mots français seulement (« douleur ») dans les notes d'une sortie.
- **Migration 0020** : elle efface les données de santé gardées sans accord. Sur une base déjà utilisée, vérifier d'abord
  la sauvegarde. Un aperçu hébergé qui a sa base l'appliquerait seul, à la fin de `npm run build`
  (`docs/plan-de-fusion.md`, section 5).
- **Limitation des tentatives** : avec PostgreSQL, elle est partagée par les instances et tient au redémarrage d'une
  instance, mais repart de zéro après un arrêt brutal de PostgreSQL ou un basculement vers un serveur de secours (table
  non journalisée) : au pire, une limite de plus passe. Avec le fichier JSON, elle reste en mémoire et repart de zéro
  au redémarrage. Elle compte par adresse IP : derrière un proxy mal réglé, toutes les personnes partagent la même
  limite (`docs/mise-en-ligne.md`, section 4). La limite de 3 courriels par heure et par compte est comptée en base.
- **Pages 404 rendues par le navigateur** : Next.js les envoie dans sa coquille d'erreur ; sans JavaScript, la page
  introuvable reste vide (statut 404 juste). Antérieur à l'interface anglaise ; cause non établie
  (`docs/decisions.md`, « Interface en anglais »).
- **Tâches planifiées** : elles tournent dans le processus de l'application. Au moins une instance doit les garder
  actives (`RUNAX_TACHES_INTERVALLE_S` différent de 0), sinon aucun courriel ne part et rien n'est purgé.
- **Interface anglaise partielle et non relue** : le mécanisme, la mise en page commune, l'accueil, les pages des
  comptes, les quatre pages légales, le plan du site, les questions fréquentes, le contact, l'abonnement, la rubrique
  S'entraîner, trois outils, l'import d'une sortie, le générateur de plan, la rubrique Apprendre, les cours, la
  vidéothèque, la rubrique Santé, la page de la communauté, la page d'une sortie partagée, le profil d'un membre, la
  sortie de Montréal et tout Mon espace existent, éteints par défaut (`RUNAX_LANGUES`). Allumer l'anglais sans relecture
  publierait une traduction non vérifiée. Les pages légales anglaises traduisent la version courte publiée : le juriste
  doit les relire avant l'ouverture de l'inscription en anglais, avec la question de la langue des conditions (Charte de
  la langue française, article 55 ; `docs/a-confirmer.md`, point 7), comme les textes anglais des accords (accord
  « santé », avertissement du coaching) : chaque accord garde la version et la langue du texte lu (migration 0018). Les
  deux fiches de santé marquées « à valider par un kinésithérapeute » le restent dans les deux langues : la relecture
  vaudra pour les deux ; de même, la sortie de Montréal reste « à confirmer » et un plan d'exemple « à valider par un
  entraîneur » dans les deux langues. Après une inscription en anglais, Mon espace s'ouvre en anglais. L'avertissement
  du coaching s'accepte dans la langue de la page. Une sortie importée depuis la page anglaise s'ouvre dans sa page
  anglaise, et son titre automatique reste dans la langue de l'import (« Other, December 10, 2026 ») ; un plan
  enregistré est gardé en français et montré dans la langue de la page ; si le générateur a changé depuis, la page
  anglaise le montre en français et le dit : toute correction du générateur qui change des plans aura cet effet sur ceux
  d'avant. La page Athlète et coach reste en français, signalée « FR » depuis les pages anglaises, jusqu'à la validation
  de son palmarès. Ce que les membres écrivent (sorties, commentaires, présentations) est montré tel quel, dans la
  langue où ils l'ont écrit : l'équipe modère donc des contenus en anglais dès que l'anglais est servi. Toutes les
  instances doivent servir les mêmes langues : les liens des courriels en dépendent, comme l'indice sous la langue des
  courriels. La parade à la navigation côté client entre deux langues (balise `a` et gardien) dépend du comportement de
  Next.js : après une mise à jour de Next.js, repasser `tests/e2e/langues.spec.ts` (`docs/decisions.md`, « Interface en
  anglais »).
- **Stockage fichier** : un seul processus et un dossier persistant ; pas d'hébergement sans état tant que PostgreSQL
  n'est pas hébergé.
- **Domaine** : un changement ne demande qu'un redémarrage (adresse lue au démarrage, vérifié). Le sous-domaine
  d'envoi et ses enregistrements DNS (SPF, DKIM, DMARC) dépendent du domaine final et demandent un accord écrit.
- **Sauvegardes** : rien n'est planifié ni copié hors site tant qu'aucun hébergeur ni stockage n'est choisi. La perte
  de la clé rend les sauvegardes illisibles (la garder dans deux endroits séparés). Les durées mesurées portent sur des
  données fictives et un serveur local : le RTO de 4 h reste à mesurer sur la plateforme hébergée. Après une
  restauration, la réapplication des suppressions de comptes (`npm run sauvegarde:suppressions`) dépend des journaux
  du serveur quand l'ancienne base est perdue : l'hébergeur doit les garder au moins 35 jours.
- **Durées de conservation** : proposées dans `lib/domain/conservation.ts`, appliquées par la purge, mais non validées
  par un juriste. Aucune purge des comptes inactifs n'existe : c'est une décision de RUNAX (délai, préavis).
- **Zones de confidentialité GPS** : gardées dans un seul navigateur ; elles ne suivent pas la personne sur un autre
  appareil et ne protègent que le tracé affiché par RUNAX, pas un fichier partagé ailleurs. Toute fonction future qui
  montrerait une trace doit passer par `masquerTrace` (`docs/conformite.md`, section C4).
- **Aucun test sur téléphone réel** (GPS, installation de l'application, écran verrouillé). L'installation et la page
  hors ligne n'ont été vérifiées qu'en mode avion simulé (`docs/liste-controle-manuelle.md`, section 5).
- **Application installable** : le stockage de fichiers techniques sans consentement préalable reste à confirmer par
  le juriste ; en cas de problème de cache chez les visiteurs, `RUNAX_PWA_DESACTIVEE=true` puis un redémarrage.
- **Brouillons juridiques et procédures non relus** : ils ne valent pas avis juridique. Ils révèlent des manques à
  trancher avant l'ouverture (suspension d'un compte, règles propres aux mineurs, signalement par une personne sans
  compte) : `docs/a-confirmer.md`, point 6. La suppression du compte d'un enfant par l'équipe est construite.
- **Suppression par l'équipe** : immédiate et définitive, sans corbeille. Seule la procédure (pseudo retapé, registre,
  identité vérifiée) protège d'une erreur ; une sauvegarde restaurée la réappliquerait.
- **GitHub Pages** : l'aperçu du 12 décembre 2026 reste publié depuis `gh-pages`. Plus rien ne le met à jour : `main` ne
  contient plus le fichier qui le reconstruisait. Le retirer est un choix à part (`docs/plan-de-fusion.md`).
- **Dossier du lot A** : la ligne de risque d'A4 « quota de minutes GitHub Actions à surveiller » est inexacte : le
  dépôt est public, les exécuteurs standard y sont gratuits.

## 8. Tâche suivante exacte

**Côté exploitant** : suivre `docs/mise-en-ligne.md` dans l'ordre (décider, faire relire, acheter, configurer, vérifier,
ouvrir) ; chaque achat, compte chez un fournisseur, changement de DNS, migration de données réelles, la fusion dans
`main` et la mise en production demandent un accord écrit.

**Côté code**, les manques connus sont listés dans `docs/mise-en-ligne.md`, section 8, avec leur échéance. Aucun n'attend
le code seul, sauf le chiffrement du secret du second facteur. Les autres suivent une décision : page Athlète et coach en
anglais (palmarès), suspension d'un compte, événements et mineurs, durée de garde d'un suivi terminé. Les choix de design
en attente sont dans `docs/directive-internationale.md`, section 9 bis.

Fait depuis la mise à jour précédente :

- **#136, Lighthouse sur la version réunie** : mesure et liste des pages dans `docs/mise-en-ligne.md`, point 5.6.
- **#138, textes juridiques** : la politique, le registre et l'EFVP couvrent les messages, les bilans, les clubs, le
  second facteur et le profil de coureur. Les conditions disaient encore qu'un coach ne voit pas les sorties : elles
  reprennent maintenant, mot pour mot, la liste lue avant d'accepter un suivi. Choix et raisons : `docs/decisions.md`,
  « Textes juridiques : corrections après relecture ».
- **#141 et #137, pages refaites** : Performance, Messages, Poste de pilotage, Académie, Profil de coureur, Clubs,
  Challenges et Événements existent dans les deux langues, avec des refus qui gardent la saisie, une suppression en deux
  gestes et des graphiques lisibles au téléphone. Aucune page lue par les membres ne reste en français seulement, sauf
  Athlète et coach. Choix et raisons : `docs/decisions.md`, « Pages refaites : corrections après relecture ».
- **#140, protection des données** : migrations 0019 et 0020 ; un seul circuit de signalement pour six contenus ; accord
  exprès « récupération » pour les bilans et les alertes de santé ; accès de l'équipe aux fils inscrits au journal ;
  limites, durées de conservation et départs d'un club. Avec PostgreSQL, appliquer les migrations 0019 et 0020 avant de
  démarrer. Choix et raisons : `docs/decisions.md`, « Protection des données : corrections après relecture ».
- **Réunion des deux versions**, sous le nom BENEX ATHLETIC : un commit de fusion à deux parents, aucun historique
  réécrit. Le dessin d'un tracé est calculé dans le navigateur (aucune position envoyée) ; la distance d'une pause n'est
  plus comptée ; l'en-tête tient sur une ligne à toutes les largeurs, ce que contrôle un nouveau parcours
  (`tests/e2e/entete.spec.ts`). Avec PostgreSQL, appliquer les migrations 0009 à 0018 avant de démarrer. Choix et
  raisons : `docs/decisions.md`, « Réunion des deux versions ».
- **Bandeau de témoins dès la lecture de la page** : il attendait l'application, vers 3 s sur un téléphone simulé en 4G
  lente, et recouvrait alors ce que la personne lisait déjà. Le serveur l'envoie maintenant masqué, et un court script
  le montre aussitôt et répond à ses boutons. Au clavier et au lecteur d'écran, il vient avant la page, au lieu d'après.
  Même preuve du choix, même version : personne n'a à répondre de nouveau. Choix et raisons : `docs/decisions.md`,
  « Bandeau de témoins dès la lecture de la page ».
- **Écrans étroits** : ce qui dépasse de l'écran ne se lit nulle part, et rien ne le signalait. Relevé sur 334 états
  d'écran ; à 320 px, 39 adresses sur 118 avaient un texte ou un bouton coupé, aucune maintenant. Les libellés passent à
  la ligne quand la place manque, et les textes français reçoivent leurs espaces insécables à l'affichage seulement : un
  plan enregistré garde son titre tel quel. Les parcours navigateur contrôlent maintenant ces coupures
  (`tests/e2e/controles.ts`). Aucune migration, aucune donnée changée. Choix et raisons : `docs/decisions.md`, « Écrans
  étroits : rien de coupé ».
- **Liste de mise en ligne et plan de fusion** : la liste (`docs/mise-en-ligne.md`) commence par un tableau des sept
  étapes et par ce qui peut avancer sans rien acheter ; elle demande d'abord de trancher le nom et la version, et une
  étape 4.0 réunit le code dans `main` avant tout déploiement. Le plan (`docs/plan-de-fusion.md`) est refait : il datait
  du 13 décembre, quand `main` contenait encore l'ancienne application. Rien n'est renommé, rien n'est fusionné. Choix
  et raisons : `docs/decisions.md`, « Deux versions de la plateforme ».
- **Titres et zones de page** : sept écrans sautaient un niveau de titre ou portaient deux zones de même nom, ce qui
  gêne les personnes qui se déplacent au lecteur d'écran. Relevé sur 372 états d'écran, corrigé, sans changement à
  l'écran ; les parcours navigateur demandent maintenant aussi les bonnes pratiques d'axe. Aucune migration, aucune
  donnée changée. Choix et raisons : `docs/decisions.md`, « Titres et zones de page ».
- **Espacement des écrans** (compte, Mon espace, communauté, équipe) : leurs blocs se touchaient, parce que titres,
  paragraphes et listes n'ont pas de marge à eux et que ces 35 pages n'avaient pas de rythme commun. Une règle par écran
  (`pile`, `app/styles/espace.css`) les espace ; mesuré sur 220 états, bureau et mobile : 1 058 blocs à moins de 8 px du
  précédent avant, aucun après. Corrigés en même temps : chiffres d'une sortie décalés sous leur libellé, date d'un
  commentaire rejetée au bord de la carte, bordure d'erreur absente des listes et des zones de texte ; les deux parties
  de Modération rapprochées ; minuteur, vidéothèque, semaines du plan d'exemple et en-tête des pages anglaises, seuls
  changements sur les pages publiques. Les parcours navigateur contrôlent maintenant ces écarts avec l'accessibilité
  (`tests/e2e/controles.ts`), y compris sur la modification d'une sortie, qu'aucun ne contrôlait. Deux textes de
  l'équipe ne supposent plus le genre de l'athlète. Aucune migration, aucune donnée changée. Choix et raisons :
  `docs/decisions.md`, « Espacement des écrans ».
- **Interface en anglais, 16e partie : page d'une sortie partagée et profil d'un membre** (éteinte par défaut) :
  `/en/communaute/sorties/…` et `/en/communaute/membres/…` répondent en anglais, hors indexation dans les deux langues.
  Toutes les pages lues par les membres existent maintenant en anglais, sauf Athlète et coach, qui attend la validation
  du palmarès. Cinq défauts corrigés dans les deux langues : un signalement ne part plus sous une raison que la personne
  n'a pas choisie ; chaque refus est sous le champ à corriger ; bloquer un membre ramène au fil avec une confirmation,
  au lieu de « Page introuvable » ; Mon profil montre aussitôt le lien vers la page publique, au bon pseudo ; une saisie
  refusée ne compte plus dans la limite des envois et reste dans le formulaire. Aucune migration. Choix et raisons :
  `docs/decisions.md`, « Échanges entre membres en anglais ».
- **Interface en anglais, 15e partie : modération et espace coach** (éteinte par défaut) : `/en/mon-espace/moderation`,
  `/en/mon-espace/coach` et le suivi d'une personne répondent en anglais, hors indexation dans les deux langues. Tout
  Mon espace existe maintenant en anglais. Les règles, les raisons et les états se lisent dans la langue de la page ;
  l'explication et la réponse de l'équipe, la contestation et les programmes sont montrés tels qu'écrits. Quand la
  personne visée reçoit ses courriels en anglais, les pages de l'équipe, qui restent en français, lui demandent d'écrire
  en anglais (règlement européen sur les services numériques, art. 17) ; RUNAX doit dire qui le fera
  (`docs/procedures/moderation.md`, section 4). Le formulaire d'un programme montre ses erreurs champ par champ dans les
  deux langues. Les conditions et la politique anglaises disent « measure » pour une mesure sur un profil, comme les
  écrans. Aucune migration. Choix et raisons : `docs/decisions.md`, « Mon espace en anglais, cinquième partie ».
- **Dates affichées : jour et heure de Montréal** : les pages qui donnent le jour d'un instant (partage, commentaire,
  proposition et programme du coach, adresse confirmée, décision de modération, signalement, compte créé, zone de
  confidentialité) écrivaient le jour UTC : une action faite un soir à Montréal portait la date du lendemain. Elles
  donnent maintenant le jour de Montréal (`formaterJour`). Le délai pour contester une décision est donné avec son heure
  de fin : la page promettait un jour de trop pour une décision prise un soir ; sa durée ne change pas. Partout où une
  heure est écrite (accords, courriels d'un changement, journal et avis de l'équipe), son fuseau est dit. Un test lit
  les sources et empêche le retour du jour UTC. Aucune donnée changée. Choix et raisons : `docs/decisions.md`, « Dates
  d'un instant : jour et heure de Montréal ».
- **Interface en anglais, 14e partie : Mon espace, quatrième partie** (éteinte par défaut) : les plans enregistrés
  (liste, plan, calendrier, modification, copie) et « Mon coaching » répondent sous `/en/mon-espace/plans…` et
  `/en/mon-espace/coaching`, hors indexation dans les deux langues. Un plan reste gardé en français : la page anglaise
  le régénère en anglais seulement si le générateur redonne exactement le plan gardé ; sinon elle le montre tel quel,
  marqué comme français, et le dit. L'avertissement de responsabilité du coaching se lit et s'accepte dans la langue de
  la page, et l'accord garde cette langue, sans nouvelle version du texte. Réponses, retours et refus que la personne
  peut recevoir suivent la langue de la page ; les programmes du coach sont montrés tels qu'écrits. La modération,
  l'espace coach et l'administration restent en français. Choix et raisons : `docs/decisions.md`, « Mon espace en
  anglais, quatrième partie ».
- **Générateur de plan : sortie longue du lundi** : une sortie longue choisie le lundi était ignorée (le lundi porte le
  numéro 0, que le générateur prenait pour une absence de choix) et tombait le dernier jour disponible. Une seule règle
  (`jourDeSortieLongue`) sert désormais au générateur et à la liste du formulaire, qui montre toujours le jour du plan,
  même quand le jour choisi a été décoché. Les plans enregistrés ne changent pas. Une question sur l'enchaînement d'une
  semaine à l'autre est posée au coach (`docs/a-confirmer.md`). Choix et raisons : `docs/decisions.md`, « Générateur de
  plan : sortie longue du lundi ».
- **Outil de migration : anciens signalements fermés** : l'outil (`lireFichierDonnees`) donne maintenant à un
  signalement fermé écrit avant la modération (C2), sans date de fermeture, sa date de création, comme l'application
  (`completerDonnees`) et la migration 0004. L'import de tels fichiers échouait sur une contrainte de la base, sans rien
  écrire. Un test compare désormais chaque champ que l'application complète à la valeur lue par l'outil, dans toutes les
  collections du fichier. Aucune donnée réelle n'est concernée. Choix et raisons : `docs/decisions.md`, « Outil de
  migration : champs ajoutés après coup ».
- **Interface en anglais, 13e partie : Mon espace, troisième partie** (éteinte par défaut) : la page Confidentialité et
  données répond sous `/en/mon-espace/confidentialite`, hors indexation dans les deux langues, et s'ouvre même sans
  accord à la nouvelle politique. L'accord « santé » est présenté et accepté dans la langue de la page : chaque texte
  d'accord existe en français et en anglais sous une même version, et chaque accord garde la langue du texte lu
  (migration 0018, colonne obligatoire ; les accords d'avant reçoivent « fr »). L'historique nomme les accords dans la
  langue de la page et les date à l'anglaise ; l'export donne la langue, le titre et le texte lu. Le mot qui confirme la
  suppression du compte suit la langue de la page (« SUPPRIMER », « DELETE »). Les liens du menu, de l'import, de la
  page d'une sortie et de la page du nouvel accord mènent à la page anglaise. La modération, « Mes plans » et le
  coaching restent en français, signalés « FR ». Choix et raisons : `docs/decisions.md`, « Mon espace en anglais,
  troisième partie ».
- **Interface en anglais, 12e partie : Mon espace, deuxième partie** (éteinte par défaut) : le profil (avec les membres
  bloqués), les connexions et la sécurité du compte répondent sous `/en/mon-espace/profil`, `/en/mon-espace/connexions`
  et `/en/mon-espace/securite`, hors indexation dans les deux langues. Formulaires, réponses du serveur, avis d'un
  changement d'adresse en attente (l'adresse n'entre jamais dans le texte analysé) et dates s'écrivent dans la langue de
  la page ; l'avis d'une mesure sur un profil aussi, sa langue étant devenue obligatoire. Débloquer un membre ramène à
  Mon profil dans sa langue. Les connexions gardent leurs noms de marque ; leurs états et descriptions sont traduits
  (Strava : jamais partagé avec d'autres membres ni utilisé par l'IA, dans les deux langues). La durée du lien de
  rétablissement vient de sa validité réelle (7 jours) au lieu d'être écrite dans le formulaire ; sous la langue des
  courriels, l'indice dit que la langue des pages se choisit à part quand l'anglais est servi. La confidentialité, la
  modération, « Mes plans » et le coaching restent en français, signalés « FR ». Choix et raisons : `docs/decisions.md`,
  « Mon espace en anglais, deuxième partie ».
- **Interface en anglais, 11e partie : Mon espace, première partie** (éteinte par défaut) : le tableau de bord, le
  journal, la nouvelle sortie, la page d'une sortie, sa modification et son partage répondent sous `/en/mon-espace/…`,
  hors indexation dans les deux langues comme hors du plan du site. Le menu s'écrit dans la langue de la page et
  reconnaît la page en cours ; les liens vers les pages de Mon espace restées en français (profil, connexions,
  confidentialité, modération, sécurité, « Mes plans », coaching) sont signalés « FR ». Nombres, dates, distances et
  allures s'écrivent à l'anglaise (« 10.2 km », « 5:09 /km ») ; le consentement au partage dit en anglais exactement ce
  que dit le français ; la confirmation et les refus du partage répondent dans la langue de la page, et la suppression
  ramène au journal de la même langue. La liste des pages traduites accepte un segment variable
  (« /mon-espace/sorties/[id] »), avec un test qui empêche une page sœur de devenir anglaise par mégarde. Après une
  inscription ou un import en anglais, Mon espace s'ouvre en anglais. Choix et raisons : `docs/decisions.md`, « Mon
  espace en anglais, première partie ».
- **Interface en anglais, 10e partie : générateur de plan** (éteinte par défaut) : le générateur répond sous
  `/en/entrainement/plans`, indexable comme en français : étapes, disciplines, objectifs nommés à l'anglaise
  (« 1,500 m », « Half marathon »), niveaux, jours, messages de la vérification et plan d'exemple (« Tuesday:
  Threshold », « Week 4 · lighter »), toujours marqué « Sample: to be approved by a coach before use », sans allure
  cible. L'enregistrement répond dans la langue de la page (invitation à se connecter, paramètres refusés, confirmation,
  limite de plans) ; le plan enregistré est gardé en français dans Mon espace, qui n'est pas traduit, et le lien « View
  my plans » est signalé « FR ». 32 des 33 pages de la carte du site existent en anglais ; seule la page Athlète et
  coach reste en français (palmarès à valider). Choix et raisons : `docs/decisions.md`, « Générateur de plan en
  anglais ».
- **Interface en anglais, 9e partie : import d'une sortie** (éteinte par défaut) : l'import répond sous
  `/en/outils/import`, hors indexation comme en français : choix exprès pour les positions GPS, zones de
  confidentialité, résumé du fichier (« 1.11 km », « 150 bpm », « 4 points out of 11 hidden ») et enregistrement dans le
  journal. Le formulaire d'une sortie et les messages de sa validation suivent la langue de la page ; le français reste
  mot pour mot celui d'avant. La sortie enregistrée s'ouvre dans Mon espace, en français ; les liens vers Mon espace
  sont signalés « FR ». 31 des 33 pages de la carte du site existent en anglais. Choix et raisons : `docs/decisions.md`,
  « Import en anglais ».
- **Interface en anglais, 8e partie : communauté** (éteinte par défaut) : la page de la communauté (fil des sorties
  partagées, invitation, règles, pagination) et la sortie de groupe gratuite de Montréal répondent sous `/en/…` ; la
  sortie garde la marque « To be confirmed » et n'ajoute aucun détail. Dans le fil anglais, les nombres, les pluriels
  (« 0 kudos · 0 comments »), les dates, les distances et les types de sortie s'écrivent à l'anglaise. La page d'une
  sortie partagée, le profil d'un membre et Mon espace restent en français ; leurs liens sont signalés « FR ». 30 des 33
  pages de la carte du site existent en anglais. Choix et raisons : `docs/decisions.md`, « Communauté en anglais ».
- **Interface en anglais, 7e partie : santé** (éteinte par défaut) : la rubrique Santé du coureur et ses quatre fiches
  répondent sous `/en/…`, en information générale, jamais un diagnostic. Les deux fiches marquées « À valider par un
  kinésithérapeute » gardent cette marque et la mention santé complète en anglais ; la relecture du kinésithérapeute
  vaudra pour les deux langues. Le lien « Health » de l'en-tête, l'accueil, l'assistant et la vidéothèque mènent maintenant aux
  pages anglaises ; 28 des 33 pages de la carte du site existent en anglais. Choix et raisons : `docs/decisions.md`,
  « Santé en anglais ».
- **Interface en anglais, 6e partie : cours et vidéothèque** (éteinte par défaut) : la rubrique Apprendre, ses six
  cours, la page Méthodes du monde et la vidéothèque répondent sous `/en/…`. La vidéothèque nomme ses thèmes dans la
  langue de la page, où se font aussi la recherche et le tri ; une entrée sans traduction fait échouer les tests au lieu
  de s'afficher en français. Les données structurées d'une fiche de cours anglaise donnent son adresse anglaise et la
  langue `en-CA`. Corrigé au passage, dans les deux langues : la vidéothèque annonçait que chaque contenu renvoie à sa
  fiche écrite, sans aucun lien ; chaque carte a maintenant le sien, décrit par son titre. La rubrique Santé reste en
  français. Choix et raisons : `docs/decisions.md`, « Cours en anglais ».
- **Interface en anglais, 5e partie : outils** (éteinte par défaut) : la rubrique S'entraîner, la page des outils, le
  chronomètre, le minuteur d'intervalles et le calculateur d'allure répondent sous `/en/…`. Centièmes, vitesses et
  distances s'écrivent à la manière de chaque langue (« 1:01.23 », « 12.0 km/h », « 1,500 m », « Half marathon ») ; les
  messages du minuteur tirent leurs bornes du code. Le générateur de plan et l'import d'une sortie restent en français :
  ils mènent à Mon espace. Corrigé au passage, en français : la carte du générateur annonçait « Quatre étapes » et des
  plans de « douze semaines ou moins » (il en a trois, pour des plans de 4 à 24 semaines, tirés du code), et la rubrique
  disait le suivi personnel et le calendrier pas encore ouverts. Choix et raisons : `docs/decisions.md`, « Outils en
  anglais ».
- **Interface en anglais, 4e partie : rubrique RUNAX** (éteinte par défaut) : le plan du site, les questions fréquentes,
  le contact et l'abonnement répondent sous `/en/…`. Chaque page de la carte du site a un titre anglais
  (`lib/navigation.ts`), affiché par le plan du site et la recherche de l'assistant ; le lien d'une page non traduite mène à la
  page française, signalée « FR ». Les montants et les taux de l'abonnement sont calculés par le code et écrits à la
  manière de chaque langue (« CA$40.24 », « GST (5%) ») ; le prix des questions fréquentes vient du code, l'adresse de
  contact de la configuration. Le contact reste hors indexation dans les deux langues. La page Athlète et coach reste en
  français : son palmarès attend la validation du coach. Choix et raisons : `docs/decisions.md`, « Rubrique RUNAX en
  anglais ».
- **Interface en anglais, 3e partie : pages légales** (éteinte par défaut) : politique de confidentialité, conditions
  d'utilisation, avertissement santé, licences et crédits répondent sous `/en/legal/…`. Chaque page traduit la version
  courte publiée en français, section pour section (`lib/contenu/legal-en.ts`), dit qu'elle est une traduction et
  renvoie à la version française. Durées de conservation, règles de la communauté (maintenant aussi en anglais dans le
  code, `REGLES_COMMUNAUTE_EN`) et prix viennent du code. Liens `hreflang` et plan du site dans les deux langues quand
  l'anglais est servi ; la mention santé suit la langue de la page. Depuis l'inscription et le nouvel accord en anglais,
  le lien de la politique mène à la page anglaise. À relire : la traduction, par le juriste, avec la question de la
  langue des conditions (`docs/a-confirmer.md`, point 7). Choix et raisons : `docs/decisions.md`, « Pages légales en
  anglais ».
- **Interface en anglais, 2e partie : comptes** (éteinte par défaut) : connexion, inscription, mot de passe oublié,
  nouveau mot de passe, confirmation de l'adresse, nouvelle adresse, « Ce n'était pas moi » et nouvel accord à la
  politique répondent sous `/en/…`, hors indexation et absents du plan du site. Les messages des formulaires et du
  serveur, les redirections et les noms des pays suivent la langue de la page. Un compte créé sur la page anglaise
  reçoit ses courriels en anglais ; leurs liens mènent aux pages anglaises si l'anglais est servi, sinon aux pages
  françaises. Les pages légales y étaient encore en français (traduites depuis, 3e partie ci-dessus). Corrigé au
  passage : l'erreur du champ « Mot de passe » de la connexion n'était pas affichée sous le champ. À relire : textes des
  comptes et noms des pays (`docs/a-confirmer.md`, point 7). Choix et raisons : `docs/decisions.md`, « Comptes en
  anglais ».
- **Interface en anglais, 1re partie** (éteinte par défaut) : `RUNAX_LANGUES` choisit les langues servies (français
  toujours ; une valeur inconnue empêche le démarrage). Avec `fr,en`, l'anglais vit sous `/en/…` : le proxy réécrit
  une page traduite vers la même route et pose la langue dans un en-tête qu'il écrase toujours. Traduits : la mise en
  page commune (en-tête, pied de page, bandeau de témoins, assistant, avis de politique, page introuvable) et l'accueil, sans
  relecture. Une page non traduite répond 404 sous `/en/…` avec un lien vers la version française ; depuis une page
  anglaise, un lien vers elle mène à la page française, signalée « FR », chargée en entier. Liens `hreflang`, plan du
  site et `robots.txt` dans les deux langues seulement si l'anglais est servi. Un second serveur de parcours tourne
  avec `fr,en`. À trancher : servir l'anglais ou non (D7), et relire les textes (`docs/a-confirmer.md`, point 7).
  Choix et raisons : `docs/decisions.md`, « Interface en anglais ».
- **Limitation des tentatives partagée** (migration 0008) : avec PostgreSQL, les tentatives (connexion, inscription,
  demandes de lien, signalements, commentaires, bravos, sorties, contestations, mot de passe actuel) sont comptées dans
  la base, sous un verrou par clé : plusieurs instances appliquent une seule limite, et une rafale simultanée ne la
  dépasse jamais (30 essais sur trois instances, limite 5 : 5 acceptés). Seule l'empreinte SHA-256 de la clé est
  gardée, une heure au plus (purge planifiée chaque minute), dans une table non journalisée dont le contenu n'entre
  dans aucune sauvegarde. Avec le fichier JSON, le compte reste en mémoire. Les brouillons juridiques (politique,
  registre T13 et T14) promettaient « jamais écrites sur disque » : ils sont corrigés ; la politique publiée sur le
  site n'en parle pas, aucun nouvel accord n'est demandé. À confirmer par le juriste : empreinte avec ou sans clé
  secrète (`docs/a-confirmer.md`). Choix et raisons : `docs/decisions.md`, « Limitation des tentatives partagée ».
- **Suite donnée à un profil signalé** (Administration › Signalements, migration 0007) : l'équipe remplace le pseudo
  par un pseudo neutre (`membre-` et six caractères tirés au hasard) ou retire la présentation, avec la règle et
  l'explication exigées pour tout retrait. Le compte, les sorties et les commentaires ne changent pas. La personne lit
  la décision dans Mon espace › Modération et peut la contester ; acceptée, la contestation rend le pseudo et la
  présentation, sauf ce qu'elle a remplacé entre-temps. Le pseudo retiré ne peut être repris par personne tant que la
  décision est en vigueur ; la présentation retirée est gardée jusqu'à la réponse à la contestation, ou 183 jours. La
  politique, les conditions, les brouillons juridiques, le registre (T10) et la procédure de modération suivent. À
  trancher : liste de pseudos interdits, suspension d'un compte (`docs/a-confirmer.md`). Choix et raisons :
  `docs/decisions.md`, « Mesures sur un profil signalé ».
- **Avis d'incident de confidentialité** (Administration › Avis d'incident, migration 0006) : l'équipe écrit le texte
  une fois, en français et en anglais, en six rubriques (ce que la loi demande dans l'avis), choisit tous les comptes
  ou une liste exacte, relit le courriel tel qu'il partira, puis confirme (case du registre et mot `ENVOYER`). Un
  message par compte, dans sa langue, sans lien, avec les coordonnées de la personne responsable de la protection des
  renseignements personnels ; l'envoi est inscrit au journal de l'équipe. Texte gardé 60 jours après l'envoi, repris
  dans l'export des données des comptes avisés ; version jamais envoyée retirée après 7 jours. La procédure
  d'incident (section 3.4) et le registre des traitements (T16) suivent. Choix et raisons : `docs/decisions.md`, « Avis
  d'incident de confidentialité ».
- **Changement de l'adresse courriel** (Mon espace › Sécurité, migration 0005) : demande avec le mot de passe actuel,
  lien valable 24 heures vers la nouvelle adresse, confirmation par un clic. L'ancienne adresse reçoit un avis avec un
  lien « Ce n'était pas moi », valable 7 jours, qui la rétablit avec un nouveau mot de passe et ferme toutes les
  sessions ; elle reste réservée au compte pendant ce temps. La conception proposée le 13 décembre a changé sur trois
  points : le lien de rétablissement (sans lui, quelqu'un qui connaît le mot de passe gardait le compte), l'ancienne
  adresse gardée dans l'avis puis dans le lien plutôt que dans une colonne du compte, et les noms
  (`changement-adresse`, `adresse-modifiee`, `retablissement-adresse`, `adresse-retablie`). Défaut antérieur corrigé au
  passage : l'administration exige maintenant une adresse confirmée. Choix et raisons : `docs/decisions.md`,
  « Changement de l'adresse courriel ».
- **Passage de design, partie décidée** : en-tête, boutons, cartes, panneaux et pied de page alignés sur la maquette
  validée ; ce qui attend une décision de RUNAX reste en l'état (`docs/decisions.md`, « Passage de design »).

Fait lors de la mise à jour du 13 décembre (22 h 05 UTC) :

- **Procédures de l'équipe** (`docs/procedures/`, en brouillon) : demandes d'exercice des droits (délais Loi 25 et
  RGPD, vérification de l'identité, tableau des droits, refus, registre), incidents de confidentialité (signaler,
  contenir, évaluer, aviser, clore, registre, exercice annuel) et modération (délais proposés, décisions,
  contestations, cas urgents, revue trimestrielle).
- **Outils de l'équipe** : `/administration/comptes` supprime un compte à la place de la personne (enfant sous l'âge
  minimal, personne qui ne peut plus se connecter), après une recherche exacte, le pseudo retapé et le registre coché,
  avec la même trace que la suppression faite par la personne ; `npm run sessions:revoquer -- --toutes` ferme toutes
  les sessions après une fuite possible.
- **Route de santé** (`/api/sante`) pour la surveillance de l'hébergeur : 200 « ok » ou 503 « indisponible », sans
  donnée ; vérifiée en arrêtant puis en relançant PostgreSQL sous le serveur construit.
- **Nouvel accord à la politique** : quand `POLITIQUE_VERSION` change, un compte sur une version antérieure doit
  l'accepter (`/compte/politique`) avant d'utiliser Mon espace ; l'export, le retrait d'un accord et la suppression du
  compte lui restent ouverts.
- **Liste de contrôle de mise en ligne** (`docs/mise-en-ligne.md`) et **plan de fusion** (`docs/plan-de-fusion.md`,
  simulation sans conflit : la fusion donnerait exactement le contenu de la branche).

Les **brouillons juridiques** (tâche #87) sont faits, dans `docs/juridique/`, en français et en anglais : politique de
confidentialité, conditions d'utilisation, règles pour les mineurs et registre des traitements (16 traitements, plus
ce qui se passe seulement dans le navigateur). Ils sont écrits à partir du code ; ce qui manque est marqué « à
compléter », « à décider » ou « à construire », avec des notes pour le juriste. Les durées de conservation (qui ont
maintenant une version anglaise dans `lib/domain/conservation.ts`), l'âge par pays, les règles de la communauté, les
textes des accords et le prix sont repris mot pour mot, et `tests/unit/juridique.test.ts` le vérifie. Les pages
`/legal/…` du site gardent leur version courte jusqu'à l'adoption des textes relus (`docs/juridique/README.md`).

La conformité dans le code (tâche #86) est faite, en visant le RGPD, qui couvre aussi la Loi 25 :

- **C4, positions GPS à l'import** : choix exprès avant tout import (« Ne pas utiliser les positions » ou « Utiliser les
  positions »), rien de coché d'avance ; sans accord, aucune position dans un calcul ou un
  affichage (distance tirée des totaux FIT ou TCX, ou saisie) ; zones de confidentialité et masque du début et de la fin
  (200 m par défaut) gardés dans le navigateur ; à l'enregistrement, seul un dessin sans latitude ni longitude, fait
  dans le navigateur, part au serveur ; fichier brut, positions et réglages non envoyés. Voir `docs/conformite.md`, section
  « Positions GPS à l'import », `lib/domain/confidentialite-gps.ts` et `lib/domain/trace-stockee.ts`.
- **C3, conservation** : durées dans un seul module (`lib/domain/conservation.ts`), purge planifiée des signalements
  fermés et des décisions levées (1 an) et du journal de l'équipe (2 ans), liste de la politique générée depuis le
  module ; ligne `runax:suppression-compte` dans le journal du serveur à chaque suppression de compte, et commande
  `npm run sauvegarde:suppressions` qui réapplique les suppressions après une restauration (testée sur une vraie
  restauration PostgreSQL ; `docs/sauvegardes.md`, étape 6).
- **C2, modération motivée** : règle et explication exigées pour masquer, exposé des motifs et contestation dans
  Mon espace › Modération, réponse de l'équipe dans `/administration/contestations`, suivi du signalement par la personne
  qui l'a envoyé, date de fermeture des signalements, migration 0004.
- **C1** : âge minimal par pays (13 à 16 ans, réglable, vérifié au démarrage), date de naissance jamais gardée ;
  registre des accords versionnés ; fréquence cardiaque gardée seulement avec l'accord « sante », effacée au retrait,
  invisible des autres ; avertissement du coaching accepté avec le suivi ; choix des témoins daté, redemandé après six
  mois ; export et suppression complétés.

Points laissés au juriste ou à RUNAX : `docs/a-confirmer.md` (durées, comptes inactifs, stockage local du choix GPS et
des fichiers de l'application installable, validation des procédures de `docs/procedures/` et tenue des registres,
EFVP).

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
RUNAX_EXERCICE_DATABASE_URL='postgresql://…/postgres' npm run sauvegarde:exercice -- --sorties 50000
npm run icones                           # seulement si scripts/marque.mjs change (icônes du site et de l'application)
```

Les bases de test locales doivent avoir un nom qui finit par `_test` ou `_e2e` : elles sont vidées à chaque série.
