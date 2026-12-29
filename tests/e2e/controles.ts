import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';
import { autreTheme, type Theme } from '../../lib/theme';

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
 * des bonnes pratiques d'axe (titres sans niveau sauté, zones de la page nommées une seule fois…), un contraste
 * suffisant dans le thème sombre comme dans le clair, aucun bloc collé au précédent, aucune valeur décalée de son
 * libellé, aucun texte ni bouton coupé, aucun texte écrit sur un autre, même sur un écran de 320 px, et rien qui bouge
 * quand l'appareil demande moins d'animations.
 */
export async function verifierAccessibilite(page: Page): Promise<void> {
  // Après une navigation côté client (action de formulaire), on attend le titre de la page avant l'analyse.
  await expect(page).toHaveTitle(/RUNAX/);
  // Depuis le haut de la page. Plus bas, l'en-tête collant recouvre ce qui passe dessous, et axe le croit trop petit.
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  expect(await lireViolations(page, TOUTES_LES_REGLES)).toEqual([]);
  expect(await contrastesDansLAutreTheme(page)).toEqual([]);
  expect(await defautsEspacement(page)).toEqual([]);
  expect(await defautsDeLecture(page)).toEqual([]);
  expect(await defautsDeMouvement(page)).toEqual([]);
}

/**
 * Va jusqu'à un élément avec la seule touche Tab, comme une personne qui n'a pas de souris. À chaque arrêt, l'élément se
 * voit, son cadre aussi, et ni l'en-tête ni la barre du bas ne le recouvrent (WCAG 2.2, 2.4.7 et 2.4.11). Après un lien,
 * on attend d'abord la page qui porte l'élément : une touche partie sur l'ancienne se perdrait avec elle.
 */
export async function allerAuClavier(page: Page, cible: Locator): Promise<void> {
  await expect(cible).toBeVisible();
  for (let arret = 1; arret <= 120; arret++) {
    await page.keyboard.press('Tab');
    expect(await defautDeLArret(page), `arrêt ${arret}`).toBe('');
    if (await cible.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error('Cent vingt touches Tab sans arriver à l’élément attendu.');
}

/** Tous les défauts d'une page parcourue avec la touche Tab, du début à la fin. Sans défaut, la liste est vide. */
export async function defautsAuClavier(page: Page): Promise<string[]> {
  const defauts: string[] = [];
  for (let arret = 1; arret <= 200; arret++) {
    await page.keyboard.press('Tab');
    const defaut = await defautDeLArret(page);
    if (defaut === FIN_DE_PAGE) {
      expect(arret, 'arrêts au clavier').toBeGreaterThan(5);
      return defauts;
    }
    if (defaut !== '') defauts.push(`arrêt ${arret}, ${defaut}`);
  }
  throw new Error('Deux cents touches Tab sans sortir de la page.');
}

const FIN_DE_PAGE = 'le clavier a quitté la page';

function defautDeLArret(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const image = () => new Promise((suite) => requestAnimationFrame(suite));
    // Le défilement qui amène l'élément à l'écran peut être animé : on attend qu'il s'arrête.
    for (let place = Number.NaN; place !== scrollY; await image(), await image()) place = scrollY;
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || element === document.body) return 'le clavier a quitté la page';
    const etiquette = element instanceof HTMLInputElement ? element.labels?.[0]?.innerText : undefined;
    const texte = element.getAttribute('aria-label') ?? etiquette ?? element.innerText;
    const nom = `${element.tagName.toLowerCase()} « ${texte.trim().slice(0, 40)} »`;
    const { outlineStyle, outlineWidth } = getComputedStyle(element);
    if (outlineStyle === 'none' || parseFloat(outlineWidth) < 2) return `${nom} : aucun cadre`;
    // Un tableau plus haut que l'écran se juge sur sa part à l'écran ; un élément hors de l'écran n'en a aucune.
    const { left, top, right, bottom } = element.getBoundingClientRect();
    const [gauche, haut] = [Math.max(left, 0), Math.max(top, 0)];
    const [largeur, hauteur] = [Math.min(right, innerWidth) - gauche, Math.min(bottom, innerHeight) - haut];
    const seVoit =
      largeur > 0 &&
      hauteur > 0 &&
      [0.5, 0.1, 0.9].some((x) =>
        [0.5, 0.1, 0.9].some((y) => {
          const dessus = document.elementFromPoint(gauche + largeur * x, haut + hauteur * y);
          return dessus !== null && (element.contains(dessus) || dessus.contains(element));
        }),
      );
    return seVoit ? '' : `${nom} : caché ou recouvert`;
  });
}

