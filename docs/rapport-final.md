# Rapport final : plateforme internationale RUNAX

Livraison des lots 0 à 8 du brief, sur la branche `plateforme-internationale`. Rien n'est publié ni fusionné : tout attend le « oui » écrit du coach.

## 1. Lien d'aperçu

**Pas encore d'aperçu en ligne.** Je n'ouvre aucun compte au nom de RUNAX ou du coach, et remplacer l'aperçu actuel sur GitHub Pages serait une publication. Trois façons de voir le site, au choix du coach (détail pas à pas dans `docs/deploiement.md`) :

1. **Cloudflare Pages** (conseillé, gratuit) : le coach ouvre le compte et relie le dépôt ; adresse `runax-apercu.pages.dev`, en `noindex`.
2. **GitHub Pages** : sur son « oui », la nouvelle plateforme remplace l'ancien aperçu de la branche `gh-pages`.
3. **Sur un ordinateur, sans rien publier** : télécharger l'artefact `site` d'une exécution verte de la CI, puis `npx serve site`.

## 2. État du dépôt

- Branche : `plateforme-internationale`. Pull request vers `main` : voir la PR « Plateforme internationale RUNAX », non fusionnée.
- CI : `.github/workflows/plateforme-ci.yml`, verte sur le dernier commit (qualité, bout en bout, Lighthouse mobile et ordinateur, captures).
- `plateforme-v1` (9163c33) et le tag `archive-avant-refonte` (69bc855) sont intacts, vérifiés après chaque lot.
- Anciens dossiers `app/`, `_paquet`, `_paquet-v8`, `_paquet-claude-v2` : laissés en place ; retrait seulement avec l'accord du coach (point 14).

## 3. Captures

Produites à chaque exécution de la CI par `plateforme/tests/captures/pages-cles.spec.ts`, à 1440, 375 et 320 px, et versées dans l'artefact **`captures`** de l'exécution (onglet _Actions_). Pages : accueil, méthode, programme piste, questionnaire, calendrier (plan généré), minuteur, calculateur, import GPX, tableau de bord de progression, vidéothèque, cours, leçon avec lecteur, abonnement, course gratuite, athlète et coach, FAQ, confidentialité, bandeau de témoins.

## 4. Scores Lighthouse mesurés

Mesurés par Lighthouse CI sur un build de production (indexable, jamais publié), treize pages. Les Core Web Vitals sont des mesures de laboratoire : LCP et CLS mesurés ; l'INP ne se mesure pas en laboratoire, le temps de blocage (TBT) en tient lieu. Ce sont les seuls chiffres présentés comme mesurés.

| Page                                       | Mobile : perf. / access. / bonnes pratiques / SEO | Mobile : LCP, CLS, TBT | Ordinateur : perf. / access. / bonnes pratiques / SEO | Ordinateur : LCP, CLS, TBT |
| ------------------------------------------ | ------------------------------------------------- | ---------------------- | ----------------------------------------------------- | -------------------------- |
| `/fr`                                      | 100 / 100 / 100 / 100                             | 0,9 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,3 s, 0, 0 ms             |
| `/fr/methode`                              | 100 / 100 / 100 / 100                             | 0,8 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/programmes`                           | 100 / 100 / 100 / 100                             | 0,8 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/programmes/piste`                     | 100 / 100 / 100 / 100                             | 0,8 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/outils`                               | 100 / 100 / 100 / 100                             | 1,6 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/outils/minuteur`                      | 99 / 100 / 100 / 100                              | 2,0 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/outils/import`                        | 99 / 100 / 100 / 100                              | 2,0 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/cours`                                | 100 / 100 / 100 / 100                             | 0,9 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,3 s, 0, 0 ms             |
| `/fr/cours/les-bases-de-la-foulee/posture` | 99 / 100 / 100 / 100                              | 2,0 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/abonnement`                           | 100 / 100 / 100 / 100                             | 1,6 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/athlete-et-coach`                     | 100 / 100 / 100 / 100                             | 0,8 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |
| `/fr/progression`                          | 99 / 100 / 100 / 100                              | 2,0 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,3 s, 0, 0 ms             |
| `/fr/legal/confidentialite`                | 100 / 100 / 100 / 100                             | 0,8 s, 0, 0 ms         | 100 / 100 / 100 / 100                                 | 0,2 s, 0, 0 ms             |

