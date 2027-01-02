# Déploiement

## État

**Aucun déploiement n'a été fait.** Le domaine `runax.ca`, le DNS et la boutique Shopify actuelle n'ont pas été modifiés. Aucun forfait payant n'a été souscrit et aucun service n'a été activé.

Le fondateur a demandé que `runax.ca` serve ensuite cette plateforme Next.js, et que la boutique Shopify ne reste pas sur ce domaine. Shopify ne peut pas exécuter ce serveur. La marche à suivre, et le blocage actuel, sont dans `docs/mise-en-ligne-runax-ca.md`. Ce lot ne change ni le DNS ni la boutique.

## Avant une mise en ligne

La liste complète et ordonnée (décider, faire relire, acheter, configurer, vérifier, ouvrir) est dans
`docs/mise-en-ligne.md`. Les points ci-dessous en sont le résumé technique.

1. Renseigner les variables listées dans `.env.example`, côté hébergeur. Le dépôt ne contient que leurs noms ; les valeurs vont dans le tableau de bord de l'hébergeur, jamais dans le code.
2. Domaine : renseigner `NEXT_PUBLIC_SITE_URL` avec l'adresse réelle, en `https` (section « Domaine » ci-dessous).
3. `NEXT_PUBLIC_INDEXABLE` reste à `false` tant que les points de `docs/a-confirmer.md` ne sont pas validés.
4. Faire relire la politique de confidentialité et les conditions par un juriste, puis retirer les mentions « à confirmer ».
5. Faire relire les contenus de santé par un physiothérapeute.
6. Déclarer `RUNAX_ENVIRONNEMENT=production` et la configuration des courriels (section suivante). Sans cette
   déclaration, le serveur démarre en mode console et aucun courriel ne part.
7. Sauvegardes : clé, dossier, planification, copie externe à Montréal et exercice de restauration chronométré, selon la
   liste de `docs/sauvegardes.md`.
8. Relancer `npm run qualite`, puis `npm run build`, `npm run verif:demarrage` et `npm run e2e` sur la version construite.

## Domaine

Le nom public est **RUNAX**. Le domaine visé est `runax.ca` (`docs/mise-en-ligne-runax-ca.md`). Aucun
domaine n'est écrit en dur dans le code :

- `NEXT_PUBLIC_SITE_URL` : adresse publique, protocole et hôte seulement (par exemple `https://www.<domaine>`).
  Elle sert aux URL canoniques, au sitemap, au robots.txt, aux données structurées et aux en-têtes de sécurité
  (`proxy.ts`). Elle est lue au démarrage du serveur (`lib/config.ts`) et toutes les pages sont rendues à la demande,
  `robots.txt` et `sitemap.xml` compris : **un changement de domaine demande un redémarrage, pas un nouveau build**.
- En production (`RUNAX_ENVIRONNEMENT=production`), le serveur refuse de démarrer si cette adresse est absente, n'est pas
  en `https` ou ne désigne pas un nom de domaine (ni `localhost`, ni une adresse IP) : `lib/plateforme.ts`.
- `RUNAX_DOMAINE_PRINCIPAL` : seulement si le site est servi depuis un sous-domaine autre que `www` (par exemple
  `app.<domaine>`). Sinon, le domaine principal est l'hôte de l'adresse publique, sans `www.`.
- Courriels : l'expéditeur (`RUNAX_COURRIEL_EXPEDITEUR`) doit être sur un sous-domaine dédié du domaine principal, par
  exemple `RUNAX <ne-pas-repondre@courriel.<domaine>>` ; le domaine principal et l'hôte du site sont refusés
  (décision D16). Les enregistrements SPF, DKIM et DMARC de ce sous-domaine sont à créer avec l'accord écrit (DNS).
- Les exemples du dépôt utilisent `runax.example`, un domaine réservé aux exemples qui ne peut appartenir à personne.

## Langues

Le français est servi sans préfixe (`/outils`). L'anglais vit sous `/en/…` et n'est servi que si `RUNAX_LANGUES`
contient `en` (`RUNAX_LANGUES=fr,en`). Vide ou `fr` : français seulement ; `/en` répond 404, en français, et rien ne
mène à l'anglais (ni lien, ni `hreflang`, ni entrée du plan du site). La valeur est lue au démarrage : allumer ou
éteindre l'anglais demande un redémarrage, pas un nouveau build. Une langue inconnue (par exemple `fr,eng`) empêche le
serveur de démarrer.

- Seules les pages listées dans `lib/i18n/pages.ts` existent en anglais : aujourd'hui l'accueil, les huit pages des
  comptes (connexion, inscription, mot de passe oublié, pages ouvertes par un lien reçu par courriel, nouvel accord à la
  politique), les quatre pages légales (confidentialité, conditions, avertissement santé, licences), le plan du site,
  les questions fréquentes, le contact, l'abonnement, la rubrique S'entraîner, la page des outils, trois outils
  (chronomètre, minuteur d'intervalles, calculateur d'allure), la rubrique Apprendre, ses six cours, la page Méthodes du
  monde, la vidéothèque, la rubrique Santé et ses quatre fiches, la page de la communauté, la page d'une sortie
  partagée, le profil d'un membre, la sortie de Montréal, l'import d'une sortie, le générateur de plan et tout Mon
  espace (tableau de bord, menu, journal, nouvelle sortie, page d'une sortie et sa modification ; profil, connexions et
  sécurité du compte ; confidentialité et données ; plans enregistrés, leur calendrier, leur modification et coaching ;
  modération et espace coach), avec la mise en page commune (en-tête, pied de page, bandeau de témoins, assistant, avis de
  politique, page introuvable). Les autres répondent 404 sous `/en/…`, avec un lien vers la version française ; depuis
  une page anglaise, un lien vers elles mène à la page française, signalée « FR ».
