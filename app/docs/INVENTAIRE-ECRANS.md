# Inventaire des écrans RUNAX (brouillon de travail)

Document généré le 3 décembre 2026 (heure de Toronto, UTC−5) à partir des routes de
`web/js/main.mjs` et des lots Zénith déjà poussés. **Ce n’est pas une signature « thème fini
de A à Z »** : aucun téléphone réel, VoiceOver/TalkBack non essayés, certains états (hors ligne,
erreur réseau, chargement long) ne sont pas tous capturés ici.

Légende : **Zénith** = présenté au thème anthracite/lime (simulation navigateur). **Menthe** =
mode clair disponible via Apparence. **Parcours** = couvert par `npm run parcours` (Chromium,
position simulée).

## Compte et accès (public)

| Route | Rôle | Zénith | Parcours | Notes |
|---|---|---|---|---|
| `#/bienvenue` | Accueil non connecté | oui | oui | Visuel d’ambiance, CTAs |
| `#/compte/inscription` | Créer un compte | oui | oui | |
| `#/compte/connexion` | Connexion | oui | oui | |
| `#/compte/oubli` | Mot de passe oublié | oui | — | |
| `#/compte/reinitialiser/:jeton` | Nouveau mot de passe (fragment) | oui | — | |
| `#/compte/verifier/:jeton` | Confirme le courriel (fragment → POST) | oui | — | Lot sécurité déc. 2026 |
| `#/compte/verifier-courriel` | « Vérifie ta boîte » (inscription discrète) | oui | — | Option serveur désactivée par défaut |
| `#/compte/verifie` / `lien-invalide` | Résultat de confirmation | oui | — | |
| `#/legal/:doc` | Pages légales (brouillons) | oui | — | « Version officielle en préparation » |

## Athlète — cœur

| Route | Rôle | Zénith | Parcours |
|---|---|---|---|
| `#/configuration` | Profil sportif initial | oui | oui |
| `#/objectif` | Objectif et plan | oui | oui |
| `#/accueil` | Tableau de bord | oui | oui |
| `#/entrainement` (+ séance, course) | Plan 52 semaines | oui | oui |
| `#/assistant` | Alex · assistant IA | oui | oui |
| `#/coaching` | Formules payantes (simulation) | oui | oui |
| `#/enregistrer` | GPS / guidage / résumé | oui | oui (GPS simulé) |
| `#/activite/:id` | Détail de sortie | oui | oui |
| `#/activite/:id/liens` | Liens de partage de sortie | oui | oui |
| `#/publier/:id` | Publication séparée de l’enregistrement | oui | oui |
| `#/historique` / `#/progression` / `#/cartes` | Historique, stats, parcours | oui | oui |
| `#/recuperation` | Journal et récupération | oui | oui |
| `#/seances` | Bibliothèque de séances | oui | oui |
| `#/vous` | Profil personnel | oui | oui |

## Communauté

| Route | Rôle | Zénith | Parcours | Limite |
|---|---|---|---|---|
| `#/club` (+ onglets, fil) | Club RUNAX | oui | oui | Modération humaine (D25) absente |
| `#/messages` (+ conversation) | Messagerie 1-1 | oui | oui | Pas de chiffrement de bout en bout |
| `#/relations/*` | Amis / demandes | oui | oui | S3 mineurs non fait (D26) |
| `#/notifications` | Notifications in-app | oui | oui | S8 : pagination + regroupement (simulation) |
| `#/reglages/partage` | Vie privée et partage | oui | oui | |
| `#/a/:jeton` | Sortie ouverte par lien (public) | oui | oui | Vue réduite et masquée |
| `#/membre/:id` / `#/groupe/:id` | Profils et groupes | oui | oui | |
| `#/decouvrir` / `#/invitations` | Découverte, invitations | oui | oui | |

## Réglages, appareils, légal

| Route | Rôle | Notes |
|---|---|---|
| `#/reglages` (+ pages) | Compte, confidentialité, apparence, sessions | Mode Zénith / Menthe / appareil |
| `#/appareils` | Strava, Google, textes montres | OAuth non branché en réel |
| `#/capteurs` | FC Bluetooth, import FIT | **Simulé seulement** — jamais sur matériel réel |
| `#/aide` | Aide et limites | |
| `#/essai-terrain` | Protocole d’essai | 0 essai réel |

## Coach, admin, compétition

| Route | Rôle | Notes |
|---|---|---|
| `#/coach` / `#/coach/athlete/:id` | Tableau coach | Simulation |
| `#/admin` | Équipe RUNAX | |
| `#/competition/:id` (+ organisation) | Direct compétition | Recommandé gelé (D11, D23) |
| `#/direct/:jeton` | Suivi en direct (proches) | Non vérifié sur téléphone |
| `#/boutique` | Storefront | Simulation, non reliée (D3) |
| `#/p/:jeton` | Profil partagé public | |

## Non couvert / à retracer

- Inventaire exhaustif des **états vides, erreurs réseau, hors ligne, chargement** sur chaque vue.
- Captures Menthe à 390 et 1440 px pour **toutes** les routes (audit axe partiel déjà fait sur 16 écrans).
- Lecteurs d’écran réels ; lisibilité au soleil sur appareil.
- Fichier historique `design/inventaire-pied.md` (hors ce dépôt d’app) : compléter ici au fil des lots.

## Preuves de simulation (référence)

- `npm test` : suite serveur/web en local.
- `npm run parcours` : Chromium, comptes `@exemple.test`, GPS et tuiles d’essai non géographiques.
- Rien de ce tableau n’est « vérifié » au sens d’un essai téléphone, courriel réel, OAuth réel ou paiement réel.
