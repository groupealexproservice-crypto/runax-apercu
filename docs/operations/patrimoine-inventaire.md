# Inventaire des pièces de patrimoine déjà présentes

Date initiale : 26 décembre 2026, 15 h 49 HNE. Actualisation : 31 décembre 2026, 10 h 07 HNE. Inventaire juridique : 31 décembre 2026, 10 h 16 HNE. Inventaire de conformité : 31 décembre 2026, 10 h 26 HNE. Inventaire des procédures : 31 décembre 2026, 10 h 33 HNE. Inventaire du reste de `docs/` : 31 décembre 2026, 10 h 42 HNE. Branche : `feature/benex-pole-e-operations`, tête de départ `30c60792`. Suite de E-01. Cet inventaire liste des pièces déjà dans le dépôt. Il n’établit aucun titulaire juridique qui n’est pas écrit. Il n’additionne aucune estimation. Un même fichier, relu sur plusieurs branches, reste un seul actif.

## Titulaire

Sur cette branche, `docs/valuation/intellectual-property.md` écrit : propriétaire juridique **non établi**. Aucun fichier `LICENSE`, aucune cession, aucun NEQ. Le nom BENEX ATHLETIC et le fondateur nommé dans la directive ne sont pas, à eux seuls, une preuve de titularité. Relu le 31 décembre 2026 : `LICENSE` toujours absent de `feature/benex-pole-e-operations`, de `feature/grok-super-lab-a` et de `feature/challenges-and-recap`. `package.json` déclare `private: true` et aucun champ `license`. Le champ `license` de la racine de `package-lock.json` est absent. `private: true` n’est pas une licence.

## Documentation déjà présente

| Zone                    | Pièces lues                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Architecture et produit | `docs/architecture.md`, `docs/architecture-benex.md`, `docs/feature-inventory.md`, `docs/intelligence-moteurs.md`            |
| Exploitation            | `docs/passation.md`, `docs/deploiement.md`, `docs/mise-en-ligne.md`, `docs/mise-en-ligne-runax-ca.md`, `docs/sauvegardes.md` |
| Conformité              | `docs/conformite.md`, `docs/a-confirmer.md` ; les brouillons restent dans `docs/juridique/`                                  |
| Procédures              | `docs/procedures/` : trois brouillons internes, distincts des brouillons juridiques et du suivi de conformité                |
| Valorisation            | `docs/valuation/` y compris `consolidation-sources.md`                                                                       |
| Coordination            | `docs/operations/`                                                                                                           |

`docs/operations/patrimoine-inventaire.md` a le même blob `09b5462b` sur cette branche et sur `feature/challenges-and-recap` avant cette actualisation. La copie déjà fusionnée n’est pas un second inventaire.

## Propriété intellectuelle déclarée dans le dépôt

| Élément                       | Où c’est écrit                            | Droit établi                                             |
| ----------------------------- | ----------------------------------------- | -------------------------------------------------------- |
| Code TypeScript et SQL        | dépôt                                     | non établi                                               |
| Méthodes Riegel, Foster, ACWR | `docs/valuation/intellectual-property.md` | non exclusif                                             |
| Nom public                    | `lib/ecosysteme/marque.ts`                | non établi                                               |
| Brouillons juridiques         | `docs/juridique/`                         | brouillons à faire relire ; aucun n’établit le titulaire |
| Documentation                 | `docs/`                                   | non établi                                               |

La phrase de `lib/contenu/runax.ts` selon laquelle les contenus appartiennent à la marque est une déclaration de page. Elle n’établit pas le titulaire.

## Polices livrées — un seul jeu de fichiers

Relevé du 31 décembre 2026. Les cinq fichiers ci-dessous sont présents, avec les mêmes blobs, sur `feature/benex-pole-e-operations`, `feature/challenges-and-recap`, `codex/ip-fonts-notices-2027` et `feature/claude-runax-candidat-2027`. Ils sont comptés une fois.

