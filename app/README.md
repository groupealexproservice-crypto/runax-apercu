# RUNAX — application (version 1.0.0-rc.1, candidate à la mise en ligne)

Application de course à pied et d'entraînement : GPS et vraie carte, séances guidées, plan annuel
adaptatif, ajout de course avec aperçu, assistant, suivi par un coach, progression, publications,
abonnements, messages, Club RUNAX, groupes, événements et défis.
Construite dans ce dépôt le 1er décembre 2026 (l'archive « RUNAX 0.3.0 » décrite dans le PDF de
référence n'était pas dans le dépôt ; voir `../docs/AUDIT.md`).

**Rien n'est en ligne. Aucune application n'est publiée sur l'App Store ni sur Google Play.**

## Lancer

```bash
cd app
npm install          # installe Leaflet (carte) et le SDK Anthropic (assistant IA, facultatif)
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
| `shared/` | Logique pure partagée serveur et navigateur : moteur d'enregistrement GPS (`track.mjs`), masquage du tracé, séances et guidage, plans (`plan.mjs`), bibliothèque et programme 5 km (`bibliotheque.mjs`), repères d'allure (`forme.mjs`), ajout de course et règle des 14 jours (`replanification.mjs`), compréhension des messages (`comprendre.mjs`), statistiques, GPX. |
| `server/` | API HTTP Node.js sans cadriciel ; SQLite ; comptes (scrypt, sessions à empreinte), activités, publications, médias, relations, messages, groupes, Club, événements, défis, plans, coach, ressentis, parcours, boutique Shopify. |
| `web/` | Application mobile installable (PWA), sans étape de compilation : routeur, vues, carte Leaflet, enregistreur, file d'envoi hors ligne (IndexedDB), service worker. |
| `tests/` | `node --test` : logique, moteur de plan et règle des 14 jours, sécurité, API de bout en bout sur une base temporaire, assistant contre un faux service d'IA local. |
| `scripts/` | Parcours navigateur et captures, liste hors ligne, icônes, copie de Leaflet. |
| `mobile/` | Coquille Capacitor préparée pour iOS et Android (non construite). |
| `config/offres.json` | Tarifs fournis par RUNAX (coaching 109 $ et 199 $ CA par mois, formations ≤ 129 $ CA). |

Identité visuelle (thème « Aube », 2 décembre 2026) : fond lumineux en dégradés doux (pêche, lilas,
menthe), **bannière photo** en haut des quatre onglets (Accueil, Entraînement, Communauté, Vous) avec un
voile coloré et une ligne de parcours pointillée dessinée, cartes blanches translucides, **bleu-violet
RUNAX** (#2B59FF → #7A5AF8) pour les actions, **dégradé d'aube** (orange, rose, violet) pour les accents
et le bouton Enregistrer, cartes vedettes à motif de courbes de niveau, barre de navigation flottante,
une couleur franche par type de séance. **Une photo spécialisée par domaine**, jamais réutilisée ailleurs :
accueil, objectif, séances guidées, coaching, Club, communauté, boutique, récupération, matériel,
progression, cartes, segments, connexions, plus une vignette par objectif (11) et par niveau (3). Ce sont
des visuels d'ambiance du site RUNAX ou des photos Pexels (licence gratuite, usage commercial permis),
toujours accompagnés de leur mention : « Visuel d'ambiance RUNAX, ne représente pas des membres » (avec
« rendu IA » quand le site RUNAX l'indique) ou « Photo Pexels, ne représente pas des membres ».
Sources et adresses de chaque photo : `docs/PHOTOS.md`.
**Chaque membre peut mettre ses propres photos** : photo de profil et photo de couverture, depuis
l'onglet Vous (appareil photo sur la bannière et sur l'avatar, encadré « Personnalise ton profil ») ou
Réglages › Nom, photos et présentation. La couverture remplace le visuel RUNAX en haut de Vous et de
l'Accueil, et s'affiche sur son profil pour les personnes qui peuvent le voir (profil public ou abonné
accepté ; jamais pour un compte bloqué). Métadonnées retirées (position comprise), retrait à tout moment,
incluses dans l'export et supprimées avec le compte.

**Mode sombre « Nuit »** (Réglages › Apparence : automatique selon le téléphone, clair ou sombre ; choix
gardé sur l'appareil) : fond bleu nuit, mêmes couleurs RUNAX, carte légèrement assombrie.

**Notifications sur le téléphone** (Web Push standard, Réglages › Notifications › Sur ce téléphone) :
messages et réponses du coach, validations, messages privés, événements et compétitions, Club et groupes,
réactions (désactivées par défaut), et **rappel de la séance du jour** à l'heure choisie (jamais après
une douleur signalée). Contenu chiffré pour l'appareil seulement (RFC 8291), serveur identifié par ses
clés VAPID (`npm run cles-vapid`, variables d'environnement), seuls les services d'envoi des navigateurs
sont acceptés comme destinataires. Le texte reste court, sans le contenu des messages. Sur iPhone :
RUNAX installée sur l'écran d'accueil (iOS 16.4 ou plus). L'application native utilisera les
notifications natives (non construites). Couleurs, motifs et
formes propres à RUNAX : aucun n'est repris d'une autre application.

Navigation : Accueil · Entraînement · **Enregistrer** · Communauté · Vous. Cartes et parcours,
Progression et historique, Récupération : depuis l'Accueil et Vous. Boutique : icône du sac,
séparée des fonctions sportives. Messages et recherche de membres : en-tête de Communauté.

## Lot 1 du 2 décembre 2026 : plan annuel, « Ajouter une course », assistant, dossiers d'Alex

Réalisé d'après `RUNAX-Prompt-Claude.txt` et le cahier des charges (p. 3 à 5, 12 à 17, 20).

| Écart constaté sur la 0.5.0 | Reproduit | Corrigé et vérifié par |
|---|---|---|
| Échéance limitée à 24 semaines | oui | `tests/replanification.test.mjs` (52 semaines acceptées) |
| Trois jours choisis, course le dimanche : quatre sorties dans 10 combinaisons sur 35 | oui (10/35) | test des 35 combinaisons (5 km et 10 km) : trois sorties au plus, course comprise |
| Un footing non rattaché le jour de la course la marquait « réalisée » | oui | la course reste « à confirmer » ; elle n'est réalisée qu'après rattachement explicite ou résultat confirmé |

- **Formulaire** (4 écrans) : objectif, intention (finir ou chrono), date ou « sans date » (un an), pratique
  (niveau, sorties et volume récents, plus longue sortie et contexte, chrono de référence facultatif),
  semaine (jours, **durée maximale par jour**, distance maximale facultative, renforcement en option),
  récapitulatif. Brouillon gardé sur l'appareil. Le plan est généré aussitôt ; la première séance est sur l'Accueil.
- **Plan annuel** : 52 semaines datées, phases (Fondation, Développement, Spécifique, Affûtage) et semaines
  allégées ; les 4 semaines proches sont détaillées, les suivantes marquées « prévisionnelles ».
  Avec un objectif 5 km et trois créneaux, le **programme 5 km du cahier** (p. 12 à 16) est appliqué tel quel
  (statut : « à relire par Alex ») ; les autres cas passent par les règles RUNAX.
- **Durée complète vérifiée** contre le créneau : échauffement, fractions, récupérations, retour au calme.
  Exemple du cahier : 5 × 400 m au repère 28:00 = 37:12 ; créneau de 35 min → 4 fractions, 33:28.
  Sans repère d'allure, les fractions en distance deviennent des fractions en temps (400 m → 2 min).
- **Repères d'allure séparés** : allure observée (10 km en 1 h = 6:00 /km, 10 km/h), allure d'objectif
  (5 km en 32:00 = 6:24 /km), repère indicatif par zone. Seule une validation réelle d'un coach affiche
  « Validé par … ».
- **Ajouter une compétition** (calendrier et chat) : date exacte, heure, fuseau de l'épreuve, distance,
  priorité (objectif principal, course test, sortie de club), intention. Aperçu : séances, jours, volumes
  avant/après, durée de course à part, motifs, conflits avec options réalistes (endurance insuffisante,
  deux objectifs principaux, course trop proche de l'objectif). **Règle des 14 jours** en date locale de
  l'épreuve (J−14 à J−8 : allègement progressif et séances exigeantes simplifiées ; J−7 à J−1 : footings
  courts, repos, bref rappel si l'athlète y est habitué) ; préavis court : seuls les jours restants changent.
  Séances d'intensité retirées : « À réévaluer ». Après la course : résultat (officiel, chrono GPS rattaché,
  déclaré, abandon, non-partant), bilan, propositions (remplacer, raccourcir, ne pas refaire).
- **Plans versionnés** côté serveur : version attendue (aperçu périmé refusé), journal (auteur, rôle, motif,
  séances avant/après), clé d'envoi (un double clic ou un renvoi réseau n'applique qu'une fois),
  annulation ciblée sur les séances à venir, annulation de course recalculée depuis le réalisé.
- **Assistant RUNAX** (`#/assistant`) : clarifications (« une heure ou 10 km », « je vise 32 minutes »,
  « dans deux mois »), propositions calculées par le même moteur et confirmées par l'athlète ;
  douleur ou malaise : recommandations d'effort suspendues, orientation (Info-Santé 811, 911).
  Mode IA (Claude) si `ANTHROPIC_API_KEY` est fourni, avec consentement préalable ; sinon mode règles,
  affiché comme tel. Le formulaire et le calendrier restent utilisables sans IA.
