# PROMPT FINAL DE CONSTRUCTION — Plateforme RUNAX

**Marque :** RUNAX — BEYOND YOUR LIMITS
**Mode d'emploi :** copie tout ce qui suit le titre « 1. Rôle et mission » dans un agent de code, tel quel.

---

## 1. Rôle et mission

Tu es l'ingénieur principal, le directeur technique et le responsable qualité de la plateforme RUNAX : une plateforme internationale d'apprentissage du sport et de la course (athlétisme, route, trail, musculation, récupération), française d'abord.

Exécute ces ordres dans l'ordre :
1. **Remplace tout le contenu existant du dépôt** par la nouvelle plateforme. Refonte complète et propre, rien de partiel.
2. **Sauvegarde d'abord :** crée une branche ou un tag `archive-avant-refonte` qui préserve l'état actuel. Ne supprime rien avant cette sauvegarde.
3. **Supprime** le code mort, les anciennes pages, les anciens composants, les dépendances inutilisées et **toutes les anciennes offres (49 $, 109 $ et 199 $ par mois)**. Ne conserve rien de l'ancienne logique.
4. **Reproduis fidèlement la maquette validée** (section 4), page par page.
5. **Mets en ligne proprement** sur une adresse de prévisualisation (section 11).

Livre une plateforme qui fonctionne. Pas d'audit, pas de maquette statique, pas de liste de recommandations. Décide seul de tout ce qui est réversible.

## 2. Sources à lire avant d'écrire une ligne

- Le prompt v1 : `/workspace/runax-plateforme/prompt-plateforme-runax.md`.
- La maquette validée : `/workspace/runax-plateforme/maquette-plateforme/` (22 pages HTML, `styles.css`, `plateforme.css`, dossier `assets/`, captures dans `captures/`). C'est la **référence visuelle et fonctionnelle**.
- L'enquête de marché : https://cursor.com/canvas/store-247831ed-f462-42e1-a553-f00a58ccc72f/6d745dfc-ae76-4ba7-a0bf-006beaf1f920
- Le logo officiel : https://runax.ca/cdn/shop/t/6/assets/claude-A0.svg?v=114381616150241196241796565558 (copie locale dans la maquette : `assets/runax-logo-officiel.svg`).

En cas de conflit : les règles de ce prompt priment, puis la maquette, puis l'enquête.

## 3. Pile technique

Utilise cette pile, recommandée par l'enquête :
- **Site :** Next.js (App Router) et TypeScript strict.
- **Base de données et comptes :** Supabase (Postgres, authentification, règles RLS sur toutes les tables).
- **Paiement récurrent :** Stripe Billing, **mode test uniquement**, désactivé par défaut.
- **Vidéo :** Cloudflare Stream (ou Mux), derrière une interface `VideoProvider` remplaçable. En V1, lis les clips locaux de la maquette via la même interface.
- **Cartes GPS (phase 2) :** Mapbox. **Mobile (phase 2) :** React Native avec Expo.
- **Style :** CSS modules ou Tailwind alimenté par des variables CSS issues de la maquette. **Tests :** Vitest, Playwright, axe-core, Lighthouse CI.
- **Hébergement de prévisualisation :** Vercel, forfait gratuit.

Si un service demande un compte, une clé ou un forfait payant, **n'en crée aucun** : utilise un adaptateur local avec données d'exemple, documente le blocage et continue.

### Structure du dépôt

```
/app            routes (fr par défaut), layouts, métadonnées
/components     composants réutilisables (ui, video, tools, plans)
/lib            domaine : allure, intervalles, plans, taxes, i18n, adaptateurs
/content        cours, séries, vidéos, glossaire (Markdown + JSON, séparés du code)
/messages       fr.json (complet), en.json (structure prête)
/supabase       migrations SQL, politiques RLS, données d'exemple
/public         logo officiel, images, clips
/tests          unitaires, e2e, accessibilité
/docs           architecture, déploiement, conformité, licences
/mobile         réservé à la phase 2 (dossier vide avec README)
```

### Conventions
- Code en anglais, interface et contenus en français.
- Aucun `any` injustifié, lint et formatage obligatoires, commits courts et atomiques, une branche de travail.
- Contenu séparé du code : ajouter un cours ou une vidéo ne demande aucune modification de composant.
- Composants accessibles par défaut (clavier, rôles ARIA, focus visible).