| Fichier                                             | Blob                                       | Paquet déclaré                       | Licence déclarée dans le verrou |
| --------------------------------------------------- | ------------------------------------------ | ------------------------------------ | ------------------------------- |
| `app/fonts/barlow-condensed-latin-600-normal.woff`  | `caccfe2a810eb91dfeb4ab48e3564d9071dc9a5e` | `@fontsource/barlow-condensed` 5.3.1 | OFL-1.1                         |
| `app/fonts/barlow-condensed-latin-700-normal.woff`  | `e9ffa4f265a40f646eb6bf0551326b4329b78628` | `@fontsource/barlow-condensed` 5.3.1 | OFL-1.1                         |
| `app/fonts/barlow-condensed-latin-700-normal.woff2` | `3726e9dccc00171c2b54534fc148d5dc5dcfddf7` | `@fontsource/barlow-condensed` 5.3.1 | OFL-1.1                         |
| `app/fonts/barlow-condensed-latin-800-normal.woff2` | `33c8a26ee2cd79dc94efb1b5a0364b250693d47e` | `@fontsource/barlow-condensed` 5.3.1 | OFL-1.1                         |
| `app/fonts/inter-latin-wght-normal.woff2`           | `808ce167a5ad86f09a4989773cdab7a40d3bb590` | `@fontsource-variable/inter` 5.3.2   | OFL-1.1                         |

`package-lock.json` de cette branche compte 500 entrées hors racine. Deux seulement déclarent OFL-1.1 : ces deux paquets. La page `/legal/licences` de cette branche nomme Barlow Condensed et Inter sous SIL Open Font License 1.1. Cette mention n’est pas le texte de licence.

## Notices OFL — présentes ailleurs, absentes ici

| Pièce                                          | Blob                                       | Où elle est lue                                                                                | Où elle manque                                                              |
| ---------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `public/licences/inter-OFL-1.1.txt`            | `40589daa9de8bc96606292ea0be712ff0f0626eb` | `codex/ip-fonts-notices-2027` à `95b049c9` ; `feature/claude-runax-candidat-2027` à `40e88079` | cette branche ; `feature/grok-super-lab-a` ; `feature/challenges-and-recap` |
| `public/licences/barlow-condensed-OFL-1.1.txt` | `d2f2fc55612e4559208ad05e8c6ec617e79ba333` | les deux mêmes têtes, même blob                                                                | les trois mêmes têtes                                                       |

Les deux branches portent le même blob. Ce n’est pas deux notices. Le pôle E ne copie pas ces fichiers ici et ne les fusionne pas. Aucun contrôle GitHub n’a été lu sur `95b049c9`. Sur `40e88079`, `qualite`, `postgres`, `parcours` et `docker-preprod` ont été lus en succès le 31 décembre 2026 ; ce succès ne place pas les notices sur cette branche, et le pôle E n’a pas rejoué ces tests.

## Pièces lues sur d’autres branches, non recopiées

Ces documents existent hors de cette branche. Ils ne sont pas réécrits ici. Leurs décomptes npm, déjà faits sur le candidat `937bbe30`, ne sont pas additionnés aux 500 entrées relues sur cette branche : c’est le même verrou de dépendances, pas un second stock.

| Branche                           | Tête       | Pièce lue                                      | Ce que le pôle E en retient                                       |
| --------------------------------- | ---------- | ---------------------------------------------- | ----------------------------------------------------------------- |
| `codex/strategy-ip-licences-2027` | `6a153730` | `docs/strategy/inventaire-ip-licences-2027.md` | inventaire déclaratif ; titularité toujours à vérifier            |
| `codex/strategy-ip-sbom-2027`     | `7d6afd4b` | `docs/strategy/sbom-artefacts-2027.md`         | nomenclature observée ; pas une certification                     |
| `codex/startup-dataroom-01`       | `73504734` | `docs/strategy/startup-dataroom-01.md`         | index de diligence ; aucune data room constituée selon ce texte   |
| `codex/ip-fonts-notices-2027`     | `95b049c9` | notices OFL ci-dessus                          | travail déjà livré sur cette branche ; non fusionné par le pôle E |

## Pièces juridiques déjà présentes

Relevé du 31 décembre 2026, 10 h 16 HNE, sur `docs/juridique/` de cette branche. Les onze fichiers ont les mêmes blobs sur `feature/grok-super-lab-a` à `abcdc01f`, `cursor/benex-pole-b-produit-c4ab` à `f27e7b6d`, `cursor/benex-pole-c-infra-ce58` à `812a1e94` et `feature/challenges-and-recap`. Chaque fichier est compté une fois. La version anglaise est une traduction de relecture, pas un second texte adopté. Le français prévaut, selon `docs/juridique/README.md`.

