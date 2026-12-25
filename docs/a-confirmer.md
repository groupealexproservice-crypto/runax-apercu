# Points à confirmer avant publication

Chaque point ci-dessous reste « à confirmer » tant qu'il n'est pas validé. Rien n'est publié.

## Décisions à prendre par RUNAX

**Décidé le 22 décembre 2026** : le nom public est BENEX ATHLETIC, et les deux versions de la plateforme sont réunies sous
ce nom sur la branche de travail ; le coaching coûte 35 $ CA par mois, avant taxes, à la place de 109 $ et 199 $
(`docs/decisions.md`, « Réunion des deux versions »). Restent à choisir le nom de domaine et l'adresse des courriels
(`docs/mise-en-ligne.md`, point 1.1).

**Encore ouvert pour Alexandre (mis à jour le 24 décembre 2026)** :

- [ ] Logo BENEX ATHLETIC (fichier vectoriel) : à fournir.
- [ ] Thème de départ : sombre aujourd'hui (`lib/theme.ts`), chaque personne peut basculer ; garder sombre ou passer en
      clair.
- [ ] Palmarès à valider, pour publier la page Athlète et coach en anglais. Les 12 titres de champion de Tunisie sont
      confirmés ; reste la formule des championnats de France (« Coach et palmarès » ci-dessous).
- [ ] Événements et clubs créés par des membres : ouverts aux mineurs ou non (« Comptes et communauté » ci-dessous).
- [ ] Taxes : garder le calcul du site (Québec seulement) ou les demander à Stripe Checkout pour toutes les provinces.
- [ ] Délai maximal sur les appels à Stripe : à fixer avant d'activer le paiement.
- [ ] Durée de conservation des messages et programmes d'un suivi de coaching terminé.
- [x] Nom (BENEX ATHLETIC), prix (35 $ CA par mois) et réunion des deux versions : faits le 22 décembre 2026.

