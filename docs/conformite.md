# Conformité

Ce document liste ce qui est en place et ce qui reste à faire. Il ne remplace pas un avis juridique.

## Renseignements personnels (Loi 25, Québec)

| Point                                                      | État                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Politique de confidentialité                               | Version courte publiée sur le site (responsable, données, témoins, qui voit quoi, export et suppression, conservation), traduite en anglais (servie seulement si l'anglais l'est, à relire). Version complète en brouillon, en français et en anglais, avec les conditions d'utilisation, les règles pour les mineurs et le registre des traitements (`docs/juridique/`, section « Brouillons juridiques » plus bas). À relire par un juriste                                                                                        |
| Responsable de la protection des renseignements personnels | À désigner : variables `PRIVACY_OFFICER_NAME` et `PRIVACY_OFFICER_EMAIL`. Tant qu'elles sont vides, la politique indique « à désigner »                                                                                                                                                                                                                                                                                                                                                                                              |
| Collecte des comptes                                       | Pseudo, courriel, mot de passe haché (scrypt), biographie facultative, pays ou région de résidence, âge minimal appliqué, langue des courriels, date de confirmation de l'adresse, nouvelle adresse demandée (le temps de la confirmer). La date de naissance sert à vérifier l'âge et n'est pas gardée. Aucune donnée de paiement                                                                                                                                                                                                   |
| Collecte du journal et de la communauté                    | Sorties saisies (privées par défaut), profil, bravos, commentaires, signalements, blocages ; clubs, challenges et événements (nom, description, dates, lieu et heure, rôles, inscriptions) ; dans un club : nouvelles, réponses aux sorties, invitations, retraits, notifications sans texte                                                                                                                                                                                                                                         |
| Plans enregistrés                                          | Paramètres et plan d'exemple gardés dans Mon espace, au plus 10 par compte. Chaque plan porte la mention « Exemple : à valider par un entraîneur avant usage ». Inclus dans l'export, supprimé avec le compte                                                                                                                                                                                                                                                                                                                        |
| Rôle coach, affectations et programmes                     | Rôle accordé par l'équipe ; affectation active seulement après l'accord de l'athlète ; programmes en texte libre. Inclus dans l'export (clé `coaching`), retirés avec le compte                                                                                                                                                                                                                                                                                                                                                      |
| Bilans, alertes et messages                                | Bilans de récupération (fatigue, sommeil, note du jour) et alertes de santé, gardés seulement avec l'accord « recuperation » ; synthèses de la semaine, alertes d'entraînement, rappels ; messages entre une athlète et son coach (section « Bilans, alertes et messages » plus bas)                                                                                                                                                                                                                                                 |
| Fichiers GPX, TCX, FIT                                     | Lus dans le navigateur, après un choix exprès : avec ou sans les positions (C4, plus bas). Seuls la date, les chiffres et le titre sont enregistrés, et seulement si la personne le demande ; ni position ni fichier ne sont envoyés. Avec les positions, un dessin du tracé sans coordonnées l'est (C4, plus bas). La fréquence cardiaque (moyenne et maximale) n'est gardée qu'avec l'accord « données de santé » (voir plus bas)                                                                                                  |
| Position GPS                                               | Aucune latitude ni longitude envoyée, enregistrée ou partagée. Le suivi en direct demande la position seulement après un accord explicite (`Permissions-Policy: geolocation=(self)`). Le dessin du tracé est fait dans le navigateur, sans les 200 premiers et derniers mètres ni les zones de confidentialité (C4)                                                                                                                                                                                                                  |
| Droit d'accès et de portabilité                            | Export JSON depuis Mon espace, sans mot de passe ni empreinte de session. Il contient le pays déclaré, l'âge minimal appliqué, l'historique des accords (avec le texte lu), la fréquence cardiaque gardée, les bilans, les messages avec un coach, les alertes et rappels, les clubs avec leurs nouvelles, réponses, invitations et notifications, les challenges et les événements                                                                                                                                                  |
| Droit de rectification                                     | Profil et sorties modifiables à tout moment ; adresse courriel changée depuis Sécurité, confirmée par un lien envoyé à la nouvelle adresse                                                                                                                                                                                                                                                                                                                                                                                           |
| Droit de suppression                                       | Suppression du compte depuis Mon espace : sessions, sorties (fréquence cardiaque comprise), commentaires, bravos, blocages, plans enregistrés, signalements de la personne, liens et courriels en attente, historique des accords, bilans, alertes, rappels, messages avec un coach, challenges et événements créés, nouvelles, invitations, réponses et notifications. Un club qui a d'autres membres passe au plus haut rôle, puis au plus ancien, et garde ses sorties ; sinon, ou si l'équipe l'a masqué, il part avec le compte |
| Procédure de traitement des demandes                       | Brouillon écrit (`docs/procedures/demandes-droits.md`) : délais, vérification de l'identité, réponse ; noms et validation à faire avant l'ouverture                                                                                                                                                                                                                                                                                                                                                                                  |
| Incidents de confidentialité (registre, avis)              | Brouillon écrit (`docs/procedures/incidents-confidentialite.md`) ; noms et validation à faire avant l'ouverture. La procédure de restauration demande d'évaluer toute perte de données comme un incident possible (`docs/sauvegardes.md`)                                                                                                                                                                                                                                                                                            |
| Conservation                                               | Durées centralisées dans `lib/domain/conservation.ts`, appliquées par la purge planifiée et reprises dans la politique (section « Durées de conservation (C3) » plus bas). Durées à confirmer par un juriste                                                                                                                                                                                                                                                                                                                         |
| Évaluation des facteurs relatifs à la vie privée (EFVP)    | **Brouillon** (`docs/juridique/efvp.fr.md`, `pia.en.md`, 23 décembre 2026) ; à compléter, faire relire et signer avant l'ouverture publique des comptes et de la communauté                                                                                                                                                                                                                                                                                                                                                          |
| Hébergement et transferts hors Québec                      | À préciser au déploiement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## Âge minimal, données de santé et accords (C1, 13 décembre 2026)