- **Coaching avec Alex** : page des offres (109 $ et 199 $ CA / mois, formations ≤ 129 $ CA ; contenus à
  confirmer), dossiers activés par l'équipe **en mode test** (pas de paiement branché). Un coach ne voit et
  ne valide que ses dossiers ; en suivi, les demandes de l'athlète attendent la validation d'Alex sur la
  **version exacte** ; fin de suivi : accès du coach retiré, plan et historique conservés.

## Lot 2 du 2 décembre 2026 : fiabilité des sorties, musculation, agenda, connexions

- **États visibles** sur chaque sortie : « Enregistrée sur cet appareil », « En attente d’envoi »,
  « Synchronisée », « À vérifier ». Un refus du serveur garde les mesures sur l’appareil ; une photo
  qui échoue n’empêche pas l’envoi de la sortie (« Photos en attente d’envoi »).
- **Une sortie comptée une fois** : la même trace (fichier importé deux fois, renvoi avec un autre
  identifiant) n’est enregistrée qu’une fois ; une même séance venue d’une autre source (téléphone,
  montre via GPX) qui se chevauche dans le temps est « à vérifier » : elle ne compte ni dans les
  statistiques, ni dans les défis, ni dans le plan tant que l’athlète n’a pas choisi la sortie conservée.
- **Rattachement au plan** : choix explicite de la séance du jour dans le résumé et dans le détail d’une
  sortie (une course n’est « réalisée » qu’après rattachement ou résultat confirmé).
- **Séance manquée ou fatigue** : version courte (environ un tiers de moins) ou repos, versionnés et
  annulables ; jamais de séance ajoutée pour compenser. Déplacer une séance dans une semaine déjà pleine
  est refusé (trois sorties restent trois).
- **Guidage** : voix, **vibrations** aux changements d’étape, ou **mode silencieux** (texte seul).
- **Musculation** : carnet de séries pendant la séance (exercice, répétitions, charge facultative),
  minuteur de repos (45 s à 2 min, vibration à la fin), séries dans le résumé et le détail de la sortie.
- **Agenda** : lien d’abonnement `.ics` révocable (séances RUNAX seulement, identifiant stable par séance,
  heure de course convertie depuis le fuseau de l’épreuve), téléchargement `.ics`. L’agenda professionnel
  (Google, Microsoft) demande une application OAuth : non branché, créneaux manuels en attendant.
- **Connexions** (Vous → Connexions) : permission GPS, imports (nombre, dernier import), agenda (dernière
  lecture, révocation), services non connectés avec ce qu’il manque ; données Strava exclues de l’IA.

## Lot 3 du 2 décembre 2026 : coaching avec Alex, profil partageable, découverte, événements

- **Fil privé avec Alex** (Coaching avec Alex → « Écrire à Alex ») pour un suivi actif : messages de
  l’athlète, réponses signées « Alex · coach », synthèses IA identifiées comme telles. Chaque message
  déclenche une notification et un courriel avec un lien vers le fil (mode `console` : rien n’est envoyé ;
  pas de réponse par courriel tant qu’un prestataire n’est pas configuré et testé). Un coach hors dossier
  est refusé côté serveur. À la fin du suivi, l’historique reste consultable, sans nouveaux messages.
- **Tableau de bord d’Alex** : fiche par athlète (fil et plan), demandes à valider, courses et bilans.
- **Profil public et partage** (Vous) : quatre choix distincts, désactivés par défaut : profil public,
  apparaître dans Découvrir, ouvert aux invitations, afficher mes objectifs. **Lien de profil révocable** :
  il ne montre que le nom, la photo, la bio, les sports, la ville et les objectifs choisis ; jamais les
  sorties, la position ni le courriel. Retiré, remplacé, ou profil redevenu privé : il ne montre plus rien.
- **Découvrir** (Communauté et Accueil) : athlètes qui l’ont choisi, filtres sport et ville indiquée,
  groupes ; blocages respectés ; aucune position en direct.