1. **Palmarès et titres** : voir « Coach et palmarès » ci-dessous.
2. **Prix des formations** : 129 $ CA au plus, non affiché sur le site, rien n'est en vente. À confirmer avant toute vente. Si la boutique Shopify propose encore le coaching à 109 $ ou à 199 $, l'en retirer est un geste à faire dans la boutique : ce dépôt n'y touche pas.
3. **Ancienne application** : garder seulement l'archive, ou restaurer certaines fonctions de l'ancienne version (défis, messages privés, connexions) ?
4. **Hébergement d'un aperçu** : quel sous-domaine de test ? Un site Hostinger existant serait écrasé à chaque déploiement.
5. **Contenus** : détails de la sortie gratuite de Montréal, nom et courriel du responsable de la protection des renseignements personnels, relecture juridique, relecture par un physiothérapeute.
6. **Choix soulevés par les brouillons juridiques** (`docs/juridique/README.md`) : identité légale de l'entreprise (dénomination, adresse, NEQ) ; suspension ou fermeture d'un compte par l'équipe (aucune fonction aujourd'hui) ; mineurs : demander ou non « 18 ans ou plus ? » à l'inscription, coaching et offres payantes pour un mineur, sorties en groupe ; suppression par l'équipe du compte d'un enfant sous l'âge minimal (construite dans `/administration/comptes` ; marche à suivre à valider : `docs/procedures/demandes-droits.md`, section 9) ; durée de conservation des demandes reçues à l'adresse de contact.
7. **Anglais** (D7, `docs/directive-internationale.md`) : servir l'anglais à l'ouverture, ou plus tard. Le mécanisme est construit et éteint (`RUNAX_LANGUES` vide, `docs/deploiement.md`, section « Langues ») ; la mise en page commune, l'accueil, les pages des comptes (connexion, inscription, mot de passe oublié, pages ouvertes par un lien reçu par courriel, nouvel accord à la politique), les quatre pages légales (traduction de leur version courte publiée, `lib/contenu/legal-en.ts`), le plan du site, les questions fréquentes, le contact et l'abonnement (`lib/contenu/runax-en.ts`, `lib/i18n/textes/`), la rubrique S'entraîner avec la page des outils, le chronomètre, le minuteur d'intervalles et le calculateur d'allure (`lib/contenu/entrainement-en.ts`, `lib/i18n/textes/outils.ts`), la rubrique Apprendre avec ses six cours, la page Méthodes du monde et la vidéothèque (`lib/contenu/apprendre-en.ts`, `lib/contenu/videos-en.ts`, `lib/i18n/textes/videos.ts`), la rubrique Santé avec ses quatre fiches (`lib/contenu/sante-en.ts`, information générale ; deux fiches gardent la marque « à valider par un kinésithérapeute »), la page de la communauté et la sortie de Montréal (`lib/i18n/textes/communaute.ts`, `lib/contenu/runax-en.ts` ; la sortie garde la marque « à confirmer »), l'import d'une sortie (`lib/i18n/textes/import.ts`, formulaire et messages de la validation dans `messages/en.json` ; la sortie enregistrée s'ouvre dans Mon espace, en anglais), le générateur de plan (`lib/i18n/textes/plans.ts`, objectifs, jours et séances dans `lib/domain/plan.ts`, messages dans `messages/en.json` ; un plan enregistré est gardé en français et montré dans la langue de la page), la première partie de Mon espace (menu, tableau de bord, journal, nouvelle sortie, page d'une sortie, sa modification et son partage : `lib/i18n/textes/espace.ts`, messages du partage dans `messages/en.json`), la deuxième (profil, connexions et sécurité du compte : `lib/i18n/textes/reglages.ts`, avis d'une mesure sur un profil dans `lib/domain/moderation.ts`), la troisième (confidentialité et données : `lib/i18n/textes/confidentialite.ts`, textes anglais des accords dans `lib/domain/consentements.ts`, mot « DELETE » de la suppression du compte dans `lib/domain/comptes.ts`), la quatrième (plans enregistrés, leur calendrier et leur modification : `lib/i18n/textes/mes-plans.ts` ; coaching : `lib/i18n/textes/coaching.ts`, avis dans `lib/domain/coaching.ts`, avertissement de responsabilité accepté dans la langue de la page) et la cinquième (modération : `lib/i18n/textes/moderation.ts`, règles et états dans `lib/domain/moderation.ts`, raisons d'un signalement dans `lib/domain/communaute.ts` ; espace coach : `lib/i18n/textes/espace-coach.ts`), ainsi que la page d'une sortie partagée et le profil d'un membre (`lib/i18n/textes/communaute.ts`, réponses des commentaires et des signalements dans `messages/en.json`) sont traduits, et chaque page de la carte du site a un titre anglais (`lib/navigation.ts`). Avant de l'allumer : faire relire les textes anglais (`messages/en.json`, `lib/i18n/textes/`, `lib/contenu/legal-en.ts`, `lib/contenu/runax-en.ts`, `lib/contenu/entrainement-en.ts`, `lib/contenu/apprendre-en.ts`, `lib/contenu/videos-en.ts`, `lib/contenu/sante-en.ts`, titres anglais de `lib/navigation.ts`, noms des pays dans `lib/domain/age.ts`, messages du minuteur dans `lib/domain/intervalles.ts`, noms des distances dans `lib/domain/riegel.ts`, noms des thèmes de la vidéothèque dans `lib/domain/videotheque.ts`, noms des types de sortie dans `lib/domain/sorties.ts`, règles de la communauté, états d'une contestation ou d'un signalement et avis d'une mesure sur un profil dans `lib/domain/moderation.ts`, raisons d'un signalement dans `lib/domain/communaute.ts`, statuts et avis du coaching dans `lib/domain/coaching.ts`, objectifs, jours et séances du plan d'exemple dans `lib/domain/plan.ts`) par une personne dont l'anglais est la langue de travail, avec une question de vocabulaire : la présentation d'un profil s'appelle « bio » à l'écran et « profile description » dans les conditions, la politique et les durées de conservation ; faut-il un seul mot ? Faire relire par le juriste les textes anglais des accords (`lib/domain/consentements.ts`, repris de l'annexe B du registre anglais), avec deux questions : la politique doit-elle dire, à sa prochaine révision, que chaque accord garde la langue du texte lu, et faut-il garder aussi la langue de la politique acceptée (aujourd'hui, seule sa version l'est ; cela dépend de la réponse sur l'article 55 ci-après) ; faire relire les pages légales anglaises par le juriste avant d'ouvrir l'inscription en anglais, car un accord donné en anglais suppose une politique lisible en anglais, avec deux questions : la Charte de la langue française (article 55, contrats d'adhésion) demande-t-elle de remettre d'abord la version française des conditions à une personne qui s'inscrit en anglais, et la page anglaise doit-elle dire que la version française prévaut ? Aujourd'hui, elle dit seulement qu'elle est une traduction, avec un lien vers la version française ; traduire la page Athlète et coach une fois son palmarès validé. L'administration resterait en français ; il faut alors décider qui, dans l'équipe, écrit en anglais les explications et les réponses de la modération destinées aux personnes qui reçoivent leurs courriels en anglais (`docs/procedures/moderation.md`, section 4).

## Coach et palmarès

- Le palmarès publié sur le site (`lib/contenu/runax.ts`, page « Athlète et coach ») est : 5 fois champion de France ; 12 fois champion de Tunisie ; deux participations aux championnats du monde, dont une finale ; finaliste aux championnats d'Afrique ; meilleure performance 8:33.23 au 3 000 m steeple (Montbéliard, 1er juin 2016). **À valider par le coach.**
- **Répondu par Alexandre en décembre 2026** : 12 titres de champion de Tunisie, et non 20 comme dans une version du brief. Le titre de champion de la Méditerranée, cité par la même version, n'est pas repris : runax.ca dit maintenant « médaille d'argent aux Méditerranéens espoirs ».
- **Reste à choisir, pour dire la même chose partout** : ce site écrit « 5 fois champion de France » ; runax.ca écrit, depuis décembre 2026, « 5× vainqueur aux championnats de France ».
- Le titre affiché est « athlète et coach ». Le mot « fondateur » ne doit pas apparaître.
- **Plan d'exemple** (`lib/domain/plan.ts`) : deux séances dures (séance clé, sortie longue) ne se suivent jamais dans
  une même semaine, mais le passage d'une semaine à l'autre n'est pas regardé. Avec une sortie longue le dimanche, la
  séance clé peut tomber le lundi suivant ; avec une sortie longue le lundi, possible depuis le 21 décembre 2026, elle
  peut tomber le dimanche d'avant. Le coach doit dire s'il faut aussi éviter ces cas ; changer la règle changerait des
  plans déjà générés.

## Sortie gratuite à Montréal

- Lieu, jour, heure, distances et allures par groupe, nombre de places, conditions d'inscription.
- Les données structurées d'événement ne doivent être publiées que lorsque la date est confirmée (exigence du brief).
- Si l'anglais est servi, reporter les détails confirmés dans la page anglaise (`lib/contenu/runax-en.ts`), qui garde d'ici là la marque « To be confirmed ».

## Comptes et communauté

- **Âge minimal par pays** (`lib/domain/age.ts`, réglable par `RUNAX_AGE_MINIMUM_PAR_PAYS`) : table par défaut à valider
  par un juriste. Elle reprend l'âge du consentement numérique de l'article 8 du RGPD dans chaque pays de l'Union, de
  l'EEE, en Suisse et au Royaume-Uni (13 à 16 ans) ; 14 ans au Québec (article 4.1 de la Loi sur la protection des
  renseignements personnels dans le secteur privé) ; 13 ans ailleurs au Canada et aux États-Unis (COPPA) ; 16 ans pour
  « Autre pays ». Points à trancher : ces âges, la liste des pays proposés, et l'absence de consentement parental
  (les personnes sous le minimum ne peuvent pas s'inscrire).
- **Filtre d'âge** : la date de naissance n'est pas gardée et n'est pas renvoyée après un refus ; rien n'empêche
  techniquement une nouvelle tentative avec une autre date. Faut-il un frein supplémentaire (par exemple un témoin
  qui bloque l'inscription pendant 24 h dans ce navigateur) ?
- **Comptes créés avant C1** : ils gardent l'âge minimal de 14 ans qu'ils avaient déclaré par case à cocher, sans pays.
  Faut-il leur demander leur pays et leur date de naissance à la prochaine connexion ?
- **Textes d'accord** (`lib/domain/consentements.ts`) : « Fréquence cardiaque de mes sorties importées » et
  avertissement de responsabilité du coaching (version `2026-12-22`), bilans de récupération et alertes de santé
  (version `2026-12-24`), en français et en anglais (même version ; chaque texte se lit et s'accepte dans la langue de
  la page, et chaque accord garde cette langue). À relire par le juriste ; toute
  modification d'un texte déjà présenté change la version et redemande l'accord. Le texte anglais n'a jamais été
  présenté : le corriger avant d'ouvrir l'anglais ne change pas la version.
- **Choix des témoins** gardé six mois, puis redemandé (recommandation de la CNIL) : durée à confirmer.
- **Réinitialisation du mot de passe et confirmation de l'adresse** : construites (lien par courriel, file d'envoi). Elles ne fonctionneront pour de vrai qu'après l'autorisation écrite de l'envoi réel par Amazon SES (D3-b) et du sous-domaine d'envoi (D16-b).
- **Durées de conservation (C3)** (`lib/domain/conservation.ts`, reprises dans la politique) : propositions à fixer par le juriste : signalements fermés et décisions levées 1 an, alertes de suivi 1 an, journal de l'équipe 2 ans, synthèses de la semaine, rappels et événements de paiement 90 jours, traces de courriels 30 jours, compte et contenus tant que le compte existe. Sauvegardes : 14 jours chez le fournisseur et 30 jours pour la copie chiffrée (les 7 plus récentes gardées). **À décider par RUNAX** : purger ou non les comptes inactifs, après quel délai et avec quel préavis (aucune purge aujourd'hui) ; durée des affectations terminées et des programmes archivés du coaching. **À régler chez l'hébergeur** : garde des journaux du serveur d'au moins 35 jours, nécessaire à la réapplication des suppressions après une restauration (`docs/sauvegardes.md`).
- **Suivi par un coach et accès de l'équipe**, à relire par le juriste : pendant le suivi, le coach voit les sorties de
  l'athlète, même privées, sauf celles de Strava. L'athlète le lit juste avant d'accepter, au-dessus de l'avertissement
  qu'elle coche : faut-il un accord distinct pour les sorties privées ? L'équipe peut ouvrir un fil entre une athlète et
  son coach ; c'est dit aux deux personnes et chaque ouverture est inscrite au journal : faut-il exiger un motif ? Un
  message d'un fil ne se signale pas en ligne : faut-il l'ajouter ? À trancher par RUNAX : qui, dans l'équipe, a le droit
  d'ouvrir un fil.
