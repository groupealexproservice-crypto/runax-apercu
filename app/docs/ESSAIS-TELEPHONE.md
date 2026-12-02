# Essais sur de vrais téléphones

Rien de ce qui suit n'a encore été fait. Tant qu'un essai n'est pas coché ici avec sa date, son
téléphone et son rapport, la fonction correspondante est **non vérifiée**, même si les tests
automatiques passent. Un GPS simulé ne vaut pas un essai sur téléphone.

## Ce qu'il faut

- Un iPhone récent et un téléphone Android récent (idéalement aussi un modèle d'entrée de gamme).
- RUNAX en ligne en HTTPS (`DEPLOIEMENT.md`) ; pour les essais écran verrouillé de la version native,
  l'application construite depuis `app/mobile` (Xcode pour iOS, Android Studio pour Android).
- Un parcours de distance connue (piste de 400 m, ou boucle mesurée sur une carte).

## Le mode « Essai terrain »

Dans RUNAX : Vous › Connexions › « Faire un essai terrain » (`#/essai-terrain`).

1. Cocher « Mesurer mes prochaines sorties ». Le téléphone garde, pendant la sortie, l'instant et la
   précision de chaque position (**jamais les coordonnées**), les passages écran verrouillé ou en
   arrière-plan, la batterie si le navigateur la donne, et les annonces déclenchées.
2. Tester une vibration et la voix depuis cet écran (vérifie que le téléphone n'est pas en silencieux).
3. Faire la sortie. Le rapport apparaît à la fin, avec un verdict par essai :
   Réussi, À vérifier, Échec ou Non testé.
4. Répondre aux deux questions « Annonces vocales entendues ? » et « Vibrations senties ? ».
5. Télécharger le rapport (JSON) ou l'envoyer à l'équipe RUNAX (choix explicite, sans coordonnées).
   L'équipe les lit avec `GET /api/admin/essais-terrain`.

Seuils retenus par le rapport (à ajuster après les premiers essais) :

| Mesure | Réussi | À vérifier | Échec |
|---|---|---|---|
| Précision GPS médiane | ≤ 15 m | ≤ 30 m | > 30 m |
| Écart entre positions (90 % des cas) | ≤ 5 s | ≤ 15 s | > 15 s |
| Positions écran verrouillé (≥ 1 min caché) | ≥ 6 par minute | > 0 | aucune |
| Baisse de batterie | ≤ 10 %/h | ≤ 20 %/h | > 20 %/h |
| Voix, vibrations | confirmées | déclenchées, pas encore confirmées | non perçues |

## Protocole (à faire sur chaque téléphone, version web puis version native)

| # | Essai | Comment | Attendu | Résultat (date, téléphone, verdict) |
|---|---|---|---|---|
| 1 | Autorisations | Première sortie : accepter la position | Texte RUNAX affiché ; refus → message clair et choix « sans GPS » | |
| 2 | Distance | 3 km sur parcours mesuré, écran allumé | Écart ≤ 3 % ; tracé sur les rues | |
| 3 | Écran verrouillé | 10 min écran allumé puis 10 min verrouillé, en poche | Native : verdict « Réussi ». Web : la coupure est détectée et signalée dans le résumé | |
| 4 | Perte de signal | Tunnel ou grands immeubles | Coupure signalée, distance non inventée | |
| 5 | Réseau coupé | Mode avion à mi-parcours, puis retour | Sortie gardée sur le téléphone puis envoyée (« Synchronisée ») | |
| 6 | Fermeture forcée | Fermer RUNAX pendant la sortie, rouvrir | Choix « Reprendre » ou « Terminer » | |
| 7 | Voix | Séance guidée avec voix activée, écran allumé puis verrouillé | Annonces en français aux étapes et à chaque km ; noter si elles continuent écran verrouillé | |
| 8 | Vibrations | Séance guidée, vibrations activées | Vibration à chaque étape (Android). iPhone : le navigateur ne vibre pas ; la version native reste à essayer | |
| 9 | Mode silencieux | Voix et vibrations désactivées | Seul le texte change à l'écran | |
| 10 | Batterie | Sortie d'une heure | Noter le pourcentage au départ et à l'arrivée (iPhone : à la main) | |
| 11 | Suivi en direct | Partager le lien à un proche, position approximative | Le proche voit la distance et une position à ≈ 1 km ; « Arrêter » coupe l'accès | |
| 12 | Musculation | Séance avec séries et minuteur de repos | Minuteur audible ou vibrant à la fin du repos | |
| 13 | Apple Santé / Health Connect (native) | « Autoriser et importer » dans Connexions | Écran système d'autorisation ; séances des 30 derniers jours importées, sans doublon | |
| 14 | Photo | Photo prise pendant ou après la sortie | Envoyée sans métadonnées de position | |

## Ce qu'on sait déjà (sans téléphone)

- Version web sur iPhone : Safari peut suspendre la position écran verrouillé ; RUNAX le détecte
  et le signale, mais ne peut pas l'empêcher. La version native utilise un service de localisation
  en arrière-plan prévu pour ce cas.
- Les vibrations ne sont pas disponibles dans Safari sur iPhone.
- La voix dépend des voix françaises installées sur le téléphone ; le rapport en indique le nombre.
