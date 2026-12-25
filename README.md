# BENEX ATHLETIC — plateforme de course à pied

THE COMPLETE RUNNING ECOSYSTEM. Train smarter. Run stronger. Go further.

Les huit espaces, le nom public et l’offre de coaching humain à 35 $ CA par mois (avant taxes) sont décrits dans [`docs/architecture-benex.md`](docs/architecture-benex.md).

Plateforme francophone (Montréal) pour apprendre à courir, s'entraîner avec méthode et prendre soin de son corps :
cours, vidéothèque, plans d'exemple, outils de calcul, repères santé, journal de sorties et communauté. Piste, route et trail.

> **État : aperçu non publié.** Rien n'est en ligne officiellement, aucun paiement n'est actif, aucun déploiement n'a été fait.
> Le site est en `noindex` tant que `NEXT_PUBLIC_INDEXABLE` n'est pas `true`.

## Ce qui fonctionne aujourd'hui

| Zone                                                                          | État                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages de contenu (six fiches de cours, méthodes, santé, athlète, FAQ, légal)  | Publiées en aperçu                                                                                                                                                                                                                                                                                                                |
| Chronomètre, minuteur d'intervalles, calculateur d'allure (estimation Riegel) | Fonctionnels, calculs dans le navigateur                                                                                                                                                                                                                                                                                          |
| Import de sortie GPX, TCX, FIT                                                | Analyse dans le navigateur, après un choix exprès : avec ou sans les positions ; zones de confidentialité gardées sur l'appareil ; à l'enregistrement, seul un dessin sans coordonnées, fait dans le navigateur, est envoyé ; fréquence cardiaque gardée **seulement avec l'accord santé**                                        |
| Générateur de plan                                                            | Plans **d'exemple** uniquement, à valider par un entraîneur                                                                                                                                                                                                                                                                       |
| Vidéothèque                                                                   | Catalogue avec états réels ; **aucune vidéo publiée**                                                                                                                                                                                                                                                                             |
| Abonnement 35 $ CA HT (40,24 $ TTC au Québec)                                 | Affiché, **paiement non activé**                                                                                                                                                                                                                                                                                                  |
| Bandeau de témoins, assistant (désactivé par défaut)                          | Fonctionnels ; choix des témoins daté, redemandé après six mois                                                                                                                                                                                                                                                                   |
| Comptes membres                                                               | Inscription (pays et âge minimal de 13 à 16 ans selon le pays ; date de naissance non gardée), connexion, profil, accords datés (fréquence cardiaque, bilans de récupération, avertissement du coaching), nouvel accord demandé quand la politique change, export JSON, suppression. Mots de passe hachés. **Aperçu, non ouvert** |
| Journal de sorties                                                            | Saisie, modification, suppression. Sortie **privée par défaut**, partage vers les membres sur choix                                                                                                                                                                                                                               |
| Communauté                                                                    | Fil des sorties partagées, bravos, commentaires, signalement, blocage ; décision de retrait motivée, mesures sur un profil signalé (pseudo neutre, présentation retirée), contestation et suivi du signalement dans Mon espace › Modération. **Aperçu, non ouverte**                                                              |
| Administration des signalements                                               | Réservée à l'équipe (`RUNAX_ADMIN_EMAILS`) : signalements, contestations, journal des décisions, avis aux personnes touchées par un incident de confidentialité                                                                                                                                                                   |
| Connexions aux montres (Garmin, COROS, Polar, Suunto, Strava)                 | **Non connectées** ; écran d'état seulement, aucune clé demandée                                                                                                                                                                                                                                                                  |
| Application mobile (App Store, Google Play)                                   | **Non publiée**                                                                                                                                                                                                                                                                                                                   |
| Deuxième facteur de connexion                                                 | Facultatif, activé depuis Sécurité : code d'une application d'authentification, codes de secours                                                                                                                                                                                                                                  |
| Suivi en direct d'une sortie                                                  | Chronomètre et distance dans le navigateur, position demandée après accord ; jamais partagé. Essai dehors sur téléphone à faire                                                                                                                                                                                                   |
| Performance, bilans, alertes, rappels                                         | Calculs sur le journal de la personne ; repères indicatifs, aucune décision automatique. Bilans et alertes de santé **seulement avec un accord exprès**, effacés à son retrait                                                                                                                                                    |
| Coach et athlète                                                              | Suivi accepté par l'athlète, programmes publiés, messages entre les deux (l'équipe peut les ouvrir ; chaque ouverture est inscrite au journal), proposition d'allure à accepter                                                                                                                                                   |
| Abonnements entre membres, clubs, challenges, événements                      | Classements sur les sorties partagées seulement ; signalés et modérés comme une sortie ; hors indexation. **Aperçu, non ouverts**                                                                                                                                                                                                 |
| Challenges collectifs, partenaires et tirages                                 | Total du groupe, semaines, règlement versionné ; marques à l'accord signé, codes et tirages d'essai. **Aucun partenaire, aucun concours réel**                                                                                                                                                                                    |
| Récap de course                                                               | Un mois ou une année du journal, en pages ; image verticale dessinée dans le navigateur, sans pseudo ni lieu au départ                                                                                                                                                                                                            |
| Performance Lab                                                               | Temps estimés en fourchette, mesures chiffrées **avec un accord exprès**, deux sorties ou deux périodes côte à côte, rapport figé. Chaque nombre dit s'il est mesuré, déclaré ou estimé. Tests, coach et courses : à venir                                                                                                        |
| Application installable depuis le navigateur                                  | Manifeste, icônes, page hors ligne ; **aucune page gardée sur l'appareil**. Essais sur téléphone à faire                                                                                                                                                                                                                          |

