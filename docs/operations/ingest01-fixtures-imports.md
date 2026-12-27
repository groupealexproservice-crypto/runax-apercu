# INGEST-01 — Refus des fichiers FIT, GPX et TCX tronqués

- Responsable : Dot / Codex, branche isolée `codex/ingest01-fixtures-imports`, départ exact `937bbe30a32aa706906d29ee9a587b0e81dba5be`.
- Réservation dans le registre #46 : [tests](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112303396), [code après reproduction](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112334345), [parcours navigateur](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112353101).
- Données entièrement synthétiques ; aucun appareil, compte fournisseur réel, trace personnelle ni activation commerciale.

## Reproduction et correction

Sur le candidat de départ, le décodeur FIT bornait la fin au minimum de la taille du fichier et de celle déclarée ; il pouvait donc restituer une séance partielle ou lire les octets situés après la zone de données déclarée pour finir un message. Les définitions et champs développeur incomplets pouvaient également passer. Le parseur XML restituait des points, des totaux, des tours ou des activités à partir de documents auxquels manquaient les fermetures finales.

La suite de référence contient 18 cas : 5 témoins positifs et 13 refus. Après correction d'une incohérence dans la toute première fixture TCX (temps des points 60 s au lieu des 600 s déclarées dans le tour), le rouge de référence était **13 échecs / 5 succès**. Les attentes négatives n'ont pas été abaissées.

- FIT : vérification de la taille annoncée, des définitions et des champs ordinaires et développeur, avant lecture ; aucun octet de trailer ne complète une donnée tronquée. La même borne s'applique aux messages à en-tête ordinaire et compressé.
- XML : validation de la structure avant restitution par toutes les lectures GPX/TCX utilisant `lireXml`. Le refus des entités/DTD et la configuration existante restent inchangés.
- Témoins positifs : FIT sans GPS, conversion cm → m et ms → s ; GPX sans consentement aux positions, distance inconnue et non inventée ; TCX avec totaux explicites ; date locale Montréal pour un horodatage UTC du lendemain ; champs développeur valides ignorés comme auparavant.

## Preuves

- `tests/unit/ingest01-fichiers-tronques.test.ts` : 18/18 verts après correction.
- Tests ciblés du décodage, de la confidentialité GPS, du journal, de la fusion d'activités, de l'entraînement et des entrées : 101/101 (8 fichiers).
- Régression locale complète après extraction des fixtures communes : **2 206/2 206 (177 fichiers)**.
- `tests/e2e/ingest01-fichiers-tronques.spec.ts` : vrai parcours d'import avec compte fictif isolé, chaque format valide suivi d'un fichier coupé ; vérifie le refus visible, la disparition du résumé précédent et du bouton d'enregistrement, la reprise au fichier valide suivant et le journal toujours vide. Deux scénarios découverts (Chromium bureau et mobile). Exécution locale non attestée : binaire Chromium absent. Preuve de navigation et parité JSON/PostgreSQL à recueillir par les contrôles existants sur PR diagnostique distincte ; aucune refonte des automatisations.

## Limites et prochaine action

Ces contrôles ne sont pas une certification exhaustive FIT, GPX ou TCX : pas de validation CRC FIT (le corps complet sans trailer reste accepté comme auparavant), pas de révision de l'algorithme d'horodatage compressé, pas de validation XML contre XSD ni de nouvelle règle sur les valeurs numériques, fuseaux, doublons ou connecteurs. Les tests unitaires prouvent le refus de ces fixtures avant production d'un résumé ; ils ne suffisent pas à prouver le parcours navigateur ou le stockage. L'absence d'écriture est vérifiée par le parcours navigateur seulement après exécution réussie.

Destinataires : Dot, ChatGPT, Codex et fondateur. Garder le candidat, les PR existantes et les branches protégées intacts. Aucune fusion, production, dépense ou activation. Réexaminer les preuves exactes du diagnostic avant toute décision d'intégration.
