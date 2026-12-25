# Liste de contrôle manuelle : clavier, lecteur d'écran, téléphone réel

**À exécuter par une personne** avant toute ouverture au public. Les tests automatiques (axe-core, Playwright) ne suffisent
pas : ils ne voient ni l'ordre de lecture, ni les annonces d'un lecteur d'écran, ni le comportement d'un vrai téléphone.

## Règles

- Un point n'est coché que s'il a été observé sur l'appareil et le logiciel indiqués dans le relevé. Un simulateur ou un
  GPS simulé ne compte pas pour un test sur téléphone.
- Les comptes utilisés sont des comptes de test : courriel sur le domaine `.test`, pseudo préfixé par `test-`. Aucun compte
  réel, aucune donnée personnelle réelle.
- Une anomalie est notée avec la page, l'étape, l'appareil et ce qui était attendu. Aucune correction n'est faite pendant
  le test.

## Pages à parcourir

| Page                                         | Pourquoi                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `/`                                          | Accueil, état du site, rubriques                                                            |
| `/apprendre/cours/foulee-et-cadence`         | Fiche de cours : titres, ordre de lecture                                                   |
| `/outils/allure`                             | Formulaire avec calcul : messages d'erreur annoncés                                         |
| `/entrainement/plans`                        | Générateur en trois étapes : liste d'étapes, cases, boutons                                 |
| `/compte/connexion` et `/compte/inscription` | Formulaires d'accès, erreurs de saisie                                                      |
| `/mon-espace/plans` (après connexion)        | Liste et état vide                                                                          |
| `/mon-espace/plans/[id]`                     | Actions du plan, suppression sous un bloc replié                                            |
| `/mon-espace/plans/[id]/modifier`            | Modification : mêmes champs que le générateur                                               |
| `/mon-espace/plans/[id]/calendrier`          | Date saisie, liste des séances                                                              |
| `/mon-espace/performance`                    | Choix de la période, graphiques et leurs données en texte, tableau qui défile               |
| `/clubs`, la page d'un club et sa gestion    | Créer, régler, inviter, répondre à une sortie, partir : refus sous le champ, avis au retour |
| `/mon-espace/notifications`                  | Nombre de notifications non lues, réglages en cases, « Tout marquer comme lu »              |
| `/mon-espace/messages/[correspondant]`       | Fil avec le coach : ordre des messages, auteur, envoi                                       |
| `/contact`                                   | Formulaire et messages                                                                      |
| `/plan-du-site`                              | Liens et hiérarchie des titres                                                              |

## 1. Clavier (ordinateur, sans souris)

Pour chaque page, avec Tab, Maj+Tab, Entrée et Espace seulement :

- [ ] Le lien « Aller au contenu » apparaît au premier Tab et amène au contenu principal.
- [ ] L'ordre de tabulation suit l'ordre visuel, sans piège.
- [ ] Le focus est toujours visible (contour lisible sur le fond clair).
- [ ] Les boutons radio du générateur se changent avec les flèches, et l'option cochée est annoncée.
- [ ] Le bandeau de témoins vient juste après le lien « Aller au contenu », se ferme ou se refuse au clavier, et le
      focus revient sur la page.
- [ ] Le bloc « Supprimer ce plan » s'ouvre et se referme avec Entrée.
- [ ] Aucun contenu visible n'est inaccessible au clavier.
- [ ] Une erreur de formulaire amène le focus, ou une annonce, sur le message d'erreur.

## 2. Lecteur d'écran

Tester avec un lecteur au moins sur un ordinateur (NVDA avec Firefox sous Windows, ou VoiceOver avec Safari sous macOS).
Noter le lecteur et sa version.

- [ ] La liste des titres (touche H) forme un plan cohérent : un seul titre de niveau 1 par page, aucun niveau sauté.
- [ ] Chaque lien et chaque bouton a un nom compréhensible hors contexte (pas seulement « ici » ou « lire la suite »).
- [ ] Chaque champ a une étiquette, et le champ de date annonce son format.
- [ ] Les messages de statut (plan enregistré, erreur de saisie) sont annoncés sans que le focus bouge.
- [ ] Le fil d'Ariane est annoncé comme une navigation.
- [ ] Les images décoratives sont ignorées ; les autres ont un texte alternatif.

