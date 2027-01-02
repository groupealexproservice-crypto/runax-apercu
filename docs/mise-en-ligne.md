# Mise en ligne : liste de contrôle

_Mise à jour : 29 décembre 2026. D'après ce dépôt, rien de cette liste n'est encore fait. Chaque étape qui achète un
service, crée un compte chez un fournisseur, touche au DNS, migre des données réelles, met en production ou fusionne
dans `main` demande l'accord écrit de RUNAX : elle est marquée **(accord écrit)**._

La liste suit l'ordre dans lequel les choses dépendent les unes des autres. Elle renvoie aux documents qui donnent le
détail au lieu de le répéter. Le fondateur a demandé que `runax.ca` serve cette plateforme, sans laisser la boutique
Shopify sur ce domaine. Ce changement n’est pas fait : voir `docs/mise-en-ligne-runax-ca.md`. Le DNS et la boutique
ne se modifient pas sans la personne autorisée.

## En bref

| Étape                        | Qui                                                            | Ce qu'il faut obtenir                                                                      | Ce qui l'attend                        |
| ---------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------- |
| 1. Décider                   | RUNAX                                                          | Adresse du site, identité légale, responsable des renseignements personnels, équipe, logo  | Tout le reste                          |
| 2. Faire relire              | Personne chargée de l'EFVP, juriste, physiothérapeute, coach   | EFVP faite, textes juridiques adoptés, contenus de santé et palmarès validés               | Le choix des fournisseurs, l'ouverture |
| 3. Acheter (accord écrit)    | RUNAX                                                          | Domaine, hébergement, base et stockage des copies à Montréal, Amazon SES, coffre de la clé | La configuration                       |
| 4. Configurer (accord écrit) | RUNAX pour les accords et les secrets, la personne qui déploie | Code fusionné dans `main`, DNS, variables, base, sauvegardes, surveillance                 | Les vérifications                      |
| 5. Vérifier                  | Équipe                                                         | Dix contrôles réussis sur l'hébergement, site non indexé                                   | L'ouverture                            |
| 6. Ouvrir (accord écrit)     | RUNAX                                                          | Textes adoptés en ligne, comptes de test retirés, indexation ouverte                       | Les membres                            |
| 7. Tenir                     | Équipe                                                         | Contrôles de chaque mois, de chaque trimestre et de chaque année                           |                                        |

**À commencer tout de suite, sans rien acheter** : choisir l'adresse du site (point 1.1) ; nommer le responsable de la
protection des renseignements personnels (1.3) et lancer l'EFVP (2.1), dont dépend le choix des fournisseurs ; faire
valider les contenus de santé et le palmarès (2.3 et 2.4) ; fournir le logo (1.7).

**Prêt à envoyer** : les brouillons juridiques, le registre et le brouillon d'EFVP couvrent depuis le 23 décembre ce
que la version réunie recueille (2.1 et 2.2).

**Avant d'acheter le nom de domaine** : faire vérifier que le nom est libre (marques de commerce, registre des
entreprises).

## 1. Décider (RUNAX)

1. **Nom et domaine**. Le nom public est **RUNAX** et le domaine officiel, `runax.ca`, servi à la racine ; `www` y renvoie
   (décidé le 27 décembre 2026). Reste à choisir l'hébergeur (`docs/operations/infrastructure-runax-ca.md`) et le sous-domaine d'envoi des
   courriels (par exemple `courriel.<domaine>`, décision D16). `docs/deploiement.md`, « Domaine ».
2. **Prix** : décidé le 22 décembre 2026. Le coaching coûte 35 $ CA par mois, avant taxes, à la place des offres à 109 $
   et 199 $. Reste à confirmer le prix des formations avant toute vente. `docs/a-confirmer.md`, point 2.
3. **Identité et contacts** : dénomination légale, forme, adresse et NEQ ; responsable de la protection des
   renseignements personnels (nom, fonction, courriel) ; adresse de contact publique ; adresse postale.
   `docs/juridique/README.md`, « Ce que RUNAX doit fournir ».