Aucun de ces fichiers n’écrit une dénomination légale, un NEQ ou une cession. Les passages `[À COMPLÉTER : dénomination légale…]` laissent le titulaire vide. Ce dossier n’établit donc pas le titulaire.

### Index déjà présent

| Fichier                    | Blob                                       | Nature                                 | Titulaire établi |
| -------------------------- | ------------------------------------------ | -------------------------------------- | ---------------- |
| `docs/juridique/README.md` | `2950a1837d26314a71f51f1299aa45d503308228` | index des brouillons, 24 décembre 2026 | non              |

### Brouillons déjà présents, à faire relire

| Pièce                        | Français, blob                                                               | Anglais, blob                                                           | `[À COMPLÉTER]` fr / en | Publié selon le README                  |
| ---------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------- | --------------------------------------- |
| Politique de confidentialité | `politique-confidentialite.fr.md` `348a57d001341afc8d9284e008b4d93f36585366` | `privacy-policy.en.md` `2b772c15ff6b1414e3725c3222b0499d6984574c`       | 12 / 12                 | non ; le site garde une version courte  |
| Conditions d’utilisation     | `conditions-utilisation.fr.md` `243201aa50ed464941b7740be0ebfec9a345fe7e`    | `terms-of-use.en.md` `2b05238724076c07b9e00378167f0701e8971722`         | 5 / 5                   | non ; le site garde une version courte  |
| Règles pour les mineurs      | `regles-mineurs.fr.md` `d25a421cd877335647d2f3d469216c16ccceacbb`            | `minors-policy.en.md` `4e7217f68ceb91442d340c643392b0545636b72a`        | 2 / 2                   | aucune page                             |
| Registre des traitements     | `registre-traitements.fr.md` `c35ccebd45040471e2d4be607c78b139747e2042`      | `record-of-processing.en.md` `4f7b9ec1895530ff973b1ad980ee48f5b55cbe07` | 8 / 8                   | document interne, non publié            |
| Évaluation vie privée        | `efvp.fr.md` `4ca147673ad211f5abfd44fec5d66f6d8b0908cf`                      | `pia.en.md` `6ebb3d4f7f43366e1d319f9d3980cc9b139f3268`                  | 0 / 0                   | document interne, à compléter et signer |

Chaque brouillon porte la mention de brouillon et « Ne pas publier tel quel », ou l’équivalent anglais. L’EFVP écrit qu’elle ne remplace pas l’évaluation que la personne responsable doit signer.

### Textes déjà servis, hors de ce dossier

Ces textes existent dans le code. Ils ne sont pas des fichiers de `docs/juridique/`. Ils ne sont pas additionnés aux onze fichiers. Ils n’établissent pas non plus le titulaire.

| Texte                      | Où il est écrit           | Blob du fichier source                     | Ce qu’il est                                                                            |
| -------------------------- | ------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------- |
| `/legal/confidentialite`   | `lib/contenu/runax.ts`    | `864440ff7856f92663d9e9df92627663de8e6a0b` | version courte ; étiquette « Modèle à faire valider par un juriste avant publication. » |
| `/legal/conditions`        | `lib/contenu/runax.ts`    | même fichier                               | version courte ; même étiquette                                                         |
| traduction anglaise courte | `lib/contenu/legal-en.ts` | `df8ac8b0f9bc6d2fdeef21248ea721a7d34bffb8` | traduction de la version courte                                                         |

`POLITIQUE_VERSION` dans `lib/domain/comptes.ts` vaut `2026-12-24`. Cette version n’est pas une preuve de titularité.

## Suivi de conformité, hors des brouillons juridiques

Relevé du 31 décembre 2026, 10 h 26 HNE. Ces deux fichiers existent déjà. Ils sont comptés une fois chacun. Ils ne sont pas additionnés aux onze fichiers de `docs/juridique/`. Ils ne sont pas des textes adoptés. Ils n’établissent pas le titulaire.

