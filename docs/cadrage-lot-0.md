# RUNAX, plateforme internationale : cadrage (lot 0)

Date : 12 décembre 2026. Branche : `plateforme-internationale`, créée depuis `main`.
`plateforme-v1` et le tag `archive-avant-refonte` ne sont pas touchés.

## 1. Compréhension du projet

1. RUNAX veut une plateforme d'apprentissage et d'entraînement à la course (piste, route, trail), pas une vitrine.
2. Elle réunit le savoir (cours vidéo), le plan (questionnaire et moteur adaptatif), l'exécution (minuteur, chronomètre, calendrier) et la culture (méthode, course gratuite à Montréal).
3. L'offre est unique : 35 $ CA HT par mois (40,24 $ TTC au Québec), une discipline au choix, paiement préparé mais coupé.
4. Le contenu est honnête : palmarès exact d'Alexandre Ben Amor, « Exemple » et « À confirmer » partout où rien n'est décidé, aucun faux chiffre.
5. La barre : mobile parfait de 320 à 430 px, Lighthouse 95 et plus, WCAG 2.2 AA, Loi 25, français d'abord et prêt pour d'autres langues.

## 2. Choix d'architecture

**Option hybride : application Astro (TypeScript strict) pour la plateforme, Shopify gardé pour plus tard (boutique, éventuellement paiement).**

- **Pourquoi Astro.** Les pages de contenu sortent en HTML statique sans JavaScript, ce qui rend le seuil Lighthouse de 95 atteignable sur un téléphone d'entrée de gamme. Les outils (minuteur, calculateur, import GPX, moteur de plan) sont des îlots Preact chargés seulement sur leur page. Le même projet sert aussi des routes serveur (comptes, espace membre, webhooks) dès qu'on lui branche un adaptateur.
- **Pourquoi pas un thème Shopify seul.** La branche `plateforme-v1` a pris cette voie : l'espace membre, les données d'entraînement et la protection côté serveur y sont difficiles à modéliser, et l'abonnement dépend d'une application tierce payante.
- **Domaine métier isolé.** `src/domain/` contient des fonctions pures et testées (taxes, allures, Riegel, moteur de plan, parseurs GPX, TCX et FIT, minuteur). Elles ne dépendent ni d'Astro ni du navigateur : elles serviront telles quelles à une future application mobile (React Native ou Capacitor).
- **Fournisseurs remplaçables.** Comptes, paiement, vidéo et mesure d'audience passent par des interfaces. En V1, des adaptateurs locaux font tourner toute la plateforme en démonstration, sans aucune clé.
- **Hébergement visé.** Cloudflare Pages et Workers sur le forfait gratuit (D1 pour la base, en-têtes de sécurité par `_headers`). Le coût prévu est nul tant que le trafic reste modeste. Le compte est à ouvrir par le coach : je n'en crée aucun.
- **Limites.** Deux mondes à surveiller (la plateforme et la boutique Shopify), et la bascule de runax.ca demandera une décision DNS (préparée dans `docs/deploiement.md`, jamais exécutée sans « oui »).
- **Migration mobile.** Le domaine pur, les messages i18n et les jetons de design sont réutilisables tels quels. Les outils sont déjà des composants autonomes, utilisables hors ligne.

## 3. Arborescence des pages et routes

Français d'abord, sous `/fr/`. L'anglais existe en structure sous `/en/`, en `noindex` et hors hreflang tant qu'il n'est pas traduit.

| Route FR | Contenu | Lot |
|---|---|---|
| `/fr/` | Accueil vidéo plein écran, méthode en trois idées, disciplines, outils, course gratuite, abonnement, athlète et coach | 2 |
| `/fr/methode` | Page éditoriale de la méthode | 2 |
| `/fr/programmes`, `/fr/programmes/piste`, `/route`, `/trail` | Programmes par discipline, plans « Exemple » | 2 |
| `/fr/plan` | Questionnaire de niveau, puis plan généré | 4 |
| `/fr/plan/calendrier` | Vues semaine et mois, export `.ics` | 4 |
| `/fr/outils` | Index des outils | 3 |
| `/fr/outils/minuteur` | Minuteur d'intervalles, hors ligne | 3 |
| `/fr/outils/allures` | Calculateur d'allures et prédiction de Riegel | 3 |
| `/fr/outils/chronometre` | Chronomètre au centième | 3 |
| `/fr/outils/import` | Import GPX, TCX et FIT, local | 3 |
| `/fr/cours`, `/fr/cours/[cours]` | Vidéothèque et page de cours | 6 |
| `/fr/abonnement` | Offre unique, paiement désactivé | 2 |
| `/fr/course-gratuite` | Course gratuite hebdomadaire à Montréal | 2 |
| `/fr/athlete-et-coach` | Alexandre Ben Amor, palmarès exact | 2 |
| `/fr/faq` | Questions réelles, `FAQPage` | 2 |
| `/fr/compte/connexion`, `/inscription`, `/mot-de-passe-oublie` | Comptes | 5 |
| `/fr/espace`, `/fr/espace/progression`, `/fr/espace/profil`, `/fr/espace/donnees` | Espace membre protégé côté serveur | 5 |
| `/fr/legal/confidentialite`, `/conditions`, `/avertissement-sante`, `/licences` | Pages légales (modèles) | 1 |
| `/fr/temoins` | Préférences de témoins | 1 |
| `/design` | Système de design (interne, `noindex`) | 1 |