## Démarrer

```bash
npm ci
cp .env.example .env.local      # aucun secret n'est requis pour l'aperçu
npm run dev                     # http://localhost:3000
```

Les comptes et les sorties sont enregistrés dans `.donnees/` (ignoré par git). `RUNAX_DATA_DIR` change cet emplacement ;
`RUNAX_ADMIN_EMAILS` liste les adresses qui accèdent à l'administration (signalements, contestations, coachs, comptes,
avis d'incident, journal des décisions).

## Commandes

| Commande                          | Rôle                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Serveur de développement                                                                                      |
| `npm run build` / `npm start`     | Build de production et serveur                                                                                |
| `npm run lint`                    | ESLint (règles Next.js, `no-explicit-any` en erreur)                                                          |
| `npm run typecheck`               | TypeScript en mode strict                                                                                     |
| `npm run format:check`            | Prettier                                                                                                      |
| `npm test`                        | Tests unitaires : domaine, règles de compte et de communauté, stockage, carte du site                         |
| `npm run verif`                   | Termes interdits, prix, fichiers publics permis, icônes                                                       |
| `npm run e2e`                     | Tests de bout en bout sur bureau et mobile, après `npm run build` (voir ci-dessous)                           |
| `npm run verif:demarrage`         | Refus de démarrer si l'adresse, les courriels (production) ou le stockage sont mal réglés                     |
| `npm run test:postgres`           | Tests PostgreSQL (schéma, dépôts, démarrage) sur la base de `RUNAX_TEST_DATABASE_URL`                         |
| `npm run db:migrer`               | Applique les migrations de `db/migrations/` à la base de `RUNAX_DATABASE_URL`                                 |
| `npm run donnees:migrer`          | Migration fichier ↔ PostgreSQL, données fictives seulement (`docs/migration-donnees.md`)                      |
| `npm run donnees:repetition`      | Répétition de cette migration, deux fois, dans des bases jetables                                             |
| `npm run sauvegarde:creer`        | Sauvegarde chiffrée (PostgreSQL ou fichier) et rotation (`docs/sauvegardes.md`)                               |
| `npm run sauvegarde:controler`    | Alerte si la dernière sauvegarde est absente, trop vieille ou abîmée                                          |
| `npm run sauvegarde:restaurer`    | Restauration vérifiée dans une base vierge (ou un dossier vide)                                               |
| `npm run sauvegarde:lister`       | Sauvegardes présentes dans `RUNAX_SAUVEGARDE_DOSSIER`                                                         |
| `npm run sauvegarde:suppressions` | Après une restauration, supprime à nouveau les comptes supprimés depuis la sauvegarde                         |
| `npm run sauvegarde:exercice`     | Exercice de restauration chronométré, données fictives, bases jetables                                        |
| `npm run sessions:revoquer`       | Avec `-- --toutes`, ferme toutes les sessions (`docs/procedures/incidents-confidentialite.md`)                |
| `npm run donnees:rechiffrer`      | Réécrit les données chiffrées avec la nouvelle clé, ou efface celles d'une clé perdue (`docs/sauvegardes.md`) |
| `npm run demonstration`           | Remplit un stockage vide de comptes et de challenges d'exemple (`docs/challenges.md`)                         |
| `npm run connecteur:essai`        | Envoie un message signé au connecteur d'essai d'un serveur local (`docs/connecteurs.md`)                      |
| `npm run icones`                  | Produit les icônes du site et de l'application (`docs/application-installable.md`)                            |
| `npm run qualite`                 | Lint, typecheck, tests, vérification de marque et build                                                       |