| Fichier               | Blob sur cette branche, A `9f85a63c` et B `d938f390` | Blob sur C `e9f66a0c` et `feature/challenges-and-recap` | Ce qu’il est                                                                                           |
| --------------------- | ---------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `docs/conformite.md`  | `96977bc5d8541e1f39ae9a6c379ffc40e9b715d3`           | même blob                                               | suivi de ce qui est en place et de ce qui reste ; 327 lignes ; renvoie aux brouillons sans les adopter |
| `docs/a-confirmer.md` | `93c7c822a74b1d713779cbba5a73a6e1abcf013f`           | `25fb8b9c1a877cada2373b044994f08e4d96881c`              | points encore à confirmer ; 167 lignes ; sept cases encore ouvertes sur cette branche                  |

Les deux blobs de `docs/a-confirmer.md` sont deux versions du même fichier, pas deux actifs. La seule différence lue est la case du délai Stripe : encore « à fixer » sur cette branche, cochée à 10 s sur C, paiement toujours coupé. `docs/a-confirmer.md` cite encore `POLITIQUE_VERSION` `2026-12-13`, alors que `lib/domain/comptes.ts` vaut `2026-12-24`. Cette citation n’est pas corrigée ici : le fichier source reste hors de `docs/operations/`.

`docs/conformite.md` dit lui-même qu’il ne remplace pas un avis juridique. Les brouillons qu’il cite restent dans `docs/juridique/`, inventoriés plus haut, sans double compte.

## Procédures internes, hors des brouillons juridiques

Relevé du 31 décembre 2026, 10 h 33 HNE. Trois fichiers. Mêmes blobs sur cette branche, A `10b9e85e`, B `d938f390`, C `4a223205` et `feature/challenges-and-recap`. Comptés une fois chacun. Ils ne sont pas additionnés aux onze fichiers de `docs/juridique/`, ni à `docs/conformite.md`, ni à `docs/a-confirmer.md`. Chaque fichier se déclare brouillon interne à faire valider. Aucun n’établit le titulaire. Les pages courtes déjà servies restent celles inventoriées plus haut : `lib/contenu/runax.ts` blob `864440ff`, `lib/contenu/legal-en.ts` blob `df8ac8b0`, identiques sur A, B et C.

| Fichier                                        | Blob                                       | Lignes | Lignes avec un manque entre crochets | Ce qu’il est                               |
| ---------------------------------------------- | ------------------------------------------ | ------ | ------------------------------------ | ------------------------------------------ |
| `docs/procedures/demandes-droits.md`           | `412ad4eba5d1926b4881e2eb3951ed993398f4cb` | 154    | 15                                   | demandes d’exercice des droits ; brouillon |
| `docs/procedures/incidents-confidentialite.md` | `f6798f6bc0a1188bbce8a268a11e4cec2f2e7c16` | 167    | 18                                   | incidents de confidentialité ; brouillon   |
| `docs/procedures/moderation.md`                | `45d5ac8f7940acd9b16d79ae53c75b25560f799b` | 129    | 13                                   | modération de la communauté ; brouillon    |

Les manques lus comprennent la personne responsable, les délais et la liste des personnes de modération. `docs/a-confirmer.md` demande déjà qu’aucune modération ne soit ouverte avant validation de ces procédures.

## Autres fichiers de `docs/` présents sur cette branche

Relevé du 31 décembre 2026, 10 h 42 HNE. Cette branche contient 69 fichiers sous `docs/`. Les zones déjà inventoriées restent comptées une fois : `docs/operations/` (13 fichiers), `docs/juridique/` (11), `docs/valuation/` (10), `docs/procedures/` (3), plus les onze fichiers déjà nommés dans le tableau « Documentation déjà présente ». Les 21 fichiers ci-dessous n’étaient pas encore nommés un par un. Chacun est compté une fois. Aucun n’établit le titulaire.

