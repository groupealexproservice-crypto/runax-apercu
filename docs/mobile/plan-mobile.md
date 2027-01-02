# Plan mobile RUNAX — iOS et Android

Agent : GROK-41 (responsabilités 41 iOS, 42 Android).  
Décision D14 : priorité à la livraison ordinateur ; architecture mobile préparée en parallèle.  
Base : `40e88079bf2db1178805debbca239fbb92a28c53`.  
Date : 2 janvier 2027.  
Aucun compte développeur n’a été créé. Aucune application n’est soumise à l’App Store ni à Google Play. Aucune dépense.

## 1. Analyse de l’existant

L’application actuelle est un site Next.js 16 (React 19), français sans préfixe et anglais sous `/en`. L’authentification web pose un témoin `runax-session` HttpOnly. Le second facteur TOTP (RFC 6238, 6 chiffres, 30 secondes) ouvre un défi de cinq minutes, pas une session.

L’API JSON publique documentée dans `docs/api.md` se limite aux challenges, clubs, récaps, à `GET /api/sante`, aux exports HTML/JSON et aux webhooks signés. Les lectures authentifiées utilisent le témoin de session du navigateur. `docs/api.md` le dit déjà : ouvrir ces lectures à une application mobile demandera « une connexion propre à l’application (jetons courts et révocables). Rien de cela n’existe aujourd’hui. »

Conséquences pour le mobile :

- Aujourd’hui (`/mon-espace`), le journal (`/mon-espace/sorties`) et le calendrier (`/mon-espace/calendrier`) sont des pages serveur, pas des ressources JSON.
- La connexion (`seConnecter`) est une action serveur, pas un `POST` JSON.
- Une PWA installable existe (`docs/application-installable.md`) : icône, plein écran, page hors ligne. Aucune page privée n’est gardée sur l’appareil. Pas de notification, pas de GPS en arrière-plan.
- HealthKit et Health Connect sont encore « Non prévu » dans les textes du produit.
- Un prototype Capacitor n’existe que dans l’archive (`docs/directive-internationale.md`, C5). Il n’est pas dans cette base.

Le squelette `mobile/` n’importe aucun fichier de l’application web, pour ne pas ralentir D14. `tsconfig.json` exclut déjà `mobile` ; ESLint ignore déjà `mobile/**`. Les tests racine n’incluent pas `mobile/tests`.

Sonde du 2 janvier 2027 : `https://runax.ca/api/sante` et `https://runax.ca/api/mobile/v1/aujourdhui` répondent 401 avec le texte « Espace privé RUNAX / Private RUNAX preview. » La recette publique actuelle n’ouvre pas l’API. En local, `GET /api/sante` reste la seule lecture technique déjà construite.

## 2. Comparaison des trois options

Critères demandés : réemploi du TypeScript, coût, Apple Health / Health Connect, GPS en arrière-plan, notifications.

| Critère                       | PWA améliorée                                                                                                     | Capacitor                                            | Expo / React Native                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------- |
| Réemploi TypeScript / UI web  | Maximal : même Next.js                                                                                            | Élevé pour l’UI (WebView du site)                    | Moyen : logique et contrat en TypeScript ; UI native à reconstruire |
| Coût de départ                | Le plus bas, déjà en place                                                                                        | Moyen : coquille native + plugins                    | Plus élevé : nouvel arbre d’écrans                                  |
| Apple HealthKit               | Impossible : pas d’API HealthKit dans Safari / PWA                                                                | Possible via plugin natif, après compte Apple        | Possible via module natif Expo / config plugin, après compte Apple  |
| Health Connect                | Impossible depuis le navigateur                                                                                   | Possible via plugin Android                          | Possible via module natif                                           |
| GPS en arrière-plan           | Non fiable ; iOS coupe la géolocalisation hors page ouverte. Le produit actuel refuse déjà le GPS en arrière-plan | Possible avec plugin, mêmes exigences de déclaration | Possible (`expo-location` + tâche d’arrière-plan), mêmes exigences  |
| Notifications                 | Web Push limité, surtout iOS ; pas d’APNs / FCM natifs                                                            | APNs / FCM via plugins                               | APNs / FCM via `expo-notifications`                                 |
| Hors ligne maîtrisé           | Aujourd’hui volontairement vide pour la vie privée                                                                | Même contrainte si on charge le site                 | Cache local possible plus tard, sous consentement                   |
| Dépendance à la livraison web | Totale                                                                                                            | Totale si la WebView charge runax.ca                 | Faible : le mobile consomme une API, le web avance seul             |
| Magasins                      | Pas une app native ; Apple refuse souvent une coquille trop mince                                                 | Acceptable si fonctions natives réelles              | Voie habituelle pour une app santé / sport                          |

