# BENEX ATHLETIC — Inventaire IP et licences 2027

**STRAT-IP-LIC-2027 | 27 décembre 2026 (UTC) | À VÉRIFIER juridiquement.** Instantané documentaire du candidat `937bbe30a32aa706906d29ee9a587b0e81dba5be` (PR 45, inchangée). Public : uniquement des faits du dépôt et des références publiques. Cette analyse n'est ni une opinion juridique, ni une certification, ni une attestation de titularité, ni une autorisation de déploiement. Pas de conclusion selon laquelle le logiciel ou les huit moteurs seraient entièrement propriétaires. Ne pas adopter une licence pour BENEX, publier de contrats, activer des services, contacter des fournisseurs ni engager des frais sans autorisation.

## 1. Méthode et résultats reproductibles

- Arbre Git récursif du SHA exact : [réponse GitHub](https://api.github.com/repos/groupealexproservice-crypto/runax-apercu/git/trees/937bbe30a32aa706906d29ee9a587b0e81dba5be?recursive=1), `truncated=false`, 1 223 entrées dont 1 033 blobs. Inventaire des noms et du sous-ensemble de textes décrits ci-dessous ; pas un audit exhaustif du contenu de chaque fichier et de tout l'historique.
- [package.json](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/package.json) blob `292c16979295752a025468f4709abb9a2e5cb3ab`, [package-lock.json](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/package-lock.json) blob `c0da0b7e3366ef1242fd0002be53a5b70e6fad43`. JSON parsés en lecture seule ; lockfile v3, déclarations racine directes identiques (8 dépendances, 14 de développement), versions exactes présentes et identiques aux versions déclarées. 500 entrées hors racine dont 22 directes et 478 transitives, 491 couples nom/version distincts, 500 champs de version, de licence et d'intégrité présents. **0 licence absente dans les entrées npm**, mais aucun contenu des archives installées ni licence de chaque fichier n'a été vérifié. Le champ `license` du package racine est absent (ainsi que celui de la racine du verrou) ; `private: true` n'est pas une licence ni une preuve de titularité.
- Dépôt accessible publiquement (métadonnées GitHub vérifiées). Pas de fichier dont le chemin contient licence/license, NOTICE, COPYING, Copyright, attribution, credits ou OFL dans l'arbre ; les contrôles directs des noms usuels à la racine renvoient 404 au SHA. Présence distincte d'une **page de crédits** FR/EN dans [lib/contenu/runax.ts](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/lib/contenu/runax.ts) et [lib/contenu/legal-en.ts](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/lib/contenu/legal-en.ts), route /legal/licences : polices, logo/icône provisoires, déclaration d'absence de photos/vidéos tierces ; pas de nomenclature npm ni de notices complètes dans ces sections. La déclaration locale de propriété des contenus est à étayer, pas une preuve.
- L'absence d'une licence racine ne rend pas le dépôt open source sans restriction, ni ne prouve que BENEX détient les droits sur chaque élément. Voir [GitHub — licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository), [OPIC — transfert de propriété](https://ised-isde.canada.ca/site/canadian-intellectual-property-office/en/copyright/transfer-ownership). Des copies/forks publics peuvent exister : ne pas promettre leur confidentialité ni supprimer des branches. Revue privée de l'historique des contributions et des droits avant décision de licence/visibilité.
- Aucun téléchargement de paquets, aucune installation, aucun service commercial, aucune analyse de données personnelles, aucun test applicatif : inventaire statique. Les champs npm sont des déclarations, non des vérifications des textes réels. Les bibliothèques vendored, transitives de binaires, OS, navigateurs, ressources intégrées et sorties de build exigent un second inventaire.

## 2. Dépendances npm : périmètre exact

Source sémantique : [npm package-lock.json](https://docs.npmjs.com/cli/configuring-npm/package-lock-json/). Non-dev = `dev!==true` et `devOptional!==true` ; inclut les entrées potentiellement utilisées à l'exécution, pas une preuve de présence dans un paquet final. Dev = `dev:true`. DevOptional = `devOptional:true` (croisement développement et optional non-dev), catégorie séparée. Optional est un attribut transversal : 100 entrées (50 non-dev, 50 dev). 89 non-dev = 8 directes + 81 transitives ; 406 dev = 13 directes + 393 transitives ; 5 devOptional = 1 directe + 4 transitives. Les déclarations directes dev sont 14 ; un paquet direct peut être devOptional, notamment s'il est transitif facultatif à l'exécution. Ne jamais déduire absence du produit de dev=true : polices copiées dans app/fonts, Docker construit avec npm ci et sans étape de purge.

### Dépendances directes

| Paquet | Version résolue | Classe verrou | Licence déclarée |
| --- | --- | --- | --- |
| @axe-core/playwright | 4.14.1 | dev | MPL-2.0 |
| @fontsource-variable/inter | 5.3.2 | dev | OFL-1.1 |
| @fontsource/barlow-condensed | 5.3.1 | dev | OFL-1.1 |
| @playwright/test | 1.63.0 | devOptional | Apache-2.0 |
| @types/node | 22.20.8 | dev | MIT |
| @types/pg | 8.23.1 | dev | MIT |
| @types/react | 19.3.3 | dev | MIT |
| @types/react-dom | 19.3.0 | dev | MIT |
| eslint | 9.39.5 | dev | MIT |
| eslint-config-next | 16.5.1 | dev | MIT |
| fast-xml-parser | 5.12.1 | non-dev | MIT |
| marked | 18.4.1 | non-dev | MIT |
| next | 16.5.1 | non-dev | MIT |
| nodemailer | 10.6.6 | non-dev | MIT-0 |
| pg | 8.23.1 | non-dev | MIT |
| prettier | 3.10.2 | dev | MIT |
| react | 19.3.1 | non-dev | MIT |
| react-dom | 19.3.1 | non-dev | MIT |
| server-only | 0.0.1 | non-dev | MIT |
| smtp-server | 3.21.11 | dev | MIT-0 |
| typescript | 6.0.3 | dev | Apache-2.0 |
| vitest | 5.1.2 | dev | MIT |

### Licence déclarée par entrée verrouillée

| Déclaration exacte | Non-dev | Dev | DevOptional | Total |
| --- | ---: | ---: | ---: | ---: |
| 0BSD | 1 | 0 | 0 | 1 |
| Apache-2.0 | 15 | 19 | 4 | 38 |
| Apache-2.0 AND LGPL-3.0-or-later | 3 | 0 | 0 | 3 |
| Apache-2.0 AND LGPL-3.0-or-later AND MIT | 1 | 0 | 0 | 1 |
| BSD-2-Clause | 0 | 7 | 0 | 7 |
| BSD-3-Clause | 1 | 1 | 0 | 2 |
| BlueOak-1.0.0 | 0 | 2 | 0 | 2 |
| CC-BY-4.0 | 1 | 0 | 0 | 1 |
| CC0-1.0 | 0 | 1 | 0 | 1 |
| ISC | 3 | 16 | 1 | 20 |
| LGPL-3.0-or-later | 10 | 0 | 0 | 10 |
| MIT | 53 | 342 | 0 | 395 |
| MIT-0 | 1 | 1 | 0 | 2 |
| MPL-2.0 | 0 | 14 | 0 | 14 |
| OFL-1.1 | 0 | 2 | 0 | 2 |
| Python-2.0 | 0 | 1 | 0 | 1 |
| **TOTAL** | **89** | **406** | **5** | **500** |

Les 14 déclarations dev directes de package.json se répartissent donc en 13 entrées dev et une devOptional. La racine est exclue des 500 entrées. Expression AND conservée telle quelle, pas de choix arbitraire entre licences (réf. [SPDX License List](https://spdx.org/licenses/)).

### Points de vigilance à vérifier sur artefacts exacts

| Priorité de diligence | Observation | Preuve ou contrôle demandé avant distribution |
| --- | --- | --- |
| P1 | 10 entrées LGPL-3.0-or-later `@img/sharp-libvips-*` 1.3.5 et 4 expressions composites (sharp-wasm32, trois variantes Windows) 0.35.6 ; optional non-dev ; sharp 0.35.6 Apache-2.0 est lui-même optionnel transitif. | Inventorier plateformes réellement construites, contenu et modes de liaison, modifications, notices et disponibilité du code source correspondant ; vérifier conditions de remplacement/recombinaison applicables. [SPDX — texte LGPL-3.0-or-later](https://spdx.org/licenses/LGPL-3.0-or-later.html). N'en déduire ni incompatibilité ni permission. |
| P1 | OFL-1.1 des deux Fontsource ; 5 fichiers police livrés directement, image/icône utilisant leurs contours. | Vérifier les fichiers d'origine et notices, noms réservés, modifications/subsetting, métadonnées et paquet réellement envoyé au navigateur. [OFL — texte officiel](https://openfontlicense.org/open-font-license-official-text/) et [guide de redistribution](https://openfontlicense.org/how-to-modify-ofl-fonts/). |
| P1 | `caniuse-lite` 1.0.30001833 CC-BY-4.0 non-dev. | Contrôler données réellement distribuées, attribution, lien et indication de modifications selon texte officiel [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode). |
| P1 | 14 MPL-2.0 dev, notamment axe-core et lightningcss + variantes binaires. | Vérifier si des fichiers MPL sont distribués (y compris code minifié) et obligations de notices/source pour ces fichiers. [Mozilla FAQ MPL](https://www.mozilla.org/en-US/MPL/2.0/FAQ/). |
| P2 | MIT/Apache/ISC/BSD/MIT-0/0BSD/BlueOak/Python-2.0/CC0. | Recueillir texte exact, copyright et NOTICE éventuels de chaque tarball, composants incorporés et exceptions. [Apache 2.0](https://apache.org/licenses/LICENSE-2.0.html) et [SPDX](https://spdx.org/licenses/). Pas d'exemption globale parce qu'une licence paraît permissive. |
| P1 | Images de préproduction : [infra/preproduction/Dockerfile](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/infra/preproduction/Dockerfile) utilise node:22-bookworm-slim + apt (ca-certificates, curl, gnupg, client PostgreSQL 16) ; [infra/preproduction/compose.yml](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/infra/preproduction/compose.yml) utilise postgres:16. Le build fait npm ci complet et npm run build dans la même image. | Capturer digest de chaque image, versions apt/transitives et licences, binaries (Playwright Chromium), build server, bundles client, SVG/WOFF/PWA, inventaire des ressources réellement redistribuées. Le verrou npm ne couvre pas ces tiers. |

## 3. Actifs hors npm et contenus

| ID | Faits trouvés au SHA | État de provenance / action |
| --- | --- | --- |
| IP-SW-01 | Code, architecture, migrations, huit moteurs dans lib/intelligence et Lab, tests et documents scientifiques du dépôt. | Titularité à prouver par historique et pièces privées, auteurs/contributeurs humains/externes, contrats/cessions/licences, droits sur apports assistés par IA et vérification d'absence de réemploi illicite. Distinguer code original des formules et articles de recherche. |
| IP-FONT-01 | app/fonts/barlow-condensed-latin-600-normal.woff, -700-normal.woff, -700-normal.woff2, -800-normal.woff2 ; app/fonts/inter-latin-wght-normal.woff2. [app/layout.tsx](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/app/layout.tsx) sert trois WOFF2 via next/font/local ; [lib/serveur/image-partage.tsx](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/lib/serveur/image-partage.tsx) charge les WOFF Barlow ; next.config.ts prévoit tracing des WOFF. | OFL déclarée, pas de texte OFL identifié dans l'arbre, métadonnées binaires et correspondance amont non inspectées. Capturer empreinte, fichier source/version exacte et notices, confirmer modifications/nom réservé ; conserver l'accès aux notices appropriées dans la distribution. |
| IP-VIS-01 | app/icon.svg, app/apple-icon.png, public/icones/icone-192.png, icone-512.png, icone-maskable-512.png ; [scripts/generer-icones.mjs](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/scripts/generer-icones.mjs) génère SVG/PNG, [scripts/marque.mjs](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/scripts/marque.mjs) documente contours des lettres B/A de Barlow Condensed. docs/archives/runax-logo-officiel.svg est un visuel d'archive. | Géométrie et fichiers existent ; pas de preuve d'enregistrement de marque ni de cession ni d'usage autorisé du logo d'archive. Réconcilier l'avis FR/EN d'icône provisoire avec preuves d'origine et identité retenue. Vérifier statut des contours et droits de marque, pas de certification. |
| IP-VIS-02 | Composants ImageDuChallenge, TraceSvg, ImageRecap, rendu image-partage ; aucun autre fichier image/vidéo identifié parmi extensions png/svg/jpeg/webp/avif/gif/mp4/webm etc. du snapshot. | Inventorier illustrations en code et SVG inline, contenus distants éventuels et visuels générés ; l'arbre des extensions ne prouve pas l'absence de tierces parties. Aucun média externe inspecté ni copié. |
| IP-EDU-01 | [lib/contenu/apprendre.ts](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/lib/contenu/apprendre.ts) décrit six fiches écrites ; [lib/contenu/videos.ts](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/lib/contenu/videos.ts) catalogue des vidéos à produire, pas de vidéos publiées ; contenus FR/EN dans lib/contenu. | Identifier auteurs, droits de traduction/adaptation, licences ou citations par document, validation scientifique et droits à l'image/voix/musique avant production. Ne pas présenter placeholders comme ressources produites. |
| IP-SCI-01 | [docs/science/validation-scientifique-moteurs.md](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/docs/science/validation-scientifique-moteurs.md) décrit résultats à partir de séances fictives et limites de données ; [docs/sports-science-methodology.md](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/docs/sports-science-methodology.md). | Catalogue privé sources scientifiques DOI/PMID/version, droits des figures et extraits, implémentation indépendante et preuve de tests. Validation empirique séparée des droits de réutilisation et de la propriété du code. Aucun article intégral ni jeu de données d'athlètes utilisé dans cette mission. |
| IP-DATA-01 | tests/fixtures/exemple.gpx est seul fichier GPX/FIT/TCX repéré par extension (créateur BENEX dans XML) ; import manuel, données synthétiques signalées dans les documents de science. | Marquer explicitement chaque fixture synthétique et générateur/seed, confirmer provenance des coordonnées avant publication. Ne pas republier de trace, données réelles ni payload ; un export utilisateur ne donne pas par lui-même toutes les permissions. |
| IP-DATA-02 | [lib/domain/fit.ts](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/lib/domain/fit.ts) et import-journal.ts traitent des fichiers. Pas de SDK Garmin direct nommé dans package.json. | Vérifier provenance exacte du décodeur, définitions de format et droits sur chaque SDK/schema/code incorporé (FIT, GPX, TCX). [FIT protocole officiel](https://developer.garmin.com/fit/protocol/). Compatibilité format ≠ affiliation ni droit d'exploitation des données. |
| IP-BRAND-01 | Noms et identité visuelle dans le dépôt; logo provisoire et archive antérieure. | Vérifier disponibilité/risques de marques sur territoires et classes pertinentes, droits sur domaines et identité FR/EN ; aucune recherche d'antériorité exhaustive, dépôt ou frais ici. [OPIC — Guide des marques](https://ised-isde.canada.ca/site/canadian-intellectual-property-office/en/trademarks/trademarks-guide). |

## 4. Connecteurs et données : autorisations indépendantes du consentement

[docs/connecteurs.md](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/docs/connecteurs.md) indique un connecteur d'essai fictif, fermé par défaut/refusé en production ; [lib/performance-lab/connecteurs-matrice.ts](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/lib/performance-lab/connecteurs-matrice.ts) est une préparation, pas des accès réels ; [docs/preproduction/integrations.md](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/docs/preproduction/integrations.md) indique absence de connexions réelles. Statut au SHA et non affirmation d'exploitation réelle.

| Fournisseur / famille | Statut prudent | À vérifier et enregistrer avant activation éventuelle |
| --- | --- | --- |
| Garmin | Non connecté ; parcours officiel documenté | Accès programme, tiers de données, quotas, finalités et permissions écrites ; [Garmin Connect Developer Program](https://developer.garmin.com/gc-developer-program/). |
| COROS, Polar, Suunto, Fitbit, WHOOP | Aucun accès réel vérifié | Approbation de chaque fournisseur, conditions datées, coûts/quotas, utilisation coach/IA/recherche, obligations de suppression, attribution et restriction de sous-licence. Pas de demande ni d'engagement. |
| Apple Health / Health Connect | Pas de connexion native vérifiée au candidat web | Permissions granulaires, accès local natif, finalités et termes du store, restrictions données santé, consentement/retrait ; [Apple HealthKit](https://developer.apple.com/documentation/healthkit/protecting-user-privacy) et [App review](https://developer.apple.com/app-store/review/guidelines/). Revue Health Connect dédiée avant conception native. |
| Strava | Maintenir déconnecté ; [docs/science/strava-exclusion.md](https://github.com/groupealexproservice-crypto/runax-apercu/blob/937bbe30a32aa706906d29ee9a587b0e81dba5be/docs/science/strava-exclusion.md) décrit exclusions de calcul/IA/partage/classement. | [API policy officielle](https://www.strava.com/legal/api_policy) et [API agreement](https://www.strava.com/legal/api) : clauses concurrence/IA, autres usages, stockage/redistribution/agrégation à analyser séparément. Consentement d'un athlète ne lève pas ces restrictions. Aucun benchmarking par API ni entraînement/évaluation IA sur données Strava, pas de contournement par renommage/agrégation/MCP. |
| Import manuel/direct et connecteur fictif | Adaptateurs, fixtures, parcours existants ; mesurer droits par source et finalité. | Tracer provenance (origine, version, consentement et révocation), licence du format/SDK, restrictions dérivées ; absence/ambiguïté = exclusion de la finalité incompatible et pas de résultat artificiel. Aucun export réel, aucun partage sans finalité et autorisation. |
| Hébergement, messagerie, paiements | Composants préparés ou documentés, non assimilés à droits d'exploitation | Identifier contrats de services, traitement de données et sous-traitants, termes de SDK/API, localisation, droits à l'export/réversibilité et limites. Aucun achat, aucun appel fournisseur, aucune activation commerciale. |

Les enregistrements privés doivent distinguer droits IP, consentement des personnes, conditions d'API, bases et finalités de traitement, sécurité, obligations de retrait/rétention et autorisation commerciale. Une approbation dans une catégorie ne vaut pas les autres. Ne jamais transformer les données collectées en actif cessible sans vérifier droits et contraintes.

## 5. Registre et data room privée proposés (aucune pièce privée publiée)

Schéma du registre : ID actif stable ; type ; nom et version/empreinte SHA ; source publique/privée ; origine (création interne, tiers, licence, généré, import/synthétique) ; date et territoire ; titulaire revendiqué **à vérifier** ; détenteur des droits d'exploitation ; licence/cession exacte et texte/notice ; limites d'usage, redistribution, dérivés, IA, échéance/renouvellement ; version d'artefact et surface ; preuve privée par identifiant non public ; responsable ; risque et statut ; décision datée, validateur habilité et prochaine revue. Stati : À TRAITER / ATTRIBUÉ / EN COURS / BLOQUÉ / À VÉRIFIER / VALIDÉ / PRÊT POUR INTÉGRATION. Toute licence absente, contradictoire ou inconnue demeure À VÉRIFIER, aucun opt-in implicite.

Checklist de preuves **à collecter dans un espace privé contrôlé par le fondateur**, pas dans ce dépôt public :
- [ ] Tableau des titulaires et chaîne de droits de chaque contribution/code/texte/design ; contrats d'emploi/prestation, cessions/licences signées, droits moraux et droits d'adaptation/édition selon conseil qualifié, apports multi-agents et éléments tiers. Ne pas déduire cession du compte GitHub, de la commande d'un travail ni d'un commit.
- [ ] Politique sur outils IA et provenance des contributions (conditions applicables au moment de création, contrôle de similarité, revue humaine et tests), sans ouvrir des prompts contenant secrets, données ou informations sensibles dans le dépôt.
- [ ] Catalogue des marques/domaines/logos et justificatifs de création, transferts, recherches et enregistrements éventuels, contrats de graphistes/photographes, droits image/voix, attestations musiques/vidéos.
- [ ] SBOM par artefact/release/plateforme (npm + OS + images + Chromium + fonts + SDK), rapports versions/licences exactes, intégrité, notices, textes amont et mécanismes nécessaires de distribution ; historique des exceptions validées.
- [ ] Catalogue scientifique (sources et droits, versions de méthodes, tests, jeux de données synthétiques, licences des données externes, évaluations et limites), aucune donnée individuelle dans le dossier public.
- [ ] Contrats et approbations des intégrations, versions des conditions/API, champs/scopes autorisés, restrictions d'utilisation, consentements et effacement, registre des sous-traitants ; données personnelles minimales uniquement dans un espace opérationnel séparé.
- [ ] Contrôle accès nominatif à la data room, lecture minimale, chiffrement, journal d'accès, date d'expiration, index expurgé pour investisseurs ; jamais clés, identifiants OAuth, dumps clients, traces individuelles, clauses sensibles ou contrats signés dans Git.
- [ ] Dossier de décision final et validation juridique/technique sur SHA et destination exacte, aucune promesse de propriété exclusive ni valorisation fondée sur des droits non prouvés. Aucune dépense ni dépôt/enregistrement juridique engagé.

## 6. Backlog d'acceptation proposé (non exécuté ici)

| ID | Priorité | Responsable proposé | Critère d'acceptation vérifiable |
| --- | --- | --- | --- |
| IP-001 | P1 | Fondateur + revue juridique qualifiée | Décision écrite sur chaîne de droits, périmètre de visibilité/licence projet, statut des contributions, exceptions documentées en privé ; pas de modification automatique du dépôt. |
| IP-002 | P1 | Dot/Codex | Inventaire des artefacts effectivement distribués, notices/textes exacts et SBOM ; chaque déclaration du verrou reliée à preuve de licence ou listée inconnue, couverture plateformes. Échec explicite sur écarts non approuvés. |
| IP-003 | P1 | Dot/Design | Provenance et licence exactes des 5 polices, icônes et logo, contrôles de build/avis FR/EN, aucun ajout média non documenté. |
| IP-004 | P1 | ChatGPT/Science | Registre de références et jeux de données, preuves de licences/consentements spécifiques, revue des contenus scientifiques/éducatifs, tests abstention et provenance. |
| IP-005 | P1 | Dot + fondateur | Matrice finalité/permissions/conditions par fournisseur, défaut déconnecté et révocation sûre testée, aucun usage déduit de consentement seul. |
| IP-006 | P2 | Direction entreprise | Index data room expurgé et registre privé complet avec contrôle d'accès ; revue avant communication investisseur. |

**Décision de ce cycle :** inventaire statique terminé, preuves contractuelles et vérification des artefacts manquantes. Aucun changement de candidat ou des PR en cours. Conserver NO-GO production (sécurité P0 et autres portes restent indépendantes). Pas d'intégration automatique. Les sources externes officielles liées ont été consultées le 27 décembre 2026 UTC, la page GNU n'a pas pu être ouverte ; texte LGPL consulté dans SPDX. Les conditions fournisseurs peuvent changer ; revérifier lors de chaque décision.

## Annexe A — Registre npm statique complet (500 entrées)

Chemin relatif à node_modules (répertoires imbriqués conservés), version, classe, indicateur optional, D directe/T transitive, licence déclarée (pas licence confirmée). Produit par lecture JSON du verrou cité. Reproductibilité sans téléchargement : parser packages, exclure clé vide, lire version, license (sinon ABSENTE), dev, devOptional, optional ; identifier D uniquement en comparant les clés top-level avec dependencies/devDependencies de package.json. Le résultat doit compter exactement 500 lignes et correspondre au verrou du SHA de référence. Cette annexe n'est pas une NOTICE ni un SBOM d'artefact.

```tsv
chemin	version	classe	optional	directe/transitive	licence-déclarée
@axe-core/playwright	4.14.1	dev	non	D	MPL-2.0
@babel/code-frame	7.29.17	dev	non	T	MIT
@babel/compat-data	7.29.17	dev	non	T	MIT
@babel/core	7.29.19	dev	non	T	MIT
@babel/core/node_modules/semver	6.3.2	dev	non	T	ISC
@babel/generator	7.29.19	dev	non	T	MIT
@babel/helper-compilation-targets	7.29.17	dev	non	T	MIT
@babel/helper-compilation-targets/node_modules/semver	6.3.2	dev	non	T	ISC
@babel/helper-globals	7.29.17	dev	non	T	MIT
@babel/helper-module-imports	7.29.17	dev	non	T	MIT
@babel/helper-module-transforms	7.29.17	dev	non	T	MIT
@babel/helper-string-parser	7.29.17	dev	non	T	MIT
@babel/helper-validator-identifier	7.29.17	dev	non	T	MIT
@babel/helper-validator-option	7.29.17	dev	non	T	MIT
@babel/helpers	7.29.19	dev	non	T	MIT
@babel/parser	7.29.19	dev	non	T	MIT
@babel/template	7.29.17	dev	non	T	MIT
@babel/traverse	7.29.18	dev	non	T	MIT
@babel/types	7.29.18	dev	non	T	MIT
@emnapi/runtime	1.11.3	non-dev	oui	T	MIT
@eslint-community/eslint-utils	4.10.1	dev	non	T	MIT
@eslint-community/eslint-utils/node_modules/eslint-visitor-keys	3.4.3	dev	non	T	Apache-2.0
@eslint-community/regexpp	4.12.4	dev	non	T	MIT
@eslint/config-array	0.21.2	dev	non	T	Apache-2.0
@eslint/config-helpers	0.4.2	dev	non	T	Apache-2.0
@eslint/core	0.17.0	dev	non	T	Apache-2.0
@eslint/eslintrc	3.3.7	dev	non	T	MIT
@eslint/js	9.39.5	dev	non	T	MIT
@eslint/object-schema	2.1.7	dev	non	T	Apache-2.0
@eslint/plugin-kit	0.4.1	dev	non	T	Apache-2.0
@fontsource-variable/inter	5.3.2	dev	non	D	OFL-1.1
@fontsource/barlow-condensed	5.3.1	dev	non	D	OFL-1.1
@humanfs/core	0.19.2	dev	non	T	Apache-2.0
@humanfs/node	0.16.8	dev	non	T	Apache-2.0
@humanfs/types	0.15.0	dev	non	T	Apache-2.0
@humanwhocodes/module-importer	1.0.1	dev	non	T	Apache-2.0
@humanwhocodes/retry	0.4.3	dev	non	T	Apache-2.0
@img/colour	1.1.0	non-dev	oui	T	MIT
@img/sharp-darwin-arm64	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-darwin-x64	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-freebsd-wasm32	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-libvips-darwin-arm64	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-darwin-x64	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-linux-arm	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-linux-arm64	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-linux-ppc64	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-linux-riscv64	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-linux-s390x	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-linux-x64	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-linuxmusl-arm64	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-libvips-linuxmusl-x64	1.3.5	non-dev	oui	T	LGPL-3.0-or-later
@img/sharp-linux-arm	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-linux-arm64	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-linux-ppc64	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-linux-riscv64	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-linux-s390x	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-linux-x64	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-linuxmusl-arm64	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-linuxmusl-x64	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-wasm32	0.35.6	non-dev	oui	T	Apache-2.0 AND LGPL-3.0-or-later AND MIT
@img/sharp-webcontainers-wasm32	0.35.6	non-dev	oui	T	Apache-2.0
@img/sharp-win32-arm64	0.35.6	non-dev	oui	T	Apache-2.0 AND LGPL-3.0-or-later
@img/sharp-win32-ia32	0.35.6	non-dev	oui	T	Apache-2.0 AND LGPL-3.0-or-later
@img/sharp-win32-x64	0.35.6	non-dev	oui	T	Apache-2.0 AND LGPL-3.0-or-later
@isaacs/nonrecursive-glob-match	1.1.0	dev	non	T	BlueOak-1.0.0
@jridgewell/gen-mapping	0.3.13	dev	non	T	MIT
@jridgewell/remapping	2.3.5	dev	non	T	MIT
@jridgewell/resolve-uri	3.1.3	dev	non	T	MIT
@jridgewell/sourcemap-codec	1.6.0	dev	non	T	MIT
@jridgewell/trace-mapping	0.3.31	dev	non	T	MIT
@next/env	16.5.1	non-dev	non	T	MIT
@next/eslint-plugin-next	16.5.1	dev	non	T	MIT
@next/eslint-plugin-next/node_modules/@eslint-community/eslint-utils	4.9.1	dev	non	T	MIT
@next/eslint-plugin-next/node_modules/eslint-visitor-keys	3.4.3	dev	non	T	Apache-2.0
@next/safe-image-optimization	0.0.5	non-dev	non	T	MIT
@next/safe-image-optimization-darwin-arm64	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-darwin-x64	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-freebsd-wasm	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-linux-arm64-gnu	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-linux-arm64-musl	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-linux-riscv64-gnu	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-linux-x64-gnu	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-linux-x64-musl	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-webcontainers-wasm	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-win32-arm64-msvc	0.0.5	non-dev	oui	T	MIT
@next/safe-image-optimization-win32-x64-msvc	0.0.5	non-dev	oui	T	MIT
@next/swc-darwin-arm64	16.5.1	non-dev	oui	T	MIT
@next/swc-darwin-x64	16.5.1	non-dev	oui	T	MIT
@next/swc-linux-arm64-gnu	16.5.1	non-dev	oui	T	MIT
@next/swc-linux-arm64-musl	16.5.1	non-dev	oui	T	MIT
@next/swc-linux-x64-gnu	16.5.1	non-dev	oui	T	MIT
@next/swc-linux-x64-musl	16.5.1	non-dev	oui	T	MIT
@next/swc-win32-arm64-msvc	16.5.1	non-dev	oui	T	MIT
@next/swc-win32-x64-msvc	16.5.1	non-dev	oui	T	MIT
@nodable/entities	3.1.0	non-dev	non	T	MIT
@nodelib/fs.scandir	2.1.5	dev	non	T	MIT
@nodelib/fs.stat	2.0.5	dev	non	T	MIT
@nodelib/fs.walk	1.2.8	dev	non	T	MIT
@nolyfill/is-core-module	1.0.39	dev	non	T	MIT
@oxc-project/types	0.161.0	dev	non	T	MIT
@playwright/test	1.63.0	devOptional	non	D	Apache-2.0
@rolldown/binding-android-arm-eabi	1.4.0	dev	oui	T	MIT
@rolldown/binding-android-arm64	1.4.0	dev	oui	T	MIT
@rolldown/binding-darwin-arm64	1.4.0	dev	oui	T	MIT
@rolldown/binding-darwin-x64	1.4.0	dev	oui	T	MIT
@rolldown/binding-freebsd-x64	1.4.0	dev	oui	T	MIT
@rolldown/binding-linux-arm-gnueabihf	1.4.0	dev	oui	T	MIT
@rolldown/binding-linux-arm64-gnu	1.4.0	dev	oui	T	MIT
@rolldown/binding-linux-arm64-musl	1.4.0	dev	oui	T	MIT
@rolldown/binding-linux-ppc64-gnu	1.4.0	dev	oui	T	MIT
@rolldown/binding-linux-s390x-gnu	1.4.0	dev	oui	T	MIT
@rolldown/binding-linux-x64-gnu	1.4.0	dev	oui	T	MIT
@rolldown/binding-linux-x64-musl	1.4.0	dev	oui	T	MIT
@rolldown/binding-openharmony-arm64	1.4.0	dev	oui	T	MIT
@rolldown/binding-wasm32-wasi	1.4.0	dev	oui	T	MIT
@rolldown/binding-win32-arm64-msvc	1.4.0	dev	oui	T	MIT
@rolldown/binding-win32-x64-msvc	1.4.0	dev	oui	T	MIT
@rolldown/pluginutils	1.1.2	dev	non	T	MIT
@rtsao/scc	1.1.0	dev	non	T	MIT
@swc/helpers	0.5.24	non-dev	non	T	Apache-2.0
@types/chai	5.2.3	dev	non	T	MIT
@types/deep-eql	4.0.2	dev	non	T	MIT
@types/estree	1.0.11	dev	non	T	MIT
@types/json-schema	7.0.15	dev	non	T	MIT
@types/json5	0.0.29	dev	non	T	MIT
@types/node	22.20.8	dev	non	D	MIT
@types/pg	8.23.1	dev	non	D	MIT
@types/react	19.3.3	dev	non	D	MIT
@types/react-dom	19.3.0	dev	non	D	MIT
@typescript-eslint/eslint-plugin	8.75.0	dev	non	T	MIT
@typescript-eslint/eslint-plugin/node_modules/ignore	7.0.17	dev	non	T	MIT
@typescript-eslint/parser	8.75.0	dev	non	T	MIT
@typescript-eslint/project-service	8.75.0	dev	non	T	MIT
@typescript-eslint/scope-manager	8.75.0	dev	non	T	MIT
@typescript-eslint/tsconfig-utils	8.75.0	dev	non	T	MIT
@typescript-eslint/type-utils	8.75.0	dev	non	T	MIT
@typescript-eslint/types	8.75.0	dev	non	T	MIT
@typescript-eslint/typescript-estree	8.75.0	dev	non	T	MIT
@typescript-eslint/typescript-estree/node_modules/balanced-match	4.0.4	dev	non	T	MIT
@typescript-eslint/typescript-estree/node_modules/brace-expansion	5.1.4	dev	non	T	MIT
@typescript-eslint/typescript-estree/node_modules/minimatch	11.0.12	dev	non	T	BlueOak-1.0.0
@typescript-eslint/utils	8.75.0	dev	non	T	MIT
@typescript-eslint/visitor-keys	8.75.0	dev	non	T	MIT
@typescript-eslint/visitor-keys/node_modules/eslint-visitor-keys	5.0.1	dev	non	T	Apache-2.0
@unrs/resolver-binding-android-arm-eabi	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-android-arm64	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-darwin-arm64	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-darwin-x64	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-freebsd-x64	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-arm-gnueabihf	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-arm-musleabihf	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-arm64-gnu	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-arm64-musl	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-loong64-gnu	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-loong64-musl	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-ppc64-gnu	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-riscv64-gnu	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-riscv64-musl	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-s390x-gnu	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-x64-gnu	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-linux-x64-musl	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-openharmony-arm64	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-win32-arm64-msvc	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-win32-ia32-msvc	1.13.0	dev	oui	T	MIT
@unrs/resolver-binding-win32-x64-msvc	1.13.0	dev	oui	T	MIT
@vitest/mocker	5.1.2	dev	non	T	MIT
@vitest/spy	5.1.2	dev	non	T	MIT
acorn	8.19.2	dev	non	T	MIT
acorn-jsx	5.3.2	dev	non	T	MIT
ajv	6.15.0	dev	non	T	MIT
ansi-styles	4.3.0	dev	non	T	MIT
anynum	1.0.1	non-dev	non	T	MIT
argparse	2.0.1	dev	non	T	Python-2.0
aria-query	5.3.2	dev	non	T	Apache-2.0
array-buffer-byte-length	1.0.2	dev	non	T	MIT
array-includes	3.2.1	dev	non	T	MIT
array.prototype.findlast	1.2.5	dev	non	T	MIT
array.prototype.findlastindex	1.2.6	dev	non	T	MIT
array.prototype.flat	1.3.3	dev	non	T	MIT
array.prototype.flatmap	1.3.3	dev	non	T	MIT
array.prototype.tosorted	1.1.4	dev	non	T	MIT
arraybuffer.prototype.slice	1.0.4	dev	non	T	MIT
assertion-error	2.0.1	dev	non	T	MIT
ast-types-flow	0.0.8	dev	non	T	MIT
async-function	1.0.0	dev	non	T	MIT
available-typed-arrays	1.0.7	dev	non	T	MIT
axe-core	4.14.1	dev	non	T	MPL-2.0
axobject-query	4.1.0	dev	non	T	Apache-2.0
balanced-match	1.0.2	dev	non	T	MIT
baseline-browser-mapping	2.11.44	non-dev	non	T	Apache-2.0
brace-expansion	1.1.22	dev	non	T	MIT
braces	3.0.3	dev	non	T	MIT
browserslist	4.29.6	dev	non	T	MIT
call-bind	1.0.9	dev	non	T	MIT
call-bind-apply-helpers	1.0.2	dev	non	T	MIT
call-bound	1.0.4	dev	non	T	MIT
callsites	3.1.0	dev	non	T	MIT
caniuse-lite	1.0.30001833	non-dev	non	T	CC-BY-4.0
chai	6.3.0	dev	non	T	MIT
chalk	4.1.2	dev	non	T	MIT
client-only	0.0.1	non-dev	non	T	MIT
color-convert	2.0.1	dev	non	T	MIT
color-name	1.1.4	dev	non	T	MIT
concat-map	0.0.1	dev	non	T	MIT
convert-source-map	2.0.0	dev	non	T	MIT
cross-spawn	7.1.2	dev	non	T	MIT
csstype	3.2.4	dev	non	T	MIT
damerau-levenshtein	1.0.8	dev	non	T	BSD-2-Clause
data-view-buffer	1.0.2	dev	non	T	MIT
data-view-byte-length	1.0.2	dev	non	T	MIT
data-view-byte-offset	1.0.1	dev	non	T	MIT
debug	4.4.3	dev	non	T	MIT
deep-is	0.1.4	dev	non	T	MIT
define-data-property	1.1.4	dev	non	T	MIT
define-properties	1.2.1	dev	non	T	MIT
detect-libc	2.1.2	devOptional	non	T	Apache-2.0
doctrine	2.1.0	dev	non	T	Apache-2.0
dunder-proto	1.0.1	dev	non	T	MIT
electron-to-chromium	1.5.506	dev	non	T	ISC
emoji-regex	9.2.2	dev	non	T	MIT
es-abstract	1.24.2	dev	non	T	MIT
es-abstract-get	1.0.0	dev	non	T	MIT
es-define-property	1.0.1	dev	non	T	MIT
es-errors	1.3.0	dev	non	T	MIT
es-iterator-helpers	1.4.0	dev	non	T	MIT
es-module-lexer	2.3.2	dev	non	T	MIT
es-object-atoms	1.1.2	dev	non	T	MIT
es-set-tostringtag	2.1.0	dev	non	T	MIT
es-shim-unscopables	1.1.0	dev	non	T	MIT
es-to-primitive	1.3.4	dev	non	T	MIT
escalade	3.2.0	dev	non	T	MIT
escape-string-regexp	4.0.0	dev	non	T	MIT
eslint	9.39.5	dev	non	D	MIT
eslint-config-next	16.5.1	dev	non	D	MIT
eslint-config-next/node_modules/globals	16.4.0	dev	non	T	MIT
eslint-import-resolver-node	0.3.10	dev	non	T	MIT
eslint-import-resolver-node/node_modules/debug	3.2.7	dev	non	T	MIT
eslint-import-resolver-typescript	3.10.1	dev	non	T	ISC
eslint-module-utils	2.14.0	dev	non	T	MIT
eslint-module-utils/node_modules/debug	3.2.7	dev	non	T	MIT
eslint-plugin-import	2.32.0	dev	non	T	MIT
eslint-plugin-import/node_modules/debug	3.2.7	dev	non	T	MIT
eslint-plugin-import/node_modules/semver	6.3.2	dev	non	T	ISC
eslint-plugin-jsx-a11y	6.10.2	dev	non	T	MIT
eslint-plugin-react	7.37.5	dev	non	T	MIT
eslint-plugin-react-hooks	7.1.1	dev	non	T	MIT
eslint-plugin-react/node_modules/semver	6.3.2	dev	non	T	ISC
eslint-scope	8.4.0	dev	non	T	BSD-2-Clause
eslint-visitor-keys	4.2.1	dev	non	T	Apache-2.0
espree	10.4.0	dev	non	T	BSD-2-Clause
esquery	1.7.0	dev	non	T	BSD-3-Clause
esrecurse	4.3.0	dev	non	T	BSD-2-Clause
estraverse	5.3.0	dev	non	T	BSD-2-Clause
estree-walker	3.0.3	dev	non	T	MIT
esutils	2.0.3	dev	non	T	BSD-2-Clause
expect-type	1.4.0	dev	non	T	Apache-2.0
fast-deep-equal	3.1.3	dev	non	T	MIT
fast-glob	3.3.1	dev	non	T	MIT
fast-glob/node_modules/glob-parent	5.1.2	dev	non	T	ISC
fast-json-stable-stringify	2.1.0	dev	non	T	MIT
fast-levenshtein	2.0.6	dev	non	T	MIT
fast-xml-builder	1.3.2	non-dev	non	T	MIT
fast-xml-parser	5.12.1	non-dev	non	D	MIT
fastq	1.20.3	dev	non	T	ISC
file-entry-cache	8.0.0	dev	non	T	MIT
fill-range	7.1.1	dev	non	T	MIT
find-up	5.0.0	dev	non	T	MIT
flat-cache	4.0.1	dev	non	T	MIT
flatted	3.6.1	dev	non	T	ISC
for-each	0.3.5	dev	non	T	MIT
fsevents	2.3.3	dev	oui	T	MIT
function-bind	1.1.2	dev	non	T	MIT
function.prototype.name	1.2.0	dev	non	T	MIT
functions-have-names	1.2.3	dev	non	T	MIT
generator-function	2.0.1	dev	non	T	MIT
gensync	1.0.0-beta.2	dev	non	T	MIT
get-intrinsic	1.3.0	dev	non	T	MIT
get-proto	1.0.1	dev	non	T	MIT
get-symbol-description	1.1.0	dev	non	T	MIT
get-tsconfig	4.14.7	dev	non	T	MIT
glob-parent	6.0.2	dev	non	T	ISC
globals	14.0.0	dev	non	T	MIT
globalthis	1.0.4	dev	non	T	MIT
gopd	1.2.0	dev	non	T	MIT
has-bigints	1.1.0	dev	non	T	MIT
has-flag	4.0.0	dev	non	T	MIT
has-property-descriptors	1.0.2	dev	non	T	MIT
has-proto	1.2.0	dev	non	T	MIT
has-symbols	1.1.0	dev	non	T	MIT
has-tostringtag	1.0.2	dev	non	T	MIT
hasown	2.0.4	dev	non	T	MIT
hermes-estree	0.25.1	dev	non	T	MIT
hermes-parser	0.25.1	dev	non	T	MIT
ignore	5.3.2	dev	non	T	MIT
import-fresh	3.3.1	dev	non	T	MIT
imurmurhash	0.1.4	dev	non	T	MIT
internal-slot	1.1.0	dev	non	T	MIT
is-array-buffer	3.0.5	dev	non	T	MIT
is-async-function	2.1.1	dev	non	T	MIT
is-bigint	1.1.0	dev	non	T	MIT
is-boolean-object	1.2.2	dev	non	T	MIT
is-bun-module	2.0.0	dev	non	T	MIT
is-callable	1.2.7	dev	non	T	MIT
is-core-module	2.18.0	dev	non	T	MIT
is-data-view	1.0.2	dev	non	T	MIT
is-date-object	1.1.0	dev	non	T	MIT
is-document.all	1.0.0	dev	non	T	MIT
is-extglob	2.1.1	dev	non	T	MIT
is-finalizationregistry	1.1.1	dev	non	T	MIT
is-generator-function	1.1.2	dev	non	T	MIT
is-glob	4.0.3	dev	non	T	MIT
is-map	2.0.3	dev	non	T	MIT
is-negative-zero	2.0.3	dev	non	T	MIT
is-number	7.0.0	dev	non	T	MIT
is-number-object	1.1.1	dev	non	T	MIT
is-regex	1.2.1	dev	non	T	MIT
is-set	2.0.3	dev	non	T	MIT
is-shared-array-buffer	1.0.4	dev	non	T	MIT
is-string	1.1.1	dev	non	T	MIT
is-symbol	1.1.1	dev	non	T	MIT
is-typed-array	1.1.15	dev	non	T	MIT
is-unsafe	2.0.3	non-dev	non	T	MIT
is-weakmap	2.0.2	dev	non	T	MIT
is-weakref	1.1.1	dev	non	T	MIT
is-weakset	2.0.4	dev	non	T	MIT
isarray	2.0.5	dev	non	T	MIT
isexe	2.0.0	dev	non	T	ISC
iterator.prototype	1.1.5	dev	non	T	MIT
js-tokens	4.0.0	dev	non	T	MIT
js-yaml	4.3.3	dev	non	T	MIT
jsesc	3.1.0	dev	non	T	MIT
json-buffer	3.0.1	dev	non	T	MIT
json-schema-traverse	0.4.1	dev	non	T	MIT
json-stable-stringify-without-jsonify	1.0.1	dev	non	T	MIT
json5	2.2.3	dev	non	T	MIT
jsx-ast-utils	3.3.5	dev	non	T	MIT
keyv	4.5.4	dev	non	T	MIT
language-subtag-registry	0.3.23	dev	non	T	CC0-1.0
language-tags	1.0.9	dev	non	T	MIT
levn	0.4.1	dev	non	T	MIT
lightningcss	1.33.0	dev	non	T	MPL-2.0
lightningcss-android-arm64	1.33.0	dev	oui	T	MPL-2.0
lightningcss-darwin-arm64	1.33.0	dev	oui	T	MPL-2.0
lightningcss-darwin-x64	1.33.0	dev	oui	T	MPL-2.0
lightningcss-freebsd-x64	1.33.0	dev	oui	T	MPL-2.0
lightningcss-linux-arm-gnueabihf	1.33.0	dev	oui	T	MPL-2.0
lightningcss-linux-arm64-gnu	1.33.0	dev	oui	T	MPL-2.0
lightningcss-linux-arm64-musl	1.33.0	dev	oui	T	MPL-2.0
lightningcss-linux-x64-gnu	1.33.0	dev	oui	T	MPL-2.0
lightningcss-linux-x64-musl	1.33.0	dev	oui	T	MPL-2.0
lightningcss-win32-arm64-msvc	1.33.0	dev	oui	T	MPL-2.0
lightningcss-win32-x64-msvc	1.33.0	dev	oui	T	MPL-2.0
locate-path	6.0.0	dev	non	T	MIT
lodash.merge	4.6.2	dev	non	T	MIT
loose-envify	1.4.0	dev	non	T	MIT
lru-cache	5.1.1	dev	non	T	ISC
magic-string	1.4.5	dev	non	T	MIT
marked	18.4.1	non-dev	non	D	MIT
math-intrinsics	1.1.0	dev	non	T	MIT
merge2	1.4.1	dev	non	T	MIT
micromatch	4.0.8	dev	non	T	MIT
minimatch	3.1.5	dev	non	T	ISC
minimist	1.2.8	dev	non	T	MIT
ms	2.1.3	dev	non	T	MIT
nanoid	3.3.20	non-dev	non	T	MIT
napi-postinstall	0.3.8	dev	non	T	MIT
napi-windows-process-start-time	0.1.0	dev	oui	T	MIT
natural-compare	1.4.0	dev	non	T	MIT
next	16.5.1	non-dev	non	D	MIT
node-exports-info	1.6.2	dev	non	T	MIT
node-exports-info/node_modules/semver	6.3.2	dev	non	T	ISC
node-releases	2.0.69	dev	non	T	MIT
nodemailer	10.6.6	non-dev	non	D	MIT-0
object-assign	4.1.1	dev	non	T	MIT
object-inspect	1.14.0	dev	non	T	MIT
object-keys	1.1.1	dev	non	T	MIT
object.assign	4.1.7	dev	non	T	MIT
object.entries	1.1.9	dev	non	T	MIT
object.fromentries	2.0.8	dev	non	T	MIT
object.groupby	1.0.3	dev	non	T	MIT
object.values	1.2.1	dev	non	T	MIT
obug	3.0.0	dev	non	T	MIT
optionator	0.9.4	dev	non	T	MIT
own-keys	1.0.2	dev	non	T	MIT
p-limit	3.1.0	dev	non	T	MIT
p-locate	5.0.0	dev	non	T	MIT
parent-module	1.0.1	dev	non	T	MIT
path-exists	4.0.0	dev	non	T	MIT
path-expression-matcher	1.6.2	non-dev	non	T	MIT
path-key	3.1.1	dev	non	T	MIT
path-parse	1.0.7	dev	non	T	MIT
pg	8.23.1	non-dev	non	D	MIT
pg-cloudflare	1.4.1	non-dev	oui	T	MIT
pg-connection-string	2.14.1	non-dev	non	T	MIT
pg-int8	1.0.1	non-dev	non	T	ISC
pg-pool	3.14.0	non-dev	non	T	MIT
pg-protocol	1.16.1	non-dev	non	T	MIT
pg-types	2.2.0	non-dev	non	T	MIT
pgpass	1.0.5	non-dev	non	T	MIT
picocolors	1.1.1	non-dev	non	T	ISC
picomatch	2.3.2	dev	non	T	MIT
playwright	1.63.0	devOptional	non	T	Apache-2.0
playwright-core	1.63.0	devOptional	non	T	Apache-2.0
possible-typed-array-names	1.1.0	dev	non	T	MIT
postcss	8.5.23	non-dev	non	T	MIT
postgres-array	2.0.0	non-dev	non	T	MIT
postgres-bytea	1.0.1	non-dev	non	T	MIT
postgres-date	1.0.7	non-dev	non	T	MIT
postgres-interval	1.2.0	non-dev	non	T	MIT
prelude-ls	1.2.1	dev	non	T	MIT
prettier	3.10.2	dev	non	D	MIT
prop-types	15.8.1	dev	non	T	MIT
punycode	2.3.1	dev	non	T	MIT
punycode.js	2.3.1	dev	non	T	MIT
queue-microtask	1.2.3	dev	non	T	MIT
react	19.3.1	non-dev	non	D	MIT
react-dom	19.3.1	non-dev	non	D	MIT
react-is	16.13.1	dev	non	T	MIT
reflect.getprototypeof	1.0.10	dev	non	T	MIT
regexp.prototype.flags	1.5.4	dev	non	T	MIT
resolve	2.0.0-next.7	dev	non	T	MIT
resolve-from	4.0.0	dev	non	T	MIT
resolve-pkg-maps	1.0.0	dev	non	T	MIT
reusify	1.1.0	dev	non	T	MIT
rolldown	1.4.0	dev	non	T	MIT
run-parallel	1.2.0	dev	non	T	MIT
safe-array-concat	1.1.4	dev	non	T	MIT
safe-push-apply	1.0.0	dev	non	T	MIT
safe-regex-test	1.1.0	dev	non	T	MIT
scheduler	0.28.0	non-dev	non	T	MIT
semver	7.8.6	devOptional	non	T	ISC
server-only	0.0.1	non-dev	non	D	MIT
set-function-length	1.2.2	dev	non	T	MIT
set-function-name	2.0.2	dev	non	T	MIT
set-proto	1.0.0	dev	non	T	MIT
sharp	0.35.6	non-dev	oui	T	Apache-2.0
shebang-command	2.0.0	dev	non	T	MIT
shebang-regex	3.0.0	dev	non	T	MIT
side-channel	1.1.1	dev	non	T	MIT
side-channel-list	1.0.1	dev	non	T	MIT
side-channel-map	1.0.1	dev	non	T	MIT
side-channel-weakmap	1.0.2	dev	non	T	MIT
smtp-server	3.21.11	dev	non	D	MIT-0
source-map-js	1.3.0	non-dev	non	T	BSD-3-Clause
split2	4.2.0	non-dev	non	T	ISC
stable-hash	0.0.5	dev	non	T	MIT
std-env	4.3.0	dev	non	T	MIT
stop-iteration-iterator	1.1.0	dev	non	T	MIT
string.prototype.includes	2.0.1	dev	non	T	MIT
string.prototype.matchall	4.1.0	dev	non	T	MIT
string.prototype.repeat	1.0.0	dev	non	T	MIT
string.prototype.trim	1.2.11	dev	non	T	MIT
string.prototype.trimend	1.0.10	dev	non	T	MIT
string.prototype.trimstart	1.0.8	dev	non	T	MIT
strip-bom	3.0.0	dev	non	T	MIT
strip-json-comments	3.1.1	dev	non	T	MIT
strnum	2.5.1	non-dev	non	T	MIT
styled-jsx	5.1.6	non-dev	non	T	MIT
supports-color	7.2.0	dev	non	T	MIT
supports-preserve-symlinks-flag	1.0.0	dev	non	T	MIT
tinybench	6.2.5	dev	non	T	MIT
tinyexec	1.5.1	dev	non	T	MIT
tinyglobby	0.2.17	dev	non	T	MIT
tinyglobby/node_modules/fdir	6.5.0	dev	non	T	MIT
tinyglobby/node_modules/picomatch	4.0.7	dev	non	T	MIT
to-regex-range	5.0.1	dev	non	T	MIT
ts-api-utils	2.5.0	dev	non	T	MIT
tsconfig-paths	3.15.0	dev	non	T	MIT
tsconfig-paths/node_modules/json5	1.0.2	dev	non	T	MIT
tslib	2.9.1	non-dev	oui	T	0BSD
type-check	0.4.0	dev	non	T	MIT
typed-array-buffer	1.0.3	dev	non	T	MIT
typed-array-byte-length	1.0.3	dev	non	T	MIT
typed-array-byte-offset	1.0.5	dev	non	T	MIT
typed-array-length	1.0.8	dev	non	T	MIT
typescript	6.0.3	dev	non	D	Apache-2.0
typescript-eslint	8.75.0	dev	non	T	MIT
unbox-primitive	1.1.0	dev	non	T	MIT
undici-types	6.21.0	dev	non	T	MIT
unrs-resolver	1.13.0	dev	non	T	MIT
update-browserslist-db	1.4.0	dev	non	T	MIT
uri-js	4.4.1	dev	non	T	BSD-2-Clause
vite	8.4.2	dev	non	T	MIT
vite/node_modules/picomatch	4.0.7	dev	non	T	MIT
vite/node_modules/postcss	8.5.35	dev	non	T	MIT
vitest	5.1.2	dev	non	D	MIT
vitest/node_modules/picomatch	4.0.7	dev	non	T	MIT
which	2.0.2	dev	non	T	ISC
which-boxed-primitive	1.1.1	dev	non	T	MIT
which-builtin-type	1.2.1	dev	non	T	MIT
which-collection	1.0.2	dev	non	T	MIT
which-typed-array	1.1.24	dev	non	T	MIT
why-is-node-running	3.2.1	dev	non	T	MIT
word-wrap	1.2.5	dev	non	T	MIT
xml-naming	0.3.1	non-dev	non	T	MIT
xtend	4.0.2	non-dev	non	T	MIT
yallist	3.1.1	dev	non	T	ISC
yocto-queue	0.1.0	dev	non	T	MIT
zod	4.6.7	dev	non	T	MIT
zod-validation-error	4.0.2	dev	non	T	MIT
```