- **Recrutement** : invitation nominative par l’équipe (Club RUNAX) ou un administrateur de groupe,
  seulement aux personnes ouvertes aux invitations, sans relance, 20 par jour au plus ; accepter, refuser,
  ignorer ou bloquer.
- **Événements** : liste d’attente quand c’est complet, place libérée attribuée dans l’ordre avec
  notification ; « Ajouter à mon plan » ouvre l’aperçu d’ajout de course (sortie de club).

## Après le lot 5 : sécurité, premiers pas, partage en image, Microsoft 365, montres, tableau de bord

- **Revue de sécurité** : toutes les routes privées exigent une connexion (vérifié route par route) ; textes
  des membres échappés à l'affichage. Ajouts : boutique et panier réservés aux membres connectés ; limites
  par adresse derrière le proxy de l'hébergeur (`RUNAX_PROXY_CONFIANCE=1`) : 10 comptes par heure,
  10 demandes de mot de passe par heure, 30 connexions par 15 minutes.
- **Premiers pas** sur l'Accueil : photo de profil, objectif, première sortie, notifications (si disponibles),
  Club RUNAX ; progression, disparaît une fois terminé ou masqué.
- **Partager une image de la sortie** (page de la sortie) : image 1080 × 1350 aux couleurs RUNAX, dessinée sur
  le téléphone, forme du tracé sans carte, début et fin masqués ; partage direct ou enregistrement.
- **Agenda Microsoft 365 / Outlook** (Connexions) : comme Google, seulement début, fin et disponibilité des
  rendez-vous (`Calendars.ReadBasic`, champs `start,end,showAs`), à la demande, rien n'est enregistré.
- **Fichiers de montre (.FIT)** : import dans Historique, à côté du GPX (Garmin, COROS, Polar, Suunto,
  Wahoo exportent ce format) : positions, altitude, sport reconnu (course, trail, vélo, marche, randonnée),
  horodatages compressés, pauses, fichiers tronqués refusés. Vérifié avec des fichiers FIT fabriqués par les
  tests ; **à confirmer avec de vrais fichiers de montre**.
- **Compression** brotli ou gzip des pages, scripts, styles et réponses de l'API, et revalidation (304) des
  fichiers inchangés : plus léger sur le réseau mobile.
- **Tableau de bord de l'équipe** (Administration) : membres, nouveaux et actifs, sorties et distance de la
  semaine, suivis actifs et payés, demandes au coach, Club, événements, segments, notifications ; comptes réels
  et comptes de test séparés ; aucune donnée personnelle.