Chaque fonction est atteignable en trois gestes depuis l'accueil : menu (1), page (2), action (3).

## 4. Modèle de données (V1)

| Entité | Champs principaux | Stockage |
|---|---|---|
| `Membre` | id, courriel, courriel vérifié, langue, discipline, créé le | serveur |
| `Consentement` | membre, type (infolettre, course gratuite, activités), accordé le, retiré le | serveur |
| `Profil` | objectif, niveau, jours disponibles, jour de sortie longue, contraintes déclarées | serveur ou appareil |
| `Plan` | membre, version, réponses du questionnaire, semaines, phases, règles appliquées | serveur ou appareil |
| `Seance` | plan, date, type, blocs, état (prévue, faite, manquée, reportée), raison | serveur ou appareil |
| `ActiviteResume` | distance, durée, D+, D-, découpage par km, source (fichier), sans coordonnées | après consentement |
| `Record` | distance, temps, date, source (saisi ou importé) | après consentement |
| `ProgressionCours` | cours, leçon, position en secondes | serveur ou appareil |
| `Abonnement` | statut, discipline, fournisseur, identifiants externes | serveur, inactif tant que `PAYMENTS_ENABLED=false` |

Les coordonnées GPS ne sont jamais conservées par défaut.

## 5. Direction artistique

Voir [`direction-artistique.md`](direction-artistique.md). Les trois écrans clés (accueil, minuteur, abonnement) sont esquissés en code sur la page `/design`.

## 6. Plan des lots et ce que chacun prouve

| Lot | Contenu | Preuve |
|---|---|---|
| 0 | Ce cadrage, architecture, direction artistique, à confirmer | Documents dans `docs/` |
| 1 | Outillage, CI, jetons et composants, i18n, en-tête, pied de page, témoins, pages légales | Build vert, tests unitaires, CI sur PR, page `/design` |
| 2 | Accueil vidéo, méthode, programmes, athlète et coach, course gratuite, abonnement, FAQ | Tests de débordement et axe sur chaque route |
| 3 | Chronomètre, minuteur, allures et Riegel, import GPX, TCX, FIT | Tests unitaires sur valeurs de référence, fichiers d'exemple |
| 4 | Questionnaire, moteur de plan, adaptation, calendrier, `.ics`, lancement dans le minuteur | Tests du moteur, parcours de bout en bout |
| 5 | Comptes, espace membre protégé côté serveur, progression, export et suppression | Tests d'API et de bout en bout |
| 6 | Vidéothèque, filtres, lecteur accessible, progression, registre des licences | Tests de bout en bout, sous-titres WebVTT |
| 7 | Données structurées, sitemap, hreflang, Lighthouse et axe jusqu'aux seuils | Rapports Lighthouse CI et axe |
| 8 | Aperçu en ligne `noindex`, captures, rapport final, pull request | Lien d'aperçu, CI verte, rapport |

## 7. Accès nécessaires et plan B

| Accès | État au 12 décembre 2026 | Si absent |
|---|---|---|
| Dépôt GitHub (lecture et envoi) | Disponible | — |
| runax.ca (logo officiel) | Bloqué depuis mon environnement | J'utilise la copie du dépôt (`theme/assets/runax-logo-officiel.svg` de `plateforme-v1`), identique à celle de la maquette. À vérifier par le coach contre le fichier en ligne. |
| Navigateur pour captures, axe et Lighthouse | Absent de mon environnement | Ces tests tournent dans GitHub Actions à chaque pull request. Les captures sont produites par la CI. |
| Hébergeur gratuit (Cloudflare, Vercel ou Netlify) | Aucun compte | Le coach ouvre le compte lui-même (lot 8). D'ici là, la CI publie les captures et un aperçu statique est possible sur GitHub Pages après son accord. |
| Shopify CLI | Non nécessaire en V1 | Rien n'est poussé sur la boutique. |

## 8. Risques

1. **Logo non vérifié contre runax.ca** : la copie du dépôt est présumée officielle. Mitigation : vérification par le coach, et le fichier reste intact.
2. **Aperçu statique et protection serveur** : un aperçu sur GitHub Pages ne peut pas protéger les pages membres. Mitigation : la protection est codée et testée en local (adaptateur Node), l'aperçu public reste en mode démonstration.
3. **Vidéo du héros** : les banques Mixkit, Pexels et Coverr doivent être accessibles pour télécharger un fichier. Sinon, image fixe et mention « Vidéo RUNAX à produire ».
4. **Juridique et fiscal** : pages légales et taxes sont des modèles à faire valider par un juriste et un comptable.
5. **Anciens dossiers du dépôt** (`app/`, `_paquet*`) : ils contiennent d'anciennes offres (109 $, 199 $). Ils publient aussi l'aperçu actuel sur `gh-pages`. Je propose de les retirer dans la pull request finale, avec l'accord du coach, pour ne pas casser l'aperçu actuel avant.