4. **Équipe** : les adresses de `RUNAX_ADMIN_EMAILS` ; qui modère, qui traite les demandes de droits, qui gère un
   incident et qui le remplace. Les trois procédures (`docs/procedures/`) attendent ces noms.
5. **Choix soulevés par les brouillons juridiques** : comptes inactifs (purge ou non, délai, préavis) ; suspension d'un
   compte ; mineurs (« 18 ans ou plus ? » à l'inscription, coaching, offres payantes, sorties en groupe, événements et
   clubs créés par des membres) ; durées de conservation proposées. `docs/a-confirmer.md`, points 6 et « Comptes et communauté ».
6. **Fournisseurs** : l'hébergeur de l'application, le fournisseur PostgreSQL à Montréal (D4, choisi après l'EFVP du
   point 2.1) et le stockage externe des copies chiffrées, à Montréal.
7. **Contenus et apparence** : palmarès validé par le coach ; détails de la sortie gratuite de Montréal, s'il faut la
   publier (à reporter dans les deux langues : `lib/contenu/runax.ts` et, si l'anglais est servi,
   `lib/contenu/runax-en.ts`) ; logo officiel intégré
   (`docs/archives/runax-logo-officiel.svg`, tracés vérifiés par `npm run verif`) ; thème de départ, sombre aujourd'hui (`lib/theme.ts`), que chaque
   personne peut changer ; photo d'accueil facultative, à vous, avec l'accord des personnes visibles.
8. **Anglais** (D7) : le servir à l'ouverture, ou plus tard. Ce que lisent les visiteurs et les membres est traduit,
   sauf la page Athlète et coach, à traduire une fois son palmarès validé ; les pages de l'équipe restent en français. Rien n'est servi en anglais tant que `RUNAX_LANGUES` est
   vide. Si l'anglais est servi, dire qui relit les textes (point 2.5) et qui, dans l'équipe, écrit en anglais les
   décisions de modération adressées aux personnes qui reçoivent leurs courriels en anglais
   (`docs/procedures/moderation.md`, section 4). `docs/a-confirmer.md`, point 7.
9. **Partenaires et concours** : le site peut ouvrir sans. Une première marque demande un accord signé ; un lot, un avis
   juridique et cinq autres validations écrites (`docs/partenaires.md`, `docs/a-confirmer.md`).

## 2. Faire évaluer et relire

1. **EFVP** (évaluation des facteurs relatifs à la vie privée) : obligatoire avant l'ouverture des comptes et de la
   communauté (Loi 25). Elle porte sur les fournisseurs du point 1.6, les lieux d'hébergement, les transferts hors
   Québec, la communauté, les positions GPS, la fréquence cardiaque, les bilans de récupération et les messages. Un
   premier brouillon existe (`docs/juridique/efvp.fr.md`, `pia.en.md`) ; à compléter, faire relire et signer.
   `docs/conformite.md`.
2. **Juriste** : les brouillons de `docs/juridique/` (français et anglais) avec leurs « Notes pour le juriste », la
   table des âges par pays, les textes des accords, les durées de conservation et les trois procédures de
   `docs/procedures/`. Les marques `[À CONFIRMER]`, `[À DÉCIDER]` et `[À COMPLÉTER]` donnent la liste des questions.
3. **Physiothérapeute** : les contenus de santé et de prévention (`lib/contenu/sante.ts`). Si l'anglais est servi, la
   version anglaise (`lib/contenu/sante-en.ts`) suit le texte français phrase pour phrase : à relire avec lui. Les deux
   fiches marquées « À valider par un kinésithérapeute » gardent cette marque dans les deux langues tant que la
   relecture n'est pas faite.
4. **Coach** : le palmarès, les repères d'allure publiés et une règle du générateur de plan : deux séances dures
   peuvent-elles se suivre d'une semaine à l'autre ? `docs/a-confirmer.md`, « Coach et palmarès ».
