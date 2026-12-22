# Mise en ligne : liste de contrôle

_Brouillon du 13 décembre 2026. Rien de cette liste n'est fait. Chaque étape qui achète un service, crée un compte chez
un fournisseur, touche au DNS, migre des données réelles, met en production ou fusionne dans `main` demande l'accord
écrit de RUNAX : elle est marquée **(accord écrit)**._

La liste suit l'ordre dans lequel les choses dépendent les unes des autres : décider, faire relire, acheter, configurer,
vérifier sur l'hébergement, ouvrir, puis tenir. Elle renvoie aux documents qui donnent le détail au lieu de le répéter.

Le nom reste **RUNAX** ; seule l'extension du domaine est à choisir (`runax.<extension>`). Le domaine `runax.ca` et la
boutique Shopify actuelle ne sont pas concernés par cette liste et ne doivent pas être modifiés sans accord écrit.

## 1. Décider (RUNAX)

1. **Domaine** : l'extension, l'hôte du site (`www.runax.<extension>` ou un autre sous-domaine) et le sous-domaine
   d'envoi des courriels (par exemple `courriel.runax.<extension>`, décision D16). `docs/deploiement.md`, « Domaine ».
2. **Prix** : le forfait affiché à 35 $ CA HT par mois remplace-t-il les offres de coaching à 109 et 199 $ CA par mois,
   ou s'y ajoute-t-il ? Aucun prix n'a été modifié dans le code. `docs/a-confirmer.md`, point 2.
3. **Identité et contacts** : dénomination légale, forme, adresse et NEQ ; responsable de la protection des
   renseignements personnels (nom, fonction, courriel) ; adresse de contact publique ; adresse postale.
   `docs/juridique/README.md`, « Ce que RUNAX doit fournir ».
4. **Équipe** : les adresses de `RUNAX_ADMIN_EMAILS` ; qui modère, qui traite les demandes de droits, qui gère un
   incident et qui le remplace. Les trois procédures (`docs/procedures/`) attendent ces noms.
