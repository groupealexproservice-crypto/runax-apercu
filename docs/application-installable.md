# Application installable et page hors ligne (A5)

Le site peut s'installer depuis le navigateur, comme une application : icône sur l'écran d'accueil, ouverture en plein
écran, page hors ligne quand la connexion manque. **Aucune application n'est publiée dans l'App Store ni dans Google
Play**, et le prototype Capacitor reste à l'arrêt tant qu'il n'est pas autorisé.

Ce qui est volontairement exclu : aucune page n'est gardée sur l'appareil, ni notification, ni synchronisation en
arrière-plan. La position n'est demandée que par le suivi en direct, page ouverte et après un accord explicite, jamais
en arrière-plan. Hors ligne, on ne peut donc rien consulter : seule la page hors ligne s'affiche.

## Fichiers

| Fichier                                            | Rôle                                                                                                      |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `app/manifest.ts`                                  | Manifeste servi à `/manifest.webmanifest` : nom public, adresses relatives (aucun domaine figé), couleurs |
| `app/layout.tsx`                                   | Métadonnées iOS (`appleWebApp`) et zone sûre (`viewport-fit=cover`)                                       |
| `app/icon.svg`                                     | Icône du site, dans l'onglet du navigateur                                                                |
| `public/icones/icone-192.png`, `icone-512.png`     | Icônes arrondies : initiales et trait orange sur fond graphite                                            |
| `public/icones/icone-maskable-512.png`             | Icône adaptable (« maskable ») : fond plein, symbole dans la zone sûre, pour Android                      |
| `app/apple-icon.png`                               | Icône de l'écran d'accueil sur iPhone et iPad (180 px)                                                    |
| `docs/deploiement/guide-mobile-ios-android.md`     | Installation iOS / Android et enveloppe Capacitor préparée, non activée                                   |
| `public/sw.js`                                     | Service worker : règles de cache ci-dessous                                                               |
| `public/hors-ligne.html`, `public/hors-ligne.css`  | Page hors ligne statique, en français avec un paragraphe en anglais ; ni script, ni style en ligne        |
| `components/layout/ServiceWorker.tsx`              | Enregistre le service worker en production, ou le retire si l'interrupteur de secours est activé          |
| `scripts/marque.mjs`, `scripts/generer-icones.mjs` | Liste des icônes et des fichiers publics permis ; production des icônes (`npm run icones`)                |

Les icônes sont **provisoires** : aucun logo n'est encore fourni pour BENEX ATHLETIC. Elles portent les initiales du
nom, tracées d'après la police des titres du site, et le trait orange de la charte. `npm run icones` écrit les cinq
fichiers ; `npm run verif` refuse tout fichier de `public/` absent de la liste permise, une icône du site retouchée à la
main et toute icône qui n'a pas la taille prévue.

**Le jour où le logo est fourni** : décrire son symbole dans la fonction `symbole` de `scripts/marque.mjs` (100 unités
de large, centré), lancer `npm run icones`, regarder le résultat sur un téléphone, puis augmenter `VERSION` dans
`public/sw.js` si la page hors ligne change aussi.

## Règles de cache

| Requête                                                                                        | Traitement                                                 | Gardée sur l'appareil ?                                                    |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| Navigation vers une page (accueil, Mon espace, communauté, administration, toute autre page)   | Réseau seulement ; si le réseau manque, la page hors ligne | **Jamais**                                                                 |
| Fichiers construits de Next.js (`/_next/static/…` : scripts, styles, polices, noms uniques)    | Cache d'abord, puis réseau                                 | Oui, si la réponse réussit, vient du site et permet le cache ; 150 au plus |
| Page hors ligne et sa feuille de style                                                         | Réseau d'abord, copie gardée si le réseau manque           | Oui, chargés à l'installation sans témoin, identiques pour tous            |
| Tout le reste : données des pages (`?_rsc=`), `/api/…`, images, manifeste, icônes, formulaires | Le service worker n'intervient pas                         | **Jamais** (le cache HTTP ordinaire du navigateur s'applique)              |
| Requêtes vers d'autres sites, et toute requête autre que GET                                   | Le service worker n'intervient pas                         | **Jamais**                                                                 |

Une réponse n'est gardée que si elle réussit (2xx), vient du site lui-même et n'a ni `no-store` ni `private` dans
`Cache-Control`.

### Pourquoi aucune page n'est gardée

- Les pages sont personnalisées : l'en-tête change selon la connexion, et Mon espace, la communauté et l'administration
  montrent des sorties, des profils et des données de santé déclarées. Un téléphone prêté, partagé ou perdu ne doit rien
  en montrer hors ligne, même après la déconnexion.