/** Avec le réglage « moins d'animations » de l'appareil : aucune animation, transition ni défilement animé. */
async function defautsDeMouvement(page: Page): Promise<string[]> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const defauts = await page.evaluate(() => {
    const UNE_MILLISECONDE = 0.001;
    const dure = (valeur: string) => valeur.split(',').some((duree) => parseFloat(duree) > UNE_MILLISECONDE);
    const trouves = new Set<string>();
    for (const element of document.querySelectorAll('*')) {
      for (const partie of ['', '::before', '::after']) {
        const style = getComputedStyle(element, partie || null);
        const anime = style.animationName !== 'none' && dure(style.animationDuration);
        if (anime || dure(style.transitionDuration)) {
          trouves.add(`${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}${partie}`);
        }
      }
    }
    if (getComputedStyle(document.documentElement).scrollBehavior !== 'auto') trouves.add('défilement animé');
    return [...trouves];
  });
  await page.emulateMedia({ reducedMotion: null });
  return defauts.map((defaut) => `bouge encore : ${defaut}`);
}

/** Règles d'axe : par étiquettes (toutes celles de WCAG 2.2 AA et des bonnes pratiques) ou par nom. */
export type Regles = { type: 'tag' | 'rule'; values: string[] };

export const TOUTES_LES_REGLES: Regles = {
  type: 'tag',
  values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'],
};
/** Les deux règles qui lisent des couleurs. */
export const REGLES_DES_COULEURS: Regles = { type: 'rule', values: ['color-contrast', 'link-in-text-block'] };

/** Le moteur même de @axe-core/playwright, dans sa forme compacte. */
const MOTEUR_AXE = (() => {
  const requisParAxe = createRequire(createRequire(import.meta.url).resolve('@axe-core/playwright'));
  return readFileSync(requisParAxe.resolve('axe-core/axe.min.js'), 'utf8');
})();

interface Violation {
  id: string;
  nodes: { target: unknown[] }[];
}

/**
 * Violations de ces règles, chacune avec les éléments en cause. AxeBuilder ouvre une page vide à chaque analyse pour y
 * réunir les résultats des cadres (iframe), et recopie le moteur dans les deux pages : la moitié du temps des parcours y
 * passait. Une page sans cadre se lit sur place, avec le même moteur, les mêmes règles et les mêmes violations
 * (controles.spec.ts compare les deux) ; `resultTypes` n'abrège que les listes que personne ne lit ici, celles de ce qui
 * est conforme. Une page qui a un cadre garde AxeBuilder.
 */
export async function lireViolations(page: Page, regles: Regles): Promise<string[]> {
  if (page.frames().length > 1) return lireViolationsAvecCadres(page, regles);
  if (!(await page.evaluate(() => 'axe' in window))) await page.evaluate(MOTEUR_AXE);
  const violations = await page.evaluate(async (runOnly) => {
    const { axe } = window as unknown as {
      axe: { run(contexte: Document, options: object): Promise<{ violations: Violation[] }> };
    };
    const { violations } = await axe.run(document, { runOnly, resultTypes: ['violations'] });
    return violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => ({ target })) }));
  }, regles);
  return ecrireViolations(violations);
}

/** La même lecture par AxeBuilder, cadres compris. */
export async function lireViolationsAvecCadres(page: Page, { type, values }: Regles): Promise<string[]> {
  const analyse = new AxeBuilder({ page });
  const { violations } = await (type === 'tag' ? analyse.withTags(values) : analyse.withRules(values)).analyze();
  return ecrireViolations(violations);
}