## 3. Téléphone réel

Tester sur un téléphone réel, pas sur un simulateur ni sur un GPS simulé. Au minimum :

- un iPhone avec Safari, et un téléphone Android avec Chrome ;
- en orientation portrait, puis paysage ;
- texte agrandi à 200 % (réglage du système) : aucune perte de contenu, aucun défilement horizontal de la page. Les
  tests automatiques couvrent les écrans étroits, jusqu'à 320 px de large, pas ce réglage.

Pour chaque appareil :

- [ ] Les boutons et cases ont une zone d'appui confortable, sans chevauchement.
- [ ] Le générateur se termine sans avoir à zoomer.
- [ ] Les formulaires ouvrent le bon clavier (courriel, nombre, date).
- [ ] Le champ de date du calendrier ouvre le sélecteur natif.
- [ ] Le retour arrière du navigateur ramène à l'état attendu.
- [ ] À la première visite, le bandeau de témoins paraît avec la page et répond aussitôt.
- [ ] Le bandeau de témoins ne couvre pas les boutons.

## 4. Mouvement et contraste

- [ ] Avec « réduire les animations » activé dans le système, aucun mouvement gênant.
- [ ] Le texte et les badges respectent un contraste suffisant (vérifier au moins les badges « Exemple » et « À valider »).

## 5. Application installable et hors ligne

À faire sur de vrais téléphones, sur le site publié en https (l'installation n'est pas proposée sur une adresse en
http, sauf localhost). Le mode avion simulé des tests automatiques ne remplace pas cet essai.

Android, Chrome :

- [ ] Le menu propose « Installer l'application » (ou « Ajouter à l'écran d'accueil ») ; l'icône du site apparaît, bien
      centrée, sans bord blanc ni symbole coupé (icône adaptable).
- [ ] Ouverte depuis l'écran d'accueil, l'application s'affiche en plein écran, sans barre d'adresse, sur fond sombre.
- [ ] Mode avion activé : ouvrir l'application, puis une page jamais visitée, puis Mon espace. La page « Vous êtes hors
      ligne » s'affiche, lisible, sans données personnelles. Le bouton « Réessayer » recharge la page une fois le réseau
      revenu.
- [ ] Après déconnexion, en mode avion : Mon espace n'affiche que la page hors ligne.
- [ ] Désinstallation : l'icône disparaît ; « Effacer les données du site » dans Chrome vide aussi les caches.

iPhone, Safari :

- [ ] Partager, puis « Sur l'écran d'accueil » : l'icône du site est nette, sans fond blanc.
- [ ] Ouverte depuis l'écran d'accueil : plein écran, fond sombre.
- [ ] Mode avion : la page hors ligne s'affiche pour une page non visitée et pour Mon espace.

Ordinateur, Chrome ou Edge :

- [ ] L'icône d'installation apparaît dans la barre d'adresse ; l'application s'ouvre dans sa propre fenêtre.

Mise à jour et interrupteur de secours (sur un site d'essai, jamais en production sans accord) :

- [ ] Après un nouveau déploiement, la version suivante du site s'affiche au plus tard au deuxième chargement.
- [ ] Avec `RUNAX_PWA_DESACTIVEE=true` et un redémarrage, le service worker disparaît à la visite suivante (outils de
      développement du navigateur, onglet Application).

## Relevé

Copier ce tableau dans le suivi d'équipe, une ligne par test.

| Date | Personne | Appareil et logiciel | Page | Résultat | Anomalie et étape |
| ---- | -------- | -------------------- | ---- | -------- | ----------------- |
|      |          |                      |      |          |                   |

## Ce qui reste non testé

- Aucun test sur téléphone réel n'a encore été consigné pour cette version.
- Le GPS sur téléphone n'a pas été vérifié sur le terrain : un GPS simulé ne valide pas ce point.
- L'installation de l'application et la page hors ligne n'ont été vérifiées que dans un navigateur de test, en mode avion simulé (section 5).
- Les tests automatiques (`npm run e2e`) ne remplacent pas cette liste.