### Recommandation : Expo / React Native

La PWA améliorée reste utile comme installation depuis le navigateur, sans compte de boutique. Elle ne peut pas lire HealthKit ni Health Connect, ni garantir un enregistrement GPS écran éteint, ni les notifications natives exigées par la directive § 12.

Capacitor réemploierait davantage l’UI web, mais collerait le mobile à chaque déploiement Next.js, dans une WebView, alors que l’auth actuelle est un cookie de site et que l’API mobile n’existe pas. Les plugins santé et GPS resteraient du travail natif, sans gagner l’indépendance demandée par D14.

Expo / React Native coûte plus cher en écrans, réemploie le TypeScript (client, contrat, i18n, règles TOTP, états vides) et ouvre HealthKit, Health Connect, le GPS d’arrière-plan et les notifications. C’est l’option retenue. SDK stable au 2 janvier 2027 : Expo 58.

Le squelette livré ici ne demande encore aucune permission santé, GPS ou notification. Ces modules viendront après l’API GROK-01 et les comptes propriétaire.

## 3. Ce qui est codé dans `mobile/`

- Client TypeScript contre le contrat `/api/mobile/v1/*` (demande GROK-01 ci-dessous).
- Sonde de l’API existante `GET /api/sante`.
- Jetons d’accès et de rafraîchissement dans `expo-secure-store`.
- Parcours mot de passe puis TOTP / code de secours.
- Navigation FR/EN, écrans Aujourd’hui, Journal, Calendrier en lecture.
- États vides et contrat manquant honnêtes : aucune séance fictive.
- Tests unitaires Vitest, ESLint, TypeScript dans `mobile/` seulement.

Limite actuelle : sans les routes GROK-01, une connexion réelle contre 40e88079 échoue proprement (404 → contrat manquant). Ce n’est pas une session cookie déguisée.

## 4. Demande d’API pour GROK-01

Ne pas modifier l’application web dans cette branche. GROK-01 (architecture API) est prié d’ajouter, sans casser les cookies web :

Préfixe : `/api/mobile/v1`. Réponses `Cache-Control: no-store`. Pas de CORS navigateur requis pour l’app native. Authentification `Authorization: Bearer <jetonAcces>`. Ne jamais réutiliser le cookie `runax-session` comme jeton mobile.

| Méthode | Adresse           | Corps / garde                                            | Réponse                                                                                                              |
| ------- | ----------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| POST    | `/connexion`      | `{ courriel, motDePasse }`                               | `{ etape: "session", jetonAcces, jetonRafraichissement, expireLe }` ou `{ etape: "second-facteur", defi, expireLe }` |
| POST    | `/second-facteur` | `{ defi, code }` code TOTP 6 chiffres ou code de secours | jetons de session                                                                                                    |
| POST    | `/rafraichir`     | `{ jetonRafraichissement }`                              | nouveaux jetons, rotation, ancien rafraîchissement révoqué                                                           |
| POST    | `/deconnexion`    | Bearer + `{ jetonRafraichissement }`                     | 204, jetons révoqués                                                                                                 |
| GET     | `/aujourdhui`     | Bearer                                                   | `{ prenom, date, seanceDuJour, volume7j }` — `prenom` seulement s’il est donné, jamais le pseudo                     |
| GET     | `/journal`        | Bearer                                                   | `{ sorties: [{ id, date, titre, distanceM, dureeS, allure, partage }] }` journal de l’autrice seulement              |
| GET     | `/calendrier`     | Bearer                                                   | `{ entrees: [{ id, date, type, titre }] }` même source que `calendrierDe`                                            |

Règles à reprendre du web : limitation des essais, défi de 5 minutes, code TOTP à usage unique, politique de confidentialité à jour, 401 sans jeton, aucun bilan de santé sans accord. Les jetons sont aléatoires ; le serveur ne garde que l’empreinte, comme `lib/serveur/sessions.ts`.

## 5. Feuille de route