`npm run e2e` démarre le serveur construit sur le port 3100, avec des données de test dans `.donnees-e2e/` (vidées à
chaque série). Les comptes de test ont des courriels sur le domaine `.test` et des pseudos préfixés par `test-`.

L'intégration continue (`.github/workflows/plateforme-ci.yml`) lance ces parcours à chaque envoi, dans le job `parcours`,
après le contrôle de démarrage, en parallèle du job `qualite`. Un échec fait échouer la vérification ; le rapport HTML et les traces sont alors conservés
14 jours dans les artefacts de l'exécution.

Le job `postgres` démarre un PostgreSQL 16 jetable, applique les migrations deux fois (la seconde ne doit rien faire),
puis lance `npm run test:postgres` : schéma, migrations, contrôle de démarrage et les mêmes suites de dépôts, de coaching
et de plans que sur le fichier JSON. Il répète ensuite deux fois la migration des données, sur des données fictives
(`npm run donnees:repetition`) et fait un exercice de restauration chronométré : sauvegarde chiffrée, restauration dans
une base vierge, vérification de chaque table et refus attendus (`npm run sauvegarde:exercice`). Il construit enfin la
plateforme et la fait tourner sur PostgreSQL : contrôle de
démarrage (une base migrée démarre, une base sans migration est refusée), puis les parcours navigateur
(`RUNAX_STOCKAGE=postgres`). Sans base, ces tests échouent au lieu d'être sautés (`RUNAX_EXIGER_POSTGRES=1`). En local,
sans `RUNAX_TEST_DATABASE_URL`, ils sont sautés.

Le stockage par défaut reste le fichier de `RUNAX_DATA_DIR`. `RUNAX_STOCKAGE=postgres` et `RUNAX_DATABASE_URL`
choisissent PostgreSQL (voir `.env.example`) : le serveur refuse alors de démarrer si la base ne répond pas ou si son
schéma n'est pas à jour. Pour les parcours en local sur PostgreSQL, une base migrée dont le nom finit par `_e2e` ou
`_test` (elle est vidée à chaque série) :
`RUNAX_STOCKAGE=postgres RUNAX_DATABASE_URL=… npm run e2e`. Aucune base hébergée n'existe et aucune donnée réelle n'a été
migrée.

## Structure