- Les liens d'un courriel mènent aux pages dans la langue du compte si cette langue est servie, sinon aux pages
  françaises. Toutes les instances doivent donc avoir la même valeur de `RUNAX_LANGUES`.
- Publier l'anglais est une décision de RUNAX (D7, `docs/directive-internationale.md`) et les textes anglais sont à
  relire avant (`docs/a-confirmer.md`). La traduction des pages légales doit être relue par le juriste avant d'ouvrir
  l'inscription en anglais. Choix techniques : `docs/decisions.md`, « Interface en anglais », « Comptes en anglais »,
  « Pages légales en anglais », « Rubrique RUNAX en anglais », « Outils en anglais », « Cours en anglais », « Santé en
  anglais », « Communauté en anglais », « Import en anglais », « Générateur de plan en anglais », « Mon espace en
  anglais, première partie », « Mon espace en anglais, deuxième partie », « Mon espace en anglais, troisième partie »,
  « Mon espace en anglais, quatrième partie », « Mon espace en anglais, cinquième partie » et « Échanges entre membres
  en anglais ».
- Chaque accord garde la langue du texte lu, que l'anglais soit servi ou non : avec PostgreSQL, appliquer la migration
  0018 (`npm run db:migrer`, section « Base PostgreSQL ») avant de démarrer cette version ; le serveur refuse de
  démarrer sur une base qui ne l'a pas.
- Les migrations 0019 et 0020 suivent. La 0020 efface les bilans de récupération, les alertes de santé et les messages
  automatiques gardés sans l'accord qu'ils demandent : sur une base déjà utilisée, vérifier la sauvegarde avant de la
  lancer (`docs/sauvegardes.md`, « Avant une migration »).

## Données des comptes et du journal

- **Dossier persistant** : `RUNAX_DATA_DIR` doit pointer vers un dossier qui survit aux mises en ligne. Il ne doit pas être dans le répertoire de l'application, qui peut être remplacé à chaque déploiement.
- **Sauvegardes** : `npm run sauvegarde:creer` chiffre ce fichier (ou la base PostgreSQL) chaque jour, et
  `npm run sauvegarde:controler -- --alerter` vérifie toutes les heures que la dernière sauvegarde a moins de 26 h.
  Politique (RPO 24 h, RTO 4 h, 14 jours chez le fournisseur, 30 jours pour la copie chiffrée), clé, planification et
  restauration : `docs/sauvegardes.md`. Rien n'est planifié chez un hébergeur ; un exercice de restauration sur la
  plateforme hébergée est à faire avant l'ouverture.