5. **Textes anglais**, si l'anglais est servi (point 1.8), par une personne dont l'anglais est la langue de travail :
   - les pages : `lib/contenu/*-en.ts` et `lib/i18n/textes/` ;
   - les libellés et les messages des formulaires : `messages/en.json` ;
   - les règles, raisons, états et noms affichés : `lib/domain/` (`moderation.ts`, `communaute.ts`, `coaching.ts`,
     `consentements.ts`, `conservation.ts`, `messages-coach.ts`, `pilotage.ts`, `recuperation.ts`, `academie.ts`,
     `videotheque.ts`, `sorties.ts`, `intervalles.ts`, `riegel.ts`, `plan.ts`, `age.ts`) et `lib/navigation.ts`.

   Les pages légales et les textes des accords (`lib/contenu/legal-en.ts`, `lib/domain/consentements.ts`) sont à faire
   relire par le juriste avant d'ouvrir l'inscription en anglais, avec la question de la langue des conditions
   (`docs/a-confirmer.md`, point 7). Le texte anglais d'un accord n'a jamais été présenté : le corriger avant
   l'ouverture ne change pas sa version. Quand la version longue des brouillons sera adoptée, les deux langues seront
   remplacées ensemble.

## 3. Acheter et ouvrir les comptes chez les fournisseurs (accord écrit pour chaque ligne)

| Élément                          | Ce que le code exige                                                                                                                                                                                             | Détail                                       |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| 3.1 Nom de domaine               | Un gestionnaire DNS qui permet les enregistrements TXT et CNAME du sous-domaine d'envoi                                                                                                                          | `docs/deploiement.md`                        |
| 3.2 Hébergement de l'application | Node 22.13 ou plus, `npm ci`, `npm run build`, `npm start` ; un processus qui reste actif (pas de fonctions sans état) ; HTTPS ; tâches planifiées ; journaux gardés au moins 35 jours ; lieu à fixer par l'EFVP | `docs/deploiement.md`, `docs/sauvegardes.md` |
| 3.3 Base PostgreSQL gérée        | À Montréal (D4), version 16 conseillée (celle des tests), connexion chiffrée vérifiée (`sslmode=verify-full`), sauvegardes automatiques de 14 jours et restauration à un instant donné                           | `docs/deploiement.md`, `docs/sauvegardes.md` |
| 3.4 Amazon SES, `ca-central-1`   | Sous-domaine d'envoi vérifié, sortie du bac à sable, identifiants SMTP (D3)                                                                                                                                      | `docs/deploiement.md`                        |
| 3.5 Stockage externe des copies  | À Montréal, garde de 30 jours qui empêche la suppression avant terme, écriture réservée à la tâche de sauvegarde                                                                                                 | `docs/sauvegardes.md`                        |
| 3.6 Coffre pour la clé           | Deux personnes ont accès à la clé des sauvegardes, hors de l'hébergeur                                                                                                                                           | `docs/sauvegardes.md`                        |

Coût estimé avec les tarifs publics : 41 $ CA par mois pour ouvrir, 186 $ CA avec un serveur de secours
(`docs/cout-hebergement.md`).

Ne pas acheter pour l'ouverture : Supabase (non utilisé), Stripe (paiements non activés), un fournisseur de vidéo
(aucune vidéo publiée), les accès aux montres connectées, une application dans un magasin d'applications.

## 4. Configurer

### 4.0 Code à déployer (accord écrit)

1. Fusionner la branche de travail, où les deux versions sont réunies, dans `main` (`docs/plan-de-fusion.md`,
   section 6). Vérifier d'abord, chez chaque hébergeur relié au dépôt, que `main` n'est pas déployée automatiquement :
   la fusion vaudrait mise en production.
2. Ne déployer qu'un commit de `main` dont la CI est verte, et noter son empreinte : c'est elle qui permet de revenir en
   arrière. **Si la nouvelle version change le schéma, ce retour n'existe plus** : un défaut se corrige par une nouvelle
   version, sur la même base (`docs/operations/retour-application.md`).
