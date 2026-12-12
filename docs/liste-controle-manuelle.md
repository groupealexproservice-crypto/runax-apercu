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

| Page                                         | Pourquoi                                                    |
| -------------------------------------------- | ----------------------------------------------------------- |
| `/`                                          | Accueil, état du site, rubriques                            |
| `/apprendre/cours/foulee-et-cadence`         | Fiche de cours : titres, ordre de lecture                   |
| `/outils/allure`                             | Formulaire avec calcul : messages d'erreur annoncés         |
| `/entrainement/plans`                        | Générateur en trois étapes : liste d'étapes, cases, boutons |
| `/compte/connexion` et `/compte/inscription` | Formulaires d'accès, erreurs de saisie                      |
| `/mon-espace/plans` (après connexion)        | Liste et état vide                                          |
| `/mon-espace/plans/[id]`                     | Actions du plan, suppression sous un bloc replié            |
| `/mon-espace/plans/[id]/modifier`            | Modification : mêmes champs que le générateur               |
| `/mon-espace/plans/[id]/calendrier`          | Date saisie, liste des séances                              |
| `/contact`                                   | Formulaire et messages                                      |
| `/plan-du-site`                              | Liens et hiérarchie des titres                              |

## 1. Clavier (ordinateur, sans souris)

Pour chaque page, avec Tab, Maj+Tab, Entrée et Espace seulement :

- [ ] Le lien « Aller au contenu » apparaît au premier Tab et amène au contenu principal.
- [ ] L'ordre de tabulation suit l'ordre visuel, sans piège.
- [ ] Le focus est toujours visible (contour lisible sur le fond clair).
- [ ] Les boutons radio du générateur se changent avec les flèches, et l'option cochée est annoncée.
- [ ] Le bandeau de témoins se ferme ou se refuse au clavier, et le focus revient sur la page.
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
- texte agrandi à 200 % (réglage du système) : aucune perte de contenu, aucun défilement horizontal de la page.

Pour chaque appareil :

- [ ] Les boutons et cases ont une zone d'appui confortable, sans chevauchement.
- [ ] Le générateur se termine sans avoir à zoomer.
- [ ] Les formulaires ouvrent le bon clavier (courriel, nombre, date).
- [ ] Le champ de date du calendrier ouvre le sélecteur natif.
- [ ] Le retour arrière du navigateur ramène à l'état attendu.
- [ ] Le bandeau de témoins ne couvre pas les boutons.

## 4. Mouvement et contraste

- [ ] Avec « réduire les animations » activé dans le système, aucun mouvement gênant.
- [ ] Le texte et les badges respectent un contraste suffisant (vérifier au moins les badges « Exemple » et « À valider »).

## Relevé

Copier ce tableau dans le suivi d'équipe, une ligne par test.

| Date | Personne | Appareil et logiciel | Page | Résultat | Anomalie et étape |
| ---- | -------- | -------------------- | ---- | -------- | ----------------- |
|      |          |                      |      |          |                   |

## Ce qui reste non testé

- Aucun test sur téléphone réel n'a encore été consigné pour cette version.
- Le GPS sur téléphone n'a pas été vérifié sur le terrain : un GPS simulé ne valide pas ce point.
- Les tests automatiques (`npm run e2e`) ne remplacent pas cette liste.
