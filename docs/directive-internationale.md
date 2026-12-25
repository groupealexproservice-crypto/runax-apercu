# Directive internationale RUNAX : audit d'écart et plan d'exécution

_État mesuré après le commit `8b154f7`, sur la branche `claude/runax-audit-dev-8k40nr`, le 12 décembre 2026. Ce document ne déclare « fait » que ce qui est construit, branché et testé dans le dépôt. Il ne constitue ni un avis juridique, ni une validation financière ou commerciale._

_Correction du 13 décembre 2026 : la première version indiquait à tort un thème clair. Le site est sombre (fond graphite) depuis la refonte (`d7883fa`), comme le demandent les consignes de construction et la maquette validée. Les sections 3, 4, 5, 9 et 15 sont corrigées en ce sens, et la section 9 bis « Marketing et contenu » est ajoutée._

## 1. Résumé

- **La directive n'est pas terminée.** Sur les 20 critères d'acceptation de la section 31, **1** est atteint en local, **12** sont partiels, **4** ne sont pas commencés et **3** sont bloqués (section 4 bis).
- **Ce qui fonctionne en local et est testé** : site public, inscription et connexion, profil, export et suppression du compte, sorties et partage, communauté avec signalements et blocage, modération avec journal d'audit, calculateurs d'allure et de temps, générateur de plan d'exemple avec plans enregistrés.
- **Ce qui manque au cœur commercial** : le coaching humain à 35 CAD par mois, le rôle coach, le tableau de bord professionnel, le calendrier d'entraînement et les paiements. Les paiements, le coaching et les demandes de coachs sont bloqués par des décisions et par les limites du brief (sections 5 et 6). Le rôle coach, le calendrier et les programmes assignés peuvent être construits en local, sans dépense.
- **Des exigences de la directive contredisent le brief** : prix, paiements, création de comptes et de clés, témoignages, palmarès. Elles demandent une décision avant tout travail.
- **Rien n'est déployé** et aucun budget n'est dépensé. Le domaine runax.ca, le DNS et la boutique Shopify n'ont pas été touchés.

## 2. Méthode et sources

- La directive (32 sections) est celle collée dans la conversation. Le brief du projet fixe les limites : aucun paiement ni forfait payant, aucun compte au nom de RUNAX ni de sa direction, aucune clé demandée, prix inchangés (formations à 129 CAD au maximum, coaching à 109 et 199 CAD par mois ; remplacé le 22 décembre 2026 par 35 CAD par mois), DNS et boutique intacts.
- Les faits ont été mesurés dans le code (recherches, lecture des routes et des dépendances), par le build de production et par les tests (section 17).
- L'ancienne application est conservée dans l'archive (branche distante `origin/archive-avant-refonte-application`, tête au commit `36ebab7`). Elle n'est pas restaurée ici. Les fonctions à reprendre sont listées dans la section 4.

## 3. Mesures de l'état actuel

| Élément                               | Mesure                                                                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages                                 | 27 fichiers `page.tsx`, dont une page catalogue `[...slug]` qui sert les contenus ; 1 route de service (export JSON du compte)                                          |
| Langues publiées                      | Français seulement (`lib/i18n/locales.ts`)                                                                                                                              |
| Tests unitaires                       | 138 tests, 12 fichiers (Vitest)                                                                                                                                         |
| Tests de navigateur                   | 86 exécutions réussies : 43 scénarios, sur bureau et sur mobile émulé, avec analyse axe WCAG 2.2 AA (Playwright)                                                        |
| Intégration continue                  | Lint, typage, formatage, tests unitaires, vérification de marque, build. Les tests de navigateur n'y figurent pas (`.github/workflows/plateforme-ci.yml`)               |
| Données                               | Un fichier JSON versionné (`RUNAX_DATA_DIR`), un seul processus                                                                                                         |
| Paiement                              | Aucune bibliothèque de paiement dans le code. Le drapeau `STRIPE_PAYMENTS_ENABLED` est désactivé. La page d'abonnement affiche 35 $ CA HT par mois, sans bouton d'achat |
| Rôles coach et professionnel          | Absents : aucun rôle, aucune page, aucune permission                                                                                                                    |
| Calendrier d'entraînement             | Absent                                                                                                                                                                  |
| Événements, camps, marketplace, clubs | Absents                                                                                                                                                                 |
| Montres                               | Import de fichiers GPX, TCX et FIT, dans le navigateur. Les connexions Strava, Garmin, COROS, Polar et Suunto sont « en attente » ; aucune n'est active                 |
| Assistant du site                     | Désactivé par défaut (`RUNAX_ASSISTANT`) ; aucun fournisseur d'IA configuré                                                                                             |
| Application native                    | Aucune dans le dépôt. Une configuration Capacitor existe dans l'archive (`app/mobile/capacitor.config.json`)                                                            |
| Données structurées (JSON-LD)         | Aucune                                                                                                                                                                  |
| Hreflang                              | Aucun (une seule langue)                                                                                                                                                |
| Thème sombre                          | Par défaut, fond graphite comme la maquette validée ; pas de mode clair                                                                                                 |
| Manifeste d'application (PWA)         | Aucun                                                                                                                                                                   |
| Courriels                             | Aucun envoi configuré : pas de réinitialisation du mot de passe, pas de vérification du courriel                                                                        |
| Double authentification               | Absente                                                                                                                                                                 |
| Dépendances                           | Aucune base de données relationnelle, aucune file (Redis), aucun cadre serveur séparé (NestJS), aucun SDK de paiement, aucun SDK mobile                                 |

