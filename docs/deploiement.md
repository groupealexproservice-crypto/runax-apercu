# Déploiement

## État

**Aucun déploiement n'a été fait.** Le domaine `runax.ca`, le DNS et la boutique Shopify actuelle n'ont pas été modifiés. Aucun forfait payant n'a été souscrit et aucun service n'a été activé.

## Avant une mise en ligne

1. Renseigner les variables listées dans `.env.example`, côté hébergeur. Le dépôt ne contient que leurs noms ; les valeurs vont dans le tableau de bord de l'hébergeur, jamais dans le code.
2. `NEXT_PUBLIC_SITE_URL` doit être l'adresse réelle, en `https` (`proxy.ts` s'en sert pour certains en-têtes).
3. `NEXT_PUBLIC_INDEXABLE` reste à `false` tant que les points de `docs/a-confirmer.md` ne sont pas validés.
4. Faire relire la politique de confidentialité et les conditions par un juriste, puis retirer les mentions « à confirmer ».
5. Faire relire les contenus de santé par un physiothérapeute.
6. Déclarer `RUNAX_ENVIRONNEMENT=production` et la configuration des courriels (section suivante). Sans cette
   déclaration, le serveur démarre en mode console et aucun courriel ne part.
7. Relancer `npm run qualite`, puis `npm run build`, `npm run verif:demarrage` et `npm run e2e` sur la version construite.

## Données des comptes et du journal

- **Dossier persistant** : `RUNAX_DATA_DIR` doit pointer vers un dossier qui survit aux mises en ligne. Il ne doit pas être dans le répertoire de l'application, qui peut être remplacé à chaque déploiement.
- **Sauvegardes** : copie régulière de ce dossier, avec une durée de rétention à confirmer. Une restauration doit être testée avant l'ouverture.
- **Un seul processus Node.** Le stockage est un fichier local : pas d'hébergement sans état (fonctions serverless) ni de plusieurs instances tant que le stockage n'est pas migré vers une base partagée.
- **Proxy** : le proxy de l'hébergeur doit transmettre l'adresse réelle du client dans `X-Forwarded-For`. Sans cela, toutes les requêtes sont comptées sous une même adresse « inconnue » pour les limites de tentatives.
- **Administrateurs** : `RUNAX_ADMIN_EMAILS` liste les comptes de l'équipe, séparés par des virgules. Un compte ne devient administrateur qu'en étant ajouté à cette variable.
- **Courriels** : la couche d'envoi existe (`lib/serveur/courriel/`), mais aucune fonction ne l'utilise encore. Il n'y a donc ni réinitialisation de mot de passe, ni vérification de l'adresse, ni notification. Ces fonctions sont à construire avant l'ouverture au public (A1, 2e partie).
- **Courriels en production** : avec `RUNAX_ENVIRONNEMENT=production`, le serveur ne démarre que si `RUNAX_COURRIEL_MODE=smtp`, `RUNAX_SMTP_HOTE=email-smtp.ca-central-1.amazonaws.com` (Amazon SES, Montréal), une connexion chiffrée, des identifiants (`RUNAX_SMTP_UTILISATEUR`, `RUNAX_SMTP_MOT_DE_PASSE`, saisis chez l'hébergeur) et un expéditeur sur `courriel.runax.ca` ; la liste blanche doit être vide. Sinon il s'arrête et nomme la variable en cause. Le compte SES et les enregistrements DNS de `courriel.runax.ca` (SPF, DKIM, DMARC) ne sont pas créés : ils demandent une autorisation.

## Base PostgreSQL (cible D4, après l'EFVP)

Aucune base hébergée n'existe. Le jour où elle existera, avec l'accord écrit :

1. Déclarer `RUNAX_STOCKAGE=postgres` et `RUNAX_DATABASE_URL` chez l'hébergeur, jamais dans le code. La chaîne doit
   exiger le chiffrement avec vérification du certificat : `sslmode=verify-full` (et `sslrootcert=` si le fournisseur
   publie sa propre autorité). Les autres valeurs de `sslmode` sont traitées comme `verify-full` par le pilote, avec un
   avertissement.
2. Appliquer le schéma : `npm run db:migrer`, puis `npm run db:migrer -- --verifier`. Le serveur refuse de démarrer si la
   base ne répond pas ou si son schéma n'est pas à la version du code.
3. Avant chaque migration de schéma en production : un instantané de la base, étape bloquante (A3).
4. Migrer les données seulement après la porte G5, selon `docs/migration-donnees.md` (l'outil refuse aujourd'hui toute
   donnée qui n'est pas fictive).

## Options d'hébergement

- **Aperçu** : une plateforme de prévisualisation pour Next.js, sur une adresse de test, qui n'écrase aucun site existant. C'est l'option à privilégier pour commencer. Vérifier qu'un dossier persistant est disponible pour `RUNAX_DATA_DIR` ; sinon les comptes de test disparaîtront à chaque mise en ligne.
- **Hostinger (Node.js)** : possible, mais chaque déploiement **écrase le contenu du site ciblé**. La persistance de `RUNAX_DATA_DIR` lors d'un redéploiement reste à vérifier. Ne déployer qu'après confirmation explicite du domaine et sur un site dédié, jamais sur `runax.ca` sans validation.

## Ne jamais faire sans validation

- Pointer le DNS de `runax.ca` vers le nouveau site.
- Remplacer la boutique Shopify actuelle, la modifier, ou créer une seconde boutique.
- Modifier les prix ou les paiements.
- Activer les paiements (`STRIPE_PAYMENTS_ENABLED=true`) : ne pas le faire tant que le paiement n'est pas implémenté, testé en mode test et validé par RUNAX.
- Créer un compte au nom de RUNAX ou du fondateur, ou ajouter des comptes de test sur une instance publique.
- Ouvrir l'indexation (`NEXT_PUBLIC_INDEXABLE=true`) avant la validation des points de `docs/a-confirmer.md`.

## Archive

La version précédente est conservée dans le dépôt distant :

- branche `archive-avant-refonte-application` sur `origin`, dernier commit `36ebab7` ;
- étiquette `archive-avant-refonte` sur `origin` (objet `69bc855`).

L'étiquette locale `archive-avant-refonte-application` n'est pas poussée sur `origin`.