- **Mots des notes** : une alerte de santé s'ouvre, avec l'accord, sur les mots « douleur », « blessure », « tendinite » et
  « épuisé » dans le ressenti ou les notes d'une sortie, en français seulement. À confirmer par le coach : cette liste, et
  s'il faut des mots anglais quand l'anglais sera servi (« pain » est aussi un mot français).
- **Alertes et profilage**, à dire par le juriste : les alertes de charge et de récupération évaluent l'entraînement et,
  avec l'accord, la santé d'une personne. Sont-elles un profilage au sens de l'article 8.1 de la loi québécoise sur le
  secteur privé et de l'article 4, point 4, du RGPD ? Si oui, les alertes d'entraînement, calculées aujourd'hui pour
  chaque compte, devraient être activées par la personne.
- **Clubs** : quand la personne responsable part, le club passe au membre du plus haut rôle, puis au plus ancien, sans lui
  demander. La règle est annoncée avant le départ. À confirmer par RUNAX.
- **Événements et sorties de club créés par des membres** : tout membre dont l'adresse est confirmée peut en proposer, entrer
  dans un club ouvert et y lire les lieux de rendez-vous, et tout membre peut s'inscrire à un événement, dès 13 ou 14 ans
  selon son pays. Le site ne garde pas la date de naissance : il ne peut pas réserver un
  événement aux adultes. À trancher par RUNAX, avec le juriste, avant l'ouverture : réserver la création d'événements à
  l'équipe et aux coachs, demander « 18 ans ou plus ? », ou exiger l'accord d'un parent. À dire aussi : la responsabilité
  de RUNAX pour un événement proposé par un membre.