Mobile : médiane de trois exécutions par page ; ordinateur : une exécution. Exécution CI 48948740224 du 12 décembre 2026. Une première mesure sur ordinateur avait relevé un décalage de mise en page (CLS jusqu'à 0,33) dû au chargement tardif de certaines graisses de police ; corrigé en les préchargeant toutes.

## 5. Ce qui fonctionne réellement (testé de bout en bout)

Tests Playwright sur mobile (Pixel 7) et ordinateur (1440 px), plus 133 tests unitaires.

- Navigation, en-tête, pied de page, sélecteur de langue ; axe-core sans violation et console sans erreur sur toutes les pages ; aucun débordement horizontal de 320 à 430 px sur toutes les pages.
- Bandeau de témoins : rien d'enregistré avant le choix, « Refuser » aussi simple que « Accepter », choix modifiable.
- Vitrine : accueil, méthode, programmes piste, route et trail, athlète et coach (palmarès mot pour mot), course gratuite (lieu, jour et heure « à confirmer »), abonnement (35 $ CA HT, 40,24 $ TTC au Québec, paiement désactivé), FAQ, quatre pages légales.
- Outils : chronomètre au centième avec tours, minuteur d'intervalles (séance lancée depuis le plan en un geste ; disponible hors ligne grâce au service worker, non couvert par un test automatisé), calculateur d'allures et prédiction de Riegel (valeurs de référence testées), import GPX, TCX et FIT analysé dans le navigateur.
- Plan : questionnaire en neuf questions, plan en semaines et en phases, calendrier, séance manquée ou reportée et adaptation, export `.ics`.
- Progression : volume par semaine, assiduité, régularité, records ; « Mes données » : inventaire, export JSON, suppression totale.
- Vidéothèque : filtres combinables, recherche et tri, neuf cours rédigés, lecteur accessible (sous-titres, chapitres, vitesse, clavier), progression et reprise.
- Référencement : titres et descriptions uniques, canoniques, hreflang, données structurées, sitemap, images de partage (vérification automatique).

## 6. Préparé mais désactivé

- **Paiement** (`PAYMENTS_ENABLED=false`) : bouton désactivé, aucun prélèvement possible ; taxes TPS et TVQ calculées et testées.
- **Assistant « Alex »** (`ALEX_ENABLED=false`), présenté comme assistant automatique.
- **Comptes membres** (`COMPTES_ENABLED=false`) : conception dans `docs/comptes.md` ; attendent un hébergeur, une base et un service de courriel ouverts au nom de RUNAX (point 10). D'ici là, inscription, connexion, mot de passe oublié et protection côté serveur ne sont **pas** livrés.
- **Indexation** (`PUBLIC_INDEXABLE=false`) : `noindex` partout, `robots.txt` fermé.
- **Vidéo d'accueil** : lecteur plein écran prêt (pause, image de repli, mouvement réduit respecté) ; la vidéo elle-même reste à choisir (point 18).
- **Connexions de montres** (Strava, Garmin, COROS) : non commencées.

## 7. À confirmer par le coach

Liste complète et à jour dans `docs/a-confirmer.md` (points 1 à 31). Les plus urgents pour aller plus loin :

1. Point 10 : comptes de services (hébergement, base, courriel, paiement) et accord écrit pour le paiement.
2. Point 12 et 15 : choix de l'aperçu et de la mise en ligne finale (`app.runax.ca` conseillé).
3. Point 9 : responsable de la protection des renseignements personnels.
4. Points 1, 6, 7 : course gratuite, photo et biographie, tournage des vidéos.
5. Points 5, 20, 23, 27 : relecture des plans, séances et textes de cours par l'auteur des plans.

## 8. Variables d'environnement

| Nom                | Rôle                                                      | Qui la fournit                                             |
| ------------------ | --------------------------------------------------------- | ---------------------------------------------------------- |
| `SITE_URL`         | Adresse publique (canoniques, sitemap, images de partage) | Le coach, selon le domaine choisi                          |
| `PUBLIC_INDEXABLE` | Ouvre l'indexation                                        | Le coach, par écrit, à la publication                      |
| `PAYMENTS_ENABLED` | Active le paiement                                        | Le coach, par écrit, après ouverture du compte de paiement |
| `ALEX_ENABLED`     | Active l'assistant automatique                            | Le coach                                                   |
| `COMPTES_ENABLED`  | Active les comptes membres                                | Après ouverture de l'hébergeur et de la base               |

## 9. Commandes de mise en ligne finale

Prêtes dans `docs/deploiement.md`, sections 1 et 3 : réglages Cloudflare Pages, un seul enregistrement DNS `CNAME app → runax-apercu.pages.dev` à créer par le coach, variables à régler, vérifications, puis retour arrière (section 4). Aucune n'est lancée sans son « oui » écrit. Aucune commande Shopify n'est nécessaire : la boutique et son thème publié ne sont pas touchés.

## 10. Registre des licences médias

`docs/licences-medias.md` et la page `/fr/legal/licences` : polices Barlow (SIL OFL 1.1), fichiers d'exemple synthétiques, vidéo de démonstration du lecteur et images de partage produites par script. Aucune photo, vidéo ni musique de tiers ; aucune vidéo YouTube.

## 11. Limites connues et prochaines étapes

- Comptes, protection côté serveur et paiement : à brancher dès l'ouverture des services (point 10).
- Anglais : structure et clés présentes, aucune page traduite ni annoncée.
- Vidéos RUNAX à tourner ; une seule vidéo de démonstration étiquetée « Exemple ».
- Fichiers GPX, TCX et FIT testés avec des exemples synthétiques ; à essayer avec des fichiers de montres réelles.
- Application mobile : le domaine pur et les messages se réutilisent (React Native ou Capacitor).
- Connexions Strava, Garmin et COROS : à concevoir avec la politique de confidentialité et l'EFVP.
- Aucun aperçu en ligne tant que le coach n'a pas choisi l'hébergement.

## Liste de vérification (section 15 du brief)

✓ fait et prouvé (test, mesure ou vérification automatique) · ◐ partiel · ✗ pas fait, avec la raison.

**Marque et vérité du contenu**

- ✓ Logo officiel intact sur toutes les pages (vérification d'empreinte et test « logo sur chaque page »).
- ✓ « Athlète et coach » partout, sans titre de direction ; aucune mention interdite (vérification de marque sur le dépôt et le site rendu, à chaque CI).
- ✓ Palmarès mot pour mot (test « palmarès exact »).
- ✓ Alex présenté comme assistant automatique, désactivé par défaut.
- ✓ Aucun témoignage, chiffre de membres, note, partenaire ni résultat inventé.
- ✓ Plans et données d'exemple étiquetés « Exemple » ; éléments non décidés étiquetés « À confirmer » (tests).

**Offre**

- ✓ Une seule offre : 35 $ CA HT, 40,24 $ TTC au Québec, une discipline au choix (test et fonction de taxes testée).
- ✓ Aucune ancienne offre dans la plateforme (vérification de marque). Les anciens dossiers du dépôt restent en dehors de la plateforme, en attente de l'accord du coach (point 14).
- ✓ Paiement désactivé par défaut, aucun prélèvement possible.
- ✓ Course gratuite : lieu, jour et heure « à confirmer » (test).

**Fonctions**

- ◐ Accueil vidéo plein écran : pause, image de repli et mouvement réduit prêts ; vidéo à choisir (point 18).
- ✓ Questionnaire, plan, adaptation à une séance manquée ou reportée (tests).
- ✓ Calendrier et export `.ics` valide (test).
- ◐ Minuteur : séance du plan lancée en un geste (test) ; calcul sur l'horloge du système et hors ligne par le service worker, sans test automatisé dédié.
- ✓ Calculateur d'allures et Riegel justes (tests unitaires sur valeurs de référence).
- ✓ Chronomètre au centième avec tours (tests).
- ◐ Import GPX, TCX et FIT résumé localement (tests) ; fichiers d'exemple synthétiques, à essayer avec des fichiers de montres réelles.
- ✓ Tableau de bord limité aux données réelles de la personne ; état vide sinon.
- ✓ Vidéothèque : filtres, recherche, lecture avec sous-titres, reprise (tests).
- ✗ Inscription, connexion, mot de passe oublié, espace membre serveur : attendent l'hébergeur, la base et le courriel au nom de RUNAX (point 10). Export et suppression des données sur l'appareil : faits (test).
- ✗ Contenus réservés protégés côté serveur : même raison.
- ✓ Méthode, Programmes, Athlète et coach, Course gratuite, Abonnement, FAQ et quatre pages légales rédigées.

**Qualité**

- ✓ Aucun débordement horizontal de 320 à 430 px sur aucune route (test sur toutes les pages).
- ✓ Lighthouse ≥ 95 sur les quatre axes, mobile et ordinateur, treize pages (section 4).
- ✓ LCP < 2,5 s et CLS < 0,1 mesurés ; ◐ INP non mesurable en laboratoire (TBT à 0 ms).
- ◐ Zéro violation axe-core sur toutes les pages ; navigation au clavier testée sur le lien d’évitement, la FAQ et le lecteur ; une revue clavier complète page par page reste à faire à la main.
- ✓ Zéro erreur de console (test sur toutes les pages) et zéro lien mort (vérification des liens).
- ✓ hreflang, canoniques, sitemap et données structurées vérifiés à chaque CI.
- ✓ Bandeau de témoins conforme (tests).
- ✓ En-têtes de sécurité et CSP ; aucun secret dans le dépôt.
- ✓ Registre des licences : aucun média de tiers hormis les polices sous licence libre ; aucune vidéo YouTube.
- ✓ CI verte sur la pull request.

**Mise en ligne**

- ✓ Nouvelle branche et pull request ouverte, non fusionnée ; `plateforme-v1` et `archive-avant-refonte` intacts.
- ✗ Aperçu en ligne : attend le choix et le compte d'hébergement du coach, ou son « oui » pour GitHub Pages (section 1).
- ✓ Thème publié de runax.ca, produits, DNS et domaine inchangés : aucune action de ma part sur Shopify ni sur le DNS.
- ✓ Aucune dépense ni souscription.
- ✓ Rapport final remis (ce document).
- ✓ Rien publié sans le « oui » écrit du coach.
