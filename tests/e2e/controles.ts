import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Écart minimal, en pixels, entre deux blocs posés l'un sous l'autre. */
const ECART_MINIMAL = 8;
/** Écart minimal avant un titre ou une section : ils se détachent de ce qui précède, plus que du texte ordinaire. */
const ECART_AVANT_TITRE = 24;
/** Plus petite largeur où tout doit rester lisible (WCAG 2.2, 1.4.10) : celle aussi d'un écran de 1280 px agrandi à 400 %. */
const LARGEUR_MINIMALE = 320;

/**
 * Première visite d'un navigateur : refuse les témoins, puis attend que l'application retire le bandeau de la page. Le
 * bandeau répond avant elle ; sans cette attente, la suite du parcours pourrait agir sur une page pas encore prête.
 */
export async function refuserTemoins(page: Page, bouton = 'Tout refuser'): Promise<void> {
  await page.getByRole('button', { name: bouton }).click();
  await expect(page.locator('section.cookie')).toHaveCount(0);
}

/**
 * Accessibilité et lisibilité de l'écran affiché, à vérifier dans chacun de ses états : aucune violation WCAG 2.2 AA ni
 * des bonnes pratiques d'axe (titres sans niveau sauté, zones de la page nommées une seule fois…), aucun bloc collé au
 * précédent, aucune valeur décalée de son libellé, aucun texte ni bouton coupé, même sur un écran de 320 px.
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
  expect(await contenusCoupes(page)).toEqual([]);
}

/**
 * Textes, champs et boutons coupés par le bord de l'écran ou d'un bloc qui cache ce qui en sort, et mots de titre
 * coupés en deux. La page ne défile pas de côté (app/styles/base.css) : ce qui dépasse ne se lit nulle part, et axe ne
 * le signale pas. Contrôlé à la largeur du parcours et, sur téléphone, à 320 px. Un tableau large, lui, défile dans son
 * cadre (.table-wrap).
 */
async function contenusCoupes(page: Page): Promise<string[]> {
  const taille = page.viewportSize();
  if (!taille) return [];
  const defauts = await lireContenusCoupes(page, taille.width);
  if (taille.width < 600) {
    await page.setViewportSize({ width: LARGEUR_MINIMALE, height: taille.height });
    defauts.push(...(await lireContenusCoupes(page, LARGEUR_MINIMALE)));
    await page.setViewportSize(taille);
  }
  return defauts;
}

function lireContenusCoupes(page: Page, largeur: number): Promise<string[]> {
  return page.evaluate((largeur) => {
    const defauts: string[] = [];
    for (const element of document.querySelectorAll('body *')) {
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      if (element.closest('[aria-hidden="true"], .visually-hidden, .skip-link, .table-wrap')) continue;
      // Les lignes du texte lui-même : un bloc peut tenir dans l'écran et son texte en sortir.
      const boites = [...element.childNodes]
        .filter((noeud) => noeud.nodeType === Node.TEXT_NODE && noeud.textContent?.trim())
        .flatMap((noeud) => {
          const lignes = document.createRange();
          lignes.selectNodeContents(noeud);
          return [...lignes.getClientRects()];
        });
      if (element.matches('a, button, input, select, textarea, summary, img, video')) {
        boites.push(element.getBoundingClientRect());
      }
      if (boites.length === 0) continue;

      let [gauche, droite, haut, bas] = [0, largeur, -Infinity, Infinity];
      for (let bloc: Element | null = element; bloc && bloc !== document.body; bloc = bloc.parentElement) {
        const { display, overflowX, overflowY, position } = getComputedStyle(bloc);
        if (overflowX !== 'visible' && display !== 'inline') {
          const bord = bloc.getBoundingClientRect();
          gauche = Math.max(gauche, bord.left);
          droite = Math.min(droite, bord.right);
          // En hauteur, un bloc qui défile (auto, scroll) montre tout.
          if (overflowY === 'hidden' || overflowY === 'clip') {
            haut = Math.max(haut, bord.top);
            bas = Math.min(bas, bord.bottom);
          }
        }
        if (position === 'fixed') break;
      }
      // Tolérance d'un pixel sur les côtés (arrondis), de deux en hauteur (jambages d'une ligne serrée).
      const coupee = boites.find(
        ({ left, right, top, bottom }) =>
          right - left >= 1 && (left < gauche - 1 || right > droite + 1 || top < haut - 2 || bottom > bas + 2),
      );
      if (coupee) {
        const texte = (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
        const cote = (debut: number, fin: number) => `${Math.round(debut)} à ${Math.round(fin)} px`;
        defauts.push(
          `écran de ${largeur} px, ${element.tagName.toLowerCase()} « ${texte} » coupé : de ` +
            `${cote(coupee.left, coupee.right)} pour ${cote(gauche, droite)}`,
        );
      }

      // Un mot de titre plus long que sa ligne se coupe en deux, sans trait d'union : le titre est trop grand.
      if (!element.closest('h1, h2, h3, h4')) continue;
      for (const noeud of element.childNodes) {
        if (noeud.nodeType !== Node.TEXT_NODE) continue;
        for (const mot of (noeud.textContent ?? '').matchAll(/[\p{L}\p{N}]+/gu)) {
          const place = document.createRange();
          place.setStart(noeud, mot.index);
          place.setEnd(noeud, mot.index + mot[0].length);
          const lignes = new Set([...place.getClientRects()].map(({ top }) => Math.round(top)));
          if (lignes.size > 1) defauts.push(`écran de ${largeur} px, titre : mot « ${mot[0]} » coupé en deux`);
        }
      }
    }
    return defauts;
  }, largeur);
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