| Fichier                                        | Blob sur cette branche                     | Même blob sur A `7a82bd71`, B `6b1808c9` et C `d662ff85`       |
| ---------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------- |
| `docs/api.md`                                  | `68c1e7a27bff57ed38c155396e9874a99f129592` | oui                                                            |
| `docs/application-installable.md`              | `b168f36e0db73982e38ef3f2d799078009aee867` | oui                                                            |
| `docs/archives/runax-logo-officiel.svg`        | `1fab371c8c8092b4cb1863b2c6a520c2023b72cc` | oui                                                            |
| `docs/audit-phases.md`                         | `c908084dca111979c0fd3fd35faa3a19bf144f72` | oui                                                            |
| `docs/challenges-verification.md`              | `7aa1ce366eb93b3ce0a9deda960da44a8b9467ba` | oui                                                            |
| `docs/challenges.md`                           | `85e0620c1caef531f3f1538f3d84b3b9ede9f3ae` | oui                                                            |
| `docs/clubs.md`                                | `9922b356114b140f9eafb535ab061c2d437661eb` | oui                                                            |
| `docs/connecteurs.md`                          | `2bcf2e8434b6af38ad4ac919320d4df784b2e93f` | oui                                                            |
| `docs/cout-hebergement.md`                     | `19a13cf31d8234aa9003060776f4c3ab9be56894` | oui                                                            |
| `docs/decisions.md`                            | `2db11d007a3fb68fada1c15ddfcf0f8394b2c1e5` | non : A, B et C ont `fc097f3fe61f4c72ef4da70299abea0f009837ba` |
| `docs/directive-internationale.md`             | `20072fef2c8fa4315eeada98ae58286cbd32de3f` | oui                                                            |
| `docs/feuille-de-route.md`                     | `887def55c33cac211a99e5d07d7e8139631b6437` | oui                                                            |
| `docs/indicateurs.md`                          | `cc3dc55d630a1b38e2b98b62bbd499e4a692b39a` | oui                                                            |
| `docs/liste-controle-manuelle.md`              | `f075b2a92f65baa35c8e84e4eaf551da013df1a2` | oui                                                            |
| `docs/livraison-challenges.md`                 | `7d71429f27a68cdd6708dab03ec78fda0a7b12e8` | oui                                                            |
| `docs/migration-donnees.md`                    | `3e6c087050f8097ca651a8edc36da29e3a4e3692` | oui                                                            |
| `docs/partenaires.md`                          | `83002e6c9076988308da4fb67376d305bb5f8f31` | oui                                                            |
| `docs/plan-de-fusion.md`                       | `a02fb411e5b420a5d0546b2ae9f83d957f9763b4` | oui                                                            |
| `docs/plans/2026-12-24-challenges-et-bilan.md` | `6f8ffdfa4c7eda7909478d6b0e3ea57cb8ac90e5` | oui                                                            |
| `docs/recap.md`                                | `cc63cb7aa1a7c4671c5aeded244ec43eddeffb5b` | oui                                                            |
| `docs/reprise-a.md`                            | `60d85799e0c50b2db6c34953e6c35bf5f7bfecb3` | non : A, B et C ont `80c747127bc6a439e8b6db7b37ff34aaacc9b8c4` |

`docs/archives/runax-logo-officiel.svg` est un fichier d’archive de 1 819 octets. Sa présence dans le dépôt n’établit ni la titularité du logo, ni sa publication sur le site servi.

`docs/decisions.md` et `docs/reprise-a.md` sont deux versions d’un même fichier chacun, pas deux actifs. Sur A, `docs/decisions.md` ajoute la décision du 26 décembre 2026 sur l’intelligence d’entraînement et le secret du second facteur. `docs/reprise-a.md` y dit que `/mon-espace/intelligence` existe et qu’aucun des huit moteurs n’est déclaré terminé.

Dans `docs/valuation/`, déjà nommé comme zone, sept fichiers ont le même blob sur cette branche et sur A. Deux divergent : `replacement-cost.md` (`3b089035` ici, `779d986d` sur A) et `synthese.md` (`71ccf64a` ici, `e27787a7` sur A). `consolidation-sources.md` n’existe que sur cette branche. Sur cette branche, `replacement-cost.md` retient encore 125 000 $. Sur A, le même fichier retient encore 125 000 $ et cite 213 750 $ comme autre estimation, sans les additionner. 500 000 $ reste une cible.

## Fichiers de `docs/` absents de cette branche

Ces fichiers existent sur d’autres têtes. Ils ne sont pas copiés ici. Chacun est compté une fois, même s’il est relu sur plusieurs branches.