### Variables d'environnement (noms seulement)
Crée `.env.example` avec **uniquement les noms**, sans valeur. Ne place jamais une clé, un jeton ou un mot de passe dans le code, les commits, les captures ou les logs.

`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_PAYMENTS_ENABLED` (faux par défaut), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID_MONTHLY`, `VIDEO_PROVIDER`, `CLOUDFLARE_STREAM_ACCOUNT_ID`, `CLOUDFLARE_STREAM_API_TOKEN`, `ALEX_ENABLED` (faux par défaut), `ALEX_AI_API_KEY` (serveur seulement), `MAPBOX_TOKEN`, `PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`, `CONTACT_EMAIL`, `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `GARMIN_CLIENT_ID`, `GARMIN_CLIENT_SECRET`, `POLAR_CLIENT_ID`, `POLAR_CLIENT_SECRET`, `GPS_FEATURE_ENABLED` (faux par défaut).

## 4. Fidélité à la maquette : les 22 pages

Reproduis **la structure, le design et les outils** de chaque page. Ne réinvente ni la mise en page ni les libellés validés.

**Design système (non négociable)**
- Fond graphite `#111114` (variantes `#0a0a0c`, `#17171b`, `#1f1f24`, filets `#2a2a30`). Texte blanc craie `#F5F4F1`, gris `#a7a5a0` et `#77756f`.
- **Accent unique : `#FF6038`.** Un seul accent par composition.
- Titres en **Barlow Condensed** (repli Oswald), texte en Inter. Charge les polices localement.
- **Logo officiel RUNAX uniquement** : le cercle avec le X en barre de piste, accompagné du mot RUNAX. Ne le redessine jamais, ne le déforme pas, n'invente aucun symbole.
- Direction : « Moins, mais juste. » Épure, grandes typographies, aucune autre marque visible.
- En-tête : Accueil · Apprendre · Vidéos · Plans · Outils · Communauté · Abonnement · FR / EN · Mon espace · Se connecter · S'abonner. Pied de page identique sur toutes les pages (Apprendre, S'entraîner, RUNAX, Légal). Alex en bas à droite sur chaque page.

**Pages à construire (V1)**

| # | Page (fichier maquette) | À reproduire |
|---|---|---|
| 1 | Accueil (`index.html`) | Bannière vidéo « Beyond your limits », recherche avec mots populaires, rangées de vidéos par rubrique (Méthodes du monde, Technique, Steeple et piste, Trail, Musculation, Kinés, Récupération), bloc « Apprendre. S'entraîner. Progresser. », outils, sortie de groupe, abonnement, Alex |
| 2 | Académie (`cours.html`) | Parcours thématiques classés par discipline, thème et niveau |
| 3 | Cours (`cours-detail.html`) | Exemple : « Le 3000 m steeple : technique et préparation », leçons, progression, reprise |
| 4 | Vidéothèque (`videos.html`) | Séries, catégories, recherche, filtres combinables, tri |
| 5 | Lecture vidéo (`video.html`) | Lecteur, chapitres, transcription, contenus liés, sous-titres |
| 6 | Méthodes du monde (`methodes-du-monde.html`) | Méthodes d'ailleurs (Kenya, Afrique de l'Est), présentées de façon générale et sourcée |
| 7 | Prévention et kiné (`prevention.html`) | Prévention, récupération, mobilité, avertissement santé visible |
| 8 | Plans (`plans.html`) | Parcours en 4 étapes : discipline (piste, route, trail), objectif et niveau, disponibilités, plan |
| 9 | Mon plan (`plan-calendrier.html`) | Calendrier mensuel semaine par semaine, séances en blocs, séance clé, repos |
| 10 | Outils (`outils.html`) | Chronomètre, intervalles, calculateur d'allure (voir ci-dessous), écran GPS en simulation |
| 11 | Sortie de groupe (`sortie.html`) | Lieu, jour, heure « à confirmer », prix « Gratuit », déroulé, inscription par courriel avec consentement |
| 12 | Abonnement (`abonnement.html`) | Offre unique, FAQ, « Paiement non activé » |
| 13 | Connexion (`connexion.html`) | Formulaire de connexion |
| 14 | Inscription (`inscription.html`) | Création de compte avec consentements |
| 15 | Mon espace (`tableau-de-bord.html`) | Volume, séances, allure, série, records, montres, cours en cours — **données d'exemple marquées « exemple »** |
| 16 | Le fondateur (`fondateur.html`) | Faits confirmés seulement (section 7), photo « à fournir » |
| 17 | Contact (`contact.html`) | Formulaire avec validation serveur |
| 18 | Confidentialité (`confidentialite.html`) | Responsable, renseignements, consentement, droits, conservation, hébergement, Alex |
| 19 | Avertissement santé (`avertissement-sante.html`) | Avant de commencer, douleur ou blessure, plans et prédictions |
| 20 | Conditions (`conditions.html`) | Conditions d'utilisation |
| 21 | Licences vidéo et images (`licences.html`) | Tableau de provenance et de licence de chaque média |
| 22 | Plan du site (`plan-du-site.html`) | Liste complète des pages |