- **Partenaires et concours** (`docs/partenaires.md`), avant de signer avec une première marque ou d'annoncer un lot. À trancher
  par RUNAX, avec le juriste : les territoires où un concours est permis et à quelles conditions ; l'âge pour participer, et
  si une personne mineure peut lire un code ; le règlement complet et sa langue ; ce que l'accord avec une marque doit
  contenir (confidentialité, livraison des lots, usage du nom) ; combien de temps garder un tirage réel et la fiche d'une
  marque après son accord ; ce qu'il faut dire aux personnes d'un ordre calculé au hasard, et leur recours ; qui écrit aux
  gagnants, et qui répond aux réclamations. Tant que rien n'est tranché, `RUNAX_CONCOURS_REELS` reste à `false`.
- **Textes des partenaires**, à relire : la mention « Partenariat commercial », l'accord de la demande
  (`ACCORD_DEMANDE`, `lib/domain/partenaires.ts`) et les conditions dites sur `/partenaires`.
- **Équipe administratrice** : liste des adresses de `RUNAX_ADMIN_EMAILS` et règles de modération (délais, personnes autorisées). Les procédures sont rédigées en brouillon (`docs/procedures/`) : la modération ne doit pas être ouverte avant leur validation et la désignation des personnes.
- **Modération motivée (C2)** : à relire par le juriste : le libellé des six règles de la communauté
  (`lib/domain/moderation.ts`) ; l'application des articles 16, 17 et 20 du DSA et la dispense de l'article 19 pour une
  petite entreprise ; la phrase sur les autres recours (tribunaux, organisme de règlement extrajudiciaire certifié dans
  l'Union européenne) ; le délai de contestation de 183 jours ; l'absence de contestation en ligne pour la personne qui
  a signalé quand le contenu n'est pas retiré (elle peut écrire à RUNAX). À trancher par RUNAX : confier chaque
  contestation à une autre personne que celle qui a décidé (conseillé à l'écran, non imposé) ; la durée de conservation
  des décisions après leur levée. Les signalements fermés avant la migration 0004 prennent leur date de création comme
  date de fermeture (aucune donnée réelle n'est concernée aujourd'hui). Six mois de calendrier comptent de 181 à
  184 jours : 183 jours peuvent donc être plus courts d'un jour que les six mois de l'article 20 du DSA ; passer à
  184 jours couvrirait tous les cas (à confirmer par le juriste).
- **Mesures sur un profil signalé (C2)** : l'équipe peut remplacer le pseudo par un pseudo neutre (« membre- » et six
  caractères tirés au hasard) et retirer la présentation ; le compte, les sorties et les commentaires ne changent pas.
  À relire par le juriste : la garde du pseudo retiré tant que la décision est en vigueur (personne ne peut le
  reprendre, pas même la personne visée) et celle de la présentation retirée jusqu'à la réponse à la contestation, ou
  183 jours sans contestation. À trancher par RUNAX : garder ou non une liste de pseudos interdits (aujourd'hui, le
  pseudo retiré redevient libre quand le compte est supprimé) ; la suspension ou la fermeture d'un compte par l'équipe
  (point 6, aucune fonction aujourd'hui).
- **Version de la politique** (`2026-12-13`, `POLITIQUE_VERSION`, changée en C1 : pays, date de naissance non gardée, fréquence cardiaque avec accord, registre des accords) : à confirmer avant ouverture. Une nouvelle version est enregistrée sur les nouveaux comptes, et les comptes existants doivent l'accepter à leur prochaine visite (`/compte/politique`, avec `POLITIQUE_CHANGEMENTS`). À trancher avec le juriste : prévenir aussi par courriel les comptes qui ne reviennent pas (aucun gabarit n'existe) et garder ou non l'historique des versions acceptées (seule la dernière est gardée).
- **Jours et heures affichés** : à l'heure de Montréal pour tout le monde, avec son nom dès qu'une heure est écrite
  (`docs/decisions.md`, « Dates d'un instant : jour et heure de Montréal »). Avec des membres d'autres pays, faut-il
  montrer à chaque personne sa propre heure, d'après un fuseau choisi dans son profil ? Les données sont gardées en
  UTC : rien ne serait à migrer.
- **Profils publics** : privés par défaut. Les moteurs de recherche ne doivent pas indexer les pages de communauté (`/communaute/sorties`, `/communaute/membres`) ; `app/robots.ts` le demande et `app/sitemap.ts` les exclut.

## Légal et conformité

- **Brouillons juridiques** (`docs/juridique/`, 13 décembre 2026) : politique de confidentialité, conditions d'utilisation, règles pour les mineurs et registre des traitements, en français et en anglais, écrits à partir du code. À faire relire par un juriste, avec leurs « Notes pour le juriste » : bases juridiques, représentant dans l'Union européenne, transferts hors Québec, clauses de responsabilité et de compétence, âge par pays, suffisance de la déclaration d'âge, règles propres aux mineurs. Tant qu'ils ne sont pas adoptés, les pages `/legal/confidentialite` et `/legal/conditions` gardent leur version courte.
- **Texte de l'avertissement du coaching** : « Je reste seul juge de mon effort » est à rendre épicène (« Je reste juge de mon effort ») ; le changement créera une nouvelle version et redemandera l'accord, à faire avec la relecture des textes.
- Responsable de la protection des renseignements personnels : à désigner, avec une adresse courriel publique (`PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL`).
- Adresse de contact publique (`CONTACT_EMAIL`).
- Lieu d'hébergement des données et transferts hors Québec.
- Mentions santé : relecture par un physiothérapeute.
- Positions GPS à l'import (C4), à faire confirmer par le juriste : le choix « utiliser ou non les positions » et les zones de confidentialité sont gardés dans le navigateur (`localStorage`), à la demande de la personne, sans passer par le bandeau de témoins, comme stockage strictement nécessaire à la fonction demandée ; le choix lui-même n'est pas envoyé. Si la personne enregistre la sortie après avoir choisi d'utiliser les positions, le navigateur n'envoie qu'un dessin du tracé : aucune latitude ni longitude ne quitte l'appareil. Défauts retenus : rien n'est coché d'avance, 200 m retirés au départ et à l'arrivée (`docs/conformite.md`).
- Application installable, à faire confirmer par le juriste : le service worker garde des fichiers techniques publics (page hors ligne, scripts, styles), sans donnée personnelle ni identifiant, et sans consentement préalable, comme stockage strictement nécessaire (Loi 25, RGPD, directive ePrivacy). Si un consentement est exigé, il ne sera enregistré qu'après accord ou une fois l'application installée (`docs/application-installable.md`).
- Compte des tentatives (14 décembre 2026), à faire confirmer par le juriste : empreinte SHA-256 de l'adresse IP, du courriel saisi ou de l'identifiant du compte, sans clé secrète, gardée une heure au plus et exclue des sauvegardes. Une empreinte avec clé secrète (HMAC) est possible si elle est attendue (`docs/decisions.md`, « Limitation des tentatives partagée »).

## Performance Lab

- **Accord et politique**, à faire relire par le juriste : le texte de l'accord « performance-lab »
  (`lib/domain/consentements.ts`), la fiche T29 du registre et les lignes ajoutées à la politique et à l'EFVP
  (`docs/juridique/`).
- **Mineurs** : un compte de 13 ou 14 ans peut noter des mesures physiologiques. Faut-il l'accord d'un parent, ou fermer cette
  page avant un âge à fixer ? Question pour le juriste.
- **Explications et bornes des mesures** (`lib/domain/mesures.ts`), à faire relire par un professionnel de la physiologie de
  l'effort.
- **Clé des données** (`RUNAX_CLE_DONNEES`) : qui la crée, et quelles deux personnes en gardent une copie hors du serveur.
  Perdue, elle emporte les mesures, les rapports et les seconds facteurs (`docs/sauvegardes.md`).

## Abonnement

- Contenu inclus dans le forfait de 35 $ CA HT par mois : à définir.
- Conditions de résiliation : à publier avant l'ouverture des paiements (le site l'indique déjà).
- Taxes : le calcul couvre le Québec (TPS 5 %, TVQ 9,975 % sur le prix HT). Les autres provinces ne sont pas calculées.
- Activation du paiement (Stripe, mode test d'abord) : non décidée.

## Médias

- Aucune vidéo RUNAX n'est publiée : les 9 fiches de la vidéothèque sont au statut « vidéo à produire ».
- `public/` ne contient aucune photo, ni de RUNAX, ni de membre, ni de tiers : seulement les icônes, la page hors ligne
  et le service worker.
- Logo BENEX ATHLETIC : à fournir (fichier vectoriel). En attendant, le nom est écrit dans la police des titres et les
  icônes portent ses initiales.
- Les droits des visuels à venir (auteur, licence, autorisation des personnes) doivent être vérifiés avant publication.

## Connecteurs de montres

- Garmin, COROS, Polar, Suunto : conditions d'accès et programmes développeurs à vérifier. Aucune clé n'a été demandée.
- Strava : faut-il s'y brancher ? Sa politique interdit de garder ses données plus de sept jours et d'en tirer la moindre statistique (articles et effets dans `docs/connecteurs.md`). Recommandation : non, et commencer par un autre service. Les restrictions d'affichage et d'usage IA sont décrites dans `docs/conformite.md`.
- Indicateurs de l'équipe (`docs/indicateurs.md`) : à valider par le juriste, l'intérêt légitime comme base, y compris pour les activités privées, dont seuls le jour et la distance sont lus.

## Technique

- Lighthouse a été mesuré en local sur le build de production (`docs/feuille-de-route.md`) ; la mesure est à refaire sur l'hébergement final. Un objectif de score reste à fixer.
- Les tests sur téléphone réel (GPS, écran, vibrations) n'ont pas été faits. Un GPS simulé ne vaut pas un test terrain.
- L'installation de l'application (Android, iPhone), son ouverture depuis l'écran d'accueil et la page hors ligne n'ont été vérifiées que dans un navigateur de test, en mode avion simulé : l'essai sur de vrais téléphones reste à faire (`docs/liste-controle-manuelle.md`, section 5).
- L'accessibilité est mesurée automatiquement seulement. Un test manuel au clavier et au lecteur d'écran reste à faire.
- Les données restent dans un fichier local par défaut. PostgreSQL fonctionne en local et en intégration continue (A2), mais aucune base hébergée n'existe : le fournisseur sera choisi après l'EFVP (D4). Supabase n'est pas utilisé (voir `docs/deploiement.md`).