- `app/` : routes (App Router) et styles (`app/styles/*.css`). Le conteneur de chaque écran de compte, de Mon espace, de la communauté et de l'équipe porte la classe `pile`, qui espace ses blocs.
- `app/[...slug]/` : pages de contenu rendues depuis le registre `lib/contenu/`.
- `app/compte/`, `app/mon-espace/`, `app/communaute/`, `app/administration/` : comptes, journal, communauté et administration.
- `components/` : interface, outils, en-tête et pied, bandeau, assistant, et formulaires des comptes, du journal et de la communauté.
- `lib/domain/` : logique pure et testée (temps, allures, plan, traces GPX/TCX/FIT et confidentialité des positions, validation, règles de compte, de sortie et de communauté).
- `lib/serveur/` : stockage fichier, dépôts (`depots/` : interface, adaptateurs JSON et PostgreSQL, choix du stockage), mots de passe, sessions, limitation des tentatives, comptes, journal, communauté, droits d'accès.
- `lib/serveur/courriel/` : couche d'envoi des courriels (console, mémoire, SMTP), sa configuration et les gabarits français et anglais.
- `lib/serveur/securite-compte.ts`, `lib/serveur/file-courriels.ts`, `lib/serveur/taches.ts` : confirmation et changement de l'adresse (avec le lien « Ce n'était pas moi » envoyé à l'ancienne), mot de passe oublié et changé, file d'envoi et tâches planifiées (envoi, purges selon les durées de `lib/domain/conservation.ts`). Aucun message réel ne part tant qu'aucun fournisseur n'est configuré.
- `instrumentation.ts` : contrôles au démarrage du serveur (adresse publique, courriels, stockage, état de la base PostgreSQL, âges minimaux, langues servies), puis démarrage des tâches planifiées.
- `lib/ecosysteme/marque.ts` : nom public (BENEX ATHLETIC, choisi le 22 décembre 2026) et signature. `lib/plateforme.ts` : adresse publique et domaine principal, lus dans la configuration ; le domaine reste à choisir, et le fixer ne change pas le code (`docs/deploiement.md`, section « Domaine »).
- `lib/actions/` : actions serveur des formulaires. Chacune vérifie elle-même l'identité et les droits.
- `lib/connexions/` : état des connexions aux montres (aucune connexion active).
- `lib/contenu/` : textes des pages et catalogue de vidéos. Toute page publiée y figure et dans `lib/navigation.ts`. Traductions anglaises : pages légales (`legal-en.ts`), questions fréquentes, contact et sortie de Montréal (`runax-en.ts`), rubrique S'entraîner et page des outils (`entrainement-en.ts`), rubrique Apprendre, cours et Méthodes du monde (`apprendre-en.ts`), textes de la vidéothèque (`videos-en.ts`), rubrique Santé et ses fiches (`sante-en.ts`). Écrire les textes français avec des espaces ordinaires : `lib/i18n/typographie.ts` pose les insécables.
- `public/` : icônes de l'application, page hors ligne et service worker (`sw.js`) ; liste fermée, contrôlée par `npm run verif`. `app/manifest.ts` produit le manifeste et `components/layout/ServiceWorker.tsx` enregistre le service worker (`docs/application-installable.md`).
- `proxy.ts` : adresses françaises sans préfixe (`/fr/…` redirige vers l'adresse sans préfixe), pages anglaises sous `/en/…` réécrites vers la même route avec la langue dans un en-tête (seulement si `RUNAX_LANGUES` sert l'anglais), et en-têtes de sécurité, avec un nonce CSP par requête.
- `lib/i18n/` et `components/i18n/` : langues servies, pages traduites (l'accueil, les pages des comptes, les pages légales, le plan du site, les questions fréquentes, le contact, l'abonnement, la rubrique S'entraîner, trois outils, la rubrique Apprendre, les cours, la vidéothèque, la rubrique Santé, la page de la communauté, la page d'une sortie partagée, le profil d'un membre, la sortie de Montréal, l'import d'une sortie, le générateur de plan et tout Mon espace : tableau de bord, journal, sortie, profil, connexions, sécurité, confidentialité et données, plans enregistrés, coaching, modération, espace coach), langue de la requête, liens qui suivent la langue de la page, liens placés dans une phrase traduite (`riche.tsx`), sélecteur de langue (`docs/deploiement.md`, section « Langues »). Les textes traduits sont dans `messages/` et `lib/i18n/textes/` ; `remplir.ts` y place les nombres (marques `{nom}`) et accorde un texte à un nombre (`accorder`).
- `scripts/verif-marque.mjs` : garde-fous de marque et de contenu ; `scripts/marque.mjs` : dessin des icônes et fichiers publics permis ; `scripts/generer-icones.mjs` : production des icônes.
- `scripts/verifier-demarrage.mjs` : démarre le serveur construit avec plusieurs configurations de courriel et de stockage.
- `db/migrations/` : schéma PostgreSQL, en fichiers SQL numérotés ; `scripts/db-migrer.mjs` les applique une seule fois chacun.
- `lib/serveur/migration/` : migration des données entre le fichier et PostgreSQL (analyse, empreintes, transfert) ; `scripts/migrer-donnees.ts` en est la commande, `scripts/repeter-migration.mjs` la répétition, `scripts/donnees-fictives.ts` le générateur de données fictives.
- `lib/serveur/sauvegarde/` : sauvegardes chiffrées (AES-256-GCM), manifestes, rotation, contrôle, restauration vérifiée et réapplication des suppressions de comptes (`suppressions.ts`, à partir des lignes écrites par `lib/serveur/journal-suppressions.ts`) ; `scripts/sauvegarde.ts` en est la commande, `scripts/exercice-restauration.ts` l'exercice chronométré.
- `scripts/chargeur-ts.mjs` : permet à Node d'exécuter ces scripts TypeScript sans compilation.
- `tests/partages/` : suites de tests communes aux deux adaptateurs (contrat des dépôts, coaching, plans enregistrés, écritures simultanées, conformité, modération, conservation).
- `tests/postgres/` : tests du schéma, des migrations, du démarrage et des suites partagées, chacun dans un schéma PostgreSQL temporaire.
- `docs/` : architecture, déploiement, mise en ligne, conformité, points à confirmer, feuille de route ; `docs/procedures/` : procédures de l'équipe (demandes de droits, incidents, modération), en brouillon ; `docs/juridique/` : brouillons juridiques en français et en anglais (politique, conditions, mineurs, registre des traitements), tenus cohérents avec le code par `tests/unit/juridique.test.ts`.

## Règles de contenu et de données

- Aucune fausse photo, aucun faux témoignage, aucun faux membre, aucune vidéo présentée comme tournée.
- Les allures cibles ne sont confirmées que si le coach les a validées.
- Les éléments de santé sont de l'information générale, jamais un diagnostic.
- Une sortie est privée par défaut. Elle n'est partagée qu'après un choix explicite et avec une case de consentement.
- Les fichiers importés sont lus dans le navigateur. Leurs positions ne servent qu'après un choix exprès et ne quittent jamais l'appareil, suivi en direct compris : seul un dessin du tracé, sans latitude ni longitude ni les 200 premiers et derniers mètres, peut être enregistré.
- Les données issues de Strava ne sont jamais affichées à d'autres personnes ni utilisées par l'IA.
- L'application installable ne garde aucune page sur l'appareil : seulement la page hors ligne et des fichiers techniques identiques pour tous.
- Aucun secret dans le dépôt : les clés vont dans les variables d'environnement serveur (voir `.env.example`, noms seulement).

## Documentation

- [Architecture](docs/architecture.md)
- [Déploiement](docs/deploiement.md)
- [Mise en ligne : liste de contrôle ordonnée](docs/mise-en-ligne.md)
- [Migration des données](docs/migration-donnees.md)
- [Sauvegardes et restauration](docs/sauvegardes.md)
- [Application installable et page hors ligne](docs/application-installable.md)
- [Challenges collectifs](docs/challenges.md), [clubs](docs/clubs.md), [partenaires et tirages](docs/partenaires.md), [récap de course](docs/recap.md), [services connectés](docs/connecteurs.md), [indicateurs de l'équipe](docs/indicateurs.md) et [API de lecture](docs/api.md)
- [Livraison des challenges](docs/livraison-challenges.md) et [ce qui est démontré, essai par essai](docs/challenges-verification.md)
- [Performance Lab : méthodes, sources et décisions](docs/performance-lab.md)
- [Coût d'hébergement estimé](docs/cout-hebergement.md)
- [Conformité (Loi 25, santé, données)](docs/conformite.md)
- [Brouillons juridiques en français et en anglais, à faire relire](docs/juridique/README.md)
- Procédures de l'équipe, en brouillon : [demandes de droits](docs/procedures/demandes-droits.md), [incidents de confidentialité](docs/procedures/incidents-confidentialite.md), [modération](docs/procedures/moderation.md)
- [Points à confirmer et décisions à prendre](docs/a-confirmer.md)
- [Feuille de route](docs/feuille-de-route.md)
- [Journal des choix techniques](docs/decisions.md)
- [Passation : état, décisions, risques, tâche suivante](docs/passation.md)

## Archive

L'application précédente (Node, SQLite, PWA) est conservée sur la branche `archive-avant-refonte-application`
(commit `36ebab7`). Rien n'a été supprimé sans sauvegarde.
