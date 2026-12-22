import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Écart minimal, en pixels, entre deux blocs posés l'un sous l'autre. */
const ECART_MINIMAL = 8;
/** Écart minimal avant un titre ou une section : ils se détachent de ce qui précède, plus que du texte ordinaire. */
const ECART_AVANT_TITRE = 24;

/**
 * Accessibilité et lisibilité de l'écran affiché, à vérifier dans chacun de ses états : aucune violation WCAG 2.2 AA ni
 * des bonnes pratiques d'axe (titres sans niveau sauté, zones de la page nommées une seule fois…), aucun bloc collé au
 * précédent, aucune valeur décalée de son libellé.
 */
export async function verifierAccessibilite(page: Page): Promise<void> {
  // Après une navigation côté client (action de formulaire), on attend le titre de la page avant l'analyse.
  await expect(page).toHaveTitle(/RUNAX/);
  const resultat = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const violations = resultat.violations.map(
    ({ id, nodes }) => `${id} : ${nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(violations).toEqual([]);
  expect(await defautsEspacement(page)).toEqual([]);
}

/**
 * Blocs trop proches du précédent. Titres, paragraphes et listes n'ont pas de marge à eux (app/styles/base.css) : un
 * bloc ajouté hors du rythme de sa page colle à son voisin, et rien d'autre ne le signale. Sont lus le conteneur de
 * chaque page, les zones mises à jour sur place (role="status", dont le minuteur) et, dans les écrans de compte, de Mon
 * espace, de la communauté et de l'équipe (« pile », app/styles/espace.css), chaque bloc à l'intérieur. Restent serrés
 * exprès : le fil d'Ariane et le surtitre, un libellé et sa valeur (dt, dd), un résumé (summary), qui porte sa propre
 * hauteur.
 */
async function defautsEspacement(page: Page): Promise<string[]> {
  return page.evaluate(
    ({ minimum, avantTitre }) => {
      const empile = (element: Element) => {
        const { display, position, visibility } = getComputedStyle(element);
        const { width, height } = element.getBoundingClientRect();
        const affiche = display !== 'none' && visibility !== 'hidden' && width * height > 0;
        return affiche && !display.startsWith('inline') && position !== 'absolute' && position !== 'fixed';
      };
      const nom = (element: Element) => {
        const texte = (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
        return `${element.tagName.toLowerCase()} « ${texte} »`;
      };
      const defauts: string[] = [];
      const parents = document.querySelectorAll(
        'main :is(.wrap, .wrap--narrow, [role="status"]), .pile :is(section, article, form, div, li, details)',
      );
      for (const parent of parents) {
        const blocs = [...parent.children].filter(empile);
        blocs.slice(1).forEach((bloc, rang) => {
          const precedent = blocs[rang]!;
          const place = bloc.getBoundingClientRect();
          const avant = precedent.getBoundingClientRect();
          if (bloc.matches('dt + dd') && Math.abs(place.left - avant.left) >= 1) {
            defauts.push(`${nom(bloc)} : décalé de ${Math.round(place.left - avant.left)} px sous son libellé`);
          }
          // Deux blocs côte à côte (boutons, cases d'une grille) ne se suivent pas de haut en bas.
          if (precedent.matches('nav, dt, summary') || place.top < avant.bottom - 1) return;
          const detache =
            bloc.matches('.pile > :is(h2, section), .pile > section > h3') || precedent.matches('.pile > section');
          const ecart = place.top - avant.bottom;
          // Le demi-pixel couvre les arrondis du navigateur.
          if (ecart < (detache ? avantTitre : minimum) - 0.5) {
            defauts.push(`${nom(precedent)} puis ${nom(bloc)} : ${Math.round(ecart)} px`);
          }
        });
      }
      return defauts;
    },
    { minimum: ECART_MINIMAL, avantTitre: ECART_AVANT_TITRE },
  );
}