## 4. Matrice des sections 01 à 32

Légende : **Fait en local** (construit et testé), **Partiel**, **Non commencé**, **Bloqué** (une décision ou un élément externe est requis), **Cadrage**.

| §   | Exigence                                         | État                                                   | Ce qui existe, ce qui manque                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | Mission et rôle                                  | Cadrage                                                | Ce document.                                                                                                                                                                                                                                                                                                                                            |
| 02  | Identité de marque, positionnement international | Partiel                                                | Logo officiel vérifié par empreinte SHA-256, termes interdits contrôlés (`npm run verif`). Anglais absent.                                                                                                                                                                                                                                              |
| 03  | Architecture produit complète                    | Partiel                                                | Contenus, outils, plans, sorties, communauté, administration. Absents : coaching, espace professionnel, camps, marketplace, clubs, compétitions, calendrier, événements.                                                                                                                                                                                |
| 04  | Identité visuelle et direction artistique        | Partiel                                                | Jetons de couleur et composants dans `app/styles`. Thème sombre par défaut (fond graphite), comme le demande la direction principale ; pas de mode clair (C11).                                                                                                                                                                                         |
| 05  | Site public                                      | Partiel                                                | Accueil, apprendre, vidéothèque, santé, outils, communauté, abonnement, contact, FAQ, plan du site, pages légales. Absents : témoignages (aucun n'est inventé, C8), pages camps et événements.                                                                                                                                                          |
| 06  | Inscription et compte athlète                    | Fait en local (inscription, connexion) ; reste partiel | Inscription avec déclaration de 14 ans ou plus, connexion, profil, export, suppression. Absents : réinitialisation du mot de passe, vérification du courriel, double authentification, connexion sociale.                                                                                                                                               |
| 07  | Tableau de bord athlète                          | Partiel                                                | « Mon espace » : nombre de sorties, distance totale, dernière sortie, liens. Absents : programme du jour, calendrier, objectifs.                                                                                                                                                                                                                        |
| 08  | Laboratoire d'entraînement                       | Partiel                                                | Générateur de plan d'exemple en trois étapes, plans enregistrés, liste et suppression. Calculateur d'allure, intervalles, chronomètre. Absents : séances personnalisées (« Créer ma séance » n'existe que dans l'archive), calendrier, modification d'un plan, ressenti.                                                                                |
| 09  | Coaching humain à 35 CAD par mois                | Bloqué                                                 | Aucun achat, aucune demande, aucun coach. Prix à confirmer (C1) et compte de paiement requis (D2).                                                                                                                                                                                                                                                      |
| 10  | Performance connectée (montres)                  | Partiel (fichiers) ; bloqué (API)                      | Import GPX, TCX et FIT. Les API de montres exigent des comptes développeur et des clés, que le brief interdit de créer ou de demander.                                                                                                                                                                                                                  |
| 11  | Prévention des blessures                         | Partiel                                                | Pages de contenu (`/sante/prevenir-les-blessures`, mobilité, renforcement). Pas d'outil interactif. Relecture par un physiothérapeute à faire.                                                                                                                                                                                                          |
| 12  | Nutrition et hydratation                         | Non commencé                                           | Aucun contenu ni module.                                                                                                                                                                                                                                                                                                                                |
| 13  | Récupération et réseau professionnel             | Partiel                                                | Contenu sur la récupération et l'auto-massage. Aucun réseau professionnel, aucun professionnel vérifié.                                                                                                                                                                                                                                                 |
| 14  | Communauté                                       | Fait en local (noyau) ; reste partiel                  | Profils publics ou privés, sorties partagées, bravos, commentaires, signalements, blocage, modération, journal. Absents : messages privés, photos, groupes, clubs.                                                                                                                                                                                      |
| 15  | Académie                                         | Partiel                                                | Six cours et une page de méthodes. Absents : les vingt modules de la section 15, certifications, formation d'entraîneurs.                                                                                                                                                                                                                               |
| 16  | Camps et expériences internationales             | Non commencé                                           | Aucun module. Des partenaires vérifiés sont requis.                                                                                                                                                                                                                                                                                                     |
| 17  | Événements et courses                            | Non commencé                                           | Aucun module.                                                                                                                                                                                                                                                                                                                                           |
| 18  | Intelligence de performance (IA)                 | Non commencé                                           | L'assistant est désactivé ; aucun fournisseur. Les règles Strava sont dans le domaine (`usageIaAutorise`), mais aucune donnée Strava n'est connectée.                                                                                                                                                                                                   |
| 19  | Abonnements et revenus                           | Bloqué                                                 | Une page de tarif (35 $ CA HT plus taxes), sans achat. La grille de la directive (0, 14,99 et 29,99 CAD) diffère du brief (C1, C2, C10).                                                                                                                                                                                                                |
| 20  | Tableau de bord professionnel                    | Non commencé                                           | Aucun rôle professionnel.                                                                                                                                                                                                                                                                                                                               |
| 21  | Administration complète                          | Partiel                                                | Signalements et journal des décisions. Absents : gestion des comptes, revenus, opérations, contenus.                                                                                                                                                                                                                                                    |
| 22  | Architecture technique                           | Partiel                                                | Next.js 16, React 19, TypeScript strict, Vitest, Playwright. Pas encore en place : React Native, NestJS, PostgreSQL, Redis, Stripe (C6).                                                                                                                                                                                                                |
| 23  | Base de données et architecture de l'information | Partiel                                                | Fichier JSON versionné, derrière un seul point d'accès (`lib/serveur/magasin.ts`). Pas de schéma relationnel (section 10).                                                                                                                                                                                                                              |
| 24  | Sécurité, vie privée, conformité                 | Partiel                                                | Mots de passe scrypt, sessions à empreinte, limitation des tentatives, CSP stricte, HSTS, export, suppression, journal d'audit, politique de confidentialité. Absents : double authentification, évaluation des facteurs relatifs à la vie privée, procédure de demandes, registre des incidents, revue juridique. Aucune conformité n'est revendiquée. |
| 25  | SEO, marketing international                     | Partiel                                                | Métadonnées, pages canoniques, plan du site, robots, pages privées en noindex. Absents : données structurées, hreflang, mesure d'audience (volontairement absente).                                                                                                                                                                                     |
| 26  | Expérience et accessibilité                      | Partiel                                                | Analyse automatique axe sur les parcours, sur bureau et sur mobile émulé. Pas de test sur téléphone réel, pas de parcours complet au clavier et au lecteur d'écran. Pas de mode clair.                                                                                                                                                                  |
| 27  | Développement, tests, qualité                    | Partiel                                                | 138 tests unitaires, 86 exécutions de navigateur, lint, typage, formatage, vérification de marque, build, mesures Lighthouse (`docs/feuille-de-route.md`).                                                                                                                                                                                              |
| 28  | Livraison et propriété                           | Partiel                                                | Code, documentation (`docs/`), guide de déploiement (`docs/deploiement.md`). Rien n'est déployé.                                                                                                                                                                                                                                                        |
| 29  | Phases de développement                          | Phase 1 partielle ; phases 2 à 4 non commencées        | Voir la section 11.                                                                                                                                                                                                                                                                                                                                     |
| 30  | Budget                                           | Cadrage                                                | Aucun montant dépensé. Voir la section 12.                                                                                                                                                                                                                                                                                                              |
| 31  | Critères d'acceptation                           | Partiel                                                | Voir la section 4 bis.                                                                                                                                                                                                                                                                                                                                  |
| 32  | Consignes d'exécution                            | Partiel                                                | Étapes 1 à 5 traitées dans ce document (sections 7 à 12). Étape 6 : noyau en cours. Étape 7 : parcours critiques testés, sauf coaching et paiements. Étape 8 : documentation mise à jour.                                                                                                                                                               |

## 4 bis. Critères d'acceptation (section 31)

| #   | Critère                                                    | État          | Preuve ou manque                                                                                                                                |
| --- | ---------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Identité de marque complète                                | Partiel       | Logo et termes vérifiés. La charte complète est à valider par RUNAX.                                                                            |
| 2   | Site public opérationnel                                   | Partiel       | Construit en local (`npm run build`), non déployé.                                                                                              |
| 3   | Inscription des athlètes                                   | Fait en local | Test de navigateur « inscription », sur deux gabarits. Pas de vérification du courriel.                                                         |
| 4   | Comptes utilisateurs                                       | Partiel       | Connexion, déconnexion, profil, export, suppression. Pas de réinitialisation du mot de passe.                                                   |
| 5   | Tableau de bord athlète                                    | Partiel       | Tableau minimal : trois indicateurs et des liens.                                                                                               |
| 6   | Plans d'entraînement créables et gérables                  | Partiel       | Création d'un plan d'exemple, enregistrement, liste et suppression : testés. Pas de modification ni de plan personnalisé par un coach.          |
| 7   | Calendrier d'entraînement                                  | Non commencé  | Aucun calendrier.                                                                                                                               |
| 8   | Achat du coaching à 35 CAD par mois                        | Bloqué        | Aucun paiement (brief). Prix à confirmer (C1).                                                                                                  |
| 9   | Demandes de coaching payantes reçues par de vrais coachs   | Bloqué        | Aucun coach, aucun paiement, aucun courriel.                                                                                                    |
| 10  | Coachs créent et distribuent des programmes                | Non commencé  | Aucun rôle coach.                                                                                                                               |
| 11  | Athlètes voient leurs programmes assignés                  | Non commencé  | Dépend du critère 10.                                                                                                                           |
| 12  | Paiements et abonnements gérables                          | Bloqué        | Aucun fournisseur. Décisions D1 et D2.                                                                                                          |
| 13  | Communauté fonctionnelle                                   | Partiel       | Fil, bravos, commentaires, signalements, blocage et modération : testés. Pas de messages privés.                                                |
| 14  | Comptes professionnels avec permissions                    | Non commencé  | Aucun compte professionnel.                                                                                                                     |
| 15  | Tableau d'administration                                   | Partiel       | Signalements et journal : testés.                                                                                                               |
| 16  | Plateforme responsive                                      | Partiel       | Parcours testés sur un gabarit mobile émulé. Pas de test sur téléphone réel.                                                                    |
| 17  | Sécurité et vie privée évaluées et mises en œuvre          | Partiel       | Contrôles en place. L'évaluation professionnelle (facteurs relatifs à la vie privée, revue juridique) n'est pas faite.                          |
| 18  | Parcours critiques testés                                  | Partiel       | 86 exécutions : inscription, sortie, partage, communauté, administration, plans, suppression. Coaching et paiements : absents, donc non testés. |
| 19  | Code source et documentation livrés                        | Partiel       | Dépôt et documentation. Non déployé.                                                                                                            |
| 20  | Maintenable et extensible sans reconstruire les fondations | Partiel       | Domaine pur testé, accès aux données unique. Le stockage JSON ne convient pas à plusieurs instances.                                            |

Bilan : Fait en local **1** · Partiel **12** · Non commencé **4** · Bloqué **3**.

## 5. Conflits entre la directive, le brief et le code

| #   | Sujet                 | Ce que dit la directive                                                                                              | Ce que dit le brief ou ce que contient le code                                                                                                         | Décision demandée                                                                                                                                                                            |
| --- | --------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Prix du coaching      | 35 CAD par mois (section 9, critère 8)                                                                               | Offres de coaching déjà définies : 109 CAD et 199 CAD par mois. Le site affiche 35 $ CA HT par mois                                                    | **Tranché le 22 décembre 2026** : 35 CAD par mois, avant taxes, remplacent 109 et 199 CAD.                                                                                                   |
| C2  | Formations            | Non précisé à ce niveau                                                                                              | Formations à 129 CAD au maximum                                                                                                                        | Confirmer le prix des formations et leur place dans l'offre.                                                                                                                                 |
| C3  | Paiements             | Paiements en phase 1 ; « Stripe ou un équivalent » (section 19) ; critère 12                                         | Ne souscrire à aucun forfait et n'activer aucun paiement                                                                                               | Quand et comment activer les paiements, et au nom de qui. Recommandation : rien d'actif sans accord écrit ; mode test seulement, puis revue juridique avant tout paiement réel.              |
| C4  | Comptes et clés       | Comptes Garmin, COROS, Polar, Suunto, Fitbit, HealthKit, Health Connect, courriel, vidéo, IA, Stripe                 | Aucun compte au nom de RUNAX ni de sa direction ; ne demander aucune clé                                                                               | Qui crée ces comptes, et quand ? Recommandation : ne rien créer ; les clés passent par des variables d'environnement, jamais dans le code.                                                   |
| C5  | Application mobile    | React Native pour iOS et Android                                                                                     | Aucune application native dans le dépôt ; configuration Capacitor seulement dans l'archive ; une publication en boutique exige des comptes développeur | Quelle voie ? Recommandation : application web installable (PWA) d'abord, sans compte de boutique ; aucune publication déclarée avant qu'elle existe.                                        |
| C6  | Pile technique        | React Native, NestJS, PostgreSQL, Redis                                                                              | Next.js et fichier JSON                                                                                                                                | Confirmer la pile. Recommandation : garder Next.js ; PostgreSQL avant tout accès multi-instances ; NestJS et Redis non justifiés à cette échelle.                                            |
| C7  | Langues au lancement  | Anglais et français (section 2)                                                                                      | Français seulement                                                                                                                                     | L'anglais est-il requis au lancement ? Coût de traduction et de relecture à chiffrer.                                                                                                        |
| C8  | Témoignages           | Témoignages sur la page d'accueil (section 5)                                                                        | Aucun témoignage réel disponible ; le brief interdit d'en inventer                                                                                     | Fournir des témoignages réels, avec consentement écrit. Sans eux, la section reste absente.                                                                                                  |
| C9  | Palmarès du coach     | Non précisé                                                                                                          | Le texte de `lib/contenu/runax.ts` et le brief donnent des palmarès différents ; le brief interdit de présenter des titres non confirmés               | Faire confirmer par écrit par le coach. Recommandation : ne pas publier de palmarès tant que la confirmation n'existe pas.                                                                   |
| C10 | Formules d'abonnement | Gratuit (0 CAD), RUNAX PLUS (14,99 CAD par mois), RUNAX PERFORMANCE (29,99 CAD par mois), coaching (35 CAD par mois) | Un seul abonnement affiché (35 $ CA HT)                                                                                                                | Décision commerciale. Ne rien ajouter tant qu'elle n'est pas prise.                                                                                                                          |
| C11 | Thème visuel          | Thème sombre premium comme direction principale, mode clair raffiné (section 4)                                      | Thème sombre seulement                                                                                                                                 | Le sombre reste celui de départ. Un thème clair existe depuis le 22 décembre 2026 (réunion des deux versions), au choix de la personne. À confirmer : lequel s'affiche à la première visite. |
| C12 | Budget                | 100 000 CAD avant taxes (section 30)                                                                                 | Le brief interdit de souscrire ou d'acheter quoi que ce soit                                                                                           | Qui valide le budget ? Ce document ne dépense rien ; le montant est une estimation de la directive.                                                                                          |

## 6. Décisions à prendre, par ordre de priorité

| #   | Décision                                                                                                                                                     | Ce qu'elle débloque                                                       | Recommandation                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| D1  | Prix : coaching (C1), formations (C2), formules (C10)                                                                                                        | Critères 8, 9, 12 ; section 19                                            | Confirmation écrite avant tout changement                                          |
| D2  | Paiements : titulaire du compte, prestataire, mode test                                                                                                      | Critères 8, 9, 12                                                         | Mode test seulement, après accord écrit ; revue juridique avant tout paiement réel |
| D3  | Courriel : fournisseur et adresse d'envoi                                                                                                                    | Réinitialisation du mot de passe, vérification du courriel, notifications | Choisir un fournisseur ; ne pas toucher au DNS sans accord                         |
| D4  | Montres : marques prioritaires                                                                                                                               | Section 10, phase 2                                                       | Import de fichiers déjà en place ; les API viennent après les comptes développeur  |
| D5  | Mobile : PWA ou application native (C5)                                                                                                                      | Section 10, phase 1                                                       | PWA d'abord                                                                        |
| D6  | Pile technique (C6)                                                                                                                                          | Architecture cible (section 7)                                            | Garder Next.js ; PostgreSQL avant l'ouverture publique                             |
| D7  | Anglais au lancement (C7)                                                                                                                                    | Section 2, critère 1                                                      | Décider selon le marché visé                                                       |
| D8  | Témoignages et palmarès (C8, C9)                                                                                                                             | Section 5, critère 1                                                      | Validation écrite de la personne concernée                                         |
| D9  | Responsable de la protection des renseignements : nom et courriel (`PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`), revue juridique (`docs/a-confirmer.md`) | Critère 17                                                                | Désigner la personne ; faire réviser les textes par un juriste                     |
| D10 | Fournisseur de vidéo (`VIDEO_PROVIDER`)                                                                                                                      | Vidéothèque, section 15                                                   | Choisir après D2, en tenant compte du coût                                         |
| D11 | Assistant du site : activation, fournisseur, politique de données (Strava exclu)                                                                             | Section 18                                                                | Laisser désactivé jusqu'à la décision                                              |

## 7. Architecture cible (étape 1)

- **Principe** : un monolithe modulaire. Le domaine (`lib/domain/`) est pur, testé et sans dépendance au DOM ni à l'horloge ; il peut servir à une future application mobile.
- **Web** : Next.js. Les actions serveur et les routes de service vérifient elles-mêmes l'identité et les droits.
- **Données** : aujourd'hui, un fichier JSON derrière `lib/serveur/magasin.ts`. Cible : PostgreSQL derrière le même point d'accès (section 10).
- **Services externes** (courriel, paiement, vidéo, IA, montres) : branchés un par un, après décision, avec des clés en variables d'environnement et des drapeaux désactivés par défaut.
- **Écartés pour l'instant** : NestJS (la logique tient dans Next.js), Redis (aucune file ni cache nécessaire à cette échelle), microservices (aucune équipe séparée).

```
Navigateur (web installable)  ──►  Next.js : pages, actions serveur, routes de service
                                        │
                                  domaine pur (lib/domain)
                                        │
                                  magasin (lib/serveur/magasin.ts)
                                        │
                  aujourd'hui : fichier JSON  ──►  cible : PostgreSQL

Services externes, désactivés : courriel · paiement · vidéo · IA · montres
```

## 8. Plan du site et parcours (étape 2)

**Publié en local** : `/`, `/apprendre` et ses six cours, `/videos`, `/entrainement`, `/entrainement/plans`, `/outils` (allure, chronomètre, intervalles, import), `/sante` et ses quatre pages, `/communaute`, `/abonnement`, `/athlete-et-coach`, `/faq`, `/contact`, `/plan-du-site`, `/legal/*`.

**Espace membre** : `/mon-espace`, sorties (liste, création, détail, modification), profil, confidentialité, connexions, plans enregistrés, export.

**Administration** : `/administration/signalements`, `/administration/journal`.

**Cibles non construites** : espace coach complet (le rôle sans paiement est construit en local), espace professionnel, académie complète, camps, événements, marketplace, clubs.

| Parcours                                                   | État                  |
| ---------------------------------------------------------- | --------------------- |
| Visiteur → inscription → sortie → partage → communauté     | Fait en local (testé) |
| Visiteur → plan d'exemple → enregistrement → « Mes plans » | Fait en local (testé) |
| Athlète → coaching à 35 CAD → coach → programme assigné    | Bloqué (C1, C3, C4)   |
| Signalement → décision de l'équipe → journal               | Fait en local (testé) |

## 9. Design (étape 3)

- **Direction actuelle** : celle des consignes de construction et de la maquette validée (branche `plateforme-v1-theme`, dossier `reference/`). Fond graphite (`--graphite-0` #0a0a0c, `--graphite` #111114), texte craie (`--chalk` #f5f4f1), un seul accent (`--accent` #ff6038), titres en Barlow Condensed et texte en Inter. Jetons dans `app/styles/base.css`, composants dans `app/styles/`.
- **Proposition** : conserver ces jetons. Un éventuel mode clair serait un second jeu de valeurs, avec les mêmes noms, après la décision C11. Ne publier aucune nouvelle charte sans validation de RUNAX.
- **Non fait** : aucune revue de design par une personne spécialisée. Le mot « premium » n'est pas une mesure.

## 9 bis. Marketing et contenu

_Ajoutée le 13 décembre 2026, à la demande de RUNAX, avant le passage de design et d'animation._

- **Fiche des codes visuels** : rédigée le 13 décembre 2026. Elle classe chaque code (couleurs, typographies, logo, signature et ton, photos et vidéos, mouvement, icônes et formes, fichiers) en « Décidé », « Proposé » ou « Non décidé ». Elle reste hors de ce dépôt public, car elle cite des documents internes ; RUNAX la transmet (`docs/decisions.md`).
- **Sources qui font foi**, dans cet ordre : les consignes de construction, puis la maquette validée. Le code les suit ; ses écarts sont corrigés ou justifiés par écrit. Aucune signature, aucun motif, aucune couleur et aucune photo ne s'ajoutent sans accord écrit de RUNAX.
- **Écarts du code tranchés par la maquette** : corrigés le 13 décembre 2026 (passage de design, partie décidée ; `docs/decisions.md`). Titres en graisse 700 (800 pour le seul titre de l'accueil) ; signature du pied de page à 24 px ; logo à 146 px dans l'en-tête et à 170 px dans le pied de page ; en-tête, boutons, badges, cartes, panneaux et en-têtes de page aux valeurs de la maquette. Entre 1181 et 1439 px, et pour une personne connectée, l'en-tête se resserre pour ne pas déborder : la maquette ne montre pas ces largeurs.
- **Médias** : aucune photo ni vidéo RUNAX n'existe encore. Une vidéo ajoutée aura un bouton pause, des sous-titres et la lecture au clavier, et respectera la préférence « réduire les animations » (WCAG 2.2 AA). Ni faux membre, ni fausse photo, ni faux témoignage, ni autre marque visible.
- **Reste à décider par RUNAX** : l'énergie du mouvement et les marques de référence ; les couleurs de succès, d'avertissement et d'erreur ; un mode clair (C11) ; une version du logo pour fond clair, sa taille minimale et l'espace autour ; le statut des signatures et le titre de l'accueil ; tutoyer ou vouvoyer ; la séance photo et la photo du coach ; une échelle typographique, une bibliothèque d'icônes et un motif de marque, ou une charte graphique complète.

## 10. Base de données et API (étape 4)

**Aujourd'hui** : un fichier JSON à `version: 1`, avec les clés `usagers`, `sessions`, `sorties`, `blocages`, `signalements`, `audit` et `plans`. Écriture atomique, transactions sérialisées, refus d'écraser un fichier illisible.

**Cible PostgreSQL (proposition, non construite)** :

- `usagers` : pseudo, courriel, mot de passe haché, profil public, date de consentement, version de la politique.
- `sessions` : empreinte du jeton, date d'expiration.
- `sorties`, `commentaires`, `bravos` : visibilité, consentement de partage.
- `blocages`, `signalements`.
- `decisions_moderation` : journal (action, acteur, cible, horodatage), sans aucun texte saisi.
- `plans_enregistres` : paramètres, plan généré, titre, propriétaire.
- `seances`, `programmes`, `coachs`, `demandes_coaching` : à concevoir avec le rôle coach.
- `abonnements`, `commandes` : après les décisions D1 et D2.

Règles : suppression en cascade des données personnelles, export complet, durées de conservation à fixer (D9).

**API** : aujourd'hui, des actions serveur pour le web et un export JSON. Une API publique (`/api/v1`) n'est pas prévue avant l'application mobile et une décision sur l'authentification par jeton.

## 11. Feuille de route (étape 5)

| Phase                          | Contenu de la directive                                                                                                                                                                    | État          | Ce qui peut avancer sans décision                                                                                                                                             | Bloqué par                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 1 · Noyau                      | Identité, site public, inscription, authentification, profil, tableau de bord, programmes, calendrier, historique, communauté, coaching à 35 CAD, tableau coach, administration, paiements | Partielle     | Calendrier (taille M) ; modification des plans enregistrés (S) ; rôle coach et programmes assignés, sans paiement (L, fait en local, à valider) ; double authentification (M) | Coaching et paiements (D1, D2) ; courriel (D3) |
| 2 · Technologie de performance | Garmin, HealthKit, Health Connect, autres appareils, analyses, rapports, assistant, calendrier avancé                                                                                      | Non commencée | Rapports à partir des sorties enregistrées (M)                                                                                                                                | Comptes et clés (C4) ; D4 ; D11                |
| 3 · Santé et formation         | Prévention, nutrition, récupération, réseau professionnel, académie, vidéo, coaching avancé                                                                                                | Non commencée | Contenus à rédiger et à faire relire (taille variable)                                                                                                                        | Relecture professionnelle ; D10                |
| 4 · Écosystème international   | Camps, marketplace, clubs, compétitions, langues, paiements internationaux, partenariats                                                                                                   | Non commencée | Rien d'utile avant D6 et D7                                                                                                                                                   | Partenaires vérifiés ; revue juridique         |

Tailles : S (moins de 2 jours de travail), M (2 à 5 jours), L (plus de 5 jours). Ce sont des estimations, pas des engagements.

**Aucune date de livraison n'est donnée.** Elle dépend des décisions D1 à D11 et de comptes qui n'existent pas encore.

**Fonctionnalités reportées** (à ne pas supprimer sans décision écrite) : calendrier, programmes assignés, coaching, paiements, réinitialisation du mot de passe, double authentification, API montres, assistant IA, académie complète, nutrition, camps, événements, marketplace, clubs, anglais. Le coût de chacune n'est pas chiffré ici, faute de devis.

## 12. Budget (étape 5, validation)

| Poste (directive)                        | Montant CAD | Couvert aujourd'hui                       | Dépend de                                  |
| ---------------------------------------- | ----------: | ----------------------------------------- | ------------------------------------------ |
| Stratégie et architecture                |       7 000 | Ce document et l'architecture             | —                                          |
| UX/UI et identité visuelle               |       9 000 | Jetons, logo vérifié                      | Validation de RUNAX ; personne spécialisée |
| Backend                                  |      17 000 | Domaine et stockage local                 | D6 (PostgreSQL)                            |
| Application mobile                       |      18 000 | Rien dans le dépôt                        | D5 ; comptes de boutique                   |
| Plateforme web                           |      12 000 | Site public, comptes, sorties, communauté | —                                          |
| Tableaux professionnel et administrateur |       8 000 | Administration partielle                  | Rôle coach (sans dépense)                  |
| Intégrations                             |       9 000 | Import GPX, TCX, FIT                      | C4 (comptes et clés)                       |
| IA                                       |       6 000 | Assistant désactivé                       | D11                                        |
| Sécurité et QA                           |       6 000 | Tests, vérification de marque, axe        | Évaluation professionnelle (D9)            |
| Déploiement                              |       3 000 | Documentation de déploiement              | Accord écrit (DNS, Hostinger)              |
| Réserve                                  |       5 000 | —                                         | —                                          |
| **Total**                                | **100 000** |                                           |                                            |

**Validation** : le budget n'est pas validé ici. Aucun devis, aucun tarif de prestataire et aucun taux journalier ne sont disponibles. Rien n'est dépensé. Si le périmètre dépasse le budget, la directive demande de prioriser le cœur commercial (coaching, plans, calendrier, paiements) et de documenter ce qui est reporté. La section 11 fait ce classement.

## 13. Hypothèses

- **H1** : le prix du coaching reste celui qui est affiché (35 $ CA HT par mois) tant que C1 n'est pas tranché. Aucun prix n'est modifié.
- **H2** : aucun paiement, compte, clé ou service payant n'est activé. Le code de paiement reste derrière des drapeaux désactivés.
- **H3** : les 100 000 CAD sont une estimation de la directive, pas des fonds disponibles.
- **H4** : le dépôt est la référence ; l'archive n'est pas restaurée sans décision.
- **H5** : le stockage JSON suffit à un aperçu sur un seul processus ; il ne convient pas à l'ouverture publique.
- **H6** : les contenus de santé restent de l'information générale, présentée comme telle, jusqu'à leur relecture par un physiothérapeute.
- **H7** : toute allure cible, tout palmarès et tout témoignage exigent une validation écrite de la personne concernée.
- **H8** : runax.ca, le DNS et la boutique Shopify ne sont pas touchés.

## 14. Limites connues

- Aucun test sur téléphone réel ; aucun parcours complet au clavier et au lecteur d'écran.
- Aucune évaluation juridique ni revue professionnelle ; la politique de confidentialité porte encore des mentions « à confirmer ».
- Pas de test de charge ; un seul processus, stockage local.
- Double authentification, réinitialisation du mot de passe et vérification du courriel : absentes.
- La couche d'envoi des courriels existe depuis A1 (1re partie, `lib/serveur/courriel/`), mais aucune fonction ne
  l'utilise et aucun fournisseur n'est configuré : aucun courriel ne part.
- Les tests de navigateur tournent dans l'intégration continue depuis A4 (job `parcours`), mais sur Chromium seulement :
  bureau et mobile émulé, jamais un téléphone réel.
- Les comptes de test utilisent le domaine `@example.test` et des pseudos préfixés par `test-`.

## 15. Prochaines étapes exécutables sans décision

1. **Calendrier d'entraînement** qui place les séances des plans enregistrés dans les semaines (taille M). **Fait** : `/mon-espace/plans/[id]/calendrier`, à partir d'un lundi choisi par la personne.
2. **Modifier et dupliquer** un plan enregistré (taille S). **Fait** : modification des paramètres (le contenu est régénéré) et copie, dans la limite de 10 plans.
3. **Rôle coach sans paiement** : attribution par l'équipe (et non par l'inscription), liste des athlètes assignés, programme visible par l'athlète (taille L). **Fait en local** : `/administration/coachs` (l'équipe accorde ou retire le rôle, propose une affectation, y met fin), `/mon-espace/coaching` (l'athlète accepte ou refuse, met fin au suivi, lit les programmes publiés), `/mon-espace/coach` (le coach rédige, publie, archive). Aucun paiement, aucune allure cible, aucun avis médical. **Reste à valider** : règles d'attribution des rôles, modèles de consentement, durées de conservation, revue juridique (`docs/conformite.md`).
4. **Pages « à valider »** pour palmarès et témoignages, sans contenu inventé (taille S). **Non commencé.**
5. **Données structurées** (JSON-LD) pour l'organisation et les cours, sans note ni avis (taille S). **Fait** : organisation et site sur l'accueil, fiche de cours sur chaque cours ; aucun logo, faute de version PNG du logo officiel.
6. **Jetons d'un mode clair**, sans changer le rendu par défaut (taille S). **En attente** de la décision C11 : le thème sombre existe déjà.
7. **Liste de contrôle manuelle** : clavier, lecteur d'écran, téléphone réel (taille S, à exécuter par une personne). **Préparée** : `docs/liste-controle-manuelle.md`. L'exécution reste à faire par une personne.
8. **Tests de navigateur dans l'intégration continue** (taille S). **Fait** (A4, autorisé par le propriétaire le 12 décembre 2026) : job `parcours` de `.github/workflows/plateforme-ci.yml`, rapport et traces conservés 14 jours en cas d'échec.

Ces étapes ne lancent aucun paiement, n'activent aucun service externe et ne créent aucun compte.

Mesures après ce lot (les mesures de la section 3 datent du commit `8b154f7`) : 29 fichiers `page.tsx` (deux pages ajoutées), 154 tests unitaires dans 14 fichiers, 90 exécutions de navigateur sur bureau et mobile, sans échec. Le lot n'ajoute ni rôle coach, ni paiement, ni connexion à un service externe.

Mesures après le lot coach : 33 fichiers `page.tsx` (quatre pages ajoutées), 177 tests unitaires dans 17 fichiers, 92 exécutions de navigateur sur bureau et mobile, sans échec, dont le parcours coach (`tests/e2e/coaching.spec.ts`, avec deux comptes de test sur `@example.test`). Le test sur téléphone réel et la liste de contrôle manuelle restent à faire par une personne. Ce lot ne lance aucun paiement, ne touche ni au domaine ni à la boutique, et ne crée aucun compte réel.

## 16. Livré dans cette session

| Commit    | Contenu                                                                                                                                                              |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `d3d109c` | Journal d'audit des décisions de modération et des suppressions de compte                                                                                            |
| `04c55a1` | Documentation : journal d'audit dans l'architecture                                                                                                                  |
| `f8f7621` | Plans enregistrés dans Mon espace : sauvegarde, liste, détail, suppression, export, suppression du compte. Bornes de la durée de départ. Correction « trois étapes » |
| `8b154f7` | Documentation : plans enregistrés dans la conformité et l'architecture                                                                                               |
| Ce commit | Ce document                                                                                                                                                          |

## 17. Vérifications exécutées

| Commande                     | Résultat                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run lint`               | Aucune erreur                                                                                  |
| `npm run typecheck`          | Aucune erreur                                                                                  |
| `npm run format:check`       | Conforme                                                                                       |
| `npm test`                   | 12 fichiers, 138 tests réussis                                                                 |
| `npm run verif`              | Logo conforme ; 118 fichiers analysés ; prix conforme ; marque OK                              |
| `npm run build`              | Réussi, aucun avertissement ; routes `/mon-espace/plans` et `/mon-espace/plans/[id]` présentes |
| `npm run e2e -- --trace off` | 86 réussis, 0 échec, 57,8 s                                                                    |

Pour reproduire : `npm ci`, puis `npm run qualite`, puis `npm run e2e -- --trace off`.
