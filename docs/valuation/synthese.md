# Synthèse de valorisation — distinctions

Date : 26 décembre 2026. Branche de lecture de ce lot : `cursor/phase2-integration-lot3`, départ `e2ec3f66`. Les montants ci-dessous ne sont pas recalculés.

Ce document est le tableau de bord interne détaillé. La PR #24 a aussi ajouté `/administration/valorisation`, réservée à l’équipe. Les deux registres restent distincts.

La page `/espaces` a reçu la classe `pile` déjà utilisée ailleurs : sans elle, le paragraphe d’introduction et la section des parcours se touchaient (0 px), et les parcours d’accessibilité de l’intégration continue échouaient. Ce n’est pas un nouveau design.

Les montants sont en dollars canadiens. Une estimation interne n’est pas une valeur de marché.

| Distinction                               | Montant ou état                                  | Preuve                                                                        |
| ----------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------- |
| Valeur cible stratégique                  | 500 000 $                                        | Directive maître, section 34. Objectif, pas une valeur acquise.               |
| Enveloppe de profondeur                   | 495 000 $ + réserve 5 000 $                      | Section 34. Ce n’est pas une autorisation de dépenser.                        |
| Coût de remplacement estimé, actifs bâtis | 125 000 $                                        | `replacement-cost.md`. Méthode départementale, arrondi vers le bas.           |
| Autre estimation interne, PR 24           | 213 750 $                                        | Estimation distincte. Elle n’est ni additionnée, ni moyennée, ni retenue ici. |
| Coûts prouvés par facture                 | aucun                                            | Sans preuve de coût et preuve technique, le total reste vide.                 |
| Montants de référence du protocole        | 150 000, 100 000, 75 000, 75 000, 50 000, 50 000 | Objectifs de référence. Ce ne sont pas des valeurs acquises.                  |
| Actifs effectivement construits           | voir `asset-register.md`                         | Code présent sur cette branche.                                               |
| Actifs juridiquement sécurisés            | aucun établi                                     | Dénomination légale à compléter. Aucun fichier de licence.                    |
| Actifs techniquement validés              | sous-ensemble de l’inventaire                    | Tests exécutés, listés dans `technical-due-diligence.md`.                     |
| Revenus commerciaux vérifiés              | 0 $                                              | Paiement fermé. Produit Shopify en brouillon. Aucun abonnement vérifié.       |
| Valeur estimée par un expert indépendant  | aucune                                           | `independent-audit.md`.                                                       |

## Pourquoi 500 000 $ n’est pas acquis

- L’enveloppe décrit la profondeur d’un écosystème encore incomplet : nutrition, marketplace, applications natives, paiement réel et connecteurs de montres ne sont pas livrés.
- Le coût de remplacement estimé des actifs bâtis est inférieur à l’enveloppe, et il reste une estimation interne.
- Aucun revenu, aucun utilisateur payant et aucune évaluation indépendante ne sont constatés.
- Le propriétaire juridique du code et de la marque n’est pas établi dans le dépôt.

## Documents

- `asset-register.md`
- `replacement-cost.md`
- `intellectual-property.md`
- `commercial-assets.md`
- `scientific-validation.md`
- `technical-due-diligence.md`
- `investor-readiness.md`
- `independent-audit.md`
