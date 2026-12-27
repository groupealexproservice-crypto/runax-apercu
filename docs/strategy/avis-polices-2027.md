# IP-FONTS-01 — Avis d'origine des polices

Date : 27 décembre 2026 (UTC). Base : `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Branche indépendante `codex/ip-fonts-notices-2027`. **Avis publiables préparés et accès HTTP testé ; validation navigateur et distribution finale à vérifier.** Aucun statut de licence du dépôt, aucune propriété exclusive, aucune conformité générale n'est déclaré.

## Provenance vérifiée

Les fichiers de police existants du candidat ne sont pas modifiés. Les cinq binaires correspondent octet pour octet aux fichiers de leur paquet Fontsource installé, aux versions exactes du verrou :

| Fichier sous app/fonts                  | Paquet source                      |
| --------------------------------------- | ---------------------------------- |
| barlow-condensed-latin-600-normal.woff  | @fontsource/barlow-condensed@5.3.1 |
| barlow-condensed-latin-700-normal.woff  | @fontsource/barlow-condensed@5.3.1 |
| barlow-condensed-latin-700-normal.woff2 | @fontsource/barlow-condensed@5.3.1 |
| barlow-condensed-latin-800-normal.woff2 | @fontsource/barlow-condensed@5.3.1 |
| inter-latin-wght-normal.woff2           | @fontsource-variable/inter@5.3.2   |

Preuve initiale : [IP-SBOM-01](https://github.com/groupealexproservice-crypto/runax-apercu/blob/7d6afd4b142a375983eda23cf60bff6ba7246b17/docs/strategy/sbom-artefacts-2027.md), comparaison relancée dans la suite unitaire. Le build charge les polices locales depuis app/layout.tsx ; les WOFF Barlow sont utilisés dans le générateur d'images partagées (lib/serveur/image-partage.tsx). Leur livraison finale dépend de l'artefact exact.

Deux fichiers publics sont copiés **sans modification d'un seul octet** depuis le LICENSE d'origine du paquet installé, incluant ses mentions de copyright et texte OFL 1.1 (langue originale anglaise, non traduit) :

| Avis accessible                        | Source exacte dans le paquet               | SHA-256                                                            |
| -------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| /licences/barlow-condensed-OFL-1.1.txt | @fontsource/barlow-condensed@5.3.1/LICENSE | `046ee27d8bddc6b6ee08eee53c96dbf3ec1f6df561644e018507dd8ffcb11d31` |
| /licences/inter-OFL-1.1.txt            | @fontsource-variable/inter@5.3.2/LICENSE   | `3b0a5fca3d17942cde889069889dedbbbd075e9b599968c82a95f4d944e9b345` |

Référence de redistribution : [SIL Open Font License, texte officiel](https://openfontlicense.org/open-font-license-official-text/), [guide OFL](https://openfontlicense.org/how-to-modify-ofl-fonts/). Ce projet ne revendique aucun droit sur les fonts d'origine. La source est locale, version/empreinte contrôlées pour les fichiers exacts ; aucune licence inventée, aucun téléchargement, aucun texte légal du projet remplacé.

## Modifications

Les sections « Polices » et « Fonts » de la page existante `/legal/licences` et sa version anglaise `/en/legal/licences` (si anglais publié) présentent les versions et les deux liens directs natifs vers les avis originaux. Pas de réécriture /en de l'adresse statique, pas d'ouverture forcée dans un nouvel onglet ; libellé explicite « fichier texte » et langue de destination en. Extension optionnelle des sections de contenu pour rendre ces liens dans une liste HTML ; les sections sans liens sont inchangées.

Le contrôle de marque a initialement refusé les deux nouveaux fichiers publics, parce que son allowlist était fermée ; il est maintenu et seuls les deux chemins exacts ont été ajoutés dans scripts/marque.mjs. Aucune exception générale pour des fichiers publics, aucune ouverture aux médias ni suppression des contrôles. Licence racine, politiques de confidentialité, consentements, données et commerce inchangés.

## Tests et limites

- Suite unitaire ciblée (avis/source exacte et SHA-256, cinq copies binaires et versions, liens des deux sections FR/EN, navigation) : 13 tests / 2 fichiers, réussis. Suite complète : 2 197 tests / 177 fichiers, réussis.
- Build local : 103/103 pages et TypeScript réussis ; format et contrôle de marque (après ajout strict des deux chemins) réussis ; lint ciblé et lint global réussis.
- Playwright requêtes HTTP : 4/4 sur les serveurs locaux construits (FR/EN × projets desktop/mobile). Statut de chaque page 200, href présents, huit lectures d'avis au total : chacune 200, text/plain, SHA-256 exact. Le premier lancement échouait sur une interface réseau indisponible (`uv_interface_addresses`) ; solution locale temporaire : hôte de lancement loopback explicite, configuration restaurée, aucune modification de la configuration Playwright publiée.
- Parcours navigateur axe et vérification des liens accessibles préparés sur les deux langues et les deux projets. Les quatre tentatives locales ont échoué **avant les assertions** : binaire Chromium Playwright absent. Aucun téléchargement ni dépense ; pas de résultat axe ni d'accessibilité dynamique revendiqué. La preuve navigateur reste à obtenir avec Chromium disponible, sans lever le NO-GO.
- Les checks locaux utilisent une copie isolée et exacte du candidat, dépendances déjà installées aux versions du verrou, Node24/Linux x64. Aucun déploiement ni utilisation de production. L'ajout d'allowlist est dans la portée du contrôle marque, pas dans la logique scientifique ou commerciale. La distribution finale doit encore vérifier les notices effectivement incluses dans chaque artefact et l'intégrité des flux de publication, ainsi que les droits de titularité et autres obligations. Aucun engagement d'intégration/fusion.

Statut technique **VALIDÉ LOCAL (HTTP et qualité)** ; **À VÉRIFIER** pour accessibilité navigateur et porte juridique/distribution. Aucun paiement, abonnement, activation, déploiement, aucune fusion et aucune modification de PR 45, candidat ou branches protégées.