- Aucun risque de servir à une personne la page gardée pour une autre, ni une page périmée après une mise à jour.
- Rien n'est à vider à la déconnexion, puisque rien de privé n'est gardé. Un test de bout en bout le vérifie à chaque
  envoi : après inscription, visite de Mon espace et de la communauté, puis déconnexion, les caches ne contiennent que
  la page hors ligne et des fichiers construits, sans le pseudo ni l'adresse du compte.

Le prix de ce choix : hors ligne, aucune page du site n'est lisible. Offrir des contenus hors ligne (fiches de cours,
par exemple) demanderait une liste fermée de pages publiques et non personnalisées. Ce n'est pas construit.

## Mises à jour

- Le navigateur vérifie `sw.js` à chaque visite, sans passer par son cache HTTP (`updateViaCache: 'none'`).
- Une nouvelle version s'active tout de suite (`skipWaiting`, puis `clients.claim`) : comme les pages viennent toujours
  du réseau, il n'y a pas d'ancienne page à garder cohérente.
- Les fichiers construits changent de nom à chaque build : rien à vider au déploiement. Les plus anciens sortent du
  cache au-delà de 150.
- Quand la liste des fichiers hors ligne change, augmenter `VERSION` dans `public/sw.js` : à l'activation, les caches
  `runax-*` d'une autre version sont supprimés. Les autres caches du navigateur ne sont jamais touchés.

## Interrupteur de secours

`RUNAX_PWA_DESACTIVEE=true`, puis redémarrage du serveur, sans nouveau build : à la visite suivante, chaque navigateur
retire le service worker et supprime les caches `runax-*`. Remettre `false` (ou retirer la variable) pour réactiver.

Ce retrait suppose qu'une page du site se charge. C'est le cas même avec un service worker défectueux, puisque les
navigations passent par le réseau. En dernier recours, un `sw.js` qui se désinscrit lui-même pourrait être publié à
la même adresse ; il n'est pas préparé, faute de besoin.

## Sécurité et vie privée

- Même origine et requêtes GET seulement. Aucune donnée de compte, aucun jeton et aucune réponse d'API dans les caches.
- La politique de sécurité du contenu (CSP) autorise déjà `worker-src 'self'` et `manifest-src 'self'`. La page hors
  ligne n'a ni script ni style en ligne : elle reste compatible avec le nonce exigé par la CSP.
- `Permissions-Policy` reste exactement `camera=(), microphone=(), geolocation=(self), payment=(), usb=(),
screen-wake-lock=(self), interest-cohort=()` : un test unitaire le vérifie dans `next.config.ts`, et un test de bout
  en bout sur les réponses du site, de `sw.js`, de la page hors ligne et du manifeste.
- Les fichiers gardés sont techniques et publics, identiques pour tous, sans identifiant. Nous les considérons comme
  strictement nécessaires à l'application installable et à la page hors ligne, donc sans consentement préalable, et la
  politique de confidentialité les mentionne. **Point à confirmer par le juriste** (`docs/a-confirmer.md`) ; si le
  consentement était exigé, le service worker ne serait enregistré qu'après accord, ou seulement une fois l'application
  installée.

## Tests

- `tests/unit/service-worker.test.ts` exécute `public/sw.js` tel quel, avec un faux réseau et de faux caches :
  installation (sans témoin, refus si un fichier manque), activation (anciens caches supprimés), navigations jamais
  gardées, page hors ligne, requêtes ignorées, règles des fichiers construits, limite de 150.
- `tests/unit/pwa.test.ts` : manifeste (nom, adresses relatives, icônes existantes à la bonne taille), page hors ligne
  statique, fichiers permis, interrupteur de secours, en-tête `Permissions-Policy`.
- `tests/e2e/pwa.spec.ts`, sur bureau et sur téléphone simulé : manifeste et icônes servis, en-têtes, page hors ligne
  en mode avion simulé (accessibilité WCAG 2.2 AA comprise) et bouton « Réessayer », aucune page privée gardée avant et
  après la déconnexion.
- Ces tests échouent bien si le service worker se met à garder des pages : vérifié en modifiant volontairement
  `sw.js`, puis en le restaurant.

Le mode avion simulé ne remplace pas un essai sur de vrais téléphones : installation sur Android et iPhone,
lancement depuis l'écran d'accueil, passage hors ligne, mise à jour, désinstallation. Ces essais sont dans
`docs/liste-controle-manuelle.md` (section 5) et ne sont pas encore faits.