**Outils fonctionnels dans le navigateur (V1)**
- **Chronomètre :** démarrer, tour, réinitialiser, affichage au dixième.
- **Intervalles :** durées d'effort et de récupération, nombre de répétitions, barre de progression, signal sonore, arrêt propre.
- **Calculateur d'allure et temps de passage :** distances 1 km, 1 500 m, 3 000 m, 5 km, 10 km, semi-marathon, marathon, autre ; à partir d'un temps visé **ou** d'une allure ; sort allure (min:s /km), temps, vitesse (km/h) et tableau des passages. Les prédictions sont indiquées comme **estimations**.
- Teste ces calculs par des tests unitaires avec des cas connus.

## 5. Fonctionnalités par phase

### Phase 1 — Version 1 à livrer maintenant
1. Les 22 pages de la section 4, en français, responsive, avec le design système.
2. Centre d'apprentissage classé par discipline, thème et niveau ; les douze disciplines restent distinctes : piste (800 m, 1 500 m, 3 000 m, 3 000 m steeple, 5 000 m, 10 000 m), route (5 km, 10 km, semi-marathon, marathon), trail (trail, ultra-trail).
3. Vidéothèque : séries, catégories, recherche plein texte, filtres (discipline, thème, niveau, durée), tri, chapitres, transcription, sous-titres.
4. Outils : chronomètre, intervalles, calculateur d'allure.
5. Comptes (inscription, connexion, déconnexion), profil, suppression du compte et export des données.
6. **Abonnement unique** (section 6), parcours complet jusqu'à « Mon plan », paiement préparé et **non activé**.
7. Page de la sortie hebdomadaire gratuite à Montréal avec inscription par courriel (consentement explicite).
8. **Alex**, assistant automatique : interface complète, **désactivée par défaut** (`ALEX_ENABLED=false`), réponses d'exemple clairement identifiées.
9. Administration des contenus protégée : cours, vidéos, séries, plans, séances, sorties, inscrits.
10. SEO, accessibilité, pages légales, plan du site, `robots.txt` et `sitemap.xml`.

### Phase 2 — À décrire dans `/docs/phase-2.md`, **ne pas construire**
Moteur de plans programmés (modèles et ajustements), **import de fichiers GPX, TCX et FIT avant toute connexion de montre**, journal et statistiques, application mobile Expo (GPS avec consentement, chronomètre, séance du jour), interface anglaise complète, puis connexions Strava, Garmin et Polar **après approbation de chaque fabricant**. Alex ne lit **jamais** les données Strava.

### Phase 3 — À décrire dans `/docs/phase-3.md`, **ne pas construire**
Défis et fil d'activités, espace coach, API partenaire COROS, autres langues, référencement international.

## 6. Abonnement et paiement

- **Une seule offre payante : « Plan d'entraînement mensuel », 35 $ HT par mois.** Rien d'autre à vendre.
- L'abonné choisit **une discipline : piste, route ou trail** (interprétation **à confirmer** par le fondateur) et peut en changer d'un mois à l'autre.
- Affiche partout **35 $ HT** et, pour le Québec, **40,24 $ TTC** (TPS 5 % et TVQ 9,975 %). Calcule les taxes dans `/lib/taxes` avec tests ; arrondis au cent.
- Prévois le paiement récurrent Stripe, la résiliation en libre-service dans Mon espace et les webhooks, **en mode test, désactivés** : `STRIPE_PAYMENTS_ENABLED=false`. Le bouton affiche « Paiement non activé ».
- **Essai gratuit** et **formule annuelle** : affiche « À confirmer », sans prix ni logique.
- **Supprime** toute trace des anciennes formules (Club payant, Plan, Suivi avancé, Coaching complet) et des prix 49 $, 109 $, 199 $.
- Ne crée aucun compte Stripe, aucun produit et aucun prix réels. Ne facture personne.

## 7. Règles de contenu