| Fichier                                    | Présent sur                 | Blob                                       |
| ------------------------------------------ | --------------------------- | ------------------------------------------ |
| `docs/ai-architecture.md`                  | A, B et C                   | `acad3918160140eecce6b922fe413918ada94e35` |
| `docs/backlog-benex.md`                    | A, B et C                   | `c077e99871753c9643837fe24caa7ac43e1a1ced` |
| `docs/consolidation-pr.md`                 | A, B et C                   | `cb60e0dceda1292da6581e38898da513e1a8c639` |
| `docs/known-limitations.md`                | A, B et C                   | `f0f19ca9695e54d39909e334b77178953b1d0026` |
| `docs/preparation-boutiques.md`            | A, B et C                   | `778845e39a81f8e8369ff2c22096a2eca0ad37e0` |
| `docs/preproduction.md`                    | A, B et C                   | `4046b6baf6c79d1dfd668bc43ce977fae22d85af` |
| `docs/sports-science-methodology.md`       | A, B et C                   | `ebd149ed0fbdf12dc569797487a1e91a1eb0ca30` |
| `docs/preproduction/README.md`             | C seulement parmi ces têtes | `c31018570ad5ef1d29af9c5f7c4f4c213da190ac` |
| `docs/preproduction/coaching-droits.md`    | C seulement                 | `47282a81288ad3f41c3895ebf7dfa23ba3538c79` |
| `docs/preproduction/commercialisation.md`  | C seulement                 | `27e6f84dedfbbf027c62b0dae1f591ae2bf8aaed` |
| `docs/preproduction/facturation.md`        | C seulement                 | `73e915f46ee27b567f70efdbb3fdd3b62abdb797` |
| `docs/preproduction/hebergement.md`        | C seulement                 | `0a8533a9acf17b1addf89af0e4a716b900afb6f5` |
| `docs/preproduction/integrations.md`       | C seulement                 | `19e46b535a6c36f8c6b274ce53f2d42075fd5ffd` |
| `docs/preproduction/registre-decisions.md` | C seulement                 | `f0435ec5686a5fdfda1379ffb9429d8a117bd713` |
| `docs/preproduction/sante.md`              | C seulement                 | `4ca4da30de13efadfa61531db4b3f68f85d2bc8a` |
| `docs/preproduction/surveillance.md`       | C seulement                 | `e6439830f73794de6113050689d40ff931f46239` |

`docs/preparation-boutiques.md` dit qu’aucune application native n’est livrée. Les fichiers de `docs/preproduction/` du pôle C ne prouvent pas une préproduction validée ni un déploiement.

## Site public observé, hors écriture

Le 31 décembre 2026 vers 10 h 07 HNE, `https://runax.ca/` répond 200, serveur `railway-hikari`, titre « RUNAX — Apprendre à courir, s'entraîner avec méthode », sans Shopify dans le HTML lu. `/legal/licences` et `/licences/inter-OFL-1.1.txt` répondent 401, `Basic realm="Recette RUNAX"`. `https://www.runax.ca` répond 301 vers `https://runax.ca/` avec encore des en-têtes Shopify. Le pôle E n’a rien déployé et n’a pas modifié le site. Cette lecture ne prouve ni la titularité, ni une mise en production autorisée, ni la présence des notices OFL sur le site servi.

## Ce que cet inventaire ne fait pas

- Il ne choisit pas un titulaire.
- Il n’additionne pas 125 000 $ et 213 750 $.
- Il ne présente pas 500 000 $ comme acquis.
- Il ne compte pas deux fois les mêmes polices, les mêmes notices ou le même verrou npm.
- Il ne modifie pas `docs/valuation/consolidation-sources.md`.
- Il ne recopie pas les inventaires Codex déjà écrits sur leurs branches.
- Il ne compte pas la traduction anglaise d’un brouillon comme un second texte adopté.
- Il ne traite pas les pages courtes `/legal/confidentialite` et `/legal/conditions` comme les brouillons de `docs/juridique/`.
- Il ne compte pas `docs/conformite.md` ni `docs/a-confirmer.md` comme des fichiers de `docs/juridique/`.
- Il ne compte pas les deux blobs de `docs/a-confirmer.md` comme deux documents.
- Il ne compte pas les trois procédures comme des brouillons de `docs/juridique/`, ni comme des procédures adoptées.
- Il ne compte pas deux fois un fichier déjà nommé, ni deux versions d’un même fichier comme deux actifs.
- Il ne copie pas ici les fichiers de `docs/` présents seulement sur A, B ou C.