5. **Choix soulevés par les brouillons juridiques** : comptes inactifs (purge ou non, délai, préavis) ; suspension d'un
   compte ; mineurs (« 18 ans ou plus ? » à l'inscription, coaching, offres payantes, sorties en groupe) ; durées de
   conservation proposées. `docs/a-confirmer.md`, points 6 et « Comptes et communauté ».
6. **Fournisseurs** : l'hébergeur de l'application, le fournisseur PostgreSQL à Montréal (D4, choisi après l'EFVP du
   point 2.1) et le stockage externe des copies chiffrées, à Montréal.
7. **Contenus** : palmarès validé par le coach ; détails de la sortie gratuite de Montréal, s'il faut la publier (à
   reporter dans les deux langues : `lib/contenu/runax.ts` et, si l'anglais est servi, `lib/contenu/runax-en.ts`).
8. **Anglais** (D7) : le servir à l'ouverture, ou plus tard. Le mécanisme est construit et éteint ; la mise en page
   commune, l'accueil, les pages des comptes, les quatre pages légales, le plan du site, les questions fréquentes, le
   contact, l'abonnement, la rubrique S'entraîner, trois outils (chronomètre, minuteur d'intervalles, calculateur
   d'allure), la rubrique Apprendre avec ses six cours et la page Méthodes du monde, la vidéothèque, la rubrique Santé
   avec ses quatre fiches, la page de la communauté, la page d'une sortie partagée (bravos, commentaires, signalement),
   le profil d'un membre, la sortie de Montréal (toujours « à confirmer »), l'import d'une sortie, le générateur de plan
   et tout Mon espace (tableau de bord, menu, journal, nouvelle sortie, page d'une sortie, sa modification et son
   partage ; profil, connexions et sécurité du compte ; confidentialité et données, avec les textes anglais des
   accords ; plans enregistrés et coaching ; modération et espace coach) sont traduits ; la page Athlète et coach, à
   traduire une fois son palmarès validé, et les pages de l'équipe restent en français. Si l'anglais est servi, prévoir
   qui, dans l'équipe, écrit en anglais les décisions de modération adressées aux personnes qui reçoivent leurs
   courriels en anglais (`docs/procedures/moderation.md`, section 4). `docs/a-confirmer.md`, point 7.

## 2. Faire évaluer et relire

1. **EFVP** (évaluation des facteurs relatifs à la vie privée) : obligatoire avant l'ouverture des comptes et de la
   communauté (Loi 25). Elle porte sur les fournisseurs du point 1.6, les lieux d'hébergement, les transferts hors
   Québec, la communauté, les positions GPS et la fréquence cardiaque. `docs/conformite.md`.
2. **Juriste** : les brouillons de `docs/juridique/` (français et anglais) avec leurs « Notes pour le juriste », la table
   des âges par pays, les textes des accords, les durées de conservation et les trois procédures de
   `docs/procedures/`. Les marques `[À CONFIRMER]`, `[À DÉCIDER]` et `[À COMPLÉTER]` donnent la liste des questions.
3. **Physiothérapeute** : les contenus de santé et de prévention (`lib/contenu/sante.ts`). Si l'anglais est servi, la
   version anglaise (`lib/contenu/sante-en.ts`) suit le texte français phrase pour phrase : à relire avec lui. Les deux
   fiches marquées « À valider par un kinésithérapeute » gardent cette marque dans les deux langues tant que la
   relecture n'est pas faite.
4. **Coach** : le palmarès et les repères d'allure publiés.
5. **Textes anglais**, si l'anglais est servi (point 1.8) : relecture des libellés et des messages des comptes, du
   formulaire et du partage d'une sortie et du générateur de plan (`messages/en.json`), des pages traduites
   (`lib/i18n/textes/`, `lib/contenu/legal-en.ts`, `lib/contenu/runax-en.ts`, `lib/contenu/entrainement-en.ts`,
   `lib/contenu/apprendre-en.ts`, `lib/contenu/videos-en.ts`, `lib/contenu/sante-en.ts`), des noms des thèmes de la
   vidéothèque (`lib/domain/videotheque.ts`), des noms des types de sortie (`lib/domain/sorties.ts`), des règles de la
   communauté, des états d'une contestation ou d'un signalement et de l'avis d'une mesure sur un profil
   (`lib/domain/moderation.ts`), des raisons d'un signalement (`lib/domain/communaute.ts`), des statuts et des avis du
   coaching (`lib/domain/coaching.ts`), des messages du minuteur d'intervalles (`lib/domain/intervalles.ts`), des noms
   des distances du calculateur d'allure (`lib/domain/riegel.ts`), des titres anglais de la carte du site
   (`lib/navigation.ts`) et des noms des pays (`lib/domain/age.ts`) par une personne dont l'anglais est la langue de
   travail. Les pages légales anglaises, traduction de la version courte publiée en français, sont à faire relire par le
   juriste avant d'ouvrir l'inscription en anglais, avec la question de la langue des conditions (`docs/a-confirmer.md`,
   point 7), comme les textes anglais des accords (`lib/domain/consentements.ts`) : le texte anglais n'a jamais été
   présenté, le corriger avant l'ouverture ne change pas sa version. Quand la version longue des brouillons sera
   adoptée, les deux langues seront remplacées ensemble.

## 3. Acheter et ouvrir les comptes chez les fournisseurs (accord écrit pour chaque ligne)

| Élément                      | Ce que le code exige                                                                                                                                                                                             | Détail                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Nom de domaine               | Un gestionnaire DNS qui permet les enregistrements TXT et CNAME du sous-domaine d'envoi                                                                                                                          | `docs/deploiement.md`                        |
| Hébergement de l'application | Node 22.13 ou plus, `npm ci`, `npm run build`, `npm start` ; un processus qui reste actif (pas de fonctions sans état) ; HTTPS ; tâches planifiées ; journaux gardés au moins 35 jours ; lieu à fixer par l'EFVP | `docs/deploiement.md`, `docs/sauvegardes.md` |
| Base PostgreSQL gérée        | À Montréal (D4), version 16 conseillée (celle des tests), connexion chiffrée vérifiée (`sslmode=verify-full`), sauvegardes automatiques de 14 jours et restauration à un instant donné                           | `docs/deploiement.md`, `docs/sauvegardes.md` |
| Amazon SES, `ca-central-1`   | Sous-domaine d'envoi vérifié, sortie du bac à sable, identifiants SMTP (D3)                                                                                                                                      | `docs/deploiement.md`                        |
| Stockage externe des copies  | À Montréal, garde de 30 jours qui empêche la suppression avant terme, écriture réservée à la tâche de sauvegarde                                                                                                 | `docs/sauvegardes.md`                        |
| Coffre pour la clé           | Deux personnes ont accès à la clé des sauvegardes, hors de l'hébergeur                                                                                                                                           | `docs/sauvegardes.md`                        |

Ne pas acheter pour l'ouverture : Supabase (non utilisé), Stripe (paiements non activés), un fournisseur de vidéo (aucune
vidéo publiée), les accès aux montres connectées, une application dans un magasin d'applications.

## 4. Configurer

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

| Groupe                     | Variables et valeurs                                                                                                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Environnement et domaine   | `RUNAX_ENVIRONNEMENT=production` ; `NEXT_PUBLIC_SITE_URL=https://www.runax.<extension>` ; `RUNAX_DOMAINE_PRINCIPAL` seulement si le site n'est ni sur le domaine principal ni sur `www` ; `NEXT_PUBLIC_INDEXABLE=false`                          |
| Stockage                   | `RUNAX_STOCKAGE=postgres` ; `RUNAX_DATABASE_URL` avec `sslmode=verify-full`                                                                                                                                                                      |
| Courriels                  | `RUNAX_COURRIEL_MODE=smtp` ; `RUNAX_COURRIEL_EXPEDITEUR` sur le sous-domaine d'envoi ; `RUNAX_SMTP_HOTE=email-smtp.ca-central-1.amazonaws.com` ; `RUNAX_SMTP_UTILISATEUR` ; `RUNAX_SMTP_MOT_DE_PASSE` ; `RUNAX_COURRIEL_DOMAINES_AUTORISES` vide |
| Équipe et contacts         | `RUNAX_ADMIN_EMAILS` ; `PRIVACY_OFFICER_NAME` ; `PRIVACY_OFFICER_EMAIL` ; `CONTACT_EMAIL`                                                                                                                                                        |
| Âge minimal                | `RUNAX_AGE_MINIMUM_PAR_PAYS` et `RUNAX_AGE_MINIMUM_AUTRES` vides (table du dépôt) ou réglés selon l'avis du juriste                                                                                                                              |
| Langues                    | `RUNAX_LANGUES` vide (français seulement) tant que l'anglais n'est pas décidé et relu (points 1.8 et 2.5) ; `fr,en` pour le servir                                                                                                               |
| Sauvegardes                | `RUNAX_SAUVEGARDE_DOSSIER` (hors du répertoire de l'application) ; `RUNAX_SAUVEGARDE_CLE` ; `RUNAX_SAUVEGARDE_ALERTE_COURRIEL` ; `RUNAX_SAUVEGARDE_PG_BIN` si `pg_dump` n'est pas de la version du serveur                                       |
| Tâches planifiées          | `RUNAX_TACHES_INTERVALLE_S` vide (60 s) ; au moins une instance doit les garder actives                                                                                                                                                          |
| Laissés à `false` ou vides | `ALEX_ENABLED`, `STRIPE_PAYMENTS_ENABLED`, `GPS_FEATURE_ENABLED` (sans effet aujourd'hui), `RUNAX_PWA_DESACTIVEE` ; clés Supabase, Stripe et vidéo                                                                                               |

### 4.3 Base et tâches

1. `npm run db:migrer`, puis `npm run db:migrer -- --verifier` (`docs/deploiement.md`, « Base PostgreSQL »).
2. Planifier chez l'hébergeur : `npm run sauvegarde:creer` chaque jour, `npm run sauvegarde:controler -- --alerter`
   chaque heure, la copie vers le stockage externe ; surveiller les codes de sortie (`docs/sauvegardes.md`).
3. Régler la garde des journaux du serveur à 35 jours au moins, ou leur export quotidien vers le stockage externe : ils
   servent à réappliquer les suppressions de comptes après une restauration.
4. Proxy : il doit ajouter l'adresse du client à la fin de `X-Forwarded-For`. Le code retient le dernier maillon de cet
   en-tête (`lib/serveur/requete.ts`) : derrière deux proxys (par exemple un réseau de diffusion devant l'hébergeur),
   le dernier maillon serait celui du premier proxy, et toutes les personnes partageraient la même limite de
   tentatives. Dans ce cas, adapter ce fichier avant l'ouverture.
5. Surveillance : faire interroger `/api/sante` chaque minute par l'hébergeur ou un service de surveillance. La route
   répond 200 `{"etat":"ok"}` quand le stockage répond, 503 `{"etat":"indisponible"}` sinon ; alerter l'équipe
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
3. **Restauration** : exercice complet sur la plateforme hébergée, avec le volume réel, chronométré jusqu'à la remise
   en service et comparé au RTO de 4 h ; réappliquer une suppression faite après la sauvegarde
   (`npm run sauvegarde:suppressions`). `docs/sauvegardes.md`, étapes 1 à 7.
4. **Limite de tentatives derrière le proxy** : depuis une même connexion, envoyer 21 fois le formulaire d'inscription
   sans le remplir correctement : la 21e réponse doit être « Trop de créations de compte depuis cette connexion ».
   Depuis une autre connexion (un téléphone sur le réseau mobile), le formulaire doit répondre normalement. Sinon,
   revoir le point 4.3.4. Avec plusieurs instances, la 21e réponse doit rester un refus, quelle que soit l'instance
   qui répond : le compte des tentatives est partagé dans la base (PostgreSQL seulement).
5. **En-têtes de sécurité** : la politique de sécurité du contenu, avec son nonce, et les autres en-têtes de
   `next.config.ts` et `proxy.ts` doivent arriver jusqu'au navigateur, sans être retirés par l'hébergeur.
6. **Lighthouse** sur les pages publiques, bureau et mobile. Mesure locale sur le build de production : performance de
   94 à 100, accessibilité et bonnes pratiques à 100 (`docs/feuille-de-route.md`). Le score SEO ne sera significatif
   qu'une fois l'indexation ouverte.
7. **Vérifications manuelles** : clavier, lecteur d'écran et vrais téléphones Android et iPhone, installation de
   l'application, page hors ligne, import d'un fichier GPS sur le téléphone (`docs/liste-controle-manuelle.md`). Un GPS
   simulé ne vaut pas cet essai.
8. **Outils de l'équipe** : chaque adresse de `RUNAX_ADMIN_EMAILS` crée son compte, confirme son adresse par le lien
   reçu et voit alors l'administration (sans adresse confirmée, aucun droit d'équipe) ; un compte
   de test est supprimé depuis Administration › Comptes et l'entrée apparaît au journal des décisions ;
   `npm run sessions:revoquer -- --toutes` déconnecte bien tout le monde (`docs/procedures/`).
9. **Dépendances** : `npm audit --omit=dev` juste avant l'ouverture ; mettre à jour toute dépendance touchée par une
   vulnérabilité connue avant d'ouvrir. Mesure locale le 13 décembre 2026 : aucune vulnérabilité connue, dépendances
   de développement comprises.
10. **Langues** : avec `RUNAX_LANGUES` vide, `/en` répond 404 en français et aucune page ne contient de lien `hreflang`.
    Si l'anglais est servi : `/en` répond en anglais (`lang="en-CA"`), le sélecteur mène d'une langue à l'autre,
    `/en/athlete-et-coach` répond 404 en anglais avec un lien vers la version française, `/en/compte/connexion` répond
    en anglais, `/en/legal/confidentialite` répond en anglais avec un lien vers la version française, `/en/abonnement`
    donne les montants à l'anglaise (« CA$40.24 » pour le total), `/en/outils/allure` donne la vitesse à l'anglaise
    (« 12.0 km/h » pour 5 km en 25:00), `/en/videos` cherche en anglais (« intervals » trouve la carte du fractionné,
    dont le lien mène à la fiche anglaise), `/en/sante/renforcement` porte la marque « To be validated by a
    physiotherapist », `/en/communaute/sortie-montreal` porte la marque « To be confirmed », une carte du fil anglais
    mène à la sortie partagée en anglais, un signalement y demande « Choose a reason » et bloquer son auteur ramène au
    fil avec l'avis « Member blocked », `/en/outils/import` résume un fichier à l'anglaise (« 1.11 km ») sans l'envoyer,
    `/en/entrainement/plans` génère un plan d'exemple en anglais (« Sample: to be approved by a coach before use »),
    `/en/mon-espace` ouvre le tableau de bord en anglais après la connexion, avec un menu sans marque « FR »,
    `/en/mon-espace/securite` donne la date de confirmation de l'adresse à l'anglaise et dit, sous la langue des
    courriels, que la langue des pages se choisit à part, `/en/mon-espace/confidentialite` présente l'accord « santé »
    en anglais et le date à l'anglaise (« Consent given on December 21, 2026 at 8:31 a.m. (Montréal time). »), l'export
    donne `"langue": "en"` pour cet accord et la suppression du compte demande « DELETE », `/en/mon-espace/plans` montre
    en anglais un plan enregistré depuis la page française, `/en/mon-espace/coaching` présente l'avertissement de
    responsabilité en anglais, `/en/mon-espace/moderation` nomme en anglais la règle d'une décision et donne le délai de
    contestation à l'heure de Montréal, l'espace coach affiche « Coach area », et la carte d'un signalement demande à
    l'équipe d'écrire en anglais quand la personne visée reçoit ses courriels en anglais, un courriel d'un compte réglé
    en anglais mène aux pages anglaises, et une fois l'indexation ouverte (point 6), `/sitemap.xml` donne les deux
    versions de l'accueil, des pages légales, du plan du site, des questions fréquentes, de l'abonnement, de la rubrique
    S'entraîner, de la page des outils, des trois outils traduits, du générateur de plan, de la rubrique Apprendre, de
    ses six cours, de la page Méthodes du monde, de la vidéothèque, de la rubrique Santé, de ses quatre fiches, de la
    page de la communauté et de la sortie de Montréal, mais ni l'import d'une sortie, ni le contact, ni Mon espace, hors
    indexation.

## 6. Ouvrir (accord écrit)

1. **Adopter les textes relus** : remplacer les pages `/legal/confidentialite` et `/legal/conditions`, publier les
   règles pour les mineurs, changer `POLITIQUE_VERSION` et `POLITIQUE_CHANGEMENTS` et, si leurs textes changent, la
   version des accords (`docs/juridique/README.md`, « Après la relecture »). Les comptes existants (de test, à ce
   stade) devront accepter la nouvelle version à leur prochaine visite.
2. **Données réelles** : seulement s'il y en a à reprendre, migration après la porte G5, selon
   `docs/migration-donnees.md` (l'outil refuse aujourd'hui toute donnée qui n'est pas fictive).
3. **Retirer les comptes de test** créés au point 5, depuis Administration › Comptes.
4. **Ouvrir l'indexation** : `NEXT_PUBLIC_INDEXABLE=true`, puis redémarrer : la valeur est lue au démarrage du serveur
   (`lib/config.ts`). Vérifier ensuite `robots.txt`, `sitemap.xml` et la balise `robots` de l'accueil.
5. **Surveiller** les 48 premières heures : journaux du serveur, file des courriels, alertes des sauvegardes,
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

## 8. Ce qui manque encore dans le code

Aucun de ces points n'empêche d'ouvrir un aperçu non indexé ; chacun doit être tranché avant le moment indiqué.

| Manque                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Avant                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Suspension d'un compte                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | selon la décision du point 1.5                      |
| Outil de l'équipe pour rendre son adresse à une personne, passé les 7 jours du lien « Ce n'était pas moi » (elle ne peut aujourd'hui que supprimer le compte)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | à décider : cas rare, l'avis part dès le changement |
| Interface en anglais : mécanisme, mise en page commune, accueil, comptes, pages légales, plan du site, questions fréquentes, contact, abonnement, rubrique S'entraîner, trois outils, rubrique Apprendre, cours, vidéothèque, rubrique Santé, page de la communauté, sortie partagée, profil d'un membre, sortie de Montréal, import d'une sortie, générateur de plan et tout Mon espace (tableau de bord, journal, sortie ; profil, connexions, sécurité ; confidentialité et données ; plans enregistrés, coaching ; modération, espace coach) construits, éteints par défaut ; page Athlète et coach en français seulement, jusqu'à la validation de son palmarès | l'ouverture hors des pays francophones (point 1.8)  |
