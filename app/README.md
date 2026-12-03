# RUNAX — application (version 0.8.0)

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
| `config/offres.json` | Tarifs alignés sur runax.ca : coaching Plan 49 $, Suivi avancé 109 $, Complet 199 $ CA par mois ; formations 79 $, 99 $, 119 $, 129 $ CA ; taxes applicables en sus. Club gratuit. |

Identité visuelle (thème « Aube », 2 décembre 2026) : fond lumineux en dégradés doux (pêche, lilas,
menthe), **bannière photo** en haut des quatre onglets (Accueil, Entraînement, Communauté, Vous) avec un
voile coloré et une ligne de parcours pointillée dessinée, cartes blanches translucides, **bleu-violet
RUNAX** (#2B59FF → #7A5AF8) pour les actions, **dégradé d'aube** (orange, rose, violet) pour les accents
et le bouton Enregistrer, cartes vedettes à motif de courbes de niveau, barre de navigation flottante,
une couleur franche par type de séance. Les photos sont les visuels d'ambiance du site RUNAX, toujours
accompagnés de la mention « Visuel d'ambiance RUNAX, ne représente pas des membres ». Couleurs, motifs et
formes propres à RUNAX : aucun n'est repris d'une autre application.

Navigation : Accueil · Entraînement · **Enregistrer** · Communauté · Vous. Cartes et parcours,
Progression et historique, Récupération : depuis l'Accueil et Vous. Boutique : icône du sac,
séparée des fonctions sportives. Messages et recherche de membres : en-tête de Communauté.

## Lot 10 du 3 décembre 2026 : cohérence de marque (décisions du fondateur)

- **Alex est l'assistant IA de RUNAX** (« Alex · assistant IA RUNAX »), jamais un coach humain ni le fondateur.
  Le coaching payant est assuré par un coach humain RUNAX dont le nom vient de `RUNAX_COACH_NOM`
  (défaut « Coach RUNAX » ; un nom contenant « Alex » est refusé).
- **Tarifs du site runax.ca** : Plan 49 $, Suivi avancé 109 $, Complet 199 $ CA par mois, taxes applicables
  en sus ; trois SKU reconnus par le webhook (la formule la plus complète l'emporte) ; Club gratuit.
- **Contact** : `contact@runax.ca`. **Aucun achat réel de test** : commandes de test seulement.
- Vérifié par `tests/coherence.test.mjs` (tarifs, contact, nom du coach, mots interdits dont « olympique »
  et « Rio ») et `tests/paiement.test.mjs` (trois formules).

## Lots du 3 décembre 2026 (suite) : S6a, sécurité A à C, plafond IA, limiteur persistant

- **S6a, zone masquée** : l'audit a **confirmé une fuite existante** : un tiers recevait `trace.pauses` et
  `trace.lacunes` (moments d'arrêt et de perte de signal, donc indices du lieu) et le **carnet de séries**
  (contenu et `nbSeries`). Désormais ces champs, comme `interruptions`, sont réservés au propriétaire.
  Vérifié par `tests/zone-masquee.test.mjs` (rayons 0, 200, 500, 1000 m, liste, fil, profil, sortie sans carte,
  export GPX). Limite : le carnet de séries n'est plus partageable tant qu'aucun réglage dédié n'existe.
- **Sécurité, lot A** : refus de démarrer en ligne sans cookie `Secure` ni courriel réel ; en-têtes de sécurité
  (CSP, HSTS, `X-Frame-Options`, nosniff, referrer, permissions) sur l'API, les erreurs, les photos, le GPX et
  les redirections ; lien de vérification à usage unique (un nouveau lien invalide l'ancien) avec
  `Referrer-Policy: no-referrer` ; `.gitignore` élargi ; `scripts/sauvegarde.mjs` (copie cohérente et vérification).
  Tests : `tests/securite-a.test.mjs`. **Fait ensuite** : jeton de vérification en fragment
  (`#/compte/verifier/:jeton` → `POST /api/compte/verifier`) ; l’ancien `GET ?jeton=` redirige vers lien invalide
  sans consommer. **Non fait** : exercice de restauration sur un environnement réel.
- **Sécurité, lot B** : sessions à expiration absolue (30 jours) et à inactivité de 14 jours (avant : 60 jours
  glissants sans plafond), session périmée supprimée ; attributs du cookie testés ; mots de passe trop courants
  refusés ; une adresse déjà prise compte dans le quota d'inscriptions par IP ; webhooks Shopify avec verrou
  d'idempotence réservé **avant** l'effet (`INSERT OR IGNORE`), reprise possible si l'effet échoue, boutique
  attendue (`RUNAX_SHOPIFY_DOMAINE_INTERNE`, facultatif). Tests : `securite-b.test.mjs`, `paiement-securite.test.mjs`
  (six livraisons simultanées). Précision : dans un seul processus Node, la course décrite par la revue n'était pas
  reproductible (le traitement est synchrone après la lecture) ; le verrou protège plusieurs exemplaires du serveur.
  **Non fait** : chiffrement du volume (hébergeur), réponse d'inscription non énumérante (demande un parcours par
  courriel), contrôle de fraîcheur des webhooks (les rejeux légitimes de Shopify durent jusqu'à 48 h).
- **Test de chiffrement instable, corrigé** : cause prouvée (1,5 % des essais, soit 1 sur 64) : la « falsification »
  remplaçait le premier caractère par « A » et ne changeait rien quand il valait déjà « A ». Le test inverse maintenant
  un bit réel (données, étiquette) et vérifie l'autre clé ; 500 essais en boucle.
- **Plafond IA de 1 $ US par mois** (`server/ia-budget.mjs`) : réservation du coût maximal avant l'appel, coût réel
  ensuite, 4 réponses IA par membre et par mois, mode règles au-delà, `GET /api/admin/ia` pour les administrateurs.
  Réponses plus courtes (800 jetons, 3 itérations au lieu de 16 000 et 6). Vérifié par `tests/ia-plafond.test.mjs` contre un
  **faux service d'IA** : aucun appel réel n'a été fait. **À renseigner** : les tarifs réels du modèle (sinon tarifs majorants
  par hypothèse). **Non vérifié** : coût réel facturé par le fournisseur ; effet du repli `fallbacks: 'default'`.
- **Limiteur anti-abus persistant** : les essais (connexion, inscription, « mot de passe oublié », messages) sont gardés
  dans la base SQLite (table `limites_evenements`) : un redémarrage ne remet plus les quotas à zéro et plusieurs
  exemplaires qui partagent la base partagent leurs quotas. Les clés (adresses IP, courriels) sont hachées, au plus
  `max` lignes par clé. `tests/limites-persistantes.test.mjs` (dont redémarrage complet du serveur). Limites : une base
  par serveur (pas de base partagée entre machines sans changer de moteur) ; `X-Forwarded-For` reste à configurer
  (`RUNAX_PROXY_DE_CONFIANCE`) derrière un proxy ; non éprouvé sous charge.
- **Sécurité, lot C** : cookie de session à préfixe `__Host-` dès que HTTPS est exigé (l'ancien nom reste lu pendant la
  transition, effacé à la déconnexion) ; **matrice d'autorisation automatisée** (`tests/securite-c.test.mjs`) : chaque
  route de l'API hors liste publique justifiée refuse une requête sans session (elle a révélé deux routes coach qui
  répondaient 404 au lieu de 401 : corrigées) ; **PKCE (S256)** sur le flux Google (le vérificateur reste côté serveur,
  chiffré, 10 min), désactivé pour Strava (non documenté chez eux, rien n'est envoyé d'inconnu) ; **rotation de la clé de
  chiffrement** (format `v2` avec identifiant de clé, `RUNAX_CLE_CHIFFREMENT_ANCIENNE` en lecture, `scripts/rotation-cle.mjs`
  à blanc par défaut puis `--appliquer`, atomique) ; **minimisation des données envoyées à l'IA** (coordonnées caviardées
  avant l'envoi, historique réduit à 12 messages, aucun identifiant ; l'original reste chez RUNAX) ; **intégration continue**
  (`.github/workflows/tests-app.yml` : lecture seule, aucun secret, `npm test`, `npm audit`, `scripts/scan-secrets.mjs`).
  **Limites** : le workflow n'a été vérifié que par une simulation locale d'un clone propre (pas d'exécution réelle chez
  GitHub) ; le scanner de secrets ne voit que des formes reconnaissables ; le caviardage ne détecte ni noms propres ni
  adresses rédigées en toutes lettres ; CSP : `style-src-elem 'self'` (plus de `<style>` inline) avec
  `style-src-attr 'unsafe-inline'` encore requis (Leaflet + styles dynamiques du thème). Retrait total de
  `unsafe-inline` **non fait**.
- **Communauté, côté serveur (S4 à S7)** : réglage de **partage dédié** (`GET/PUT /api/partage` : carnet de séries visible
  des tiers seulement avec consentement horodaté et révocable ; accusés de lecture réciproques, désactivés par défaut) ;
  **liens de sortie** secrets, expirants (7 j par défaut, 30 j au plus), révocables, 5 actifs au plus par sortie, vue réduite
  et masquée sans pauses ni séries ni photos, refusés pour une sortie privée ; **messagerie** : suppression de son message,
  masquage de conversation, lecture explicite, sondage `nouveaux` à curseur, limite de nouvelles conversations ;
  **signalements** autorisés seulement sur ce que le membre peut voir, avec instantané du contenu, sans doublon, limités ;
  **amis** : limite de demandes d'abonnement ; **fil** à curseur keyset (sans doublon ni saut), filtrage SQL, compteurs par lot.
  Tests : `partage`, `messagerie-s4`, `fil`, `social-autorisation`. **Simulation seulement** : aucun courriel réel, aucun appareil réel.
- **Communauté S8** : notifications paginées (curseur keyset `cree_le:id`), regroupement des bravos /
  commentaires / réponses sur la même sortie, marquage lu par liste d’ids ; commentaires d’une sortie
  paginés de la même façon. Vue `#/notifications` : « Charger plus anciennes ». Tests :
  `notifications-s8.test.mjs`. **Simulation seulement**.
- **Inscription discrète (option)** : `RUNAX_INSCRIPTION_DISCRETE=1` donne la même réponse (201, même corps, aucun cookie)
  que l'adresse soit libre ou déjà prise ; une adresse existante reçoit un avis. Désactivée par défaut : l'interface doit
  d'abord afficher « Vérifie ta boîte courriel » (à faire par l'agent du thème).

## Lots 11 à 14 du 3 décembre 2026 : comptes, photos, messagerie, accessibilité

- **Lot 11, comptes** : limites anti-abus par adresse IP (échecs de connexion, inscriptions, « mot de passe
  oublié ») en plus de la limite par courriel ; `X-Forwarded-For` lu seulement si `RUNAX_PROXY_DE_CONFIANCE=1` ;
  en-tête HSTS quand `RUNAX_COOKIE_SECURE=1`. Vérifié par `tests/limites.test.mjs`.
- **Lot 12, photos** : le nettoyage JPEG supprime aussi ce qui suit la fin d'image et les blocs MPF, lit
  correctement les données compressées (JPEG progressif) et refuse un fichier tronqué. `tests/securite.test.mjs`.
  **Suite** : diagnostic HEIC/PNG/WebP côté client (`diagnostiquerImage`) avec messages honnêtes si le
  navigateur ne décode pas le HEIC ; pas de conversion HEIC serveur. `tests/photo.test.mjs`.
- **Lot 13, messagerie entre amis** : partager une sortie dans une conversation (refusé si l'ami ne peut pas
  la voir), clé d'envoi (pas de doublon au double clic), « Envoyé / Vu », une notification par série de messages
  non lus, 30 messages par minute au plus, pagination (200 derniers, puis « Messages plus anciens »).
  Les messages ne sont **pas chiffrés de bout en bout**. `tests/messagerie.test.mjs` et parcours navigateur.
- **Lot 14, design et accessibilité (390 px)** : couleurs de texte et d'état à 4,5:1 au moins, cibles
  tactiles de 44 px (puces, onglets, petits boutons, icônes), repère `<main>`, titre focalisé à chaque écran
  au lieu d'annoncer tout l'écran, contour de focus visible, tableaux et lignes « titre + prix » sans
  débordement à 390 px. `tests/design.test.mjs` ; audit axe-core (WCAG 2.2 AA) sur 16 écrans : 0 violation,
  0 débordement. Non vérifié : lecteur d'écran réel (VoiceOver, TalkBack) et appareils physiques.

## Lot 1 du 2 décembre 2026 : plan annuel, « Ajouter une course », assistant, dossiers de coaching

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
  (statut : « à relire par un entraîneur qualifié ») ; les autres cas passent par les règles RUNAX.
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
- **Coaching RUNAX** (coach humain) : page des offres (prix du site runax.ca, taxes en sus ; contenus à
  confirmer), dossiers activés par l'équipe **en mode test** (pas de paiement branché). Un coach ne voit et
  ne valide que ses dossiers ; en suivi, les demandes de l'athlète attendent la validation du coach sur la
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

## Lot 3 du 2 décembre 2026 : coaching RUNAX, profil partageable, découverte, événements

- **Fil privé avec le coach** (Coaching RUNAX → « Écrire à » son coach) pour un suivi actif : messages de
  l’athlète, réponses signées « <nom du coach> · coach », synthèses IA identifiées comme telles. Chaque message
  déclenche une notification et un courriel avec un lien vers le fil (mode `console` : rien n’est envoyé ;
  pas de réponse par courriel tant qu’un prestataire n’est pas configuré et testé). Un coach hors dossier
  est refusé côté serveur. À la fin du suivi, l’historique reste consultable, sans nouveaux messages.
- **Tableau de bord du coach** : fiche par athlète (fil et plan), demandes à valider, courses et bilans.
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

## Lot 4 du 2 décembre 2026 : recalcul, direct, paiement, courriels, compétition, connexions, essais

- **Recalcul automatique des semaines à venir** (une fois par semaine, à l'ouverture du plan) selon les
  séances réellement faites les deux semaines précédentes : progression inchangée, maintien, consolidation
  (deux semaines allégées) ou suspension de l'intensité si une douleur est signalée. Jamais de séance
  ajoutée pour « rattraper » ; passé, semaine en cours et 14 jours avant une course intacts. Version signée
  « RUNAX », annulable. **Athlète suivi par un coach : le recalcul est proposé au coach, jamais imposé.**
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

## Vérifications du 2 décembre 2026 (lots 1 à 4)

| Vérification | Résultat |
|---|---|
| `npm test` (moteur, règle des 14 jours, versions, coaching, assistant, recalcul, direct, paiement, courriels, compétition, OAuth, essai terrain, sécurité, API de bout en bout) | 117 réussis, 0 échec |
| `npm run parcours` (Chromium, 390 × 844, comptes de test) | 33 étapes sur 33, 88 captures dans `captures/`, 0 erreur JavaScript ou console |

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
| Aperçu périmé refusé, y compris après une validation plus récente du coach | `tests/plan-api.test.mjs` |
| Double clic et renvoi réseau : un seul changement | `tests/plan-api.test.mjs` |
| Coach hors dossier : ni consultation ni validation | `tests/plan-api.test.mjs`, `tests/api.test.mjs` |
| Sortie gardée sur l'appareil récupérée après interruption | parcours navigateur (étape « Interruption de l'application et reprise ») |
| Retrait d'un partage qui coupe l'accès au lien | `tests/lot2.test.mjs` (agenda), `tests/lot3.test.mjs` (profil : retrait, remplacement, profil redevenu privé) |
| Fil avec le coach : suivi requis, coach hors dossier refusé, historique gardé | `tests/lot3.test.mjs` |
| Recalcul : consolidation sans séance ajoutée, suspension si douleur, une fois par semaine, annulable | `tests/lot4.test.mjs`, `tests/plan-api.test.mjs` (proposé au coach pour un athlète suivi) |
| Suivi en direct : approximatif par défaut, arrêt et expiration coupent l'accès | `tests/lot4.test.mjs` |
| Paiement : signature, rejeu, renouvellement, échéance, remboursement, adresse à confirmer | `tests/paiement.test.mjs` |
| Compétition : jeton partenaire, rejeu et conflit, noms sur accord, corrections, officiel dans le plan | `tests/competition.test.mjs` |
| Strava et Google : état anti-falsification, jetons chiffrés, exclusion IA, révocation | `tests/connexions.test.mjs` |
| Essai terrain : verdicts (natif, web suspendu, non testé jamais « réussi ») | `tests/essai.test.mjs` |
| Découvrir et invitations : consentement, blocage, sans relance ; liste d’attente | `tests/lot3.test.mjs` |
| Même fichier importé deux fois, même séance de deux sources | `tests/lot2.test.mjs` |
| Ajustement de séance, quota au déplacement, carnet de séries, fuseaux de l’agenda | `tests/lot2.test.mjs` |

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
| Strava, agenda Google | Écrits et vérifiés contre de faux services ; **aucune application enregistrée** chez Strava ni Google. Agenda Microsoft 365 : non construit. |
| Apple Santé, Health Connect | Passerelle préparée d'après la documentation de l'extension ; **jamais essayée**. Montres (Apple Watch, Wear OS, Garmin, COROS, Polar, Suunto) : non connectées. |
| Compétition en direct | Vérifiée avec un chronométreur simulé. **Aucun partenaire réel** : format des passages à valider avec lui. |
| Assistant IA (Claude) | Vérifié contre un **faux service local** : aucun appel réel, aucune clé configurée. Sans clé, mode règles. |
| Notifications écran verrouillé | Non construites. |
| Segments et classements de segments | Non construits (seuls les défis et les compétitions ont un classement). |
| Programme 5 km de référence | Repris du cahier des charges ; **à relire par un entraîneur qualifié** avant publication. |
| Messages | Non chiffrés de bout en bout ; lisibles par l'équipe en cas de signalement. |
| Visuels | Visuels d'ambiance tirés des paquets du site RUNAX, toujours mentionnés comme tels. |

## Décisions à prendre

1. Hébergeur, domaine HTTPS et sauvegardes.
2. Fournisseur de carte (Stadia Maps recommandé) et service de courriel.
3. Domaine et jeton Storefront de la **vraie** boutique RUNAX.
4. Comptes de l'équipe (`RUNAX_ADMINS`) et coachs (`RUNAX_COACHS`).
5. Contenu des trois formules de coaching (Plan 49 $, Suivi avancé 109 $, Complet 199 $ CA par mois, taxes en sus).
6. Identifiant de l'application mobile (proposé `ca.runax.app`) et comptes développeur Apple et Google.
7. Textes légaux : confidentialité, conditions, conservation des données.
8. Photos réelles fournies par RUNAX (avec droits) pour remplacer les visuels d'ambiance.
9. Produits « coaching » dans la boutique Shopify (SKU, pages), application Shopify pour les webhooks,
   et éventuel abonnement récurrent. Règles de l'App Store et de Google Play pour un service de coaching.
10. Applications Strava et Google à enregistrer (identifiants, adresse de retour), clé de chiffrement.
11. Organisateur et chronométreur partenaires pour une première compétition en direct.
12. Premiers essais sur téléphone (`docs/ESSAIS-TELEPHONE.md`) et choix de publier ou non l'extension santé.
9. Relecture par un entraîneur qualifié du programme 5 km sur 52 semaines et des variantes (règles d'allure indicative).
10. Clé `ANTHROPIC_API_KEY` (côté serveur) et texte de consentement à l'envoi des messages au fournisseur d'IA.
11. Noms, prestations, délais de réponse, capacité et conditions des deux formules de coaching ; prestataire de paiement.

## Lot 5 : repères de course de l'assistant

- **Base de connaissance** (`shared/connaissance.mjs`) : dix repères prudents (échauffement, progression
  à 10 % par semaine, allure facile, récupération, hydratation, avant et après l'effort, sortie longue,
  débutant, affûtage). Chacun porte l'avertissement « repère général, pas un avis médical ».
- **Mode règles** (gratuit, sans clé d'IA) : une question de conseil reçoit le repère correspondant, sans
  jamais passer avant la garde-fou santé (une douleur suspend toujours les recommandations d'effort).
- **Mode IA** : l'outil `consulter_connaissance` fournit ces repères au modèle, qui doit s'y référer plutôt
  que d'improviser ; sans repère, il le dit.
- Vérifié par `tests/connaissance.test.mjs` (correspondances, sujets hors couverture, avertissement,
  douleur prioritaire) et par la suite complète (123 réussis).
- **Non fait** : relecture de ces repères par un professionnel (à faire avant publication), couverture de
  la nutrition et de la santé au-delà de ces repères, mode IA non essayé contre un vrai service.

## Lot 6 : présentation de la sortie

- **Suggestions de présentation** (Publier) : un titre (type de séance ou « Sortie », puis « du matin »,
  « de midi », « du soir » selon l'heure locale de l'épreuve) et une description tirée du résumé mesuré.
  Les suggestions n'apparaissent que si le champ est vide ou porte encore le titre par défaut : un texte
  écrit n'est jamais remplacé. Rien n'est publié tant que l'athlète ne valide pas.
- **Règle d'honnêteté** : une distance non mesurée s'écrit « non mesurée » ; une sortie incomplète ou sans
  GPS est annoncée dans la description suggérée. Aucune valeur n'est estimée.
- Vérifié par `tests/presentation.test.mjs` (5 cas) et la suite complète (128 réussis), puis le parcours
  navigateur (33 étapes, 0 erreur JavaScript). Les captures régénérées par le parcours ne sont pas
  commitées : elles changent à chaque passage.
- **Non fait** : chiffres de dénivelé (non calculés par le moteur), photo de couverture choisie par
  suggestion, suggestions côté serveur pour les sorties importées.

## Lot 7 : l'assistant explique le plan

- **Pourquoi une séance** (« pourquoi cette séance ? ») : la prochaine séance, son but, sa phase
  (Fondation, Base, Développement, Spécifique, Affûtage, semaine allégée, récupération après course) et le
  but de la semaine, tirés du plan calculé par le moteur.
- **Où j'en suis** (« explique-moi mon plan », « c'est quoi la phase… ») : objectif, phase en cours,
  but de la semaine, prochaine séance.
- **Pourquoi le plan a changé** : l'assistant ne devine pas de motif. Il renvoie à l'historique des
  versions, où chaque changement porte sa date, son auteur, son motif et les séances avant et après.
- Une douleur ou un malaise reste traité en premier (garde-fou santé inchangé).
- Vérifié par `tests/explication.test.mjs` (6 cas, dont deux parcours d'assistant sur un athlète réel) et la
  suite complète (134 réussis).
- **Non fait** : explications en mode IA (l'outil existant `lire_contexte` transmet déjà le but des séances,
  mais l'explication par IA n'a pas été testée contre un vrai service), dénivelé et allures par zone dans
  les explications.

## Lot 8 : bilan de la semaine dans l'assistant

- **« Comment se passe ma semaine ? »** : l'assistant compte les séances de la semaine en cours avec les
  mêmes statuts que le calendrier (réalisée, manquée, à venir) : jamais d'estimation.
- **Règle appliquée** : une séance manquée n'est jamais compensée par une séance ajoutée. L'assistant le
  dit et renvoie vers « Ta semaine » pour déplacer ou alléger une séance.
- Traité avant le classement général des demandes ; la douleur et l'urgence restent prioritaires.
- Vérifié par `tests/bilan.test.mjs` (5 cas, dont un parcours d'assistant sur un athlète réel) et la suite
  complète (139 réussis).
- **Non fait** : bilan des semaines passées, bilan envoyé par notification, et tendances sur plusieurs
  semaines.

## Lot 9 : conseil personnalisé dans l'assistant

- **« Que me conseilles-tu ? »** : un conseil choisi par règles explicites, dans cet ordre : recommandations
  d'effort suspendues (récupération), séance manquée (régularité : on ne compense pas), affûtage, niveau
  débutant, phase d'intensité (échauffement), puis fondations. Le niveau vient du questionnaire du plan et la
  phase de la semaine en cours.
- Chaque conseil renvoie à un repère de la base de connaissance quand il en existe un. Les demandes qui
  parlent de la séance du jour, de demain ou d'une course restent dans leur réponse habituelle.
- Vérifié par `tests/conseil.test.mjs` (5 cas, dont deux parcours d'assistant) et la suite complète (144
  réussis).
- **Non fait** : conseils fondés sur les disponibilités, l'historique sur plusieurs semaines, et le ton
  adapté à chaque personnalité : ces points demandent des données ou des choix qui ne sont pas encore
  dans l'application.
