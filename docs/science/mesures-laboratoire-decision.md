# Mesures du laboratoire : ce qui se saisit, et pourquoi

**Décision du 28 décembre 2026.** Règle suivie : une donnée du corps ne se collecte pas sans usage. Pour chaque type : à quoi
sert-il aujourd'hui, est-ce une donnée de santé, donc que peut-on en faire à l'écran.

Avant cette décision, aucun moteur ni aucun écran ne lisait `lab_mesures`, et le service acceptait n'importe quel type, unité
ou valeur.

## Décision, type par type

| Mesure                                                              | Usage aujourd'hui                                                | Donnée de santé    | Saisie                        |
| ------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------ | ----------------------------- |
| Vitesses au premier et au second seuil, lues sur un rapport de test | Trois zones d'allure ([méthode C](zones-et-tests-de-terrain.md)) | Non, voir plus bas | **Oui**, les deux ensemble    |
| Vitesse critique et réserve D′                                      | Zone d'allure ([méthode B](zones-et-tests-de-terrain.md))        | Non                | Non : calculées depuis essais |
| Fréquence cardiaque aux seuils, ou d'un test de 30 minutes          | Aucun tant qu'un accord propre n'existe pas                      | **Oui**            | Non                           |
| Fréquence maximale mesurée                                          | Aucun : les pourcentages du maximum situent mal les seuils       | **Oui**            | Non                           |
| VMA                                                                 | Aucun : pas de découpage validé trouvé                           | Non                | Non                           |
| VO₂max                                                              | Aucun                                                            | **Oui**            | Non                           |
| Lactate                                                             | Aucun : seule la vitesse au seuil sert                           | **Oui**            | Non                           |
| Fréquence de repos, variabilité cardiaque                           | Aucun : bornes discordantes selon les sources                    | **Oui**            | Non                           |
| Masse, taille, composition du corps                                 | Aucun, et un risque de nuire (rapport au poids)                  | **Oui**            | Non                           |
| Puissance                                                           | Aucun                                                            | Non                | Non                           |
| Âge                                                                 | Jamais : une formule d'âge n'est pas une mesure                  | Non                | Non                           |
| Toute mesure déjà gardée, quel que soit son type                    | Aucun                                                            | Selon le type      | Non ; se voit et se supprime  |

## Pourquoi les vitesses de seuil ne sont pas traitées comme une donnée de santé

C'est une vitesse de course, de même nature qu'un temps sur 10 km. L'écran ne demande ni lactate, ni échanges gazeux, ni
fréquence cardiaque, ni la raison du test, ni le nom du laboratoire. Par prudence, ces vitesses ne sortent pas de l'espace de
la personne : aucun coach, club, moteur ou partage ne les lit.

**À confirmer** par une personne qualifiée en protection des renseignements : une vitesse déduite d'un prélèvement pourrait
être qualifiée autrement selon le pays. Tant que ce point n'est pas confirmé, ne rien ajouter à ce que l'écran demande.

## Règles appliquées par le serveur

- Les deux vitesses ensemble, en km/h, deux décimales au plus, de 5 à 24 km/h. Ce sont les bornes d'allure déjà employées par
  l'estimation de course (12:00 et 2:30 par km) : une règle de saisie, pas une norme physiologique.
- Le second seuil est plus rapide que le premier. Sinon, refus : la mesure ne donne pas trois zones.
- Date du test : du 1er janvier 1950 à aujourd'hui, à l'heure de Montréal. Une seule paire par date.
- Correction : les valeurs et la date ; l'écran montre qu'une mesure a été corrigée, et quand.
- Suppression : la ligne est effacée, pas masquée. L'ancien service gardait la valeur après une suppression.
- L'export du compte contient ces mesures ; la suppression du compte les efface.

## Fréquence cardiaque : ce qu'il faudrait avant

Un accord propre à cet usage, distinct de l'accord « santé » actuel, qui ne couvre que l'affichage des fichiers importés ; une
table séparée, effacée au retrait ; la relecture du texte par une personne qualifiée. Rien de cela n'existe : l'écran le dit.
