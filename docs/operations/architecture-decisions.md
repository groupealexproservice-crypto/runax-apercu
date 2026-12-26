# Décisions d’architecture et de coordination

Ce registre consigne les décisions de travail. Il ne remplace pas `docs/decisions.md` ni `docs/architecture-benex.md`. Une décision ici n’est pas une fusion Git.

Relevé : 26 décembre 2026, 15 h 42 HNE. Relecture : 15 h 44 HNE.

## AD-001 — Mémoire commune dans `docs/operations/`

- Date : 26 décembre 2026.
- Décision : `docs/operations/` est la mémoire commune des agents, y compris Grok, Claude et ChatGPT.
- Motif : le dossier était absent de `ded0c00`, de `e40afc7`, de `main`, de `gh-pages` et des autres branches vérifiées.
- Conséquence : chaque pôle lit ce dossier avant d’écrire, puis y dépose sa passation.

## AD-002 — Cinq pôles, cinq branches, pas d’écrasement

- Date : 26 décembre 2026.
- Décision : la production parallèle suit les cinq pôles nommés dans `agent-registry.md`.
- Branches : A `feature/grok-super-lab-a` ; B `feature/benex-pole-b-produit` ; C `feature/benex-pole-c-infra` ; D `feature/benex-pole-d-qualite` ; E `feature/benex-pole-e-operations`.
- Interdit : pousser sur `feature/grok-super-lab-a`, `feature/challenges-and-recap`, `main` ou `gh-pages` depuis les pôles B à E ; écraser une autre branche.

## AD-003 — Deux estimations internes, jamais fusionnées

- Date : 26 décembre 2026.
- Décision : 125 000 $ et 213 750 $ restent deux estimations internes distinctes. Aucune moyenne, aucun remplacement de l’une par l’autre.
- 125 000 $ CA : coût de remplacement estimé sur `ded0c00ff3594e1d9d6c2e5c20da86247cd4f338`, méthode départementale, `docs/valuation/replacement-cost.md` et `docs/valuation/synthese.md`. `synthese.md` existe sur `ded0c00` et est absent de `e40afc7`.
- 213 750 $ CA : coût de remplacement estimé sur `e40afc761d842e08488c746cfd5a69bbeefda728`, 1 710 h × 125 $ CA, `docs/valuation/replacement-cost.md`.
- 500 000 $ CA : cible stratégique. Ce n’est pas une valeur acquise, ni sur `ded0c00`, ni sur `e40afc7`.
- Revenus vérifiés dans ces dossiers : 0 $.
- Audit indépendant : aucun.

## AD-004 — Préserver les travaux validés

- Date : 26 décembre 2026.
- Décision : la PR nº 24, fusionnée à 15 h 39 HNE dans `feature/challenges-and-recap` (tête `e40afc7`), est un travail livré sur cette branche. Le pôle E ne la réécrit pas et ne la fusionne pas dans `feature/grok-super-lab-a`.
- `ded0c00` et `e40afc7` ne sont ancêtres l’un de l’autre. Leur base commune lue est `d5ea6a093707781f6c8e656d857feb7519f32a85`.
- La PR nº 22 reste ouverte. Relecture du 26 décembre 2026 vers 15 h 44 HNE : `mergeable: false`, `mergeable_state: dirty`, tête `ded0c00`, base `feature/challenges-and-recap` (`e40afc7`). Contrôle de 15 h 54 HNE : branche A encore lue à `ded0c00`. Relecture de cet agent à 15 h 56 HNE : tête `8dfd4228`, `mergeable: true`, `unstable`. Le pôle E ne fusionne pas.

## AD-005 — Pas de production avec un contrôle obligatoire en échec

- Date : 26 décembre 2026.
- Décision : aucune mise en production sur `runax.ca` tant qu’une anomalie bloquante ou un contrôle obligatoire n’est pas réussi.
- État lu : `runax.ca` sert encore la boutique Shopify. Ce lot ne modifie ni le DNS, ni la boutique, ni l’hébergement.

## AD-006 — Les huit moteurs restent incomplets tant que le code le dit

- Date : 26 décembre 2026.
- Source : `docs/intelligence-moteurs.md` sur `ded0c00`.
- Décision : aucun document d’opérations ne présente les huit moteurs comme terminés.

## AD-007 — Titulaire des droits

- Sur `ded0c00`, `docs/valuation/intellectual-property.md` indique un propriétaire juridique non établi.
- Sur `e40afc7`, le registre des actifs indique « BENEX ATHLETIC, titulaire déclaré », sans avis juridique indépendant.
- Décision de coordination : ne pas fusionner ces deux lectures. L’établissement juridique reste une décision du fondateur (`decisions-fondateur.md`).

## AD-008 — Règle d’intégration, sans intégration

- Date : 26 décembre 2026, 15 h 45 HNE.
- Décision : l’ordre, les conflits, les contrôles obligatoires, l’interdiction de fusion dans `main` et l’interdiction d’écrasement sont écrits dans `integration-rules.md`.
- Le pôle E n’intègre aucune contribution. Il ne fusionne pas la PR nº 25.

## AD-009 — Consolidation des sources, sans nouveau total

- Date : 26 décembre 2026, 15 h 46 HNE.
- Décision : `docs/valuation/consolidation-sources.md` compare `ded0c00`, `e40afc7` et `3e142bc`.
- 125 000 $ CA, 213 750 $ CA et « Non estimé » restent trois lectures distinctes. Aucune addition. Aucun choix du chiffre le plus élevé.
- Revenu vérifié : 0 $. Aucune évaluation indépendante. 500 000 $ CA reste une cible stratégique.
