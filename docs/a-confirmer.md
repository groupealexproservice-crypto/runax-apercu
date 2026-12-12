# À confirmer par le coach

Rien n'est inventé pour ces points. Dans l'interface, ils s'affichent « À confirmer ».

| # | Sujet | Ce qu'il faut décider | Où ça s'affiche |
|---|---|---|---|
| 1 | Course gratuite | Lieu exact, jour, heure, encadrement | `/fr/course-gratuite`, accueil |
| 2 | Essai gratuit | Oui ou non, durée | `/fr/abonnement`, FAQ |
| 3 | Offre annuelle | Oui ou non, prix | `/fr/abonnement`, FAQ |
| 4 | Changement de discipline | Fréquence, délai | `/fr/abonnement`, espace membre |
| 5 | Auteur des plans | Le coach, un entraîneur certifié nommé, ou des modèles automatisés | Programmes, plan |
| 6 | Photo et biographie | Photo officielle, biographie détaillée | `/fr/athlete-et-coach` |
| 7 | Vidéos RUNAX | Tournage, liste des cours, droits | Vidéothèque |
| 8 | Kinésithérapeutes partenaires | Validation prévention et récupération | Cours de prévention |
| 9 | Responsable de la protection des renseignements personnels | Nom et courriel | Politique de confidentialité |
| 10 | Comptes de services | Hébergement, base de données, paiement, vidéo ; accord écrit pour activer le paiement | `docs/deploiement.md` |
| 11 | TPS et TVQ | Inscription, numéros, politique de remboursement (comptable et juriste) | Abonnement, conditions |
| 12 | Mise en ligne finale | Thème Shopify publié, sous-domaine (par exemple `app.runax.ca`) ou domaine principal | `docs/deploiement.md` |

## Points ajoutés pendant le travail

| # | Sujet | Détail |
|---|---|---|
| 13 | Logo officiel | runax.ca est inaccessible depuis mon environnement. J'utilise la copie du dépôt (`plateforme-v1`, `theme/assets/runax-logo-officiel.svg`). Merci de confirmer qu'elle est identique au fichier en ligne. |
| 14 | Anciens dossiers du dépôt | `app/`, `_paquet`, `_paquet-v8` et `_paquet-claude-v2` contiennent d'anciennes offres (109 $, 199 $) et alimentent l'aperçu actuel sur `gh-pages`. Retrait proposé dans la pull request finale. |
| 15 | Aperçu en ligne | Hébergeur à choisir (Cloudflare Pages conseillé) et compte à ouvrir par le coach, ou aperçu statique sur GitHub Pages en remplacement de l'aperçu actuel. |
| 16 | Courriel de contact public | Adresse à afficher dans les pages légales et la FAQ. |
| 17 | Icône de navigateur | Le logo officiel est large (560 × 140). Une déclinaison carrée officielle donnerait une meilleure icône d'onglet. Je n'en invente aucune. |
| 18 | Vidéo d'accueil | Mixkit, Pexels et Coverr ne sont pas joignables depuis mon environnement. Le héros affiche une composition graphique et l'étiquette « Vidéo RUNAX à produire ». Pour brancher une vidéo : la choisir sur l'un de ces sites (licence commerciale, sans visage identifiable), l'inscrire au registre, puis renseigner `plateforme/src/config/medias.ts`. |
| 19 | Contenu de l'abonnement | Répartition entre l'offre gratuite (outils, course) et l'abonnement (programme, plan, cours de la discipline). Affichée « à confirmer » sur `/fr/abonnement`. |
| 20 | Séances d'exemple | Les semaines types et séances des pages piste, route et trail sont des exemples prudents, étiquetés « Exemple » et « Plan à valider par un entraîneur ». À relire par l'auteur des plans (point 5). |
| 21 | Bips du minuteur | Bips courts à 3, 2 et 1 seconde de la fin d'une étape, bip long au changement. Son et vibration activables ; le réglage n'est gardé que si les témoins de préférences sont acceptés. À ajuster selon vos habitudes de séance. |
| 22 | Carte de l'import | L'import montre distance, durée, allure, dénivelé, découpage par kilomètre et profil, sans carte. Une carte demanderait un fond OpenStreetMap chargé depuis un serveur tiers (attribution requise) : à décider avec la politique de confidentialité. |
| 23 | Règles du moteur de plan | Durées, phases, progression (+8 % par semaine au plus pour la sortie longue, charge hebdomadaire plafonnée à +10 %) et contenu des séances : voir `docs/moteur-plan.md`. À relire par l'auteur des plans. |
| 24 | Plan gardé sur l'appareil | Le plan est enregistré dans le navigateur de la personne, sans envoi, parce qu'elle le demande en générant son plan. Je ne le range pas parmi les témoins soumis à consentement. À valider dans l'évaluation Loi 25 (EFVP). |