- **Âge minimal par pays** : à l'inscription, la personne choisit son pays ou sa région de résidence et entre sa date
  de naissance. Le serveur calcule l'âge et le compare au minimum du pays (13 à 16 ans, `lib/domain/age.ts`) ; la
  table par défaut est réglable par `RUNAX_AGE_MINIMUM_PAR_PAYS` et `RUNAX_AGE_MINIMUM_AUTRES`, et le serveur refuse
  de démarrer sur une valeur hors bornes. La date de naissance n'est jamais gardée : seuls le pays et l'âge minimal
  appliqué le sont. Le formulaire ne dit pas d'avance quel âge est demandé (filtre neutre) ; après un refus, la date
  n'est pas renvoyée dans le formulaire. Les comptes créés avant C1 gardent l'âge de 14 ans qu'ils avaient déclaré.
  Aucun consentement parental n'est prévu : les personnes sous le minimum ne peuvent pas créer de compte.
- **Données de santé** : deux sortes sont gardées, chacune avec son propre accord exprès (case cochée, texte affiché en
  entier, version enregistrée) : la fréquence cardiaque, et les bilans de récupération avec les alertes de santé (section
  « Bilans, alertes et messages » plus bas).
- **Fréquence cardiaque** : moyenne et maximale d'un fichier importé, gardées seulement avec l'accord « sante » donné dans
  Mon espace › Confidentialité. Sans accord, elle est lue dans le navigateur et jamais envoyée. Elle n'est visible que
  par la personne : ni les membres, ni les coachs, ni l'équipe, ni l'assistant ne la voient (testé sur chaque vue,
  `tests/partages/conformite.ts`). Retirer l'accord efface tout de suite les valeurs gardées. Une saisie à la main ne
  porte jamais de fréquence. La base refuse les valeurs hors de 25 à 250 bpm et un maximum inférieur à la moyenne.
- **Registre des accords** (`consentements`) : chaque accord particulier est une ligne datée, avec la version et la
  langue du texte lu (la langue de la page où l'accord a été donné ; migration 0018) ; le retrait date la ligne au lieu
  de l'effacer, pour garder la preuve. Un seul accord actif par type. Un nouveau texte exige un nouvel accord : l'ancien
  prend fin. L'historique figure dans Mon espace › Confidentialité et dans l'export ; il est supprimé avec le compte.
- **Nouvel accord à la politique** : la version acceptée (`POLITIQUE_VERSION`) et sa date sont gardées avec le compte.
  Quand la version change, un compte sur une version antérieure est renvoyé vers `/compte/politique` (ce qui change,
  lien vers le texte complet, case à cocher) avant d'utiliser Mon espace ou les fonctions des membres ; l'export, le
  retrait d'un accord, la suppression du compte et la déconnexion lui restent ouverts (`docs/decisions.md`).
- **Avertissement de responsabilité du coaching** : accepter un suivi exige de cocher « J'ai lu cet avertissement et je
  l'accepte » ; l'acceptation est inscrite au registre, avec la version et la langue du texte lu, dans la même
  transaction que le début du suivi. Le texte rappelle que le coaching est un accompagnement sportif, pas un suivi
  médical.
- **Analyse avant migration** : l'outil de migration refuse des données hors bornes (âge, pays, fréquence) et une
  fréquence cardiaque sans accord actif ou hors d'un fichier importé (règles `hors-bornes` et `sans-accord`). Un bilan
  de récupération ou une alerte de santé sans accord actif est retiré à la lecture du fichier (migration 0020).

## Modération motivée (C2, 13 décembre 2026)

Repères suivis, à relire par un juriste : règlement européen sur les services numériques (DSA), articles 16, 17 et 20.
RUNAX, petite entreprise, serait dispensée de l'article 20 (article 19) ; la contestation est offerte quand même.

- **Règles publiées** : six règles de la communauté (`REGLES_COMMUNAUTE`, `lib/domain/moderation.ts`), publiées dans
  les conditions d'utilisation, qui sont générées à partir de la même liste. La base n'accepte que ces six règles ; un
  test compare la liste de la base à celle du code.
- **Décision motivée** : masquer une sortie, un commentaire, un club, un challenge ou un événement (les trois derniers
  depuis la migration 0019), ou une nouvelle de club (migration 0023), exige la règle enfreinte et une explication de 10 à 1000 caractères écrite pour l'auteur. La décision est gardée à part (`decisions_moderation`, migration 0004) :
  contenu visé, règle, explication, date, état (en vigueur ou levée). Le nom de la personne de l'équipe n'y figure
  pas ; le journal d'audit garde qui a agi. Un même contenu n'a qu'une décision en vigueur ; un profil peut en porter
  plusieurs (voir « Profil signalé »).
- **Auteur informé** : un courriel d'avis, sans détail sur le contenu (modèle « moderation »), renvoie à
  Mon espace › Modération. L'exposé des motifs y donne le contenu visé, la règle appliquée, l'explication, la date,
  la mention « Décision prise par une personne de l'équipe RUNAX, sans outil automatisé » et la voie de contestation.
  L'auteur ne voit jamais qui a signalé. Tant que l'envoi réel n'est pas autorisé (D3-b), le courriel reste dans la
  file : la page de Mon espace suffit à informer.
- **Contestation** : une fois par décision, gratuite, pendant 183 jours (six mois au moins), tant que le contenu
  existe et que la décision est en vigueur. Une personne de l'équipe accepte (le contenu est rétabli et la décision
  levée) ou rejette, avec une réponse écrite que l'auteur lit dans Mon espace. Chaque étape est inscrite au journal.
