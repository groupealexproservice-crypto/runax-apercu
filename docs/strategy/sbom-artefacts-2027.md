# IP-SBOM-01 — nomenclature logicielle observée et avis d'origine

**27 décembre 2026 (UTC). Statut : À VÉRIFIER (inventaire d'installation réalisé, pas une validation de distribution).** Complément à [l'inventaire IP/licences 2027](inventaire-ip-licences-2027.md), parent documentaire `6a153730a0d652e448e11fcf7a7c9c7363211572`. Candidat de référence : `937bbe30a32aa706906d29ee9a587b0e81dba5be`, PR 45 inchangée. Aucun artefact de production, aucune fusion, aucune activation, aucune modification de runtime, d'automatisation ou de licence du dépôt.

## 1. Méthode et preuves

- Utilisation **en lecture seule** d'une installation npm existante sur Linux x64, Node `v24.24.0`, npm `11.21.3`, dans un checkout d'essai d'ingénierie au commit `12a927e9526cb81b70b19cffbe41e2ed53e7e2d5`. Le checkout lui-même n'est pas le candidat : comparaison des contenus exacts du package, du verrou et des cinq polices avec les blobs Git du candidat, puis contrôle des versions installées. Ne pas présenter ce résultat comme le build exact du candidat ou une preuve de ce qui sera envoyé à un navigateur. Aucun réemploi de données privées ; aucun fichier local modifié ; aucun npm ci ni téléchargement nécessaire.
- Blobs vérifiés : package.json `292c16979295752a025468f4709abb9a2e5cb3ab`, package-lock.json `c0da0b7e3366ef1242fd0002be53a5b70e6fad43`, lockfile v3. Le script local calcule en SHA-1 Git blob (en-tête blob + taille + octets), refuse une divergence avec ces références. Pour les polices, comparaison de chaque blob candidat et empreinte SHA-256 du binaire.
- Utilisation réelle de `npm sbom --sbom-format cyclonedx --logs-max=0 --loglevel=error` et `npm sbom --package-lock-only --sbom-format cyclonedx --logs-max=0 --loglevel=error`, code de sortie 0. Le manifeste public indépendant [sbom-npm-observe-2027.json](sbom-npm-observe-2027.json) **n'est pas** le rapport CycloneDX intégral : il écarte description, auteurs, contacts, références distantes, chemins machine, données de registre et autres métadonnées non nécessaires ; il compare les composants observés au lockfile, conserve les chemins relatifs, versions, classes, options, contraintes os/cpu/libc, licences déclarées et preuves de noms/hachages de fichiers d'avis.
- Le verrou npm n'atteste pas l'intégrité de tout fichier installé : présence d'intégrité déclarée, vérification des versions, et égalité binaire spécifique des polices. Aucun nouveau téléchargement pour contrôler cryptographiquement la provenance des tarballs, aucun scan de code complet ni de vulnérabilités.

## 2. Résultats mesurés, nomenclature npm

| Mesure | Verrou | Installation Linux x64 observée |
| --- | ---: | ---: |
| Entrées par chemin | 500 | 417 |
| Distincts nom/version (CycloneDX) | 491 | 408 |
| Enregistrements de dépendances CycloneDX | 492 | 409 |
| Non-dev (potentiellement runtime) | 89 | 50 |
| Dev | 406 | 362 |
| DevOptional | 5 | 5 |
| Entrées exigées absentes | — | 0 |
| Entrées optionnelles absentes | — | 83 |
| Différences version package installé vs verrou | — | 0 |
| Différences licence déclarée package installé vs verrou | — | 0 |

Les 417 chemins sont aussi exactement les 417 du verrou caché `node_modules/.package-lock.json`, mêmes versions, aucun chemin uniquement dans l'un des ensembles observés. CycloneDX déduplique les 9 occurrences supplémentaires : debug@3.2.7 (3 chemins/1 composant), eslint-visitor-keys@3.4.3 (2/1), picomatch@4.0.7 (3/1), semver@6.3.2 (5/1). Aucun autre écart. Le set des 491 couples nom/version du verrou est égal à celui du CycloneDX lock-only. Ce n'est pas une différence de couverture : la nomenclature relative conserve les chemins et leur classement.