3. Répéter la mise en ligne et son retour en local, avec les deux versions exactes, avant de toucher à l'hébergeur :

   ```bash
   RUNAX_REPETITION_DATABASE_URL=postgres://postgres@localhost:5432/postgres \
     node scripts/repeter-mise-en-ligne.mjs --commit <nouvelle> --precedent <version en service>
   ```

   La commande construit les deux versions, crée deux bases jetables, migre, démarre, vérifie, sauvegarde, restaure et
   revient en arrière, puis supprime ces bases. Elle chronomètre chaque étape et finit en échec si l'une rate. Il faut
   PostgreSQL 16 sur la machine : une adresse distante est refusée. Dernière répétition,
   le 28 décembre 2026 : 11 étapes sur 11 en 12 s sans changement de schéma, 12 sur 12 en 23 s avec six migrations.

### 4.1 DNS (accord écrit)

1. Faire pointer l'hôte du site vers l'hébergeur, selon ses instructions ; HTTPS actif.
2. Sous-domaine d'envoi : les enregistrements DKIM fournis par SES ; si un domaine d'expédition personnalisé (« MAIL
   FROM ») est choisi dans SES, ses enregistrements MX et SPF ; un enregistrement DMARC pour le sous-domaine (commencer
   par une politique d'observation, puis la durcir une fois les rapports propres). Les valeurs exactes sont données par
   SES. Aucun envoi ne se fait depuis le domaine principal (D16).
3. L'en-tête `Strict-Transport-Security` (`next.config.ts`) impose HTTPS pendant deux ans à l'hôte du site et à ses
   sous-domaines : n'ouvrir le site qu'une fois le certificat en place et renouvelé automatiquement.

### 4.2 Variables chez l'hébergeur

Toutes les valeurs se saisissent dans le tableau de bord de l'hébergeur, jamais dans le dépôt. Liste complète et
commentaires : `.env.example`.

| Groupe                     | Variables et valeurs                                                                                                                                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Environnement et domaine   | `RUNAX_ENVIRONNEMENT=production` ; `NEXT_PUBLIC_SITE_URL=https://www.<domaine>` ; `RUNAX_DOMAINE_PRINCIPAL` seulement si le site n'est ni sur le domaine principal ni sur `www` ; `NEXT_PUBLIC_INDEXABLE=false`                                                                       |
| Stockage                   | `RUNAX_STOCKAGE=postgres`, sans quoi le serveur s'arrête ; `RUNAX_DATABASE_URL` avec `sslmode=verify-full`                                                                                                                                                                            |
| Courriels                  | `RUNAX_COURRIEL_MODE=smtp` ; `RUNAX_COURRIEL_EXPEDITEUR` sur le sous-domaine d'envoi ; `RUNAX_SMTP_HOTE=email-smtp.ca-central-1.amazonaws.com` ; `RUNAX_SMTP_UTILISATEUR` ; `RUNAX_SMTP_MOT_DE_PASSE` ; `RUNAX_COURRIEL_DOMAINES_AUTORISES` vide                                      |
| Équipe et contacts         | `RUNAX_ADMIN_EMAILS` ; `PRIVACY_OFFICER_NAME` ; `PRIVACY_OFFICER_EMAIL` ; `CONTACT_EMAIL`                                                                                                                                                                                             |
| Âge minimal                | `RUNAX_AGE_MINIMUM_PAR_PAYS` et `RUNAX_AGE_MINIMUM_AUTRES` vides (table du dépôt) ou réglés selon l'avis du juriste                                                                                                                                                                   |
| Langues                    | `RUNAX_LANGUES` vide (français seulement) tant que l'anglais n'est pas décidé et relu (points 1.8 et 2.5) ; `fr,en` pour le servir                                                                                                                                                    |
| Sauvegardes                | `RUNAX_SAUVEGARDE_DOSSIER` (hors du répertoire de l'application) ; `RUNAX_SAUVEGARDE_CLE` ; `RUNAX_SAUVEGARDE_ALERTE_COURRIEL` ; `RUNAX_SAUVEGARDE_PG_BIN` si `pg_dump` n'est pas de la version du serveur                                                                            |
| Tâches planifiées          | `RUNAX_TACHES_INTERVALLE_S` vide (60 s) ; au moins une instance doit les garder actives                                                                                                                                                                                               |
| Laissés à `false` ou vides | `RUNAX_ASSISTANT`, `STRIPE_PAYMENTS_ENABLED`, `GPS_FEATURE_ENABLED` (sans effet aujourd'hui), `RUNAX_PWA_DESACTIVEE`, `RUNAX_CONCOURS_REELS` (point 1.9) ; clés Supabase, Stripe et vidéo ; `RUNAX_CONNECTEUR_ESSAI_SECRET` (rempli, il empêche le serveur de démarrer en production) |

### 4.3 Base et tâches

1. `npm run db:migrer`, puis `npm run db:migrer -- --verifier` (`docs/deploiement.md`, « Base PostgreSQL »). La
   migration 0020 efface les bilans de récupération, les alertes de santé et les messages automatiques gardés sans
   accord : une base neuve n'en a pas ; sur une base déjà utilisée, vérifier d'abord la sauvegarde
   (`docs/sauvegardes.md`, « Avant une migration »).
2. Planifier chez l'hébergeur : `npm run sauvegarde:creer` chaque jour, `npm run sauvegarde:controler -- --alerter`
   chaque heure, la copie vers le stockage externe ; surveiller les codes de sortie (`docs/sauvegardes.md`). Une fois le
   journal des révocations activé, ajouter `npm run revocations -- etat --alerter --toutes-les 15`, toutes les 15 minutes, avec
   les réglages que le prochain démarrage lira (`docs/operations/sec-p0b-journal-revocations.md`, « Marge de l'avertissement »).
3. Régler la garde des journaux du serveur à 35 jours au moins, ou leur export quotidien vers le stockage externe : ils
   servent à réappliquer les suppressions de comptes après une restauration.
4. Proxy : il doit ajouter l'adresse du client à la fin de `X-Forwarded-For`. Le code retient le dernier maillon de cet
   en-tête (`lib/serveur/requete.ts`) : derrière deux proxys (par exemple un réseau de diffusion devant l'hébergeur),
   le dernier maillon serait celui du premier proxy, et toutes les personnes partageraient la même limite de
   tentatives. Dans ce cas, adapter ce fichier avant l'ouverture.
5. Surveillance : faire interroger `/api/sante` chaque minute par l'hébergeur ou un service de surveillance. La route
   répond 200 `{"etat":"ok","commit":"<sha>"}` quand le stockage répond, 503 `{"etat":"indisponible","commit":"<sha>"}` sinon ; alerter l'équipe
   après deux échecs de suite. La cause est dans le journal du serveur (lignes `runax:sante`).

## 5. Vérifier sur l'hébergement, avant l'ouverture

Le site reste en `noindex` pendant toute cette étape. Les comptes créés pour vérifier sont des comptes de test
identifiables (pseudo en `test-`), créés avec l'accord écrit puisque le site est joignable (`docs/deploiement.md`,
« Ne jamais faire sans validation »), et supprimés au point 6.3.

1. **Refus de démarrer** : retirer une variable obligatoire (par exemple `RUNAX_SMTP_MOT_DE_PASSE`), redémarrer : le
   serveur doit s'arrêter en nommant la variable. La remettre et redémarrer.
2. **Courriels réels** (après l'autorisation écrite de l'envoi réel, D3-b et D16-b) : confirmation de l'adresse et mot
   de passe oublié vers une boîte de l'équipe ; dans l'en-tête reçu, SPF, DKIM et DMARC doivent être « pass ». Changer
   l'adresse d'un compte de test vers une seconde boîte de l'équipe : le lien arrive à la nouvelle, l'avis à l'ancienne
   avec le lien « Ce n'était pas moi » et l'adresse de `CONTACT_EMAIL` ; rétablir ensuite l'ancienne depuis ce lien.
   Tester aussi l'alerte des sauvegardes.
3. **Restauration** : exercice complet sur la plateforme hébergée, avec le volume réel, chronométré jusqu'à la copie
   fermée, en quarantaine (la remise en service attend SEC-P0-B, le RTO de 4 h n'est donc pas encore démontré) ; réappliquer une suppression faite après la sauvegarde
   (`npm run sauvegarde:suppressions`). `docs/sauvegardes.md`, étapes 1 à 7.
4. **Limite de tentatives derrière le proxy** : depuis une même connexion, envoyer 21 fois le formulaire d'inscription
   sans le remplir correctement : la 21e réponse doit être « Trop de créations de compte depuis cette connexion ».
   Depuis une autre connexion (un téléphone sur le réseau mobile), le formulaire doit répondre normalement. Sinon,
   revoir le point 4.3.4. Avec plusieurs instances, la 21e réponse doit rester un refus, quelle que soit l'instance
   qui répond : le compte des tentatives est partagé dans la base (PostgreSQL seulement).
5. **En-têtes de sécurité** : la politique de sécurité du contenu, avec son nonce, et les autres en-têtes de
   `next.config.ts` et `proxy.ts` doivent arriver jusqu'au navigateur, sans être retirés par l'hébergeur.
6. **Lighthouse** sur les pages publiques, bureau et mobile. Mesure locale du 24 décembre 2026 (Lighthouse 13.8, build de
   production du commit `8ad2aca`, une page à la fois) sur vingt pages : performance de 100 sur ordinateur et de 98 à 100
   sur téléphone simulé ; accessibilité et bonnes pratiques à 100 partout ; plus grand élément affiché en 0,8 à 0,9 s sur
   téléphone et 0,2 à 0,3 s sur ordinateur ; aucun décalage de mise en page. Le score SEO (66, et 63 pour la connexion)
   ne sera significatif qu'une fois l'indexation ouverte : c'est le seul audit en échec, et il est voulu. Pages
   mesurées : accueil, espaces, espace athlète, académie, un cours, méthodes du monde, vidéos, entraînement, plans,
   outils, allure, santé, un article de prévention, communauté, sortie de Montréal, athlète et coach, abonnement,
   contact, connexion et confidentialité.
7. **Vérifications manuelles** : clavier, lecteur d'écran et vrais téléphones Android et iPhone, installation de
   l'application, page hors ligne, import d'un fichier GPS sur le téléphone (`docs/liste-controle-manuelle.md`) ; suivi
   en direct d'une sortie, dehors, sur un parcours dont la distance est connue, avec une pause, puis avec l'écran
   verrouillé. Un GPS simulé ne vaut pas cet essai.
8. **Outils de l'équipe** : chaque adresse de `RUNAX_ADMIN_EMAILS` crée son compte, confirme son adresse par le lien
   reçu et voit alors l'administration (sans adresse confirmée, aucun droit d'équipe) ; un compte
   de test est supprimé depuis Administration › Comptes et l'entrée apparaît au journal des décisions ; un fil de test
   ouvert depuis Administration › Messages y apparaît aussi ;
   `npm run sessions:revoquer -- --toutes` déconnecte bien tout le monde (`docs/procedures/`).
9. **Dépendances** : `npm audit --omit=dev` juste avant l'ouverture ; mettre à jour toute dépendance touchée par une
   vulnérabilité connue avant d'ouvrir. Mesure locale le 22 décembre 2026 : aucune vulnérabilité connue, dépendances
   de développement comprises.
10. **Langues** : avec `RUNAX_LANGUES` vide, `/en` répond 404 en français et aucune page ne contient de lien `hreflang`.
    Si l'anglais est servi, vérifier ce qui dépend de l'hébergement ; le reste est contrôlé à chaque envoi par
    `tests/e2e/langues.spec.ts`, sur un serveur réglé en `fr,en` :
    - `/en` répond en anglais (`lang="en-CA"`) et le sélecteur mène d'une langue à l'autre, sur la même page ;
    - `/en/athlete-et-coach` répond 404 en anglais, avec un lien vers la version française ;
    - une inscription faite en anglais ouvre Mon espace en anglais, et le lien du courriel de confirmation mène à la
      page anglaise ;
    - avec plusieurs instances, toutes ont la même valeur de `RUNAX_LANGUES` : les liens des courriels en dépendent ;
    - une fois l'indexation ouverte (section 6), `/sitemap.xml` donne les deux versions des pages publiques, sans
      l'import d'une sortie, le contact ni Mon espace.

## 6. Ouvrir (accord écrit)

1. **Adopter les textes relus** : remplacer les pages `/legal/confidentialite` et `/legal/conditions`, publier les
   règles pour les mineurs, changer `POLITIQUE_VERSION` et `POLITIQUE_CHANGEMENTS` et, si leurs textes changent, la
   version des accords (`docs/juridique/README.md`, « Après la relecture »). Les comptes existants (de test, à ce
   stade) devront accepter la nouvelle version à leur prochaine visite.
2. **Données réelles** : seulement s'il y en a à reprendre, migration après la porte G5, selon
   `docs/migration-donnees.md` (l'outil refuse aujourd'hui toute donnée qui n'est pas fictive).
3. **Retirer les comptes de test** créés au point 5, depuis Administration › Comptes.
4. **Prouver la mise en ligne**, dès que le DNS a changé (`docs/operations/bascule-runax-ca.md`) :
   `node scripts/verifier-mise-en-ligne.mjs https://runax.ca --commit <version servie>`, lancé depuis ce même commit, avec
   `--langues fr` si l'anglais n'est pas servi. Tant que la commande ne finit pas avec le code 0, ne pas annoncer que le
   site est en ligne. En cas d'échec : les quatre fiches `docs/operations/retour-*.md`.
5. **Ouvrir l'indexation** : `NEXT_PUBLIC_INDEXABLE=true`, puis redémarrer : la valeur est lue au démarrage du serveur
   (`lib/config.ts`). Vérifier ensuite `robots.txt`, `sitemap.xml` et la balise `robots` de l'accueil.
6. **Surveiller** les 48 premières heures : journaux du serveur, file des courriels, alertes des sauvegardes,
   signalements.

## 7. Après l'ouverture

- **Procédures** : demandes de droits sous 30 jours, incidents de confidentialité (évaluation sous 24 h, avis selon la
  loi), délais de modération (`docs/procedures/`).
- **Chaque mois** : `npm audit --omit=dev`, et mise à jour des dépendances touchées par une vulnérabilité connue.
- **À chaque changement de la politique** : changer `POLITIQUE_VERSION` et décrire ce qui change
  (`POLITIQUE_CHANGEMENTS`) ; chaque compte devra accepter la nouvelle version à sa prochaine visite
  (`docs/juridique/README.md`, « Après la relecture »).
- **Chaque trimestre** : exercice de restauration (`docs/sauvegardes.md`) ; revue de la modération
  (`docs/procedures/moderation.md`, section 8).
- **Chaque année** : exercice d'incident (`docs/procedures/incidents-confidentialite.md`, section 5) ; mise à jour de
  l'EFVP et du registre des traitements quand une fonction change le traitement des données.

### Témoin des révocations injoignable au redémarrage

Vaut une fois le journal des révocations activé (`docs/operations/sec-p0b-journal-revocations.md`). Il ne l'est pas
aujourd'hui. Le témoin est le dossier `RUNAX_REVOCATIONS_DOSSIER` : il garde, hors de la base, la preuve de chaque retrait.

**La règle : sans témoin lisible, le serveur ne démarre pas.** Le site reste fermé et rien n'est écrit. On rend le dossier ;
on ne contourne pas le contrôle. Un serveur déjà en marche continue : les retraits ont lieu, leur preuve attend dans la
base. Ne pas le redémarrer avant le retour du dossier.

La raison est dans le journal du serveur, après `[démarrage] Journal des révocations refusé :`

| Raison écrite                                                  | Ce que c'est                                      | Quoi faire                                                                                                                                                                                                                |
| -------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « témoin des révocations injoignable »                         | Le dossier manque ou ne se lit pas                | Étapes 1 à 4                                                                                                                                                                                                              |
| « témoin incomplet ou différent de la base à l’entrée … »      | Souvent un point de montage vide, sans son disque | Étapes 1 à 4 ; disque bien en place : étape 5                                                                                                                                                                             |
| « cette base porte un journal, et ses réglages sont absents »  | Les variables `RUNAX_REVOCATIONS_…` manquent      | Les remettre, puis étape 3                                                                                                                                                                                                |
| « ancre périmée : les retraits faits après … sont inconnus »   | L'ancre des réglages a plus de 26 heures          | Régler `RUNAX_REVOCATIONS_ANCRE` sur la dernière ligne `runax:revocations-ancre` du journal du serveur, puis étape 3. Arrêt de plus de 26 heures : `docs/operations/sec-p0b-gardiens-de-cles.md`, « Après un arrêt long » |
| « aucune ancre dans les réglages »                             | `RUNAX_REVOCATIONS_ANCRE` est vide                | Même geste                                                                                                                                                                                                                |
| « … dans le futur : horloge reculée … »                        | L'heure de la machine est fausse, ou l'a été      | L'hébergeur corrige l'heure, puis étape 3                                                                                                                                                                                 |
| Toute autre raison, dont « base plus ancienne que son témoin » | La base ou le témoin n'est pas le bon             | Ne rien relancer : RUNAX décide, `docs/sauvegardes.md`, étapes 1 à 7                                                                                                                                                      |

**Qui fait quoi**

1. **La personne qui déploie** note la raison et l'heure, prévient RUNAX, puis regarde si le disque du témoin est monté et si
   l'application peut le lire et y écrire.
2. **L'hébergeur** rend le disque, avec son contenu. Personne ne crée de dossier vide à sa place.
3. **La personne qui déploie** lance `npm run revocations -- etat`, qui n'écrit rien. Réponse « base plus ancienne que son
   témoin » : lancer une fois `npm run revocations -- resoudre`, qui applique un retrait coupé par la panne et laisse une base
   ancienne refusée. Redémarrer seulement sur « La base et son témoin concordent. »
4. **RUNAX** annonce l'arrêt aux membres s'il dure, et garde la date, la raison et la durée.
5. **Dossier perdu pour de bon : RUNAX décide par écrit.** Si la base n'a pas été restaurée, la personne qui déploie met à la
   place du dossier un double de la copie gardée hors de l'hébergement, règle `RUNAX_REVOCATIONS_ANCRE` sur la dernière ligne
   `runax:revocations-ancre` du journal du serveur, lance `npm run revocations -- reparer`, puis reprend à l'étape 3. Base
   restaurée, ou autre réponse : le site reste fermé, `docs/sauvegardes.md`, étapes 1 à 7.

**Ne pas faire** : retirer les variables pour démarrer, créer un dossier vide, changer la clé, lancer `reparer` sans la
décision de l'étape 5.

**Comment vérifier**

- `npm run revocations -- etat` : « La base et son témoin concordent. », code 0.
- Au redémarrage : aucune ligne `[démarrage] Journal des révocations refusé`, et `/api/sante` répond 200.
- Dans l'heure : une nouvelle ligne `runax:revocations-ancre`, à l'heure du jour.
- `npm run revocations -- copier --vers <dossier>` : code 0, aucune entrée en désaccord, illisible ou disparue.

Le refus, le retour du dossier et la reprise depuis la copie sont joués sur les deux stockages
(`tests/partages/temoin-injoignable.ts`). **Reste à faire avant l'activation** : jouer cette page une fois sur l'hébergement
choisi.

## 8. Ce qui manque encore dans le code

Aucun de ces points n'empêche d'ouvrir un aperçu non indexé ; chacun doit être tranché avant le moment indiqué.

| Manque                                                                                                                                                        | Avant                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Suspension d'un compte                                                                                                                                        | selon la décision du point 1.5                      |
| Outil de l'équipe pour rendre son adresse à une personne, passé les 7 jours du lien « Ce n'était pas moi » (elle ne peut aujourd'hui que supprimer le compte) | à décider : cas rare, l'avis part dès le changement |
| Page Athlète et coach en anglais                                                                                                                              | la validation du palmarès (points 1.7 et 1.8)       |
| Secret du second facteur gardé tel quel dans la base : le chiffrer avec une clé gardée hors de la base (`lib/serveur/second-facteur.ts`)                      | l'ouverture des comptes                             |
| Taxes calculées par le site pour le Québec seulement, à confier ou non à Stripe Checkout. Le délai d’appel Stripe est de 10 s ; le paiement reste coupé.      | l'activation du paiement                            |
| Durée de conservation des messages et programmes d'un suivi terminé                                                                                           | la décision du point 1.5                            |