- **Personne qui a signalé** : Mon espace › Modération liste ses signalements avec la suite donnée (en cours
  d'examen, contenu retiré ou mesure prise sur le profil, examiné sans retrait, rétabli ou levée après réexamen,
  contenu ou compte supprimé depuis) et la date de fermeture. Elle ne lit jamais l'explication adressée à l'auteur, la contestation ni la réponse.
- **Signalements fermés datés** : `ferme_le` est rempli à la fermeture. Masquer un contenu ferme tous les signalements
  ouverts sur ce contenu. Les signalements fermés avant la migration 0004 prennent leur date de création, faute de
  mieux.
- **Profil signalé (migration 0007, 14 décembre 2026)** : l'équipe peut remplacer le pseudo par un pseudo neutre
  (`membre-` et six caractères tirés au hasard) et retirer la présentation, avec la même règle, la même explication,
  le même avis et la même contestation. Le compte, la visibilité du profil, les sorties et les commentaires ne
  changent pas. Le pseudo retiré reste dans la décision tant qu'elle est en vigueur : personne ne peut le prendre,
  même la personne visée. La présentation retirée y reste jusqu'à la réponse à la contestation, ou 183 jours sans
  contestation. Acceptée, la contestation rend le pseudo et la présentation, sauf ceux que la personne a remplacés
  entre-temps et un pseudo pris depuis par un autre membre ; rejetée, elle efface la présentation retirée. Un profil
  peut porter plusieurs décisions en vigueur. Choix et raisons : `docs/decisions.md`, « Mesures sur un profil
  signalé ».
- **Export et suppression** : l'export de l'auteur contient ses décisions, avec le pseudo et la présentation retirés
  tant qu'ils sont gardés (sans la personne qui a signalé) ; celui
  de la personne qui a signalé contient ses signalements avec leur statut. La décision disparaît avec le compte de
  l'auteur ; elle reste lisible par l'auteur si la personne qui a signalé supprime son compte.
- **Hors champ** : la personne qui a signalé ne peut pas contester en ligne une décision de ne pas retirer un contenu
  (article 20 du DSA) ; les conditions l'invitent à écrire à RUNAX. Aucun outil automatisé ne détecte ni ne retire de
  contenu.

## Durées de conservation (C3, 13 décembre 2026)

Repères suivis, à relire par un juriste : RGPD, articles 5.1.e (limitation de la conservation) et 17 (effacement) ;
Loi 25, article 23 (destruction quand la finalité est accomplie).

