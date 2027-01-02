# Audit d’accessibilité WCAG 2.1 AA

GROK-49, responsabilité 53. Base `40e88079`. Moteur : `@axe-core/playwright`, règles `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`.

Parcours : `tests/e2e/audit-accessibilite.spec.ts`, projets Playwright `chromium` (bureau) et `mobile` (Pixel 7).

La CI n’échoue que sur une **nouvelle** violation d’impact `critical` absente de `tests/e2e/audit-accessibilite-base.json`. Les autres impacts sont consignés ici, sans bloquer les autres agents.

## Relevé local (2 janvier 2027, build de cette branche)

Aucune violation WCAG 2.1 AA sur les pages parcourues, bureau et mobile.

| Page                          | Bureau | Mobile | Gravité |
| ----------------------------- | ------ | ------ | ------- |
| `/`                           | 0      | 0      | —       |
| `/espaces`                    | 0      | 0      | —       |
| `/apprendre`                  | 0      | 0      | —       |
| `/abonnement`                 | 0      | 0      | —       |
| `/compte/connexion`           | 0      | 0      | —       |
| `/compte/inscription`         | 0      | 0      | —       |
| `/faq`                        | 0      | 0      | —       |
| `/contact`                    | 0      | 0      | —       |
| `/legal/confidentialite`      | 0      | 0      | —       |
| `/communaute`                 | 0      | 0      | —       |
| `/mon-espace`                 | 0      | 0      | —       |
| `/mon-espace/sorties`         | 0      | 0      | —       |
| `/mon-espace/profil`          | 0      | 0      | —       |
| `/mon-espace/confidentialite` | 0      | 0      | —       |
| `/mon-espace/plans`           | 0      | 0      | —       |

Preuve : `npx playwright test tests/e2e/audit-accessibilite.spec.ts` → 4 réussis (2 projets × pages publiques et membre).

## Limites

- Pages hors de cette liste (administration, coach, laboratoire, anglais `/en`) : déjà couvertes en partie par les parcours existants (`verifierAccessibilite`, WCAG 2.2 AA), non rejouées ici.
- axe ne remplace pas un essai clavier, lecteur d’écran ou zoom 400 %.
- Agent suggéré si une nouvelle violation apparaît : GROK-05 (interface) pour le rendu, GROK-49 pour le spec.

## Baseline

`tests/e2e/audit-accessibilite-base.json` : liste vide. Toute violation critique future fera échouer le spec.