function ecrireViolations(violations: Violation[]): string[] {
  return violations.map(({ id, nodes }) => `${id} : ${nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

/**
 * Le même écran dans l'autre thème (lib/theme.ts). Seules les couleurs changent : les deux règles d'axe qui les lisent
 * suffisent. Le thème de la visite est remis ensuite.
 */
async function contrastesDansLAutreTheme(page: Page): Promise<string[]> {
  const pose = await page.locator('html').getAttribute('data-theme');
  // La page hors ligne (public/hors-ligne.html), un fichier fixe, n'a qu'un thème.
  if (pose === null && (await page.locator('main.hors-ligne').count()) === 1) return [];
  if (pose !== 'sombre' && pose !== 'clair') return [`thème absent de la page : ${pose}`];
  const autre = autreTheme(pose);
  await poserTheme(page, autre);
  const violations = await lireViolations(page, REGLES_DES_COULEURS);
  await poserTheme(page, pose);
  return violations.map((defaut) => `thème ${autre}, ${defaut}`);
}

/** Change les couleurs sans passer par le bouton : le choix de la personne, gardé par le navigateur, ne bouge pas. */
async function poserTheme(page: Page, theme: Theme): Promise<void> {
  await page.evaluate((theme) => {
    // Une couleur en transition n'est pas encore celle du thème : il se pose sans transition. Attendre leur fin ne suffit
    // pas : Chromium laisse parfois la promesse « finished » d'une transition terminée sans réponse, et le parcours se
    // bloquait jusqu'à sa limite de temps.
    const sansTransition = new CSSStyleSheet();
    sansTransition.replaceSync('*, ::before, ::after { transition: none !important; }');
    document.adoptedStyleSheets.push(sansTransition);
    document.documentElement.dataset.theme = theme;
    // Lire une mesure applique les nouvelles couleurs à toute la page, avant de rendre leurs transitions aux éléments.
    void document.body.offsetHeight;
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((feuille) => feuille !== sansTransition);
  }, theme);
}

/**
 * Contenus coupés et textes qui se chevauchent, à la largeur du parcours et, sur téléphone, à 320 px. Axe ne signale ni
 * les uns ni les autres.
 */
async function defautsDeLecture(page: Page): Promise<string[]> {
  const taille = page.viewportSize();
  if (!taille) return [];
  const lire = async (largeur: number) => [
    ...(await lireContenusCoupes(page, largeur)),
    ...(await lireChevauchements(page, largeur)),
  ];
  const defauts = await lire(taille.width);
  if (taille.width < 600) {
    await page.setViewportSize({ width: LARGEUR_MINIMALE, height: taille.height });
    defauts.push(...(await lire(LARGEUR_MINIMALE)));
    await page.setViewportSize(taille);
  }
  return defauts;
}

/**
 * Textes, champs et boutons coupés par le bord de l'écran ou d'un bloc qui cache ce qui en sort, et mots de titre
 * coupés en deux. La page ne défile pas de côté (app/styles/base.css) : ce qui dépasse ne se lit nulle part. Un tableau
 * large, lui, défile dans son cadre (.table-wrap).
 */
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
 * Textes écrits l'un sur l'autre : un nom plus large que sa colonne déborde sur son voisin sans être coupé. Un bloc fixe
 * (en-tête, onglets du bas, assistant) passe au-dessus de la page qui défile : seuls les textes d'une même couche se
 * comparent. Deux lignes serrées d'un titre peuvent se toucher : il faut plus de la moitié de la hauteur d'une ligne.
 */
function lireChevauchements(page: Page, largeur: number): Promise<string[]> {
  return page.evaluate((largeur) => {
    interface Ligne {
      noeud: Node;
      couche: Element | null;
      place: DOMRect;
    }
    const lignes: Ligne[] = [];
    const textes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let noeud = textes.nextNode(); noeud; noeud = textes.nextNode()) {
      const element = noeud.parentElement;
      if (!element || !noeud.textContent?.trim()) continue;
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      if (element.closest('.visually-hidden, .skip-link, .table-wrap, select')) continue;
      let couche: Element | null = element;
      while (couche && !['fixed', 'sticky'].includes(getComputedStyle(couche).position)) couche = couche.parentElement;
      const contenu = document.createRange();
      contenu.selectNodeContents(noeud);
      for (const place of contenu.getClientRects()) {
        if (place.width >= 1 && place.height >= 1) lignes.push({ noeud, couche, place });
      }
    }
    lignes.sort((a, b) => a.place.top - b.place.top);

    const texte = ({ noeud }: Ligne) => `« ${(noeud.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)} »`;
    const defauts: string[] = [];
    lignes.forEach((ligne, rang) => {
      const { place } = ligne;
      for (const autre of lignes.slice(rang + 1)) {
        if (autre.place.top >= place.bottom) break;
        if (autre.noeud === ligne.noeud || autre.couche !== ligne.couche) continue;
        const enLargeur = Math.min(place.right, autre.place.right) - Math.max(place.left, autre.place.left);
        const enHauteur = Math.min(place.bottom, autre.place.bottom) - autre.place.top;
        if (enLargeur > 1 && enHauteur > Math.min(place.height, autre.place.height) / 2) {
          defauts.push(
            `écran de ${largeur} px, ${texte(ligne)} et ${texte(autre)} se chevauchent de ${Math.round(enLargeur)} px`,
          );
        }
      }
    });
    return defauts;
  }, largeur);
}

/**
 * Blocs trop proches du précédent. Titres, paragraphes et listes n'ont pas de marge à eux (app/styles/base.css) : un
 * bloc ajouté hors du rythme de sa page colle à son voisin, et rien d'autre ne le signale. Sont lus le conteneur de
 * chaque page, les zones mises à jour sur place (role="status", dont le minuteur) et, dans les écrans de compte, de Mon
 * espace, de la communauté et de l'équipe (« pile », app/styles/espace.css), chaque bloc à l'intérieur. Restent serrés
 * exprès : le fil d'Ariane et le surtitre, un libellé et sa valeur (dt, dd), un résumé (summary), qui porte sa propre
 * hauteur, et les parties d'un dessin (role="img"), qui a son échelle.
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
        if (parent.closest('[role="img"]')) continue;
        const blocs = [...parent.children].filter(empile);
        blocs.slice(1).forEach((bloc, rang) => {
          const precedent = blocs[rang]!;
          const place = bloc.getBoundingClientRect();
          const avant = precedent.getBoundingClientRect();
          // Posée à côté de son libellé, une valeur n'a pas à s'aligner sur lui.
          const dessous = place.top >= avant.bottom - 1;
          if (dessous && bloc.matches('dt + dd') && Math.abs(place.left - avant.left) >= 1) {
            defauts.push(`${nom(bloc)} : décalé de ${Math.round(place.left - avant.left)} px sous son libellé`);
          }
          // Deux blocs côte à côte (boutons, cases d'une grille) ne se suivent pas de haut en bas.
          if (precedent.matches('nav, dt, summary') || !dessous) return;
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