- **Une seule source** : `CONSERVATION` (`lib/domain/conservation.ts`) donne, pour chaque catégorie de données, la durée
  écrite dans la politique, la durée en jours et la façon dont elle est appliquée. La purge planifiée
  (`lib/serveur/taches.ts`) et la politique de confidentialité (section « Conservation », générée) en dépendent ; le
  registre des traitements la reprendra. Un test vérifie la cohérence avec les durées techniques : session (30 jours),
  liens (60 minutes, 24 heures, 48 heures et 7 jours), sauvegardes (30 jours, les 7 plus récentes gardées), choix des témoins (6 mois).

  | Données                                                                                                                                     | Durée                                                                                                   | Application                           |
  | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------- |
  | Compte, profil, sorties, plans, messages avec un coach, clubs, challenges, événements, accords, décisions visant ses contenus ou son profil | tant que le compte existe ; un club qui a d'autres membres passe au plus haut rôle, puis au plus ancien | supprimés avec le compte              |
  | Fréquence cardiaque et bilans de récupération, gardés avec un accord                                                                        | jusqu'au retrait de l'accord ou à la suppression du compte                                              | effacés au retrait, ou avec le compte |
  | Synthèses de la semaine et rappels                                                                                                          | 90 jours                                                                                                | purge planifiée                       |
  | Notifications des clubs et des challenges ; réponses aux sorties d'un club                                                                  | 90 jours après leur création ; 90 jours après la sortie                                                 | purge planifiée                       |
  | Invitations à un club (empreinte du lien)                                                                                                   | jusqu'à leur échéance, 30 jours au plus                                                                 | purge planifiée                       |
  | Alertes de suivi et décisions du coach                                                                                                      | 1 an après leur détection ; une alerte de santé, au plus tard jusqu'au retrait de l'accord              | purge planifiée                       |
  | Sessions (empreinte)                                                                                                                        | 30 jours au plus                                                                                        | purge planifiée                       |
  | Liens envoyés par courriel (empreinte)                                                                                                      | 60 minutes, 48 heures, 24 heures ou 7 jours, puis retirés                                               | purge planifiée                       |
  | Nouvelle adresse courriel demandée, pas encore confirmée                                                                                    | 2 jours au plus                                                                                         | purge planifiée                       |
  | Adresse quittée (changement ou rétablissement)                                                                                              | jusqu'à l'envoi de son avis ; 7 jours de plus après un changement (lien « Ce n'était pas moi »)         | purge planifiée                       |
  | Trace des courriels traités, sans adresse ni texte                                                                                          | 30 jours                                                                                                | purge planifiée                       |
  | Signalements fermés                                                                                                                         | 1 an après leur fermeture                                                                               | purge planifiée                       |
  | Décisions de modération levées                                                                                                              | 1 an après leur levée                                                                                   | purge planifiée                       |
  | Présentation retirée d'un profil par une décision                                                                                           | jusqu'à la réponse à la contestation, ou 183 jours sans contestation                                    | purge planifiée                       |
  | Pseudo retiré d'un profil par une décision                                                                                                  | tant que la décision est en vigueur                                                                     | avec la décision                      |
  | Journal de l'équipe (décisions, fils et sorties ouverts, suppressions de compte)                                                            | 2 ans                                                                                                   | purge planifiée                       |
  | Texte des avis d'incident de confidentialité (le même pour tous)                                                                            | 60 jours après l'envoi ; une version préparée mais jamais envoyée, 7 jours                              | purge planifiée                       |
  | Événements de paiement reçus de Stripe (identifiant, type et date)                                                                          | 90 jours                                                                                                | purge planifiée                       |
  | Choix des témoins                                                                                                                           | 6 mois, puis redemandé                                                                                  | navigateur seulement                  |
  | Copies de sauvegarde chiffrées                                                                                                              | 30 jours ; les 7 plus récentes gardées                                                                  | rotation des sauvegardes              |

- **Purge planifiée** : à chaque tour des tâches du serveur (toutes les 60 s par défaut), dans une transaction. Un
  signalement ouvert n'est jamais purgé, quel que soit son âge. Une décision levée dont la contestation attend encore une
  réponse est gardée jusqu'à la réponse. Une décision en vigueur reste tant que le compte de son auteur existe ; la
  présentation retirée d'un profil en est effacée 183 jours après la décision si elle n'a pas été contestée.
- **Preuve de la suppression** : le journal de l'équipe garde 2 ans l'entrée « compte supprimé » (identifiant interne
  et date, sans pseudo ni courriel), plus longtemps que toute sauvegarde, pour prouver l'effacement et le réappliquer.
- **Suppression et sauvegardes** : les données d'un compte supprimé peuvent subsister dans les copies chiffrées jusqu'à
  leur rotation. Si une copie est restaurée, la suppression est réappliquée avant la remise en service
  (`npm run sauvegarde:suppressions`, étape 6 de `docs/sauvegardes.md`). Ses sources : une ligne écrite dans le
  journal du serveur à chaque suppression (`lib/serveur/journal-suppressions.ts`), et le journal de l'équipe de
  l'ancienne base quand elle est lisible. La politique le dit (« Après la suppression du compte »).
- **Hors du code** : les journaux du serveur, gardés par l'hébergeur, doivent couvrir au moins 35 jours ; les
  sauvegardes du fournisseur de la base (14 jours prévus) restent sous la durée annoncée.
- **À trancher** (`docs/a-confirmer.md`) : les durées elles-mêmes ; la purge des comptes inactifs (aucune aujourd'hui) ;
  la durée des affectations terminées et des programmes archivés du coaching (gardés tant que les comptes existent).

## Bilans, alertes et messages (23 décembre 2026)

Repères suivis, à relire par un juriste : RGPD, article 9 (données de santé, consentement explicite) ; Loi 25, article 12
(renseignement sensible, consentement exprès). Choix et raisons : `docs/decisions.md`, « Protection des données ».

- **Accord « recuperation »** : distinct de celui de la fréquence cardiaque, donné sur Mon espace ou dans Mon espace ›
  Confidentialité. Sans lui, aucun bilan n'est gardé et aucune alerte de santé n'est calculée. Son retrait efface aussitôt
  les bilans, les alertes de santé et les messages automatiques qui les citent.
- **Alertes** : des repères calculés sur les séances et les bilans, jamais un diagnostic ni un niveau de risque. Une alerte
  de santé vient d'un bilan, ou d'un mot comme « douleur » dans le ressenti ou les notes d'une sortie. Une alerte
  d'entraînement (charge, effort, repos) ne demande pas cet accord. Une alerte attend l'avis du coach seulement s'il y a
  un coach.
- **Ce que voit le coach** : de la récupération, la durée moyenne du sommeil sur 7 jours et les alertes de santé, avec
  l'accord ; jamais la fatigue, la qualité du sommeil ni une note. Sans accord, le sommeil est « non renseigné » : la page
  ne dit pas au coach que la personne a refusé. La liste complète de ce qu'il voit se lit avant d'accepter le suivi.
- **Messages** : un fil s'ouvre quand l'athlète accepte le suivi ; après sa fin, il se lit encore mais ne s'écrit plus. Un
  message écrit par une alerte que le coach a confirmée est marqué comme automatique.
- **Accès de l'équipe** : elle peut ouvrir un fil et y écrire, depuis Administration › Messages. Chaque ouverture et chaque
  envoi sont inscrits au journal, sans texte ; ses messages s'affichent au nom de l'équipe. C'est dit au-dessus de la liste
  des messages, au-dessus de chaque fil et dans le texte de l'accord.
- **Données d'avant l'accord** : la migration 0020 efface les bilans, les alertes de santé et les messages automatiques des
  personnes qui n'ont pas d'accord actif. Un fichier JSON suit la même règle à chaque lecture. D'après ce dépôt, aucune
  donnée réelle n'est concernée.

## Performance Lab (25 décembre 2026)

- **Accord « performance-lab »** : distinct des deux autres. Il couvre les mesures physiologiques et l'usage de la fréquence
  cardiaque des sorties dans le Lab. Sans lui, aucune mesure n'est gardée, et le Lab ne lit pas cette fréquence. Son retrait
  efface aussitôt les mesures, et les rapports qui en reprennent.
- **Chiffrement** : valeur, méthode, note et nom de qui a mesuré sont chiffrés avant d'atteindre la base ; les notes des
  comparaisons et les rapports aussi. Restent lisibles la grandeur, sa source, sa nature et ses dates.
- **Nature de chaque nombre** : mesurée, déclarée ou estimée, écrite à côté. Une estimation a une fourchette et une source.
- **Aucun diagnostic**, aucune note globale, aucun classement entre personnes. Le poids n'est jamais gardé.
- **Personne d'autre ne lit le Lab** à ce jour : ni un coach, ni l'équipe, ni un partenaire. Un accès du coach demandera une
  nouvelle version du texte de l'accord.
- **Export et suppression** : les mesures, la météo des sorties, les comparaisons et les rapports sont dans la copie des
  données, en clair pour la personne, et partent avec le compte.

## Positions GPS à l'import (C4, 13 décembre 2026)

Repères suivis, à relire par un juriste : RGPD, articles 5.1.c (minimisation) et 25 (protection des données dès la
conception et par défaut) ; Loi 25, article 9.1 (paramètres de confidentialité les plus protecteurs par défaut).

- **Le fichier ne part pas** : un fichier GPX, TCX ou FIT est lu dans le navigateur, plafonné à 10 Mo et 100 000 points,
  et le XML qui déclare une DTD ou une entité est refusé. Le fichier brut n'est pas gardé. Si la personne a choisi
  d'utiliser les positions et enregistre la sortie, le navigateur fait un dessin du tracé et n'envoie que ce dessin
  (complété le 22 décembre 2026) : ni latitude ni longitude. Le suivi en direct suit la même règle ; il demande la
  position après un accord explicite (`Permissions-Policy: geolocation=(self)`). Des parcours navigateur vérifient
  qu'aucune requête ne contient une coordonnée, le contenu du fichier ou les réglages.
- **Choix exprès avant l'import** : « Ne pas utiliser les positions » ou « Utiliser les positions ». Rien n'est coché d'avance et le fichier ne peut pas être choisi avant. Sans accord, aucune latitude ni
  longitude n'entre dans un calcul ou un affichage (`chiffresImport`, testé : mêmes chiffres où que la trace se trouve) ;
  la distance vient des totaux de la montre (FIT, TCX) ou est saisie par la personne. Avec accord : distance, allure par
  kilomètre, profil d'altitude et tracé, calculés sur l'appareil. Le choix se change à tout moment.
- **Zones de confidentialité** : le tracé affiché masque par défaut les 200 premiers et derniers mètres (réglable : rien,
  200 m, 500 m, 1 km), et tout point situé dans une zone (rayon de 200 m à 1,6 km, 10 zones au plus) créée autour du
  départ ou de l'arrivée d'un fichier. Le centre d'une zone est décalé au hasard d'au plus la moitié du rayon : le lieu
  choisi reste masqué avec une marge, et la forme du masque ne le désigne pas. Le tracé est dessiné sans fond de carte
  ni coordonnée. Le dessin gardé est un repère entier de 0 à 1000 sur 600. Les zones ne changent ni la distance ni la
  durée.
- **Gardé sur l'appareil** : choix et zones restent dans le navigateur (`localStorage`, clé `runax-confidentialite-gps`)
  et s'effacent depuis l'outil (« Effacer mes réglages GPS de ce navigateur »). Ils sont gardés à la demande de la
  personne, pour la fonction qu'elle utilise : nous les traitons comme strictement nécessaires, sans passer par le
  bandeau de témoins ; **à confirmer par le juriste** (`docs/a-confirmer.md`). Le choix lui-même n'est pas envoyé, ni
  aucun point de la trace. Aucune preuve du choix n'est gardée côté serveur : il ne reçoit aucune position.
- **Règle pour la suite** : toute fonction qui afficherait ou partagerait une trace (carte, communauté, application
  mobile) doit passer par `masquerTrace` (`lib/domain/confidentialite-gps.ts`) et appliquer les zones de la personne.
  Le dessin gardé en vient : 200 m au moins retirés à chaque bout, abords du départ et de l'arrivée compris, puis une
  projection sans latitude ni longitude (`lib/domain/trace-stockee.ts`). Une trace de 600 m ou moins ne donne aucun
  dessin. Le serveur vérifie la forme du dessin reçu et refuse toute autre. Envoyer une position demanderait un nouvel
  accord, une mise à jour de la politique et de l'EFVP.
- **Qui voit le dessin** : la personne, le coach d'un suivi actif et l'équipe autorisée ; une lecture par l'équipe est
  inscrite au journal des décisions. Il n'est jamais montré dans la communauté, et la personne peut l'effacer seul.
- **Limites, dites dans l'outil ou ici** : les zones ne protègent que ce que le site affiche ; un fichier partagé
  ailleurs garde toutes ses positions. La forme d'un dessin peut permettre à une personne qui connaît l'endroit de le
  reconnaître. Les zones sont propres à chaque navigateur et ne suivent pas la personne d'un appareil à
  l'autre. Une trace qui longe le bord d'une zone en laisse deviner la présence, pas le centre.

## Brouillons juridiques (13 décembre 2026)

Dans `docs/juridique/`, en français et en anglais (la version française prévaut) : politique de confidentialité,
conditions d'utilisation, règles pour les mineurs et registre des traitements (RGPD, article 30). Ils sont écrits à
partir de ce que fait le code et ne promettent rien qu'il ne fasse pas : ce qui manque est marqué « à compléter », « à
décider » ou « à construire », et chaque point de droit porte une « Note pour le juriste ».

- **Cohérence garantie par un test** (`tests/unit/juridique.test.ts`) : les durées de conservation (`lignesConservation`,
  qui a maintenant une version anglaise), l'âge minimal par pays, les règles de la communauté, les textes des accords
  et leur version, et le prix de l'abonnement sont repris mot pour mot ; chaque fichier cité doit exister. Un
  changement fait d'un seul côté fait échouer le test (9 erreurs introduites exprès, toutes détectées).
- **Termes interdits** : `npm run verif` analyse aussi les brouillons, avec les équivalents anglais des termes interdits
  (par exemple « founder »).
- **Ce que les brouillons révèlent** (repris dans `docs/a-confirmer.md`) : aucune suspension de compte par l'équipe ;
  aucune fonction d'administration pour supprimer le compte d'un enfant sous l'âge minimal (construite depuis : voir « Suppression d'un compte par l'équipe ») ; le signalement en ligne
  est réservé aux membres connectés (les autres passent par l'adresse de contact) ; aucune règle propre aux mineurs ne
  peut s'appliquer, faute de savoir qui est mineur (la date de naissance n'est pas gardée).
- **Publication** : après relecture, la version adoptée remplace les pages `/legal/…` ; la version de la politique
  change (`POLITIQUE_VERSION`).

## Sauvegardes

- Copies chiffrées en AES-256-GCM ; la clé reste hors du dépôt et hors du stockage des sauvegardes. Le manifeste en clair
  ne contient que des noms de tables, des nombres de lignes et des empreintes, aucune donnée personnelle.
- Une restauration ne doit pas faire revenir un compte supprimé depuis la date de la sauvegarde : la procédure les
  réapplique (`npm run sauvegarde:suppressions`, étape 6 de `docs/sauvegardes.md`, testée sur une vraie restauration).
- Lieu : copie chiffrée et base prévues à Montréal ; aucun stockage n'est créé à ce jour.

## Témoins (cookies)

- Témoin de session `runax-session` : nécessaire à la connexion. Il est httpOnly, SameSite lax, `secure` en production, et dure 30 jours. Il ne sert ni à la publicité ni à la mesure d'audience. Côté serveur, seule l'empreinte du jeton est conservée.
- Le bandeau permet de tout refuser (bouton « Tout refuser »), aussi simplement que tout accepter. Le choix est mémorisé dans le navigateur (`localStorage`) avec sa date et la version du bandeau : c'est la preuve du choix. Il est redemandé après six mois, ou dès que la version du bandeau change (nouvel outil, nouvelle finalité). Un ancien choix sans date est redemandé une fois (`lib/domain/temoins.ts`). Durée **à confirmer par le juriste**.
- À la première visite, le bandeau paraît avec la page et ses boutons répondent aussitôt, sans attendre le reste de
  l'application ; le choix est gardé sous la même forme. Au clavier et au lecteur d'écran, il vient avant la page. Sans
  JavaScript, il reste masqué : le choix ne pourrait pas être gardé, et aucun témoin facultatif n'est installé
  (`docs/decisions.md`, « Bandeau de témoins dès la lecture de la page »).
- Aucun outil de mesure d'audience ni de publicité n'est installé dans l'application. Tout outil futur ne se chargera qu'après accord de la personne.
- Application installable (A5) : le service worker garde dans le navigateur la page hors ligne, sa feuille de style et les fichiers techniques du site (scripts, styles, polices), identiques pour tous et sans identifiant. Aucune page, aucune donnée de compte. Nous les traitons comme strictement nécessaires, sans consentement préalable ; **à confirmer par le juriste** (`docs/a-confirmer.md`). Détails : `docs/application-installable.md`.

## Mots de passe et connexion

- Au moins 12 caractères. Le mot de passe est haché avec scrypt et un sel aléatoire ; il n'apparaît dans aucun export.
- Les tentatives de connexion sont limitées par adresse IP (60) et par courriel (10), sur une fenêtre glissante de 15 minutes ; une tentative refusée n'est pas comptée. Le compte des tentatives ne garde que l'empreinte SHA-256 de l'adresse, du courriel ou de l'identifiant du compte, avec l'heure, une heure au plus (purge planifiée chaque minute). Avec PostgreSQL, il est partagé par toutes les instances et n'entre dans aucune sauvegarde ; avec le fichier JSON, il reste en mémoire. Une empreinte d'adresse IP se retrouve par essais : elle reste un renseignement personnel, d'où la durée courte (`lib/serveur/limitation.ts` ; `docs/decisions.md`, « Limitation des tentatives partagée »).
- Pour un courriel déjà utilisé, le serveur ne révèle pas si un compte existe (`lib/serveur/comptes.ts`). Le pseudo, lui, est public et indique s'il est pris.
- **Mot de passe oublié** (`/compte/mot-de-passe-oublie`) : la réponse et le délai (au moins une seconde) sont les mêmes que l'adresse ait un compte ou non. Limites : 5 demandes par heure et par adresse, 20 par heure et par adresse IP, et 3 courriels par heure et par compte. Le lien est à usage unique, valable 60 minutes ; une nouvelle demande annule les liens précédents. Après la réinitialisation, toutes les sessions sont fermées et un courriel de notification part, sans le mot de passe.
- **Changement du mot de passe** (Mon espace › Sécurité) : le mot de passe actuel est exigé ; les autres appareils sont déconnectés et un courriel de notification part.
- **Confirmation de l'adresse** : un lien valable 48 heures part à l'inscription. Tant que l'adresse n'est pas confirmée, la personne ne peut ni partager une sortie ni commenter ; elle peut redemander un lien (3 par heure).
- **Changement de l'adresse** (Mon espace › Sécurité) : le mot de passe actuel est exigé, et la réponse est la même que l'adresse soit libre ou non. Un lien valable 24 heures part vers la nouvelle adresse ; le compte la prend seulement au clic sur ce lien (3 demandes par heure ; une demande non confirmée est retirée après 2 jours). L'ancienne adresse reçoit alors un avis avec un lien « Ce n'était pas moi », valable 7 jours, qui la rétablit avec un nouveau mot de passe et ferme toutes les sessions ; l'adresse remplacée reçoit un avis sans lien. Pendant ces 7 jours, l'ancienne adresse reste réservée au compte. Choix et raisons : `docs/decisions.md`, « Changement de l'adresse courriel ».
- **Droits de l'équipe** : l'administration exige une adresse de `RUNAX_ADMIN_EMAILS` confirmée par le lien reçu.
- **Jetons et journaux** : seule l'empreinte SHA-256 d'un jeton est gardée. Le jeton voyage dans le fragment du lien (`#jeton=…`), que le navigateur n'envoie ni au serveur ni dans les journaux d'accès. Aucun jeton, aucune adresse et aucun mot de passe n'apparaissent dans les journaux (testé : `tests/unit/comptes-autonomes.test.ts`).
- **Aucun envoi réel** : les courriels passent par une file traitée par une tâche planifiée. Aucun courriel réel ne part tant que l'envoi par Amazon SES (D3-b) et le sous-domaine d'envoi (D16-b) ne sont pas autorisés par écrit.
- Âge : vérifié à l'inscription à partir du pays et de la date de naissance, qui n'est pas gardée (voir « Âge minimal, données de santé et accords »). Table des âges à valider avec un juriste (`docs/a-confirmer.md`).

## Journal et communauté

- Une sortie est privée par défaut. Le partage vers les membres exige une case de consentement. Retirer une sortie du fil la retire de la vue des autres ; elle reste dans le journal de son auteur.
- Le profil est privé par défaut : la case « profil public » doit être cochée.
- Aucune position GPS n'est partagée. Le suivi en direct ne conserve aucune coordonnée.
- Signalement (cinq motifs) et blocage existent. Les décisions de modération, les contestations et les suppressions de compte sont inscrites dans un journal qui ne contient aucun texte saisi (`lib/serveur/audit.ts`). Les décisions motivées, la contestation et le suivi du signalement sont décrits plus bas (« Modération motivée »). **Restent à écrire par RUNAX** : délais de traitement, personnes autorisées. La durée de conservation du journal (2 ans) est fixée par C3, à confirmer.
- Équipe : seules les adresses listées dans `RUNAX_ADMIN_EMAILS`, une fois confirmées par le lien reçu, accèdent à l'administration (signalements, contestations, coachs, comptes, avis d'incident et journal des décisions).
- **Suppression d'un compte par l'équipe** (`lib/serveur/equipe.ts`, `/administration/comptes`) : pour le compte d'un enfant sous l'âge minimal ou d'une personne qui ne peut plus se connecter et dont l'identité a été vérifiée. Recherche exacte par pseudo ou adresse, sans afficher l'adresse ; pseudo retapé et case « consigné dans le registre des demandes » obligatoires ; mêmes données effacées et même trace que la suppression faite par la personne, au nom de l'équipe ; refus pour son propre compte et pour un compte de l'équipe. Le motif reste dans le registre, hors de la plateforme. Marche à suivre : `docs/procedures/demandes-droits.md`, section 9.
- **Avis aux personnes touchées par un incident de confidentialité** (`/administration/avis`, `lib/serveur/avis-incident.ts`, migration 0006) : Loi 25 (règlement sur les incidents de confidentialité) et RGPD (art. 34), à relire par un juriste. L'équipe écrit le texte une fois, en français et en anglais, dans les rubriques que la loi demande (circonstances, date ou période, renseignements touchés, conséquences possibles, mesures prises, ce que la personne peut faire) ; les coordonnées de la personne responsable de la protection des renseignements personnels s'ajoutent seules, à défaut l'adresse de contact. Elle choisit tous les comptes ou une liste exacte, relit le courriel tel qu'il partira, puis confirme : case « inscrit au registre, risque de préjudice sérieux » et mot `ENVOYER`. Un message par personne, dans la langue de ses courriels, sans lien à ouvrir ni liste d'adresses ; l'envoi est inscrit au journal de l'équipe, sans texte. Le texte, qui ne doit contenir aucun renseignement sur une personne, est gardé 60 jours après l'envoi et figure dans l'export des données des comptes avisés ; le registre des incidents, hors de la plateforme, en garde la copie. Marche à suivre : `docs/procedures/incidents-confidentialite.md`, section 3.4.
- **Révocation de toutes les sessions** (`npm run sessions:revoquer -- --toutes`, `scripts/sessions.ts`) : après une fuite possible des sessions, chaque personne doit se reconnecter (`docs/procedures/incidents-confidentialite.md`). Sans `--toutes`, la commande refuse d'agir.
- **Règle d'accès de l'équipe** : une sortie privée n'est visible de l'équipe que si elle fait l'objet d'un signalement ouvert (`sortieVisible`, `lib/domain/communaute.ts`). Une sortie signalée peut être masquée. Un fil entre une athlète et son coach s'ouvre depuis Administration › Messages, et chaque ouverture est inscrite au journal. Tout autre accès supposerait une décision écrite de RUNAX.
- **Clubs** (`lib/serveur/clubs.ts`, `docs/clubs.md`) : chaque club choisit qui le voit. Une personne qui n'en est pas membre ne lit jamais un pseudo, un lieu ni une heure, et le nombre de membres seulement à partir de 5. Il faut une adresse confirmée pour y entrer. La présence réelle à une sortie n'est pas relevée. Un courriel de club ne part que sur demande, sans nommer le club ni la sortie. Registre : fiche T20.
- **Challenges entre membres et événements** (`lib/serveur/social.ts`) : réservés aux membres connectés et hors indexation. Un blocage les cache entre les deux personnes ; un challenge de club n'existe que pour les membres du club. Un classement ne montre qu'un pseudo, une distance et un nombre de sorties, à partir des sorties partagées seulement. Choix : `docs/decisions.md`, « Protection des données ».
- **Challenges collectifs** (`lib/serveur/campagnes.ts`, migration 0021) : le total additionne les distances des personnes inscrites, sorties privées comprises, sans nom ni tracé ; aucune somme n'est publiée sous 5 participants (`SEUIL_PUBLIC`), aucune page ne montre qui participe, et l'équipe ne voit que des nombres, sauf le pseudo des personnes sorties à un tirage. Chaque personne voit, sortie par sortie, ce qui compte et pourquoi. Règlement daté et numéroté, lu dans sa langue à l'inscription. Aucun classement. Registre : fiche T23.
- **Partenaires et tirages** (`lib/serveur/partenaires.ts`, `lib/serveur/concours.ts`, migration 0024) : une marque lit des totaux à partir de 5 personnes (`SEUIL_PUBLIC`), jamais un nom ; un code lu est noté, et la marque n'en connaît que le nombre ; d'un tirage, le site garde une clé, un nombre et une empreinte de la liste, pas la liste. L'équipe lit le pseudo des personnes tirées. Une demande de partenariat se garde 12 mois après un accord exprès ; un essai de tirage, 30 jours. Aucun concours réel ne s'ouvre sans validations écrites (`docs/partenaires.md`). Fiches T25 à T27 du registre.
- **Données Strava** : le brief exige qu'elles restent exclues des usages IA couverts par la politique Strava, y compris les données dérivées. Le modèle de données réserve l'origine « strava » : ces sorties ne peuvent ni être partagées (`peutPartager`), ni compter dans un classement, ni être vues par un coach, ni servir à l'IA (`usageIaAutorise`). Aucune connexion à Strava n'est active.

## Santé et performance

- La section santé se présente comme de l'information générale. Elle ne remplace ni un diagnostic, ni un traitement, ni l'avis d'un professionnel (`lib/contenu/sante.ts`). Les éléments médicaux sont présentés comme de l'information ou de l'auto-déclaration, jamais comme un diagnostic.
- Les allures cibles ne sont présentées comme confirmées que si le coach RUNAX les a validées (exigence du brief).
- Les plans enregistrés sont des exemples de structure, générés à partir des réponses de la personne. Ils ne tiennent pas compte de son historique médical : la mention figure sur chaque plan.
- Relecture des contenus par un physiothérapeute à faire avant l'ouverture.

## Rôle coach et suivi (sans paiement)

- Le rôle coach est accordé par l'équipe RUNAX, par pseudo, dans `/administration/coachs`. Il n'est jamais accordé à l'inscription. Le retirer termine les affectations du coach et archive ses programmes publiés.
- L'équipe propose une affectation entre un coach et une athlète. Elle n'est active qu'après l'accord de l'athlète, dans `/mon-espace/coaching`, qui doit d'abord cocher l'avertissement de responsabilité (inscrit au registre des accords). L'athlète peut refuser, ou mettre fin au suivi à tout moment.
- Avant l'accord de l'athlète, le coach ne voit que son pseudo. Pendant le suivi, il voit ses sorties, même privées, sauf celles de Strava et sans fréquence cardiaque, ressenti ni notes ; ses plans enregistrés ; ses alertes d'entraînement ; et, avec l'accord « recuperation », la durée moyenne de son sommeil et ses alertes de santé. Il ne voit ni son adresse courriel ni son profil de coureur. L'athlète lit cette liste avant d'accepter (`lib/i18n/textes/coaching.ts`).
- Après un refus ou une fin de suivi, l'athlète disparaît de l'espace coach. Le fil des messages reste lisible par les deux personnes, sans nouveau message.
- Un programme reste un brouillon jusqu'à sa publication par le coach. L'athlète ne le voit que publié, pendant que l'affectation est active. Modifier un programme publié le change tout de suite pour l'athlète ; l'interface le signale.
- Le programme est du texte libre. Il ne contient pas d'allure cible confirmée et ne remplace pas un avis médical ; les pages de suivi rappellent l'information générale sur la santé.
- Journal d'audit : l'attribution et le retrait du rôle, la proposition et la fin d'une affectation sont inscrits, sans pseudo, courriel ni texte saisi.
- Export (clé `coaching`) : rôle, affectations, programmes rédigés et programmes reçus publiés ou archivés. Suppression du compte : retrait du rôle, des affectations et des programmes où la personne figure, comme coach ou comme athlète.
- **À valider avant ouverture** : critères d'attribution et contrôle des rôles coach ; texte de l'avertissement de responsabilité (version `2026-12-22`) et de l'accord « recuperation » (version `2026-12-24`) ; durée de conservation des affectations terminées et des programmes archivés (non définie) ; information des personnes concernées ; EFVP ; revue juridique.

## Accessibilité

- Analyse automatique axe des écrans ouverts par les parcours navigateur, sur ordinateur et téléphone émulé, en français
  et en anglais : critères WCAG 2.2 AA et, depuis le 22 décembre 2026, bonnes pratiques d'axe (aucun niveau de titre
  sauté, chaque zone de la page nommée une seule fois). La même fonction (`tests/e2e/controles.ts`) contrôle les pages
  publiques, les comptes, Mon espace, la communauté, le coaching, la modération et l'administration.
