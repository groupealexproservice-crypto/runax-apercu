# Inventaire des pièces de patrimoine déjà présentes

Date initiale : 26 décembre 2026, 15 h 49 HNE. Actualisation : 31 décembre 2026, 10 h 07 HNE. Branche : `feature/benex-pole-e-operations`, tête de départ `1040ddee`. Suite de E-01. Cet inventaire liste des pièces déjà dans le dépôt. Il n’établit aucun titulaire juridique qui n’est pas écrit. Il n’additionne aucune estimation. Un même fichier, relu sur plusieurs branches, reste un seul actif.

## Titulaire

Sur cette branche, `docs/valuation/intellectual-property.md` écrit : propriétaire juridique **non établi**. Aucun fichier `LICENSE`, aucune cession, aucun NEQ. Le nom BENEX ATHLETIC et le fondateur nommé dans la directive ne sont pas, à eux seuls, une preuve de titularité. Relu le 31 décembre 2026 : `LICENSE` toujours absent de `feature/benex-pole-e-operations`, de `feature/grok-super-lab-a` et de `feature/challenges-and-recap`. `package.json` déclare `private: true` et aucun champ `license`. Le champ `license` de la racine de `package-lock.json` est absent. `private: true` n’est pas une licence.

## Documentation déjà présente

| Zone                    | Pièces lues                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Architecture et produit | `docs/architecture.md`, `docs/architecture-benex.md`, `docs/feature-inventory.md`, `docs/intelligence-moteurs.md`            |
| Exploitation            | `docs/passation.md`, `docs/deploiement.md`, `docs/mise-en-ligne.md`, `docs/mise-en-ligne-runax-ca.md`, `docs/sauvegardes.md` |
| Conformité              | `docs/conformite.md`, `docs/juridique/`                                                                                      |
| Valorisation            | `docs/valuation/` y compris `consolidation-sources.md`                                                                       |
| Coordination            | `docs/operations/`                                                                                                           |

`docs/operations/patrimoine-inventaire.md` a le même blob `09b5462b` sur cette branche et sur `feature/challenges-and-recap` avant cette actualisation. La copie déjà fusionnée n’est pas un second inventaire.

## Propriété intellectuelle déclarée dans le dépôt

| Élément                       | Où c’est écrit                            | Droit établi              |
| ----------------------------- | ----------------------------------------- | ------------------------- |
| Code TypeScript et SQL        | dépôt                                     | non établi                |
| Méthodes Riegel, Foster, ACWR | `docs/valuation/intellectual-property.md` | non exclusif              |
| Nom public                    | `lib/ecosysteme/marque.ts`                | non établi                |
| Brouillons juridiques         | `docs/juridique/README.md`                | brouillons à faire relire |
| Documentation                 | `docs/`                                   | non établi                |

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

## Site public observé, hors écriture

Le 31 décembre 2026 vers 10 h 07 HNE, `https://runax.ca/` répond 200, serveur `railway-hikari`, titre « RUNAX — Apprendre à courir, s'entraîner avec méthode », sans Shopify dans le HTML lu. `/legal/licences` et `/licences/inter-OFL-1.1.txt` répondent 401, `Basic realm="Recette RUNAX"`. `https://www.runax.ca` répond 301 vers `https://runax.ca/` avec encore des en-têtes Shopify. Le pôle E n’a rien déployé et n’a pas modifié le site. Cette lecture ne prouve ni la titularité, ni une mise en production autorisée, ni la présence des notices OFL sur le site servi.

## Ce que cet inventaire ne fait pas

- Il ne choisit pas un titulaire.
- Il n’additionne pas 125 000 $ et 213 750 $.
- Il ne présente pas 500 000 $ comme acquis.
- Il ne compte pas deux fois les mêmes polices, les mêmes notices ou le même verrou npm.
- Il ne modifie pas `docs/valuation/consolidation-sources.md`.
- Il ne recopie pas les inventaires Codex déjà écrits sur leurs branches.
