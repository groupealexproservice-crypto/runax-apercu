# RUNAX — application (version 0.5.0)

Application de course à pied et d'entraînement : GPS et vraie carte, séances guidées, plans,
progression, publications, abonnements, messages, Club RUNAX, groupes, événements et défis.
Construite dans ce dépôt le 1er décembre 2026 (l'archive « RUNAX 0.3.0 » décrite dans le PDF de
référence n'était pas dans le dépôt ; voir `../docs/AUDIT.md`).

**Rien n'est en ligne. Aucune application n'est publiée sur l'App Store ni sur Google Play.**

## Lancer

```bash
cd app
npm install          # installe Leaflet (carte), seule dépendance
npm start            # http://localhost:8080
npm test             # tests automatiques
npm run parcours     # parcours complet dans Chromium avec captures (Playwright requis)
```

Node.js 22.13 ou plus récent (base SQLite intégrée `node:sqlite`). Réglages : `docs/DEPLOIEMENT.md`.
Sur `localhost`, le navigateur accorde la position. Sur un téléphone, il faut une adresse **HTTPS**.

Comptes de test : toute adresse en `@exemple.test` (réglable : `RUNAX_DOMAINE_TEST`) est marquée
« Compte de test » partout et ne voit jamais les vrais comptes, et inversement. En mode `console`,
les liens de confirmation et de mot de passe oublié s'affichent dans la sortie du serveur.

## Architecture

| Dossier | Contenu |
|---|---|
| `shared/` | Logique pure partagée serveur et navigateur : moteur d'enregistrement GPS (`track.mjs`), masquage du tracé, séances et guidage, plans, statistiques, GPX, mise en forme. |
| `server/` | API HTTP Node.js sans cadriciel ; SQLite ; comptes (scrypt, sessions à empreinte), activités, publications, médias, relations, messages, groupes, Club, événements, défis, plans, coach, ressentis, parcours, boutique Shopify. |
| `web/` | Application mobile installable (PWA), sans étape de compilation : routeur, vues, carte Leaflet, enregistreur, file d'envoi hors ligne (IndexedDB), service worker. |
| `tests/` | `node --test` : logique, sécurité, API de bout en bout sur une base temporaire. |
| `scripts/` | Parcours navigateur et captures, liste hors ligne, icônes, copie de Leaflet. |
| `mobile/` | Coquille Capacitor préparée pour iOS et Android (non construite). |
| `config/offres.json` | Tarifs fournis par RUNAX (coaching 109 $ et 199 $ CA par mois, formations ≤ 129 $ CA). |

Identité visuelle (thème « Lumière ») : fond craie de la marque, cartes blanches, **bleu RUNAX vif**
(#2B59FF) et dégradé bleu-violet pour les actions principales, une couleur franche par type de séance
(menthe, sarcelle, soleil, corail, violet, fuchsia, cyan), tracé GPS bleu sur la carte. Couleurs et
formes propres à RUNAX : aucune n'est reprise d'une autre application.

Navigation : Accueil · Entraînement · **Enregistrer** · Communauté · Vous. Cartes et parcours,
Progression et historique, Récupération : depuis l'Accueil et Vous. Boutique : icône du sac,
séparée des fonctions sportives. Messages et recherche de membres : en-tête de Communauté.

## Ce qui fonctionne (vérifié par les tests et le parcours navigateur)

- **Compte** : inscription, confirmation du courriel, connexion (5 essais / 15 min), mot de passe
  oublié (lien à usage unique, 1 h, ferme les sessions), changement de mot de passe, appareils
  connectés, export JSON complet, suppression du compte (photos comprises).
- **Profil** : niveau, sports, jours, unités, photo, présentation, **profil privé par défaut** ou public.
- **GPS et carte** : position réelle du navigateur après autorisation ; carte Leaflet avec le fond du
  fournisseur configuré (rues et sentiers) ; position, précision et tracé en direct ; qualité du
  signal ; positions imprécises (> 50 m) et sauts rejetés ; perte de signal > 20 s non comptée et
  signalée ; Tour, Pause/Reprendre, Terminer ; sauvegarde toutes les 5 s ; reprise après fermeture ;
  détection de la mise en arrière-plan ; écran maintenu allumé ; enregistrement hors ligne puis envoi.
- **Séances guidées** : 11 types (facile, longue, trail, tempo, intervalles, côtes, piste,
  compétition, force, mobilité, récupération) ; étape, reste, prochaine étape, temps du tour ;
  annonces vocales réglables et coupables ; allure cible seulement si un coach l'a validée.
- **Résumé et historique** : carte, distance, temps en mouvement et écoulé, allure, tours, kilomètres,
  pertes de signal expliquées, sortie incomplète signalée (hors records), album de 6 photos.
- **Enregistrer n'est pas publier** : une sortie est toujours enregistrée en privé. Publier est une
  action séparée (titre, description, album, visibilité Abonnés / Club / Tous les membres, carte
  affichée ou non, masquage du départ et de l'arrivée), modifiable et révocable.
- **Plans** : 11 objectifs, questionnaire complet avant tout plan, calendrier hebdomadaire avec repos,
  états prévue / réalisée / manquée / déplacée, déplacement avec aperçu, statut « en attente de
  validation » tant qu'un coach (`RUNAX_COACHS`) ne l'a pas validé.
- **Progression** : semaines et mois, graphiques, records et meilleurs efforts (400 m au marathon)
  calculés sur des portions continues de sorties complètes ; état vide sans faux zéro.
- **Communauté** : abonnements (directs si profil public, sur demande sinon), abonnés et abonnements,
  blocage (coupe profil, sorties, commentaires, messages, abonnements), signalement de comptes et de
  contenus, fil (abonnements ou tout ce qui est visible), Bravo, commentaires et réponses,
  notifications dans l'application, messages privés (réglage « qui peut m'écrire »), groupes ouverts
  ou sur demande avec échanges, Club RUNAX (adhésion validée par l'équipe, échanges réservés aux
  membres), sorties et événements (photo, places, réservé au Club), défis individuels ou collectifs.
- **Récupération** : séances de force, mobilité et récupération ; journal des ressentis avec
  consentement, auto-évaluation 0 à 10, tendances, sans diagnostic.
- **Cartes et parcours** : import GPX, dessin (lignes droites), parcours tiré d'une sortie, export GPX.
- **Boutique** : lien ou catalogue et panier Shopify (API Storefront) quand ils sont configurés ;
  paiement sur Shopify. Testé contre une boutique fictive locale, pas contre la boutique RUNAX.

## Vérifications du 1er décembre 2026

| Vérification | Résultat |
|---|---|
| `npm test` (logique GPS, plans, séances, statistiques, GPX, sécurité, API de bout en bout) | 62 réussis, 0 échec |
| `npm run parcours` (Chromium, 390 × 844, quatre comptes de test) | 24 étapes sur 24, 56 captures dans `captures/`, 0 erreur JavaScript ou console |

Le parcours couvre : inscription avec erreurs, profil, objectif et plan, déplacement de séance,
séance guidée, autorisation de position, sortie en direct, pause, tour, **perte de signal**,
**hors ligne** (sortie gardée puis envoyée), **interruption et reprise**, résumé, album, publication
séparée, historique, progression, cartes, récupération, demande d'abonnement acceptée, fil, Bravo,
commentaire, profil public, messages, groupe sur demande, Club (adhésion validée, échanges), sortie de
groupe avec photo, défi, validation d'un plan par un coach, **position refusée**, suppression du compte.
Position **simulée** et tuiles **d'essai non géographiques** : ce n'est ni un essai GPS réel ni un essai
du fournisseur de carte.

## Ce qui reste simulé, limité ou non vérifié

| Sujet | État |
|---|---|
| GPS d'un vrai téléphone | **Non testé.** Les essais utilisent une position simulée par Chromium. |
| Fond de carte réel | **Non vérifié ici** : le réseau de l'environnement de travail bloque les tuiles. Les captures montrent des tuiles d'essai non géographiques, étiquetées. |
| GPS écran verrouillé | Impossible de façon fiable dans un navigateur. Prévu par l'application native (`mobile/`), non construite. |
| Courriels | Mode `console` par défaut : rien n'est envoyé. Mode `resend` écrit, non testé. |
| Annonces vocales | Écrites ; dépendent de la voix de l'appareil ; non écoutées sur un téléphone. |
| Boutique RUNAX | Non reliée : domaine et jeton Storefront à fournir. |
| Montres, Apple Santé, Health Connect, Strava | Non connectés ; affichés « Non connecté » avec ce qu'il manque. |
| Notifications écran verrouillé | Non construites. |
| Position en direct partagée avec des proches | Non construite ; aucune position en direct n'est jamais partagée. |
| Segments et classements de segments | Non construits (seul le classement des défis existe). |
| Messages | Non chiffrés de bout en bout ; lisibles par l'équipe en cas de signalement. |
| Visuels | Visuels d'ambiance tirés des paquets du site RUNAX, toujours mentionnés comme tels ; le site les signale en partie comme « rendus IA ». |

## Décisions à prendre

1. Hébergeur, domaine HTTPS et sauvegardes.
2. Fournisseur de carte (Stadia Maps recommandé) et service de courriel.
3. Domaine et jeton Storefront de la **vraie** boutique RUNAX.
4. Comptes de l'équipe (`RUNAX_ADMINS`) et coachs (`RUNAX_COACHS`).
5. Nom et contenu des deux formules de coaching (109 $ et 199 $ CA par mois).
6. Identifiant de l'application mobile (proposé `ca.runax.app`) et comptes développeur Apple et Google.
7. Textes légaux : confidentialité, conditions, conservation des données.
8. Photos réelles fournies par RUNAX (avec droits) pour remplacer les visuels d'ambiance.
