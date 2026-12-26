# Guide mobile iOS et Android

L'application mobile de BENEX ATHLETIC s'installe aujourd'hui **depuis le navigateur** (PWA). Aucune fiche App Store
ni Google Play n'est publiée. Le site web existant n'est pas remplacé : téléphone, tablette et ordinateur servent les
mêmes pages, le même manifeste et le même service worker.

## Ce qui est prêt

| Élément        | Fichier                                                                  | Rôle                                                                              |
| -------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Manifeste      | `app/manifest.ts` → `/manifest.webmanifest`                              | Nom, icônes, `standalone`, orientation libre, pas d'application magasin liée      |
| Icônes Android | `public/icones/icone-192.png`, `icone-512.png`, `icone-maskable-512.png` | Installation et masque adaptable                                                  |
| Icône iOS      | `app/apple-icon.png` (180 px)                                            | Écran d'accueil iPhone / iPad                                                     |
| Métadonnées    | `app/layout.tsx`                                                         | `appleWebApp`, `theme-color`, `viewport-fit=cover`, détection de téléphone coupée |
| Hors ligne     | `public/sw.js`, `public/hors-ligne.html`                                 | Page hors ligne seulement ; aucune page privée gardée                             |
| Interrupteur   | `RUNAX_PWA_DESACTIVEE`                                                   | Retrait du service worker sans nouveau build                                      |

Les icônes restent provisoires (initiales « BA ») tant que le logo n'est pas fourni (`docs/application-installable.md`).

## Installation depuis le navigateur

**Android (Chrome)** : ouvrir le site en `https`, menu, « Installer l'application » ou « Ajouter à l'écran d'accueil ».
L'icône maskable est utilisée si le lanceur l'applique.

**iPhone / iPad (Safari)** : Partager, « Sur l'écran d'accueil ». Safari lit `apple-touch-icon` et
`apple-mobile-web-app-capable`. L'ouverture se fait en plein écran, sans barre Safari.

Dans les deux cas, hors ligne, seule la page hors ligne s'affiche. Aucune sortie, aucun profil et aucun message n'est
gardé sur l'appareil.

## Architecture mobile prévue (sans casser le web)

Deux couches, une seule application :

1. **PWA (en service)** : le navigateur installe le site. C'est le chemin actuel, testé par `tests/unit/pwa.test.ts`
   et `tests/e2e/pwa.spec.ts`.
2. **Enveloppe native (préparée, non activée)** : `mobile/capacitor.config.ts` décrit une coquille Capacitor qui
   charge la même origine (`NEXT_PUBLIC_SITE_URL`). Le serveur, les comptes, les paiements et le manifeste restent
   ceux du web. ESLint ignore déjà `mobile/`. Aucun dossier `ios/` ou `android/` n'est généré.

Pourquoi une enveloppe plus tard, et pas un second produit :

- HealthKit, Health Connect, notifications natives et publication magasin demandent du code natif.
- Tant que ce n'est pas autorisé, inventer un connecteur serait le présenter comme réel.
- L'enveloppe ne doit jamais embarquer une copie figée des pages privées : elle ouvre le site en ligne, comme le
  service worker refuse de garder les navigations.

Contraintes conservées dans l'enveloppe :

- même origine, cookies de session, CSP ;
- géolocalisation seulement page ouverte, après accord, jamais en arrière-plan ;
- pas de paiement tant que `STRIPE_PAYMENTS_ENABLED` est faux ;
- pas de domaine figé dans le dépôt.

## Ce qui n'est pas fait

- Publication App Store ou Google Play.
- Projets Xcode / Android Studio.
- HealthKit, Health Connect, notifications poussées.
- Essais sur de vrais téléphones : `docs/liste-controle-manuelle.md`, section 5.

## Vérifications avant une préproduction mobile

1. `GET /manifest.webmanifest` : nom BENEX ATHLETIC, icônes 192 / 512 / maskable.
2. La page d'accueil expose `link[rel=manifest]`, `apple-touch-icon`, `apple-mobile-web-app-capable=yes`.
3. `/api/sante` répond `etat`, `application` et `stockage` à `ok`.
4. Installation réelle sur un Android et un iPhone, lancement depuis l'écran d'accueil, passage hors ligne.
5. `RUNAX_PWA_DESACTIVEE=true` retire le service worker à la visite suivante.