1. **Fait ici** : choix Expo, squelette, contrat, tests locaux du client.
2. **GROK-01** : API jetons + TOTP + trois lectures.
3. Brancher le squelette sur une recette, comptes `@example.test` seulement.
4. Écriture journal / calendrier, hors ligne sous consentement, notifications.
5. GPS au premier plan, puis arrière-plan seulement après décision propriétaire (aujourd’hui le web l’interdit).
6. HealthKit et Health Connect, lecture minimale, après GROK-43 et déclarations santé.
7. Builds internes (TestFlight / piste interne Play), puis soumission seulement quand les comptes existent.

La PWA actuelle reste le canal téléphone tant que les magasins ne sont pas ouverts.

## 6. Prérequis App Store et Google Play

Sources officielles consultées le 2 janvier 2027.

### Comptes et coûts publics

| Élément                                   | Coût public                                     | Source                                                                                                                             |
| ----------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Apple Developer Program                   | 99 USD par année d’adhésion, ou monnaie locale  | [Membership Details](https://developer.apple.com/programs/whats-included/), [Enroll](https://developer.apple.com/programs/enroll/) |
| Google Play Console                       | 25 USD une fois                                 | [Get started with Play Console](https://support.google.com/googleplay/android-developer/answer/6112435)                            |
| Commission App Store (si vente plus tard) | 30 %, 15 % programmes / abonnements admissibles | [Membership Details](https://developer.apple.com/programs/whats-included/)                                                         |

Aucun de ces comptes n’est ouvert. Aucun paiement n’a été fait. Les règles RUNAX gardent les paiements in-app fermés tant que Stripe / Shopify restent `false`.

### Politique de confidentialité

- Apple : lien obligatoire dans App Store Connect et dans l’app ; collecte, usage, conservation, suppression ([guideline 5.1.1](https://developer.apple.com/app-store/review/guidelines/), [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)).
- Google : politique accessible depuis la fiche Play et l’app ([User Data](https://support.google.com/googleplay/android-developer/answer/10144311)).
- Le brouillon `docs/juridique/politique-confidentialite.fr.md` dit encore qu’aucune app n’est publiée. Il faudra une version relue par un juriste avant toute fiche magasin. Ce document n’est pas un avis d’avocat.

### Déclarations santé

- Apple 5.1.3 : données HealthKit / forme jamais pour la pub ; divulgation des données lues ; pas d’écriture inexacte dans HealthKit ; pas de santé personnelle dans iCloud ([guidelines](https://developer.apple.com/app-store/review/guidelines/)).
- Apple : étiquettes de confidentialité App Store, y compris Health & Fitness ([App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)).
- Google : formulaire Health apps obligatoire pour toute app Play, même sans fonction santé ([Health apps declaration](https://support.google.com/googleplay/android-developer/answer/14738291)).
- Google Health Connect : cas d’usage fitness / coaching, portée minimale, justification par permission ([Android Health Permissions](https://support.google.com/googleplay/android-developer/answer/12991134), [publier avec Health Connect](https://developer.android.com/health-and-fitness/health-connect/publish)).

Le squelette actuel ne lit aucune donnée HealthKit ni Health Connect.

## 7. Actions qui exigent le propriétaire

1. Créer le compte Apple Developer Program (identité, 99 USD/an) au nom de l’entité juridique RUNAX, pas d’un agent.
2. Créer le compte Google Play Console (identité, 25 USD une fois), de préférence organisation.
3. Désigner l’entité légale, l’adresse et le responsable de la protection des renseignements (brouillon juridique encore incomplet).
4. Faire relire la politique de confidentialité et les conditions avant toute fiche magasin.
5. Autoriser plus tard HealthKit / Health Connect, le GPS d’arrière-plan et les notifications, avec textes d’usage.
6. Fournir icône définitive, captures, URL de support, classification d’âge.
7. Décider du calendrier des comptes développeur : rien n’est bloquant pour la livraison web (D14).
8. Ne pas activer d’achat in-app tant que les drapeaux de paiement restent fermés.

## 8. CI et isolement

Le dossier `mobile/` a son propre `package.json`. `npm test` et `npm run build` à la racine ne l’exécutent pas. Prettier racine peut formater `mobile/` et `docs/mobile/` : les fichiers suivent `.prettierrc.json`.

Anomalie CI connue, non corrigée ici : le 1er de chaque mois, le job `qualite` échoue dans `tests/unit/pages-academie.test.ts` (`\d+` contre « 1er janvier 2027 »), présent dès `40e88079`, P0-CI-01 / R19, confié à GROK-01. Observé en local le 2 janvier 2027 à 04 h 39 UTC, alors qu’il était encore le 1er janvier à Montréal (23 h 39 HNE) : 1 échec, 5571 réussites, 5572 tests.
