# Connecteurs COROS et Garmin

Date de lecture des pages officielles : 2 janvier 2027.  
Agent : GROK-43. Décision D17 : priorité à COROS et Garmin.  
Nature : préparation des connecteurs. **Aucun des deux n’est branché. Aucune connexion réelle n’a été faite.**

Les quotas, paliers et conditions peuvent changer. Relire les pages officielles avant toute demande. Ce dossier n’est ni une approbation des fournisseurs, ni un avis juridique.

## 1. Ce que RUNAX fait déjà

- Import de fichiers FIT, GPX et TCX (`lib/domain/fit.ts`, `lib/domain/traces.ts`, `lib/domain/import-journal.ts`).
- Contrat des connecteurs (`lib/domain/connecteurs.ts`) : activité, suppression, retrait. Un seul connecteur existe, celui d’essai, éteint par défaut.
- Dédoublonnage du journal (`lib/domain/doublons.ts`).
- Exclusion Strava des partages, de l’IA et des calculs scientifiques (`docs/science/strava-exclusion.md`). Cette règle n’est pas modifiée ici.

Les sorties Garmin ou COROS, une fois l’accès partenaire obtenu, entreront comme origine `connecteur`, jamais comme `strava`.

## 2. Garmin Connect Developer Program

### Conditions d’accès