**Attention plateformes.** Les 83 entrées absentes sont marquées optional ; le verrou comprend Darwin, Windows, BSD, Android, architectures Linux variées, wasm et autres contraintes. Trois optionnelles absentes n'ont pas de contrainte os/cpu/libc déclarée (@emnapi/runtime, @img/sharp-wasm32, tslib). Même sur Linux x64, l'installation observée comporte certaines variantes binaires gnu/musl. Ne déduire ni usage réel ni redistribution à partir de la seule présence, et ne pas déduire une absence sur d'autres cibles. Le Dockerfile du candidat est Node 22 bookworm-slim, tandis que l'observation locale est Node 24 ; il exécute npm ci complet. Les 50 non-dev observés ne sont pas un inventaire de production.

## 3. Avis et licences : preuve de présence, pas de conformité

Recherche récursive, par nom (LICENSE/LICENCE, NOTICE, COPYING, COPYRIGHT, OFL, THIRD-PARTY-NOTICE/LICENCE, PATENTS et variantes), dans chacun des 417 répertoires de paquet, sans descendre dans node_modules imbriqués (déjà comptés à leur propre chemin), symlinks ni .git. SHA-256 du contenu de chaque fichier détecté, sans reproduire les notices elles-mêmes. Le JSON garde [chemin relatif au paquet, empreinte SHA-256].

- **540 fichiers** détectés ; **397 paquets** installés avec au moins un fichier détecté, **20** sans nom d'avis détecté. La liste des 20 est dans le manifeste, notamment sharp-libvips Linux x64 et Linux musl x64, plusieurs binaires spécifiques et server-only. Un fichier de licence peut être incorporé autrement ou distribué par une dépendance amont ; un résultat vide ne prouve pas l'absence d'obligation ni la non-conformité.
- `next` compte 131 fichiers d'avis détectés, notamment dist/compiled/... : le seul champ de licence MIT de son package n'identifie pas les licences ou obligations de tous les composants compilés. Les notices de bibliothèques imbriquées ou binaires hors npm doivent aussi être reliées à la distribution réelle.
- Les 500 entrées du verrou ont une déclaration de licence ; aucune divergence de licence **déclarée** pour les 417 présentes (manifestes installés). Aucune conclusion d'autorisation de redistribution : textes à examiner et joindre selon les exigences applicables. Les avis sont à confirmer par correspondance du binaire, version de licence, éventuelles exceptions/relivraisons, notices et obligations de source.

### Polices effectivement embarquées dans le dépôt

Les cinq fichiers du candidat ont été comparés octet pour octet avec les copies installées. **5/5 identiques** ; la provenance binaire locale est confirmée dans le périmètre observé. Il ne s'agit pas d'une validation du téléchargement original ni des droits de reproduction des visuels.

| Fichier dans app/fonts | Version amont installée | SHA-256 candidat vérifié |
| --- | --- | --- |
| barlow-condensed-latin-600-normal.woff | @fontsource/barlow-condensed@5.3.1 | `02e9d2ca2e9af5d8dbdfd30c4a5aa59632205901e9045140b559a44d361d8a46` |
| barlow-condensed-latin-700-normal.woff | @fontsource/barlow-condensed@5.3.1 | `bd414ee6698edb13ec58b3084b68c1804eeb55acb6b65f628822320dcd1e5431` |
| barlow-condensed-latin-700-normal.woff2 | @fontsource/barlow-condensed@5.3.1 | `3787a5a419171630e6890cfa47c4da067474d005cd0ff8dc11ec090fdc3ee2b8` |
| barlow-condensed-latin-800-normal.woff2 | @fontsource/barlow-condensed@5.3.1 | `2515494e8cc2ca07c86ea78766cfa104b796aa6ed5d66821c01d51dbb0b52bce` |
| inter-latin-wght-normal.woff2 | @fontsource-variable/inter@5.3.2 | `7607354f1c7c3affaa83d5efbc70b35528d5f4a9d2976f5537c21a5ffc9caa90` |