- **Une ou plusieurs instances.** Avec le fichier JSON (stockage par défaut), un seul processus Node : pas d'hébergement sans état (fonctions serverless) ni de plusieurs instances. Avec PostgreSQL (`RUNAX_STOCKAGE=postgres`), plusieurs instances peuvent tourner ensemble : données, sessions, file des courriels et compte des tentatives sont dans la base, et aucun état utile ne reste dans la mémoire d'un processus.
- **Surveillance** : `/api/sante` répond 200 `{"etat":"ok","commit":"<sha>"}` quand le stockage répond (fichier lisible ou base joignable), 503 `{"etat":"indisponible","commit":"<sha>"}` sinon. `commit` est le SHA servi ou `null`. Aucune autre donnée, pas de mise en cache. Délai de 3 s, résultat réutilisé 5 s. La cause d'un échec est écrite dans le journal du serveur (`runax:sante stockage=… indisponible : …`), réduite au nom et au code de l'erreur.
- **Proxy** : le proxy de l'hébergeur doit transmettre l'adresse réelle du client dans `X-Forwarded-For`. Sans cela, toutes les requêtes sont comptées sous une même adresse « inconnue » pour les limites de tentatives. Avec plusieurs instances, toutes doivent être derrière ce même proxy : la limite est comptée par adresse dans la base, quelle que soit l'instance qui reçoit la requête.
- **Administrateurs** : `RUNAX_ADMIN_EMAILS` liste les comptes de l'équipe, séparés par des virgules. Un compte ne devient administrateur qu'en étant ajouté à cette variable, et seulement une fois son adresse confirmée par le lien reçu : un compte créé avec l'adresse de l'équipe par quelqu'un qui n'en reçoit pas les courriels n'a aucun droit (`estAdministrateur`, `lib/serveur/vue.ts`). Un compte de l'équipe qui change d'adresse perd l'administration tant que la nouvelle adresse n'est pas dans la variable.
- **Courriels** : confirmation de l'adresse, mot de passe oublié, avis de changement du mot de passe, changement d'adresse (lien vers la nouvelle adresse, avis à l'ancienne avec le lien « Ce n'était pas moi », avis à l'adresse remplacée après un rétablissement) et avis d'incident de confidentialité (un message par compte visé, qui cite `PRIVACY_OFFICER_NAME` et `PRIVACY_OFFICER_EMAIL`, à défaut `CONTACT_EMAIL`) passent par la file d'envoi (`lib/serveur/file-courriels.ts`), traitée chaque minute par les tâches planifiées du processus (`RUNAX_TACHES_INTERVALLE_S`, défaut 60 ; 0 pour les arrêter sur une instance). Au moins une instance doit les garder actives, sinon aucun courriel ne part. Plusieurs instances peuvent les faire tourner ensemble avec PostgreSQL : chaque message est verrouillé par celle qui le traite.
- **Adresse publique** : les liens des courriels sont construits à partir de `NEXT_PUBLIC_SITE_URL` (section « Domaine »).
- **Courriels en production** : avec `RUNAX_ENVIRONNEMENT=production`, le serveur ne démarre que si `RUNAX_COURRIEL_MODE=smtp`, `RUNAX_SMTP_HOTE=email-smtp.ca-central-1.amazonaws.com` (Amazon SES, Montréal), une connexion chiffrée, des identifiants (`RUNAX_SMTP_UTILISATEUR`, `RUNAX_SMTP_MOT_DE_PASSE`, saisis chez l'hébergeur) une adresse publique en `https` et un expéditeur sur un sous-domaine dédié du domaine principal (section « Domaine ») ; la liste blanche doit être vide. Sinon il s'arrête et nomme la variable en cause. Le compte SES et les enregistrements DNS du sous-domaine d'envoi (SPF, DKIM, DMARC) ne sont pas créés : ils demandent une autorisation.

## Base PostgreSQL (cible D4, après l'EFVP)

Aucune base hébergée n'existe. Le jour où elle existera, avec l'accord écrit :

1. Déclarer `RUNAX_STOCKAGE=postgres` et `RUNAX_DATABASE_URL` chez l'hébergeur, jamais dans le code. La chaîne doit
   exiger le chiffrement avec vérification du certificat : `sslmode=verify-full` (et `sslrootcert=` si le fournisseur
   publie sa propre autorité). Les autres valeurs de `sslmode` sont traitées comme `verify-full` par le pilote, avec un
   avertissement.
2. Appliquer le schéma : `npm run db:migrer`, puis `npm run db:migrer -- --verifier`. Le serveur refuse de démarrer si la
   base ne répond pas ou si son schéma n'est pas à la version du code.
3. Avant chaque migration de schéma en production : `npm run db:migrer` fait une sauvegarde chiffrée et refuse de
   migrer si elle échoue (`RUNAX_SAUVEGARDE_CLE` et `RUNAX_SAUVEGARDE_DOSSIER` doivent être réglées). Prendre aussi un
   instantané chez le fournisseur avant une migration importante (`docs/sauvegardes.md`).
4. Migrer les données seulement après la porte G5, selon `docs/migration-donnees.md` (l'outil refuse aujourd'hui toute
   donnée qui n'est pas fictive).

## Options d'hébergement

- **Aperçu** : une plateforme de prévisualisation pour Next.js, sur une adresse de test, qui n'écrase aucun site existant. C'est l'option à privilégier pour commencer. Vérifier qu'un dossier persistant est disponible pour `RUNAX_DATA_DIR` ; sinon les comptes de test disparaîtront à chaque mise en ligne.
- **Hostinger (Node.js)** : possible, mais chaque déploiement **écrase le contenu du site ciblé**. La persistance de `RUNAX_DATA_DIR` lors d'un redéploiement reste à vérifier. Ne déployer qu'après confirmation explicite du domaine et sur un site dédié, jamais sur `runax.ca` sans validation.

## Ne jamais faire sans validation

- Pointer le DNS de `runax.ca` vers le nouveau site, tant que l’hébergeur Node, la copie des données et `/api/sante` ne sont pas vérifiés.
- Supprimer la boutique Shopify. La retirer du domaine, le moment venu, est un geste distinct, réservé à la personne autorisée.
- Modifier les prix ou les paiements.
- Activer les paiements (`STRIPE_PAYMENTS_ENABLED=true`) : ne pas le faire tant que le paiement n'est pas implémenté, testé en mode test et validé par RUNAX.
- Créer un compte au nom de RUNAX ou du fondateur, ou ajouter des comptes de test sur une instance publique.
- Ouvrir l'indexation (`NEXT_PUBLIC_INDEXABLE=true`) avant la validation des points de `docs/a-confirmer.md`.

## Archive

La version précédente est conservée dans le dépôt distant :

- branche `archive-avant-refonte-application` sur `origin`, dernier commit `36ebab7` ;
- étiquette `archive-avant-refonte` sur `origin` (objet `69bc855`).

L'étiquette locale `archive-avant-refonte-application` n'est pas poussée sur `origin`.