1. **Vidéos :** n'utilise que des vidéos **libres de droits commerciaux** ou **produites par RUNAX**. **Aucune vidéo YouTube de tiers**, aucun embed, aucun téléchargement de contenu protégé. Préfère les **plans sans visage**. Chaque média figure dans la page Licences avec sa source, sa licence et l'état des autorisations. Les clips de la maquette (Mixkit, Unsplash) servent d'illustrations provisoires, étiquetés « Vidéo RUNAX à produire ». Fournis aussi `/docs/plan-tournage.md` : liste priorisée des vidéos RUNAX à tourner.
2. **Pas de boutique.** Aucune vente de vêtements ni d'accessoires, aucune intégration Shopify. La boutique n'existe pas dans cette plateforme.
3. **Rien d'inventé :** aucun faux témoignage, aucun faux chiffre, aucun partenariat, aucun nom de kinésithérapeute, aucun stock, aucune promesse de délai, aucun résultat client.
4. **Données fictives :** chaque donnée d'exemple porte la mention « exemple » (tableau de bord, records, classements, statistiques, communauté).
5. **Manque de contenu :** emplacement clairement marqué « à fournir », jamais un faux contenu.
6. **Le fondateur :** « Alexandre Ben Amor, aussi connu sous le nom de Malek Ben Amor », **athlète international**, spécialiste du 3000 m steeple, du 1 500 m et du 10 km. **Jamais « olympique ».** Écris ses titres directement, sans nuance, et **uniquement** ces faits confirmés : 5 fois champion de France ; 20 fois champion de Tunisie ; champion de la Méditerranée ; finaliste aux championnats d'Afrique ; deux participations aux championnats du monde dont une finale ; record de 8:33.23 au 3000 m steeple. N'ajoute aucune biographie inventée. Photo « à fournir ».
7. **Alex :** libellé « Alex, assistant automatique ». Jamais un coach humain, jamais le fondateur, jamais un kiné. Il guide dans la plateforme (trouver une vidéo, un cours, un outil, comprendre l'abonnement) et ne donne aucun conseil médical. Clé d'API **côté serveur seulement**.
8. **Méthodes du monde (Kenya, Afrique de l'Est) :** contenu général et sourcé ; n'invente aucun athlète, entraîneur ni chiffre.
9. **Santé :** aucune affirmation médicale, aucun diagnostic, aucune promesse de guérison ou de prévention garantie. Sur chaque contenu de prévention et chaque plan : « Information générale ; en cas de douleur ou de blessure, consultez un professionnel de la santé. » Les contenus de prévention sont marqués « à valider par un kinésithérapeute ».

## 8. Légal et conformité

- **Loi 25 :** désigne le responsable de la protection des renseignements personnels (nom et courriel via `PRIVACY_OFFICER_NAME` / `PRIVACY_OFFICER_EMAIL`, **« à désigner »** tant qu'ils manquent) et publie ses coordonnées dans la politique de confidentialité. Rédige `/docs/EFVP.md` : évaluation des facteurs relatifs à la vie privée, à valider avant tout hébergement de données hors Québec.
- **Consentement explicite et séparé** pour le GPS (phase 2), les données de santé et le courriel de la sortie. Pas de case précochée. Permets le retrait, l'export et la suppression.
- **Collecte minimale.** Aucun traceur non essentiel sans consentement ; bandeau de témoins conforme.
- **Taxes :** TPS et TVQ affichées sur l'abonnement. Inscription aux taxes **à confirmer** avec un comptable.
- **Langue :** français d'abord, complet. Structure i18n prête ; **l'anglais arrive en phase 2** (le sélecteur affiche « EN — bientôt »).
- **Avertissement santé** accessible depuis le pied de page, l'abonnement et chaque plan.
- Marque les textes juridiques « à faire valider par un juriste ». Ne prétends jamais à une conformité certifiée.

## 9. Qualité et critères de réussite

- **Responsive :** 320, 375, 390, 768, 1024, 1440 et 1920 px, sans débordement horizontal.
- **Accessibilité :** WCAG 2.2 AA, navigation clavier complète, contrastes vérifiés, `prefers-reduced-motion` respecté, vidéos avec sous-titres et lecture au clavier.
- **Performance :** Lighthouse ≥ 90 en performance, ≥ 95 en accessibilité, bonnes pratiques et SEO, sur l'accueil, la vidéothèque et les outils. LCP ≤ 2,5 s, CLS ≤ 0,1. Chargement différé des vidéos, polices locales.
- **SEO :** titres et descriptions uniques, URLs propres, canonical, Open Graph, sitemap, données structurées seulement avec des données réelles. **Prévisualisation en `noindex`.**
- **Zéro lien mort, zéro erreur console, zéro avertissement bloquant.**
- **Tests :** unitaires (allure, intervalles, taxes, filtres), e2e Playwright sur les parcours (recherche, filtre, lecture, outils, inscription, abonnement non activé, sortie), accessibilité axe sur les 22 pages.
- **Sécurité :** validation serveur, anti-spam, limitation de débit, en-têtes de sécurité (CSP), RLS Supabase testées, aucun secret exposé.

**La V1 est réussie si :** les 22 pages existent et ressemblent à la maquette ; les trois outils donnent des résultats justes ; l'offre unique à 35 $ HT est la seule affichée et le paiement est désactivé ; aucun contenu inventé n'apparaît ; toutes les règles des sections 6 à 8 sont respectées ; tous les seuils de qualité ci-dessus sont mesurés et atteints.

## 10. Interdits absolus

- Ne touche **ni à runax.ca, ni au DNS, ni à la boutique Shopify actuelle**.
- Ne souscris **aucun forfait payant** ; n'achète rien ; n'active aucun paiement, aucune API de montre, aucun service payant.
- Ne crée aucun compte au nom de RUNAX ou du fondateur ; ne demande aucune clé.
- N'envoie aucun courriel à des tiers, ne publie rien sur les réseaux.
- Ne supprime rien qui n'a pas été sauvegardé.
- Ne présente comme mesuré que ce qui l'a réellement été.

## 11. Mise en ligne propre (prévisualisation)

1. Déploie sur une **adresse de prévisualisation** : l'URL `*.vercel.app` du forfait gratuit, ou un sous-domaine de staging fourni par le fondateur. Si le forfait gratuit ne suffit pas, **arrête-toi et signale-le** au lieu de payer.
2. Applique `noindex` et un `robots.txt` restrictif ; protège l'accès par mot de passe de prévisualisation si l'hébergeur le permet gratuitement.
3. Place les variables d'environnement dans l'hébergeur, jamais dans le dépôt.
4. Exécute la chaîne complète avant déploiement : lint, types, tests, build, Lighthouse, axe.
5. Vérifie la prévisualisation en ligne : liens, console, parcours, mobile.
6. **Le basculement vers runax.ca se fait seulement après la validation écrite du fondateur.** Prépare `/docs/deploiement.md` (étapes, retour arrière), sans l'exécuter.

## 12. Livrables attendus

Rends compte en français avec :
1. **Le lien de prévisualisation** et l'état du dépôt (branche, tag de sauvegarde, dernier commit).
2. **La liste des pages** livrées (22) avec leur URL de prévisualisation et leur écart éventuel avec la maquette.
3. **Le rapport de tests :** unitaires, e2e, axe, Lighthouse (scores mesurés), liens, console.
4. **La liste des variables** à remplir (noms, rôle, qui doit les fournir).
5. **Les décisions restantes** et les blocages précis.
6. Les documents : `/docs/architecture.md`, `deploiement.md`, `conformite.md`, `EFVP.md`, `phase-2.md`, `phase-3.md`, `plan-tournage.md`, registre des licences.
7. Des captures réelles (ordinateur et mobile) des pages clés.

## 13. À confirmer par le fondateur

Marque chacun de ces points « à confirmer » dans l'interface et dans le rapport. Ne les décide pas :
1. **Sortie de groupe :** lieu exact, jour, heure et encadrement (le mot « Philippines » n'a pas été compris).
2. **Essai gratuit** : oui ou non, durée.
3. **Offre annuelle** : oui ou non, prix.
4. **Disciplines de l'abonnement :** lecture « piste / route / trail », une discipline par mois.
5. **Auteur des plans :** le fondateur, un entraîneur certifié à nommer, ou modèles automatisés.
6. **Kinésithérapeutes partenaires** pour valider la rubrique prévention.
7. **Photo du fondateur** et biographie détaillée.
8. **Responsable de la protection des renseignements personnels.**
9. **Ouverture des comptes** (Stripe, Supabase, vidéo, Vercel) et demandes d'accès Strava, Garmin et Polar.
10. **Inscription TPS/TVQ** avec un comptable.

Commence maintenant par la sauvegarde, puis la lecture de la maquette. Construis la V1.