Les deux fichiers LICENSE d'origine sont détectés dans les paquets Fontsource ; le texte local contient une mention SIL OPEN FONT LICENSE Version 1.1 et une mention copyright :
- @fontsource/barlow-condensed@5.3.1 : SHA-256 `046ee27d8bddc6b6ee08eee53c96dbf3ec1f6df561644e018507dd8ffcb11d31`.
- @fontsource-variable/inter@5.3.2 : SHA-256 `3b0a5fca3d17942cde889069889dedbbbd075e9b599968c82a95f4d944e9b345`.

Les textes de licence ne sont pas modifiés ni recopiés dans ce cycle. Leur présence dans node_modules n'est pas la preuve qu'ils accompagnent les fichiers police directement versionnés ou que la page crédits les accompagne. Prochain contrôle : licence/avis d'origine pertinents, noms réservés et effets des transformations, notices intégrées aux ressources effectivement distribuées, avis FR/EN, distinction police/contours de lettres de logo et droits de marque. Voir [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/) (référence du précédent inventaire). Ne pas modifier licence racine ni décider des droits de marque.

## 4. Limites et porte de distribution

- **OS / image : non vérifié**. Capturer, à la lecture d'une construction locale isolée et autorisée, digests d'images node:22-bookworm-slim et postgres:16, nomenclature apt/base, versions réelles PostgreSQL/client, avis associés. Ne pas lancer ou publier d'image et ne pas prétendre les identifier à partir du lockfile.
- **Navigateurs / binaires : non vérifié**. Playwright package présent ne prouve pas la présence ni la version/licence des binaires Chromium effectivement utilisés ou redistribués ; inventorier destinations et plateformes supportées.
- **Serveur / client : non vérifié**. Décrire SHA, version Node et OS, configuration de build, output tracing, fichiers client/minifiés, CSS/WOFF, PWA, bundles serveur et ressources générées, composants vendored, correspondance aux notices réelles. Vérifier séparément les artefacts qui seraient redistribués aux services ou utilisateurs.
- **Éléments non logiciels / droits : non validés**. Suivre registre privé de droits/cessions et licences, sources scientifiques, visuels, données et connecteurs décrit dans l'inventaire précédent. Ne pas publier les preuves privées et ne pas déclarer titularité/confidentialité acquise.
- **Porte d'acceptation future** : pour chaque artefact précisément identifié (SHA/digest), inventorier toutes les catégories, comparer aux licences/textes exacts et revues approuvées, résoudre inconnues et écarts, produire notices/version/date et attestations internes. Toute absence ou ambiguïté non résolue reste à vérifier, sans présumer droit ni incompatibilité. Le NO-GO production et PR 45 en brouillon restent inchangés.

## 5. Reproductibilité

Depuis une copie locale du dépôt contenant les deux blobs exacts, les cinq polices exactes et (mode observation) les dépendances déjà présentes :

```bash
node docs/strategy/reproduire-sbom-npm-2027.mjs > /tmp/sbom-npm-observe.json
node docs/strategy/reproduire-sbom-npm-2027.mjs --lock-only > /tmp/sbom-npm-lock.json
```

Le script est autonome, utilise uniquement Node, npm sbom et fichiers existants, pas de paquet additionnel, pas de réseau requis pour l'analyse, pas de modification du dépôt. Mode observation a été exécuté et validé avec les deux commandes npm sbom ; mode lock-only a été exécuté et vérifié : 500 entrées, 22 directes ; champs installation/avis locaux null (ne pas transformer en zéro ni en preuve de distribution), aucun npm sbom requis dans ce mode. La sortie de l'installation doit varier si plateforme, packages, ou notices diffèrent ; ne pas remplacer le manifeste historique sans date et preuve. Le script refuse les blobs différents pour éviter un rapport présenté comme relatif à 937bbe30.

**Résultat du cycle** : preuve de nomenclature installée et des cinq binaires de polices obtenue sans frais, avis détectés et hachés. Étape suivante proposée à Dot : compléter l'inventaire par artefacts OS/client/serveur/Chromium quand localement autorisés, vérifier et préparer les notices d'origine nécessaires sans mettre à jour les branches protégées. Aucune conclusion de conformité ni décision juridique.
