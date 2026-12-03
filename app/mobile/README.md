# RUNAX sur iPhone et Android (Capacitor)

**État : préparé, non construit, non testé sur un téléphone, non publié.** Aucune version n'a été
soumise à l'App Store ni à Google Play. Cet environnement de travail n'a ni Xcode ni le SDK Android.
Version du paquet alignée sur l’app web : **0.8.0** (étiquette seulement ; projets `ios/` et `android/` absents).

## Pourquoi une coquille native

La version web (PWA) enregistre le GPS tant que RUNAX reste ouverte et l'écran allumé. Un
navigateur peut suspendre la position écran verrouillé, surtout sur iPhone : RUNAX le détecte et
signale l'interruption, mais ne peut pas l'empêcher. Le suivi écran verrouillé demande une
application native avec la permission de localisation en arrière-plan.

Choix retenu : **Capacitor** (même code web, coquille native) avec l'extension
`@capacitor-community/background-geolocation`. Le code de l'application l'utilise déjà
automatiquement quand elle est présente (`web/js/gps.mjs`) : service au premier plan sur Android,
mode « location » en arrière-plan sur iOS.

Versions fixées (au moins deux semaines d'ancienneté au 1er décembre 2026) : Capacitor 8.6.2,
background-geolocation 1.3.1, @capgo/capacitor-health 8.13.0 (publiée le 14 novembre 2026).

## Apple Santé et Health Connect (préparé, jamais essayé sur un téléphone)

`web/js/sante-native.mjs` lit, avec l'accord de l'athlète, les séances enregistrées dans Apple Santé
(iPhone) ou Health Connect (Android) par l'extension `@capgo/capacitor-health` : type, début, fin,
durée, distance. Rien n'est écrit dans Santé. Les séances sont envoyées à
`POST /api/activites/import-sante` (résumés seulement, privées, dédoublonnées) ; elles comptent
pour le plan mais ne sont pas transmises à l'assistant IA. L'API de l'extension a été lue dans sa
documentation et ses définitions TypeScript ; **aucun appel n'a été fait sur un vrai téléphone**.

À faire pour l'essayer : capacité HealthKit dans Xcode et la clé `NSHealthShareUsageDescription`
(`permissions-ios.plist.txt`) ; sur Android, les permissions et l'adresse de la politique de
confidentialité (`permissions-android.xml.txt`). Apple examine l'usage des données de santé :
la politique de confidentialité RUNAX doit le décrire avant toute soumission.

## Capteurs de fréquence cardiaque Bluetooth (préparé, jamais essayé sur un téléphone)

`web/js/capteurs-fc.mjs` lit le profil standard Bluetooth « Heart Rate » (service 0x180D) : par Web
Bluetooth dans Chrome Android/ordinateur, et par l'extension `@capacitor-community/bluetooth-le`
dans l'application native (seule voie possible sur iPhone : Safari n'a pas Web Bluetooth). Le
décodage (`shared/fc-ble.mjs`) est testé sur des trames synthétiques ; **aucune ceinture ni montre
réelle n'a été connectée**. À faire : clés de `permissions-ios.plist.txt` (NSBluetoothAlwaysUsageDescription)
et permissions Bluetooth de `permissions-android.xml.txt`, puis le protocole `gps/PROTOCOLE-ESSAI-TERRAIN.md`.

## Mode de chargement

`capacitor.config.json` charge l'application depuis le serveur HTTPS de RUNAX (`server.url`) : les
cookies de session, les photos protégées et les mises à jour fonctionnent comme sur le web.

Risque à connaître : Apple refuse parfois les applications qui ne sont qu'un site emballé (règle 4.2).
Le suivi GPS natif en arrière-plan est un argument ; l'intégration Apple Santé en serait un autre.
L'alternative (application embarquée dans le paquet, API distante avec jeton) est prévue côté
serveur (`Authorization: Bearer`, `RUNAX_ORIGINES_APP`) mais l'affichage des photos protégées
demanderait encore un ajustement.

## Étapes (sur un Mac pour iOS, n'importe quel ordinateur pour Android)

1. Mettre l'application en ligne en HTTPS (voir `../docs/DEPLOIEMENT.md`) et remplacer
   `REMPLACER-PAR-LE-DOMAINE-RUNAX` dans `capacitor.config.json`.
2. Choisir l'identifiant définitif de l'application (proposé : `ca.runax.app`, à valider : il ne
   pourra plus changer après publication).
3. `cd app/mobile && npm install && npm run preparer`
4. iOS : `npm run ios`, ouvrir `ios/App/App.xcworkspace` dans Xcode, ajouter les clés de
   `permissions-ios.plist.txt` dans `Info.plist`, activer « Background Modes › Location updates »,
   choisir l'équipe de développement, lancer sur un iPhone branché.
5. Android : `npm run android`, ouvrir le dossier `android/` dans Android Studio, ajouter les
   permissions de `permissions-android.xml.txt`, lancer sur un téléphone en mode développeur.
6. Icônes et écrans de démarrage : partir de `web/img/icone-512.png` (outil `@capacitor/assets`).

## Essais à faire sur de vrais téléphones (au moins un iPhone et un Android)

| Essai | Attendu |
|---|---|
| Première sortie : autoriser la position « lorsque l'app est active », puis « toujours » | Les deux demandes s'affichent avec les textes RUNAX |
| 3 km dehors, écran allumé | Distance à ±3 % d'un parcours mesuré ; tracé sur les rues |
| 3 km écran verrouillé, téléphone en poche | Aucune interruption signalée ; tracé continu (version native) |
| Même essai dans Safari ou Chrome (version web) | Interruption détectée et signalée dans le résumé |
| Passage sous un tunnel ou entre de hauts immeubles | Perte de signal signalée, distance non inventée |
| Mode avion à mi-parcours puis retour du réseau | Sortie gardée sur l'appareil puis envoyée |
| Refus de la permission | Message clair, possibilité de continuer sans GPS |
| Fermeture forcée de l'application pendant la sortie | À la réouverture : reprendre ou terminer |
| Annonces vocales activées | Annonces en français aux changements d'étape et à chaque km |
| Photo prise avec l'appareil photo | Envoyée sans métadonnées de position |

Protocole détaillé, avec le mode « Essai terrain » qui mesure ces points et produit un rapport :
`../docs/ESSAIS-TELEPHONE.md`.

## Publication

| Étape | Qui | Coût indicatif |
|---|---|---|
| Compte Apple Developer Program | Propriétaire de RUNAX | 99 USD par an |
| Compte Google Play Console | Propriétaire de RUNAX | 25 USD une fois |
| Politique de confidentialité en ligne (position, photos, santé) | RUNAX | — |
| Fiches App Store et Google Play : textes, captures réelles, classification | RUNAX | — |
| Justification de la localisation en arrière-plan (formulaire Google, revue Apple) | RUNAX | — |
| TestFlight (iOS) et test interne (Google Play) avant publication | RUNAX | — |

RUNAX ne sera publiée qu'après validation par Apple et Google.