Page officielle du programme : [https://developer.garmin.com/gc-developer-program/](https://developer.garmin.com/gc-developer-program/).

Trois paliers y sont décrits :

| Palier                | Public                             | Données annoncées                                   | Livraison         | Historique                     |
| --------------------- | ---------------------------------- | --------------------------------------------------- | ----------------- | ------------------------------ |
| Personal              | Une personne, ses propres données  | Activity (JSON et FIT), Health, Women’s Health      | Pull seulement    | Non décrit comme un accès SaaS |
| Starter (Business)    | Organisation, après demande        | Activity, Courses, Health, Training, Women’s Health | Push seulement    | Non inclus                     |
| Enterprise (Business) | Organisation à plus grande échelle | Les mêmes, plus Golf                                | Push ou Ping/Pull | 1 mois ou plus                 |

Le palier Personal ne convient pas à une plateforme multi-utilisateurs. RUNAX vise Starter pour commencer, puis Enterprise si l’import historique et le Ping/Pull deviennent nécessaires.

La FAQ officielle : [https://developer.garmin.com/gc-developer-program/enterprise/program-faq/](https://developer.garmin.com/gc-developer-program/enterprise/program-faq/). Après approbation, la documentation technique détaillée est dans le portail développeur. Toutes les API du programme utilisent OAuth 2.0. Une intégration typique y est estimée entre 1 et 4 semaines.

### Processus de demande

Formulaire Starter, réservé à l’organisation qui exploite le service : [https://www.garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess/](https://www.garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess/).

Le formulaire exige notamment : raison sociale, site, **URL de la politique de confidentialité** (exigence légale selon le formulaire), représentant autorisé, adresse, usage des API, modèle d’affaires, tiers qui traiteront les données Garmin (hébergeur, IA, analytique), API demandées, volume d’utilisateurs attendu.

RUNAX n’a soumis aucune demande. Le propriétaire doit la déposer lui-même. Aucun jeton n’est à coller dans une conversation.

### OAuth, points publiés

Spécification officielle OAuth 2.0 PKCE : [https://developerportal.garmin.com/sites/default/files/OAuth2PKCE.pdf](https://developerportal.garmin.com/sites/default/files/OAuth2PKCE.pdf).

Points publiés dans ce document, repris tels quels dans le code :

- Autorisation : `GET https://connect.garmin.com/oauth2Confirm` avec PKCE S256, `state` et `redirect_uri`.
- Jeton et renouvellement : `POST https://connectapi.garmin.com/di-oauth2-service/oauth/token`.
- Identifiant API : `GET https://apis.garmin.com/wellness-api/rest/user/id`.
- Permissions : `GET https://apis.garmin.com/wellness-api/rest/user/permissions`.
- Retrait côté Garmin, exigé si RUNAX offre une déconnexion : `DELETE https://apis.garmin.com/wellness-api/rest/user/registration`.

Le document indique des jetons d’accès de courte durée (`expires_in` 86400 dans l’exemple) et un renouvellement. Il dit aussi, dans un autre paragraphe, que les jetons d’accès expirent après trois mois. **Ces deux phrases ne concordent pas.** Le code suit `expires_in` renvoyé par le serveur de jetons, et n’invente pas de durée.

Les portées (`scope`) sont fixées à la création de l’application. La personne choisit ensuite les permissions. RUNAX demandera Activity Export pour le journal. Health Export reste hors de ce lot : sommeil, VFC et santé quotidienne attendent une finalité, un accord et une revue distincts.

### Données disponibles

Activity API, page publique : [https://developer.garmin.com/gc-developer-program/enterprise/activity-api/](https://developer.garmin.com/gc-developer-program/enterprise/activity-api/).

- Résumés JSON ou fichiers FIT ; fichiers GPX et TCX aussi annoncés pour le détail.
- Push, ou Ping/Pull (Ping/Pull : Enterprise seulement).
- Le détail des champs JSON, les URL de rappel à enregistrer et le schéma exact des notifications **ne sont pas sur la page publique**. Ils sont dans le portail, après approbation. **En attente de l’accès partenaire.**

Health API, page publique : [https://developer.garmin.com/gc-developer-program/enterprise/health-api/](https://developer.garmin.com/gc-developer-program/enterprise/health-api/). Pas, fréquence cardiaque, sommeil, stress, etc. Hors MVP du journal. Non branchée.

### Licence et affichage

- Lignes directrices de marque API : [https://developer.garmin.com/brand-guidelines/api-brand-guidelines](https://developer.garmin.com/brand-guidelines/api-brand-guidelines)
- PDF : [https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf](https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf)

Exigences lues dans ce PDF :

- Toute donnée issue d’un appareil Garmin, dans un tableau de bord, un fil, une carte ou un résumé, porte l’attribution « Garmin [modèle] ». Si le modèle est inconnu, « Garmin ».
- L’attribution est visible au-dessus de la ligne de flottaison, à côté du titre, jamais seulement dans une infobulle ou une note.
- Elle reste dans les exports, les rapports et les données dérivées.
- Le nom de l’application Garmin s’écrit en entier, sans abréviation.
- Garmin peut contrôler la conformité et suspendre l’accès.

Le contrat de licence applicable est remis avec l’accès. Il n’est pas relu ici.

## 3. COROS Partner API

### Conditions d’accès

Page officielle, mise à jour le 3 septembre 2026 : [https://support.coros.com/hc/en-us/articles/53181766856724-Partner-API-Access](https://support.coros.com/hc/en-us/articles/53181766856724-Partner-API-Access).

Exigences publiées :

- Plateforme établie, avec une base d’utilisateurs démontrée.
- Société enregistrée, représentant technique autorisé.
- Conformité sécurité et vie privée.
- Acceptation des conditions d’utilisation de l’API COROS.

La base d’utilisateurs est un obstacle réel tant que RUNAX n’a pas d’ouverture commerciale.

### Processus de demande

1. Un représentant autorisé envoie la société, les contacts techniques et les URI de redirection OAuth 2.0.
2. Revue et acceptation des conditions.
3. COROS délivre l’identifiant client et le secret.

Formulaire : [https://support.coros.com/hc/en-us/articles/17085887816340-Submit-an-API-Application](https://support.coros.com/hc/en-us/articles/17085887816340-Submit-an-API-Application). Courriel indiqué : `api@coros.com`.

RUNAX n’a rien envoyé.

### Données et fonctions publiées, sans URL

La page partenaire nomme des fonctions, **pas leurs adresses** :

| Catégorie      | Fonctions nommées                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------- |
| Auth           | OAuth 2.0 : authorize, access token, refresh, deauthorize, bind state                           |
| User Data      | getUserInfo, getWorkoutRecords (30 jours au plus, retour de 3 mois), getDailyData               |
| Workout Detail | getWorkoutDetailFit                                                                             |
| Push           | Résumé d’entraînement, environ 5 minutes, avec reprises ; `client_id` / `secret` dans l’en-tête |
| Training Plans | tp/list/push, tp/workout/deleteById                                                             |
| Routes         | route/push (GPX/KML, 50 Mo)                                                                     |
| Workout Upload | file/synchronous, file/upload, file/upload/get                                                  |

Limite annoncée : 1 000 appels par minute. Les coûts contractuels ne sont pas publiés.

**Aucun point de terminaison Partner API n’est écrit dans le code.** Les URL d’autorisation, de jeton, de renouvellement et de retrait se lisent dans `RUNAX_COROS_URL_*` une fois l’accès obtenu. Tant qu’elles sont vides, le connecteur reste fermé. Les noms d’en-tête du webhook ne sont pas publiés non plus : la réception partenaire reste **en attente de l’accès partenaire**.

### Ce qu’il ne faut pas utiliser à la place

COROS propose aussi un accès MCP en libre-service : [https://support.coros.com/hc/en-us/articles/53181619102996-Build-on-COROS-MCP](https://support.coros.com/hc/en-us/articles/53181619102996-Build-on-COROS-MCP).

Limites publiées : un seul utilisateur à la fois, pas de webhook, pas d’import/export GPX, pas de synchronisation bidirectionnelle. Ce n’est pas le connecteur serveur de RUNAX, et ce n’est pas un contournement de la Partner API.

### Licence et affichage

Les conditions d’API COROS sont acceptées pendant la demande. Elles ne sont pas publiques dans le détail sur la page d’aide. Affichage de la marque, durée de garde et usages interdits : **en attente de l’accès partenaire** et d’une relecture juridique.

## 4. Ce qui est préparé dans le code

Tout est éteint par défaut (`RUNAX_GARMIN_ACTIF` et `RUNAX_COROS_ACTIF` absents ou faux).

| Élément                                           | État                                                                                                                                                                    |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configuration `RUNAX_GARMIN_*` et `RUNAX_COROS_*` | Préparée, fermée                                                                                                                                                        |
| OAuth Garmin PKCE, points publiés                 | Préparé ; aucun appel réel sans activation et identifiants                                                                                                              |
| OAuth COROS                                       | Interface seulement ; URL **en attente de l’accès partenaire**                                                                                                          |
| Rappel OAuth                                      | Préparé ; consentement exigé                                                                                                                                            |
| Webhook / ping                                    | Réception d’une enveloppe RUNAX de test ; schéma partenaire **en attente**                                                                                              |
| Normalisation vers `ActiviteRecue`                | Faite, sans GPS ni fréquence cardiaque                                                                                                                                  |
| Dédoublonnage Garmin / COROS / Strava / fichier   | Fait ; Strava ne masque pas une source autorisée et reste hors calculs                                                                                                  |
| Consentement et révocation                        | Faits ; jetons détruits au retrait                                                                                                                                      |
| Import historique                                 | Garmin Starter : refusé (historique non inclus). Garmin Enterprise : 31 jours, borne prudente. COROS : 30 jours par demande, 3 mois de retour, selon la page partenaire |
| Écriture au journal PostgreSQL                    | Non faite : le schéma n’accepte encore que le connecteur d’essai. Migration à coordonner, hors 0043–0045                                                                |

Les charges utiles de `tests/fixtures/coros-garmin/` sont **fictives**. Elles ne reproduisent pas un message réel de Garmin ou de COROS.

## 5. Démarches du propriétaire

1. Relire la politique de confidentialité publiée : Garmin l’exige dans le formulaire.
2. Déposer la demande Starter Garmin, Activity API seulement pour ce lot, en déclarant l’hébergeur et tout sous-traitant.
3. Pour COROS, attendre une base d’utilisateurs démontrable, puis déposer la demande Partner API. Ne pas brancher le MCP comme substitut.
4. Après approbation, saisir les identifiants chez l’hébergeur, jamais dans le dépôt. Fournir les URL COROS issues du portail partenaire.
5. Faire relire licence, attribution Garmin et conservation par un conseil. Aucun texte ici n’est un avis d’avocat.
6. Autoriser ensuite la migration qui ouvrira le journal aux fournisseurs `garmin` et `coros`, puis un essai sur un compte de test du fournisseur. Tant que cet essai n’existe pas, les connecteurs restent non connectés.

## 6. Liens officiels

- Garmin, programme : https://developer.garmin.com/gc-developer-program/
- Garmin, FAQ : https://developer.garmin.com/gc-developer-program/enterprise/program-faq/
- Garmin, Activity API : https://developer.garmin.com/gc-developer-program/enterprise/activity-api/
- Garmin, Health API : https://developer.garmin.com/gc-developer-program/enterprise/health-api/
- Garmin, OAuth PKCE : https://developerportal.garmin.com/sites/default/files/OAuth2PKCE.pdf
- Garmin, formulaire Starter : https://www.garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess/
- Garmin, marque API : https://developer.garmin.com/brand-guidelines/api-brand-guidelines
- COROS, Partner API : https://support.coros.com/hc/en-us/articles/53181766856724-Partner-API-Access
- COROS, demande : https://support.coros.com/hc/en-us/articles/17085887816340-Submit-an-API-Application
- COROS, MCP (non retenu) : https://support.coros.com/hc/en-us/articles/53181619102996-Build-on-COROS-MCP