- Écrans étroits et texte agrandi dans le navigateur (WCAG 2.2, critère 1.4.10, que axe ne vérifie pas) : la même
  fonction refuse tout texte, champ ou bouton coupé, jusqu'à 320 px de large, soit un écran d'ordinateur agrandi à
  400 %.
- Lighthouse, joué en local sur vingt pages publiques le 24 décembre 2026 : accessibilité 100
  (`docs/mise-en-ligne.md`, point 5.6).
- Une cible tactile trop petite (lien dans un petit texte, 17 px de haut) a été relevée puis corrigée.
- Ces mesures sont **automatiques seulement**. Un test manuel au clavier et avec lecteur d'écran reste à faire, ainsi qu'un test sur téléphone réel pour les cibles tactiles.

## Marque et contenus

- Le nom public et le prix ne sont écrits qu'à un endroit chacun (`lib/ecosysteme/marque.ts`, `lib/domain/taxes.ts`) ; un test refuse toute copie (`tests/unit/nom-et-prix.test.ts`). `npm run verif` bloque les termes interdits par le brief, par exemple « fondateur » (`scripts/verif-marque.mjs`).
- Aucun membre ne peut prendre un pseudo qui contient le nom du site, l'actuel ou le précédent, ni celui du coach (`lib/domain/comptes.ts`). Le nom d'un club, d'un challenge ou d'un événement ne peut pas non plus contenir celui du site (`lib/domain/social.ts`).
- `public/` ne contient que des fichiers approuvés : les icônes de l'application, la page hors ligne et le service worker. La liste est fermée et vérifiée par `npm run verif` (`scripts/marque.mjs`). Aucune photo de RUNAX, de membre ou de tiers n'est ajoutée.
- Les crédits et licences sont listés sur `/legal/licences`.
- Les 9 fiches de la vidéothèque sont au statut « vidéo à produire » (`lib/contenu/videos.ts`) : aucune vidéo RUNAX n'est publiée.
- Les comptes de test utilisent le domaine réservé `@example.test` et sont identifiables comme tels.
