# Audit RUNAX — 1er décembre 2026

Audit réalisé sur la branche `claude/runax-audit-dev-8k40nr` du dépôt `runax-apercu`,
comparé au rapport « RUNAX 0.3.0 — rapport complet de travail » (PDF, 91 pages) fourni
avec la demande.

## 1. Ce que contient réellement le dépôt

Le dépôt ne contient **aucun code d'application**. Il contient trois archives de site
vitrine encodées en base64 (`_paquet/`, `_paquet-v8/`, `_paquet-claude-v2/`) et un
workflow GitHub Actions qui les décode et publie le résultat sur la branche `gh-pages`
à chaque poussée sur `main`.

| Élément | Contenu | Rôle |
|---|---|---|
| `_paquet-v8/` | 15 pages HTML, 92 fichiers | Site vitrine V8.6 publié à la racine de GitHub Pages : collection, pack athlète, coaching, Club, histoire, contact, pages légales. Bandeau « Aperçu — Boutique et paiement bientôt disponibles ». |
| `_paquet-claude-v2/` | 38 pages HTML, `main.js` (117 Ko), `site.css` | Aperçu « Claude V2 » publié sous `/claude-v2/` : programmes, formations, outils (calculateur d'allure, réservation), boutique et panier, **paiement simulé** avec cartes de test. |
| `_paquet/` | 51 pages HTML, 139 fichiers | Ancienne version du site. **N'est plus publiée** par le workflow. |
| `.github/workflows/publier-apercu.yml` | — | Décode V8 et Claude V2, corrige la page Groupes, publie sur `gh-pages`. |

Les images produits sont servies par `cdn.shopify.com/s/files/1/0771/5753/1737/…` :
la boutique RUNAX existe donc sur un compte Shopify, mais le site ne s'y connecte pas
(aucun lien produit, aucun panier Shopify).

### Écart majeur avec le PDF

Le PDF décrit une application « RUNAX 0.3.0 » (Node.js 22, `app/server`, `app/web`,
`app/shared`, 39 fichiers de test, 276 tests). **Cette application n'est pas dans le
dépôt** et l'archive `runax-0.3.0.zip` n'a pas été fournie avec la demande. Le PDF
précise d'ailleurs : « Prototype local. Rien n'est en ligne. Aucun commit ni push : le
projet n'est pas un dépôt git. » L'annexe D du PDF ne contient que le correctif
0.2.0 → 0.3.0, insuffisant pour reconstituer l'application.

Conséquence : le code actuel (source de vérité) est un site vitrine. L'application est
construite dans ce dépôt, dans `app/`, en reprenant les règles et décisions de la 0.3.0
(aucune donnée inventée, allure cible seulement si un coach l'a validée, visibilité
« Privé » par défaut, masquage du début et de la fin du tracé, etc.). Si l'archive
0.3.0 est fournie plus tard, elle pourra être comparée module par module.

### Boutique Shopify connectée à la session

Le connecteur Shopify de cette session est relié à la boutique « My Store 2 »
(`n3hqmt-1n.myshopify.com`), qui contient un seul produit sans rapport avec RUNAX.
**Ce n'est pas la boutique RUNAX.** Rien n'y a été modifié et elle n'est pas utilisée.

## 2. Écrans et fonctions présents (site vitrine)

| Écran | État |
|---|---|
| Accueil, collection femme/homme, pack athlète, histoire, contact, légal (V8) | Statique, fonctionne. Prix « à confirmer ». |
| Club (V8) | Texte seul, « Bientôt disponible », aucun formulaire. |
| Outils (Claude V2) : calculateur d'allure | Fonctionne dans le navigateur (calcul local). |
| Outils (Claude V2) : réservation d'appel | `bookingUrl` et `formEndpoint` vides : la demande n'est envoyée nulle part (mode démonstration). |
| Boutique, panier, commande (Claude V2) | Panier local ; **paiement simulé** avec cartes de test ; aucune commande réelle, aucun lien Shopify. |
| Mes formations (Claude V2) | Contenu local, sans compte. |

## 3. Fonctions attendues (cahier) et état avant ce travail

| Fonction attendue | Dans le dépôt | Remarque |
|---|---|---|
| Inscription, connexion, récupération, profil sportif | Absent | Décrit dans le PDF (0.3.0), code absent. |
| Objectifs et plans | Absent | Idem. |
| GPS réel | Absent | La 0.3.0 utilisait une **grille d'essai non géographique** dans toutes ses captures. |
| Carte géographique avec rues et tracé | Absent | Fond OpenStreetMap jamais vérifié dans la 0.3.0. |
| Séances guidées, annonces vocales | Absent | Voix non vérifiée dans la 0.3.0. |
| Résumé, historique, photo | Absent | Photo dans le résumé : non construite dans la 0.3.0. |
| Statistiques et records | Absent | — |
| Fil d'activité, réactions, commentaires | Absent | Non construit dans la 0.3.0. |
| Club RUNAX, sorties, événements | Page vitrine « Bientôt » | Non construit dans la 0.3.0. |
| Appareils et santé | Absent | Affichés « À connecter » dans la 0.3.0, aucun branché. |
| Boutique Shopify | Images seulement | Paiement simulé sur Claude V2. |

## 4. Données de démonstration, mentions « bientôt », boutons sans action

- Site V8 : bandeau « Boutique et paiement bientôt disponibles » ; page Club « Bientôt
  disponible » ; boutons d'achat absents.
- Claude V2 : formulaires sans destination ; paiement simulé ; prix d'atelier (35 $)
  et Club (19,98 $/mois) affichés, alors que le PDF demande de les vérifier avant
  diffusion.
- Visuels marqués « RENDU IA — INDICATIF » sur le site.
- Le PDF signale dans la 0.3.0 : parcours « Boucle de démonstration » fictif, sorties
  « démonstration », tracé décoratif de l'accueil, courriels écrits en clair dans
  `courriels-dev.log`.

## 5. Dépendances, comptes et accès externes requis

| Besoin | Pourquoi | Qui le fournit |
|---|---|---|
| Hébergement Node.js avec HTTPS | Le navigateur n'accorde le GPS qu'en HTTPS ; comptes, fil et Club demandent un serveur. | Choix de l'hébergeur (Render, Fly.io, Railway, VPS…) — décision à prendre. |
| Fournisseur de tuiles cartographiques | Les serveurs OpenStreetMap ne sont pas faits pour un service public (politique d'usage). | Compte Stadia Maps (authentification par domaine, aucune clé dans le code) ou MapTiler (clé publique restreinte au domaine). |
| Service d'envoi de courriels | Vérification du compte et mot de passe oublié. | Compte Resend (ou équivalent) ; clé en variable d'environnement du serveur. |
| Domaine de la boutique Shopify RUNAX | Lier produits, panier et paiement. | Domaine `*.myshopify.com` ou domaine personnalisé de la boutique RUNAX. |
| Jeton Storefront Shopify (facultatif) | Afficher les produits dans l'app. | Application « Headless » ou canal Storefront dans l'administration Shopify. |
| Comptes développeur Apple (99 USD/an) et Google Play (25 USD une fois) | Publication des applications natives. | Propriétaire de RUNAX. |
| Programmes partenaires Garmin, COROS, Polar, Suunto, Strava | Synchronisation des montres. | Demandes d'accès auprès de chaque fabricant. |
| Validation d'un coach RUNAX | Allures cibles et plans « validés ». | Coach RUNAX (rôle coach prévu dans l'app). |

## 6. Problèmes empêchant l'usage sur téléphone ou la publication

1. Aucune application dans le dépôt.
2. GitHub Pages ne sert que des fichiers statiques : il ne peut pas héberger les
   comptes, le fil ni le Club.
3. GPS en arrière-plan (écran verrouillé) impossible de façon fiable dans un
   navigateur, surtout sur iPhone : une application native est nécessaire.
4. Fond de carte OpenStreetMap non adapté à un usage public.
5. Le réseau de cet environnement de travail bloque les tuiles et le CDN Shopify :
   le fond de carte réel ne peut pas être vérifié ici.

## 7. Plan priorisé

1. Construire l'application dans `app/` : serveur Node.js (comptes, données en SQLite),
   PWA mobile sans étape de compilation, logique partagée testée.
2. GPS réel et carte géographique (Leaflet, fournisseur de tuiles configurable),
   qualité du signal, lacunes, pause, tours, reprise après interruption, hors ligne.
3. Résumé avec carte, photo et légende, visibilité, historique et détail.
4. Objectifs, questionnaire, plan en calendrier, neuf types de séance, guidage par
   étapes, annonces vocales activables.
5. Statistiques par semaine et par mois, records calculés des sorties réelles.
6. Fil d'activité, réactions, commentaires, Club RUNAX, sorties et événements.
7. Boutique : liaison Shopify configurable, sans paiement dans l'app.
8. Tests automatiques, parcours navigateur avec position simulée, préparation
   Capacitor (iOS/Android) et guide de publication.

L'état réel de chaque fonction après ce travail est tenu dans `app/README.md`.

## 8. Suite donnée (même journée)

L'application a été construite dans `app/` (version 0.5.0). Son état réel, fonction par fonction,
ce qui reste simulé et les décisions à prendre sont tenus dans [`app/README.md`](../app/README.md) ;
la mise en ligne dans [`app/docs/DEPLOIEMENT.md`](../app/docs/DEPLOIEMENT.md) ; la préparation
iOS et Android dans [`app/mobile/README.md`](../app/mobile/README.md).

Références visuelles fournies ensuite (captures d'App Store de Strava, Runna, adidas Running et
Recover Athletics) : elles ont servi à cerner les fonctions attendues (enregistrement avec carte,
séances guidées, statistiques et records, fil, groupes, défis, récupération). Aucun texte, logo,
photo ni écran de ces applications n'a été repris. Les visuels utilisés viennent des paquets du site
RUNAX ; le site V8 en signale lui-même plusieurs comme « rendus IA », et l'application les présente
toujours comme visuels d'ambiance, jamais comme des membres.

## 9. Audit du 2 décembre 2026 (mission « Construire RUNAX », lot 1)

- Branche de travail : `claude/runax-audit-dev-8k40nr` (aucun commit plus récent sur le dépôt distant ; `main` et `gh-pages` portent le site).
- Tests de départ : 62 réussis sur la 0.5.0.
- Trois écarts du moteur reproduits sur la 0.5.0 avec un script indépendant :
  1. échéance refusée au-delà de 24 semaines ;
  2. trois jours choisis et course le dimanche : quatre sorties dans **10 combinaisons sur 35** ;
  3. un footing non rattaché de 2 km le jour du 5 km faisait passer la course à « réalisée ».
- Corrigés dans le lot 1, avec des tests de régression (voir `app/README.md`, « Vérifications du 2 décembre 2026 »).

## 10. Lot 4 (2 décembre 2026)

Construit et vérifié par des tests contre de faux services locaux : recalcul hebdomadaire des semaines à
venir (proposé à Alex pour un athlète suivi), suivi en direct privé d'une sortie, paiement du coaching par
webhooks Shopify signés, envoi réel des courriels par Resend, compétition en direct avec un chronométreur
partenaire, connexions OAuth Strava et agenda Google (jetons chiffrés), mode « Essai terrain » et protocole
d'essais sur téléphone, passerelle Apple Santé / Health Connect préparée. Rien n'est relié à de vrais
comptes ; aucun essai n'a été fait sur un téléphone. Détail : `app/README.md`, « Lot 4 ».