- **Réussites** (Progression) : 14 médailles calculées uniquement à partir des sorties enregistrées
  (première sortie ; premiers 5 km, 10 km, semi et marathon courus d'une traite sur une sortie complète ;
  50, 100, 500 et 1 000 km courus au total ; 4, 12 et 26 semaines d'affilée ; 25 et 100 sorties), avec la
  prochaine à atteindre et sa progression réelle. Une sortie à vérifier (doublon possible) ne compte pas.
  Visibles par la personne seule.
- **Bilan de la semaine** (Accueil) : la semaine passée (sorties, distance, temps) comparée à la précédente,
  série de semaines, records battus et réussites obtenues cette semaine-là. N'apparaît que s'il y a eu au
  moins une sortie ; masquable jusqu'à la semaine suivante.
- **Notification « Nouveau record »** : quand une sortie de moins de 7 jours bat un record personnel existant
  (400 m, 1 km, 1 mille, 5 km, 10 km, semi, marathon) ou débloque une réussite, une seule notification, aussi
  sur le téléphone si activé (catégorie « Nouveaux records et réussites », Réglages › Notifications). Jamais
  pour un doublon possible ni pour un import d'archives ; un premier temps n'est pas présenté comme un record
  battu.

- **Matériel** (Vous › Matériel) : chaussures (ou vélo, autre équipement) avec leur kilométrage réel :
  distance déclarée avant RUNAX + sorties enregistrées avec cette paire. Une paire peut être choisie
  automatiquement pour un ou plusieurs sports (une seule par sport) ; on peut changer sortie par sortie
  (page de la sortie › Gérer). Alerte, une fois à 80 % puis à 100 % de la limite **fixée par la personne**
  (700 km proposés pour des chaussures, avec le repère courant de 500 à 800 km) ; RUNAX ne juge pas l'état
  d'une chaussure. Doublons possibles non comptés ; retirer garde l'historique ; supprimer laisse les sorties
  sans matériel. Inclus dans l'export des données. Notification sur le téléphone : catégorie « Usure de tes
  chaussures ».
- **Objectif de volume** (Progression) : distance par semaine, mois ou année, pour la course (course, trail,
  piste) ou tous les sports ; avancement réel sur l'Accueil et dans Progression, reste à faire et rythme à
  date. En pause, sans incitation, après un signalement de douleur.
- **Champs de saisie** : les champs sans type explicite (chrono visé, nom de course, allures du coach…)
  reçoivent maintenant le même style que les autres.

## Lot 13 (décembre 2026) : modèles de notes du coach

Pour appliquer sa méthode à chaque athlète sans tout réécrire, le coach garde ses formulations
habituelles comme **modèles** (Tableau de bord › Mes modèles de notes, ou « Garder ce texte comme modèle »
en écrivant une note) : consigne, retour, ou les deux, avec un titre facultatif.

- Sur la fiche d'un athlète, « Partir d'un de tes modèles » préremplit la consigne ou le retour ; le coach
  **relit et adapte** le texte avant d'enregistrer. **Aucune note n'est envoyée automatiquement** à partir
  d'un modèle ; l'athlète ne reçoit que la note enregistrée, signée et datée comme au lot 10.
- Modèles **privés** au coach qui les écrit (un autre coach ne les voit ni ne les modifie), triés par
  usage (compté quand une note enregistrée part d'un modèle), 100 au plus, dans l'export des données du
  coach et supprimés avec son compte.

## Lot 12 (décembre 2026) : points d'attention du coach

Sur le tableau de bord du coach, chaque athlète suivi affiche ses **points d'attention**, et les athlètes
à regarder passent en tête. Ils sont calculés par le serveur **uniquement à partir de ce que l'athlète
partage**, avec des règles simples et visibles (`shared/attention-coach.mjs`) :

- deux séances manquées ou plus sur 14 jours (en précisant si ce sont les deux dernières) ;
- séances ressenties plus dures que visé (au moins deux, et au moins la moitié des séances notées depuis
  deux semaines) ; charge en forte hausse (7 derniers jours à plus de 150 % de la moyenne des 4 semaines,
  d'après l'effort ressenti noté par l'athlète) ;
- aucune sortie enregistrée depuis 10 jours alors que des séances étaient prévues (ou depuis le début du plan) ;
- avec le choix séparé de l'athlète seulement : douleur signalée au point de forme, ou au moins deux
  points de forme sur 7 jours avec séance allégée suggérée.

Sans suivi partagé, aucun point n'est calculé (« Suivi non partagé »). Les sorties Strava et les doublons
ne comptent pas. Les mêmes points sont en tête de la fiche de l'athlète. Ce sont des repères pour
prioriser, **jamais un diagnostic ni une décision** : le coach juge. Seuils à relire par Alex.

## Lot 11 (décembre 2026) : point de forme avant la séance

Le jour d'une séance du plan, sa fiche propose un **point de forme** : quatre questions auto-déclarées
(nuit, énergie, jambes, douleur). Une règle simple, la même dans le navigateur et sur le serveur
(`shared/point-forme.mjs`), en tire une suggestion :

- rien de particulier : **séance prévue** ; un ou deux signaux : séance prévue, en restant à l'écoute ;
- plusieurs signaux de fatigue : **version courte** (environ un tiers plus courte, ajustement existant) ;
  beaucoup de signaux : **repos** ; une séance douce (mobilité, récupération) reste proposée ;
- **douleur qui change la foulée ou qui augmente** : pas de course ce jour-là, orientation vers un
  professionnel de santé (Info-Santé 811, 911 en urgence), et RUNAX suspend ses recommandations d'effort,
  comme au bilan de course et dans l'assistant, jusqu'à ce que l'athlète les reprenne.

L'athlète choisit : garder la séance, passer à la version courte ou prendre du repos (l'ajustement passe
par l'historique des versions et reste annulable). Ce n'est **ni un avis du coach ni un avis médical**.

- **Consentement** : sans le journal des ressentis activé (Récupération), la suggestion est donnée et
  **rien n'est gardé**. Avec, les réponses sont gardées (une par séance) : synthèse des 14 derniers jours
  dans Mon suivi, relecture, suppression, export, suppression avec le compte.
- **Coach** : il ne voit les points de forme que si l'athlète partage son suivi **et** l'autorise par un
  choix séparé dans Mon suivi, désactivé par défaut et révocable. Désactiver le journal coupe aussi
  cet accès.

## Lot 10 (décembre 2026) : le coach dans la boucle, séance par séance

La méthode du coach s'applique à chaque athlète, séance par séance :

- **Consigne avant la séance** : depuis la fiche d'un athlète suivi (Coach › athlète › Prochaines séances),
  le coach écrit une consigne courte (600 caractères au plus) sur une séance d'aujourd'hui ou à venir.
  L'athlète la lit sur la fiche de la séance, sur la carte « Séance du jour » de l'Accueil et dans la
  préparation de la sortie, au moment de partir. Elle ne modifie pas le plan.
- **Retour après la séance** : sur une séance d'aujourd'hui ou passée (réalisée ou manquée), le coach
  écrit un retour, **seulement si l'athlète partage son suivi** (c'est là qu'il voit ce qui a été fait).
  L'athlète le lit avec la séance et avec la sortie liée.
- Chaque note est **signée du nom du coach et datée** (« modifiée le … » si elle a changé). L'athlète
  est prévenu à chaque nouvelle note ou modification, et une note modifiée redevient « nouvelle ». Les
  six dernières notes sont regroupées dans Mon suivi, avec un lien vers le fil privé pour répondre.
- **Droits** : seul le coach du dossier actif écrit, modifie ou retire ses notes. Un autre coach, un
  membre ou l'athlète lui-même ne le peuvent pas. Après la fin du suivi, le coach n'écrit plus ;
  l'athlète garde ses notes, comme le fil privé. Notes incluses dans l'export des données et supprimées
  avec le compte de l'athlète. Le coach ne voit pas si une note a été lue.

## Lot 9 (décembre 2026) : fractions mesurées, allures par type de séance, dénivelé

Ce que la personne court réellement est comparé, séance par séance, à ses propres repères :

- **Fractions mesurées** : pendant une séance guidée (séance du plan, intervalles, séance personnelle),
  chaque changement d'étape est daté dans la trace, avec la distance et la durée au moment exact du passage
  (interpolées entre deux positions GPS). Au résumé et dans le détail de la sortie (visible du seul
  propriétaire), un tableau donne la durée, la distance et l'allure de chaque fraction d'effort, l'allure
  moyenne, l'écart entre la plus rapide et la plus lente, et la dérive des dernières fractions. Pour une
  séance du plan, chaque fraction est comparée au repère de la séance : « validé par le coach » seulement
  si le coach RUNAX l'a saisi, sinon « indicatif, non validé ». Fractions de moins de 200 m marquées
  « allure indicative » (GPS d'un téléphone imprécis sur de si courtes distances) ; côtes, trail et piste
  affichés sans comparaison. Une étape passée à la main est mesurée telle qu'elle a été courue
  (« écourtée »). Une fraction pendant laquelle le signal GPS a été perdu est marquée « signal GPS
  perdu », sans distance ni allure, et exclue de la moyenne et des allures par type de séance. Pendant la sortie, l'allure de l'étape en cours s'affiche après 50 m.
- **Mon suivi › Allures et repères** : sur les 6 dernières semaines, pour chaque type de séance du plan
  (facile, longue, récupération, tempo, seuil, intervalles…), nombre de séances dans le repère, plus
  rapides ou plus lentes, et écart moyen. Séances continues : allure de la partie courue ; séances de
  qualité : moyenne des fractions d'effort d'au moins 400 m. Moins de 3 séances : « à confirmer ». Un
  message d'**information** accompagne un écart net (par exemple des sorties faciles courues trop vite) ;
  aucune modification automatique du plan ni des repères. Sorties Strava exclues ; aucune comparaison si
  la personne a signalé une douleur. Le coach la voit seulement si le suivi est partagé.
- **Plan de course sur un parcours** : un parcours de Cartes et parcours **avec altitudes** (GPX importé
  avec altitudes, ou sortie enregistrée si le téléphone a fourni l'altitude) ajuste chaque temps de passage à la pente, avec le profil d'altitude, la montée
  et la descente cumulées. **Estimation RUNAX par une règle simple**, présentée comme telle : environ
  +3,5 % de temps par point de pente en montée, −1,8 % en descente, gain plafonné à 10 %, réduit au-delà
  de 10 % de descente et nul à partir de 20 %. Le temps final reste celui que la personne a choisi ; seule
  sa répartition change, et les annonces pendant la sortie suivent les passages ajustés. Un parcours d'une
  longueur différente de la course est ramené à la distance de course (signalé). Parcours sans altitudes
  (dessinés, par exemple) : listés mais non sélectionnables.
- **Montée cumulée des parcours** : calculée désormais sur le profil lissé, comme le plan de course ; le
  bruit des altitudes GPS ne s'additionne plus (parcours créés à partir de ce lot).

## Lot 8 (décembre 2026) : plan de course, pause automatique, parcours suivi

La sortie elle-même s'adapte à chaque personne :

- **Plan de course** (Entraînement › Plan de course, ou depuis une course du calendrier) : temps de
  passage au kilomètre (ou au mille) calculés à partir du temps de référence de la personne, du plus sûr au
  moins sûr : allure de course **validée par son coach** (seule présentée comme confirmée), chrono visé pour
  cette course, objectif du plan, **estimation RUNAX** depuis sa forme, ou un temps qu'elle choisit.
  Trois stratégies au même temps final : régulière, seconde moitié plus rapide (±1,5 %), départ prudent
  (premiers 15 % environ 4 % plus lents). Un temps nettement plus rapide que l'estimation actuelle est
  signalé, sans être refusé. Temps de passage imprimables.
- **Pendant la sortie** : « Courir avec ce plan » lance l'enregistrement avec ce plan d'allure ; à chaque
  kilomètre, l'annonce vocale dit l'avance ou le retard ; l'écran montre l'écart, l'allure visée du moment
  et l'arrivée prévue. Au résumé : temps GPS au passage de la distance (estimation personnelle, distincte
  d'un chrono officiel) et écart de chaque kilomètre avec le plan.
- **Pause automatique** (réglage de la préparation, **désactivée par défaut**, gardée sur l'appareil) :
  après environ 10 s sur place (15 s en marche ou randonnée), la pause est datée du début de l'arrêt et les
  positions de l'arrêt sont retirées ; reprise dès que la personne repart. Une reprise à la main bloque une
  nouvelle pause automatique pendant 1 min. Les pauses automatiques sont comptées à part dans le résumé.
  Décision prise avec le GPS : elle peut arriver en retard, ou pas du tout sous un signal faible.
- **Suivre un parcours** de Cartes et parcours (« Suivre ce parcours », ou choix dans la préparation) : tracé
  en orange sur la carte, distance faite et restante, distance au départ, alerte (voix, vibration, écran)
  après un écart d'environ 40 m pendant 15 s, retour sur le parcours, arrivée. Un aller-retour par la même
  rue ne fait pas sauter la progression. Un parcours dessiné relie les points en ligne droite : l'écart est
  mesuré par rapport à ce tracé, pas aux rues.

## Lot 7 (décembre 2026) : plan sur mesure

Le plan s'ajuste à ce que chaque personne fait vraiment, à partir de ses sorties enregistrées
(doublons possibles et sorties Strava exclus) :

- **Effort visé par type de séance** (facile 3 à 4/10, sortie longue 3 à 5, tempo 6 à 7, intervalles, côtes
  et piste 7 à 8, trail 3 à 6, récupération 1 à 2 ; ressenti de la séance entière). L'effort ressenti noté
  est comparé à cette cible : dans la cible, plus dur ou plus facile que visé, avec un message d'information.
- **Bilan hebdomadaire enrichi** : en plus de l'assiduité, des séances nettement plus dures que visé (au
  moins deux, et la moitié des séances notées sur deux semaines) ou une charge en forte hausse mettent la
  progression en pause une semaine (volume maintenu). Jamais de hausse ni de séance ajoutée d'office ; pour
  un athlète suivi, le recalcul reste proposé au coach.
- **Mon suivi** (Entraînement › Mon suivi sur mesure) : assiduité sur 6 semaines, ressenti par type de
  séance, jours réellement utilisés (faites le jour prévu, manquées ou déplacées, autres sorties).
- **Changer un jour d'entraînement** : proposé quand un jour prévu est souvent manqué et qu'un jour libre
  est souvent couru, ou choisi librement. Les séances à venir passent au nouveau jour de la même semaine,
  sans séance ajoutée ni retirée ; passé et semaines de course inchangés ; alerte si deux séances exigeantes
  se suivent. Aperçu, confirmation, version du plan et historique, comme les autres changements.
- **Repères d'allure depuis une performance récente** : meilleur effort mesuré par GPS (1 mille et plus,
  sortie complète de course ou de piste, moins de 8 semaines) qui dépasse les repères du plan d'au moins un
  point d'indice. Aperçu des zones avant/après et de l'objectif réévalué ; estimation **non validée** ; un
  bond inhabituel (plus de 8 points) est signalé à vérifier. Pour un athlète suivi, la mise à jour est
  **soumise à Alex** et rien ne change avant sa validation. La sortie est relue côté serveur.
- **Partage consenti avec le coach** : désactivé par défaut ; activé dans Mon suivi, Alex voit l'assiduité,
  l'effort ressenti, les dix dernières séances et une éventuelle performance récente (ni tracés ni photos).
  Arrêt immédiat à tout moment. Politique de confidentialité et Aide mises à jour.

## Lot 6 (décembre 2026) : créer ma séance, effort ressenti, bilan de l'année

- **Créer ma séance** (Entraînement › Séances › Mes séances) : constructeur par blocs (échauffement, course,
  répétitions avec récupération courue ou marchée, récupération, retour au calme), en durée ou en distance ;
  saisie rapide des répétitions (« 6x800 r2' », « 10 × 1' r 1' », « 5x1000m r90s », « 8x30s r30s marche ») ;
  quatre modèles de départ ; déroulé et durée calculés avant l'enregistrement ; modifier, dupliquer,
  supprimer (100 séances par personne). La séance se lance comme une séance du plan : guidage étape par étape
  à la voix, aux vibrations et à l'écran. Elle est présentée comme « Séance créée par toi » : RUNAX la guide
  telle quelle, **sans allure cible** et sans validation du coach. Incluse dans l'export des données.
- **Effort ressenti** (1 à 10, auto-évaluation) : noté sur le résumé de fin de sortie ou plus tard depuis la
  sortie (« Gérer »), modifiable et retirable ; visible seulement par la personne (jamais dans le fil ni sur
  un profil).
- **Charge d'entraînement** (Progression) : durée × effort ressenti (méthode sRPE) par semaine sur 8 semaines ;
  7 derniers jours comparés à la moyenne des 4 dernières semaines, à partir de 3 semaines notées. Les sorties
  sans note sont comptées à part, rien n'est estimé. Présentée comme un repère d'information, **jamais comme un
  diagnostic ni un avis médical**.
- **Bilan de l'année** (Progression › « Ton année en chiffres », et carte sur l'Accueil en décembre et en
  janvier) : distance, temps, sorties, jours actifs, semaines actives et plus longue série, mois par mois,
  meilleur mois, plus longue sortie, meilleurs temps de l'année, jour et moment préférés (égalités affichées
  telles quelles, « Réparti » au-delà de deux), effort moyen, répartition par activité, années précédentes.
  Calculé sur l'appareil à partir des seules sorties enregistrées (doublons possibles exclus). Image à
  partager créée sur l'appareil (chiffres seulement, sans carte ni tracé) ; rien n'est publié dans RUNAX.
- **Accessibilité** : 48 écrans audités (24 en clair, 24 en sombre) ; libellés des onglets inactifs de la
  barre du bas plus contrastés, indicateur d'intensité correctement nommé. 0 défaut restant.

## Lot 5 du 3 décembre 2026 : finalisation avant la mise en ligne

- **Pages légales** : politique de confidentialité et conditions d'utilisation, rédigées d'après ce que
  l'application fait réellement des données (Loi 25 du Québec, LPRPDE), lisibles sans compte, depuis
  l'inscription (dans une fenêtre, sans perdre la saisie), Aide et Réglages. **Projets à faire relire par un
  juriste** ; les éléments entre crochets (raison sociale, responsable de la protection des renseignements,
  âge minimal, durée des sauvegardes, hébergeur) sont à compléter par RUNAX. La version acceptée est
  enregistrée à l'inscription.
- **Segments** : portion de parcours choisie dans une de ses sorties (curseurs et aperçu sur la carte),
  retrouvée automatiquement dans chaque sortie qui l'emprunte en entier et dans le même sens ; record
  personnel, historique des passages, classement. Segment privé par défaut ; un segment partagé ne peut pas
  commencer ni finir dans la zone masquée autour du départ ou de l'arrivée de la sortie (protection du
  domicile). Le classement ne montre que les passages de sorties visibles par la personne qui regarde ;
  blocages respectés. Vous › Segments.
- **Mise en production** : sauvegarde quotidienne cohérente de la base (14 copies), `GET /api/sante` pour la
  surveillance, dossier de données obligatoire en ligne (hors du code déployé), guide `docs/HOSTINGER.md`.
- **Accessibilité** : audit automatique axe-core (règles WCAG 2.1 A et AA) sur 44 écrans (22 en clair, 22 en
  sombre) : 2 défauts corrigés (contraste des phases, nom d’une barre de progression), 0 restant.
  `npm run accessibilite`. Un audit automatique ne remplace pas un essai avec VoiceOver ou TalkBack.
- **Aide** à jour (limites périmées retirées, questions sur les notifications, les photos, le mode sombre
  et les imports).

## Lot 4 du 2 décembre 2026 : recalcul, direct, paiement, courriels, compétition, connexions, essais

- **Recalcul automatique des semaines à venir** (une fois par semaine, à l'ouverture du plan) selon les
  séances réellement faites les deux semaines précédentes : progression inchangée, maintien, consolidation
  (deux semaines allégées) ou suspension de l'intensité si une douleur est signalée. Jamais de séance
  ajoutée pour « rattraper » ; passé, semaine en cours et 14 jours avant une course intacts. Version signée
  « RUNAX », annulable. **Athlète suivi par Alex : le recalcul est proposé à Alex, jamais imposé.**
- **Suivi en direct d'une sortie** : lien temporaire et révocable pour des proches ; position approximative
  (≈ 1 km) par défaut, précise seulement sur un choix distinct ; arrêt et expiration coupent l'accès.
- **Paiement du coaching par la boutique Shopify existante** : `POST /api/webhooks/shopify` vérifie la
  signature HMAC (secret en variable d'environnement), reconnaît les deux formules par leur SKU, active le
  suivi pour 31 jours (renouvelé à chaque paiement), le termine au remboursement ou à l'annulation, et à
  l'échéance sans renouvellement. Idempotent. Activation seulement sur un compte à l'adresse confirmée
  (sinon en attente jusqu'à la confirmation). Le plan et l'historique restent à l'athlète. Aucun prix
  modifié, aucune boutique créée ; le bouton « Souscrire » n'apparaît que si la boutique est reliée, et
  jamais dans l'application mobile (règles des magasins à confirmer).
- **Courriels réels** par Resend quand `RUNAX_COURRIEL_MODE=resend` : délai d'attente, clé
  d'idempotence par message, échec journalisé sans bloquer l'action. Courriel de confirmation de paiement.
- **Compétition en direct** (organisée par l'équipe) : parcours et points de contrôle, chronométreur
  partenaire nommé, dossards reliés aux seuls comptes inscrits, étapes préparation → en cours →
  provisoire → officiel. Le chronométreur envoie ses passages par `POST /api/partenaires/chrono/:id/passages`
  (jeton en variable d'environnement), avec identifiants de passage (rejeu sans effet, conflit signalé,
  correction explicite après l'officiel). Classement public avec la source des temps toujours affichée ;
  nom affiché seulement si l'athlète l'a choisi ; non-partant, abandon, disqualifié ; demandes de
  correction ; résultat officiel confirmé dans le plan avec la mention du chronométreur. Aucune position GPS.
- **Connexions OAuth** (Vous › Connexions) : **Strava** (import des sorties, privées, dédoublonnées,
  exclues de l'assistant IA, du calcul du plan, des défis et de toute publication ; déconnexion = révocation
  et suppression des sorties importées) et **agenda Google** (portée « libre/occupé » seulement : ni titre,
  ni invité ; repère les séances des 14 prochains jours qui ne rentrent pas dans la journée). Jetons
  chiffrés en base (AES-256-GCM, clé en variable d'environnement), rafraîchis, état « à reconnecter ».
- **Essai terrain** (Connexions › « Faire un essai terrain ») : mesure pendant une vraie sortie la précision
  et la régularité du GPS, les coupures, les positions écran verrouillé, la batterie, les annonces vocales et
  les vibrations, sans aucune coordonnée ; rapport avec verdicts, téléchargeable ou envoyé à l'équipe.
  Protocole : `docs/ESSAIS-TELEPHONE.md`.
- **Apple Santé et Health Connect** : passerelle préparée dans l'application native (`web/js/sante-native.mjs`,
  extension `@capgo/capacitor-health` 8.13.0) et import serveur des séances (résumés, dédoublonnés,
  comptés pour le plan, non transmis à l'IA). **Jamais essayée sur un téléphone.**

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

## Vérifications de décembre 2026 (lots 1 à 10)

| Vérification | Résultat |
|---|---|
| `npm test` (moteur, règle des 14 jours, versions, coaching, assistant, recalcul, direct, paiement, courriels, compétition, OAuth Strava, Google et Microsoft, fichiers FIT, essai terrain, photos du membre, notifications push, réussites et records, matériel et objectif de volume, segments, séances personnelles, effort ressenti et charge, bilan de l'année, plan sur mesure, plan de course, pause automatique, parcours suivi, fractions mesurées, allures par type de séance, dénivelé, notes du coach par séance, sauvegardes, compression, tableau de bord, limites anti-abus, sécurité, API de bout en bout) | 185 réussis, 0 échec |
| `npm run parcours` (Chromium, 390 × 844, comptes de test) | 43 étapes sur 43 (fractions au résumé, plan de course vallonné, allures dans Mon suivi, consigne du coach lue par l’athlète compris), 124 captures dans `captures/`, 0 erreur JavaScript ou console |
| `npm run accessibilite` (axe-core, WCAG 2.1 A et AA, clair et sombre) | 56 écrans (dont le plan de course avec dénivelé), 0 défaut détecté |

Services externes du lot 4 vérifiés **uniquement contre de faux services locaux** lancés par les tests
(aucun vrai compte, aucune vraie clé) : webhooks Shopify signés avec un secret de test, Resend,
Strava (autorisation, jetons, rafraîchissement, import, révocation), Google (autorisation, libre/occupé,
révocation), chronométreur partenaire (jeton de test).

Tests de régression demandés par la mission :

| Cas | Fichier |
|---|---|
| Plan de 52 semaines ; questionnaire incomplet qui nomme les données manquantes | `tests/replanification.test.mjs` |
| Trois créneaux : trois sorties au plus, compétition comprise (35 combinaisons × 2 objectifs) | `tests/replanification.test.mjs` |
| Demande ambiguë → clarification (« une heure ou 10 km », « je vise 32 minutes », « dans deux mois ») | `tests/assistant.test.mjs`, `tests/plan-api.test.mjs` |
| J−14 (fenêtre complète), J−13 (préavis court), annulation à J−2, fuseau de l'épreuve | `tests/replanification.test.mjs` |
| Footing non rattaché → course « à confirmer » ; résultats distincts | `tests/replanification.test.mjs`, `tests/plan-api.test.mjs` |
| Séances réalisées conservées | `tests/replanification.test.mjs` |
| Aperçu périmé refusé, y compris après une validation plus récente d'Alex | `tests/plan-api.test.mjs` |
| Double clic et renvoi réseau : un seul changement | `tests/plan-api.test.mjs` |
| Coach hors dossier : ni consultation ni validation | `tests/plan-api.test.mjs`, `tests/api.test.mjs` |
| Sortie gardée sur l'appareil récupérée après interruption | parcours navigateur (étape « Interruption de l'application et reprise ») |
| Retrait d'un partage qui coupe l'accès au lien | `tests/lot2.test.mjs` (agenda), `tests/lot3.test.mjs` (profil : retrait, remplacement, profil redevenu privé) |
| Fil avec le coach : suivi requis, coach hors dossier refusé, historique gardé | `tests/lot3.test.mjs` |
| Recalcul : consolidation sans séance ajoutée, suspension si douleur, une fois par semaine, annulable | `tests/lot4.test.mjs`, `tests/plan-api.test.mjs` (proposé à Alex pour un athlète suivi) |
| Suivi en direct : approximatif par défaut, arrêt et expiration coupent l'accès | `tests/lot4.test.mjs` |
| Paiement : signature, rejeu, renouvellement, échéance, remboursement, adresse à confirmer | `tests/paiement.test.mjs` |
| Compétition : jeton partenaire, rejeu et conflit, noms sur accord, corrections, officiel dans le plan | `tests/competition.test.mjs` |
| Strava et Google : état anti-falsification, jetons chiffrés, exclusion IA, révocation | `tests/connexions.test.mjs` |
| Essai terrain : verdicts (natif, web suspendu, non testé jamais « réussi ») | `tests/essai.test.mjs` |
| Découvrir et invitations : consentement, blocage, sans relance ; liste d’attente | `tests/lot3.test.mjs` |
| Même fichier importé deux fois, même séance de deux sources | `tests/lot2.test.mjs` |
| Ajustement de séance, quota au déplacement, carnet de séries, fuseaux de l’agenda | `tests/lot2.test.mjs` |
| Séance personnelle : saisie rapide, limites, déroulé guidé, droits d’accès, export | `tests/seance-perso.test.mjs` |
| Effort ressenti : 1 à 10 ou rien, privé ; charge sans effort inventé, doublons ignorés | `tests/charge.test.mjs` |
| Bilan de l’année : doublons et autres années exclus, rien d’estimé, égalités gardées | `tests/bilan-annee.test.mjs` |
| Plan sur mesure : écart au ressenti visé, jours réels, changement de jour sans ajout, performance récente (Strava exclue), recalcul en pause si trop dur | `tests/sur-mesure.test.mjs` |
| Changement de jour (aperçu, double envoi, version périmée), repères soumis au coach, suivi visible seulement si partagé et coupé au retrait | `tests/sur-mesure-api.test.mjs` |
| Plan de course : temps final gardé par chaque stratégie, avance et retard, références et mentions (seule l'allure saisie par le coach est « validée »), écart par kilomètre | `tests/sortie-guidee.test.mjs` |
| Pause automatique (arrêt et reprise datés, bruit sur place et signal imprécis ignorés, marche non coupée, nature de la pause gardée à l'envoi) ; parcours suivi (alerte après écart soutenu, retour, arrivée, aller-retour) | `tests/sortie-guidee.test.mjs` |
| Fractions : passage d'étape interpolé, étape passée à la main, fractions courtes signalées, fraction sans signal GPS exclue, marque d'étape invalide ignorée sans refuser la sortie, comparaison seulement au repère d'une séance du plan, rien si douleur signalée | `tests/fractions.test.mjs` |
| Allures par type : 6 semaines, Strava exclue, moins de 3 séances « à confirmer », messages d'information seulement | `tests/fractions.test.mjs` |
| Dénivelé : bruit des altitudes lissé, altitudes manquantes, temps final inchangé, stratégie et pente combinées, pente invalide ignorée, parcours ramené à la distance | `tests/denivele.test.mjs` |
| Notes du coach : consigne seulement à venir, retour seulement passé et avec le suivi partagé, coach hors dossier refusé, lecture marquée par l'athlète seul, export, fin du suivi | `tests/notes-coach.test.mjs` |
| Point de forme : suggestion par règles (séance douce gardée, douleur → pas de course et effort suspendu), rien gardé sans le journal des ressentis, une réponse par séance, le jour même seulement, coach seulement avec le choix séparé, export et suppression | `tests/point-forme.test.mjs` |
| Modèles de notes du coach : privés, sans doublon, usage compté seulement pour les modèles du coach, jamais transmis à l'athlète, export, limite de 100 | `tests/modeles-coach.test.mjs` |
| Points d'attention du coach : rien sans suivi partagé, séances manquées, plus dur que visé, charge, sans sortie, points de forme seulement avec le choix séparé, athlètes à regarder en tête, partage arrêté | `tests/attention-coach.test.mjs` |

Le parcours couvre en plus : formulaire en 4 écrans, plan annuel et première séance sur l'Accueil,
assistant (clarification puis proposition confirmée), « Ajouter une compétition » depuis le calendrier
(aperçu, confirmation, historique des versions), dossier de coaching activé en mode test, tableau de bord
du coach et validation d'une version. Position **simulée** et tuiles **d'essai non géographiques** :
ce n'est ni un essai GPS réel ni un essai du fournisseur de carte. Aucun essai sur téléphone réel.

## Ce qui reste simulé, limité ou non vérifié

| Sujet | État |
|---|---|
| GPS d'un vrai téléphone | **Non testé.** Les essais utilisent une position simulée par Chromium. Le mode « Essai terrain » et `docs/ESSAIS-TELEPHONE.md` servent aux premiers vrais essais. |
| Fond de carte réel | **Non vérifié ici** : le réseau de l'environnement de travail bloque les tuiles. Les captures montrent des tuiles d'essai non géographiques, étiquetées. |
| GPS écran verrouillé, vibrations, voix | Écrits ; **jamais essayés sur un vrai téléphone**. Application native (`mobile/`) préparée, non construite. |
| Courriels | Mode `console` par défaut : rien n'est envoyé. Mode `resend` vérifié contre un faux service local seulement ; aucun vrai envoi fait. |
| Paiement | Webhooks Shopify vérifiés contre des appels signés de test. **Rien n'est relié à la vraie boutique** : secret, SKU et pages produit à configurer, produits « coaching » à créer par RUNAX dans sa boutique. Paiement dans l'App Store ou Google Play : non construit. Sans boutique reliée, activation manuelle en mode test. |
| Strava, agendas Google et Microsoft 365 | Écrits et vérifiés contre de faux services ; **aucune application enregistrée** chez Strava, Google ni Microsoft. |
| Apple Santé, Health Connect | Passerelle préparée d'après la documentation de l'extension ; **jamais essayée**. Montres (Apple Watch, Wear OS, Garmin, COROS, Polar, Suunto) : non connectées. |
| Compétition en direct | Vérifiée avec un chronométreur simulé. **Aucun partenaire réel** : format des passages à valider avec lui. |
| Assistant IA (Claude) | Vérifié contre un **faux service local** : aucun appel réel, aucune clé configurée. Sans clé, mode règles. |
| Notifications sur le téléphone | Web Push écrit et vérifié contre un **faux service d'envoi local** (chiffrement déchiffré dans le test, signature VAPID vérifiée). **Aucune clé VAPID configurée, jamais reçu sur un vrai téléphone.** Notifications natives de l'application mobile : non construites. |
| Segments | Construits et vérifiés avec des traces fictives ; détection à confirmer sur de vraies sorties (précision GPS des téléphones). |
| Textes légaux | Projets fidèles au fonctionnement ; **à faire relire par un juriste**, éléments entre crochets à compléter. |
| Programme 5 km de référence | Repris du cahier des charges ; **à relire par Alex** avant publication. |
| Messages | Non chiffrés de bout en bout ; lisibles par l'équipe en cas de signalement. |
| Plan sur mesure | Règles prudentes (pause de la progression, jamais de hausse automatique) ; seuils d'effort visé et de bond inhabituel **à relire par Alex**. Vérifié avec des sorties fictives seulement. |
| Plan de course, pause automatique, parcours suivi | Vérifiés avec des positions calculées et une position **simulée** par Chromium ; **jamais essayés sur un vrai téléphone** (voix, vibrations, GPS réel). Temps de passage sans météo ; dénivelé pris en compte par une **règle simple d'estimation**, non calibrée sur la foulée de la personne. Seuils (arrêt 10 s, écart 40 m pendant 15 s) **à confirmer sur le terrain**. |
| Créer ma séance, charge d'entraînement | Séances personnelles guidées **sans allure cible** ni zones cardiaques. Charge calculée uniquement à partir de l'effort ressenti noté par la personne : repère d'information, non validé par Alex, ni diagnostic ni avis médical. |
| Fractions et allures par type de séance | Calculées à partir du GPS du téléphone : allure **indicative** sous 200 m, imprécise sur piste. Vérifiées avec des traces fictives et une position simulée par Chromium ; **jamais essayées sur un vrai téléphone**. Seuils (200 m, 400 m, 3 s/km de tolérance, 3 séances) **à relire par Alex**. |
| Point de forme, points d'attention du coach | Réponses **auto-déclarées** et règles simples : ni mesure, ni diagnostic, ni avis du coach. Seuils (points de fatigue, 2 séances manquées sur 14 jours, 10 jours sans sortie, charge à +50 %) **à relire par Alex**. Vérifiés avec des comptes et des sorties fictifs. |
| Visuels | Visuels d'ambiance du site RUNAX et photos Pexels (liste et licences dans `docs/PHOTOS.md`), toujours mentionnés comme tels ; aucune ne représente des membres. |

## Décisions à prendre

1. Hébergeur, domaine HTTPS et sauvegardes.
2. Fournisseur de carte (Stadia Maps recommandé) et service de courriel.
3. Domaine et jeton Storefront de la **vraie** boutique RUNAX.
4. Comptes de l'équipe (`RUNAX_ADMINS`) et coachs (`RUNAX_COACHS`).
5. Nom et contenu des deux formules de coaching (109 $ et 199 $ CA par mois).
6. Identifiant de l'application mobile (proposé `ca.runax.app`) et comptes développeur Apple et Google.
7. Textes légaux : confidentialité, conditions, conservation des données.
8. Photos réelles fournies par RUNAX (avec droits et consentement des personnes) pour remplacer, une à une,
   les visuels d'ambiance et les photos Pexels (procédure dans `docs/PHOTOS.md`).
9. Produits « coaching » dans la boutique Shopify (SKU, pages), application Shopify pour les webhooks,
   et éventuel abonnement récurrent. Règles de l'App Store et de Google Play pour un service de coaching.
10. Applications Strava et Google à enregistrer (identifiants, adresse de retour), clé de chiffrement.
11. Organisateur et chronométreur partenaires pour une première compétition en direct.
12. Premiers essais sur téléphone (`docs/ESSAIS-TELEPHONE.md`) et choix de publier ou non l'extension santé.
13. Relecture juridique des textes légaux ; raison sociale, adresse et responsable de la protection des
    renseignements personnels ; âge minimal.
14. Forfait Hostinger capable de faire tourner Node.js (Business ou Cloud) et connexion GitHub dans hPanel
    (`docs/HOSTINGER.md`).
9. Relecture par Alex du programme 5 km sur 52 semaines et des variantes (règles d'allure indicative).
10. Clé `ANTHROPIC_API_KEY` (côté serveur) et texte de consentement à l'envoi des messages au fournisseur d'IA.
11. Noms, prestations, délais de réponse, capacité et conditions des deux formules de coaching ; prestataire de paiement.
