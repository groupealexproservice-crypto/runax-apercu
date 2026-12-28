/**
 * Logo officiel RUNAX : ses tracés pour l'interface, les icônes du site et les fichiers permis dans public/. Partagé par
 * scripts/verif-marque.mjs (contrôle) et scripts/generer-icones.mjs (production).
 *
 * Tout vient d'un seul fichier, docs/archives/runax-logo-officiel.svg, gardé tel qu'il a été reçu : son empreinte est
 * vérifiée avant chaque production et à chaque contrôle. Aucun tracé n'est redessiné, déplacé ni arrondi. Seule la
 * couleur suit le support : blanche sur le fond graphite des icônes, celle du texte dans l'interface.
 * Ce module ne lit et n'écrit rien de lui-même : il ne fait que décrire et calculer.
 */

/** Fichier d'origine et son empreinte SHA-256. Un autre logo, validé par le propriétaire, change ces deux lignes. */
export const LOGO_OFFICIEL = 'docs/archives/runax-logo-officiel.svg';
export const EMPREINTE_LOGO = 'b039b1132ffd9dc38e2afbf73b2b5ec1c94ebd87a5f2919ccb18132fbe80e884';

/** Module produit pour l'interface (components/ui/Marque.tsx) ; la page hors ligne, statique, reçoit les mêmes tracés. */
export const MODULE_LOGO = 'lib/ecosysteme/logo-officiel.ts';
export const PAGE_HORS_LIGNE = 'public/hors-ligne.html';

/** Fond graphite de la charte (app/styles/base.css) ; le symbole y garde le blanc du logo d'origine. */
export const FOND_ICONES = '#111114';
const BLANC = '#ffffff';

/** Le contenu du logo, sans son enveloppe : le nom est donné par la page, dans sa langue et une seule fois. */
export function tracesDuLogo(svg) {
  const contenu = /^<svg [^>]*viewBox="0 0 560 140"[^>]*><title [^>]*>RUNAX<\/title>(.*)<\/svg>\s*$/s.exec(svg)?.[1];
  if (!contenu) throw new Error('Logo officiel illisible : enveloppe inattendue.');
  const couleurs = new Set([...contenu.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map(([, couleur]) => couleur));
  couleurs.delete('none');
  if (couleurs.size !== 1 || !couleurs.has(BLANC)) throw new Error('Logo officiel : couleur inattendue.');
  return contenu.replaceAll(`"${BLANC}"`, '"currentColor"');
}

/** Le symbole seul, tel qu'il est dans le logo : le cercle et les barres croisées, centrés sur le point (65, 70). */
export function symboleDuLogo(svg) {
  const cercle = /<circle [^>]*\/>/.exec(svg)?.[0];
  const debut = svg.indexOf('<g transform="translate(15 20)"');
  if (!cercle || debut === -1) throw new Error('Symbole introuvable dans le logo officiel.');
  const balises = /<g[\s>]|<\/g>/g;
  balises.lastIndex = debut;
  let profondeur = 0;
  for (let trouvee = balises.exec(svg); trouvee; trouvee = balises.exec(svg)) {
    profondeur += trouvee[0] === '</g>' ? -1 : 1;
    if (profondeur === 0) return `${cercle}${svg.slice(debut, trouvee.index + trouvee[0].length)}`;
  }
  throw new Error('Symbole mal formé dans le logo officiel.');
}

/** Rayon du symbole, trait du cercle compris, en unités du logo : 61, plus la moitié de 5. */
export const RAYON_SYMBOLE = 63.5;

/** Texte du module de l'interface : produit par `npm run icones`, comparé par `npm run verif`. */
export function moduleDuLogo(svg) {
  return `/**
 * Tracés du logo officiel RUNAX pour l'interface. FICHIER PRODUIT par \`npm run icones\` depuis
 * docs/archives/runax-logo-officiel.svg : ne pas le modifier à la main, \`npm run verif\` le compare au fichier d'origine.
 * Seule la couleur diffère de l'original : elle suit celle du texte, dans les deux thèmes.
 */
export const LOGO = { largeur: 560, hauteur: 140 } as const;

export const TRACES_LOGO =
  '${tracesDuLogo(svg)}';
`;
}

/** Page hors ligne avec les tracés du logo dans sa balise `hors-ligne__logo` ; le reste de la page n'est pas touché. */
export function pageAvecLogo(page, svg) {
  const balise = /(<svg class="hors-ligne__logo"[^>]*>).*?(<\/svg>)/s;
  if (!balise.test(page)) throw new Error(`Emplacement du logo introuvable dans ${PAGE_HORS_LIGNE}.`);
  return page.replace(balise, (_, ouverture, fermeture) => `${ouverture}${tracesDuLogo(svg)}${fermeture}`);
}

/** Icône du site (onglet du navigateur), en SVG. Le symbole y va presque au bord : à 16 pixels, chaque trait compte. */
export const ICONE_SITE = { chemin: 'app/icon.svg', forme: 'arrondie', echelle: 0.98 };

/**
 * Icônes de l'application installable (A5), en PNG :
 * - « arrondie » : fond aux coins arrondis, comme l'icône du site ;
 * - « pleine » : fond carré plein. Android (icône « maskable ») et iOS y appliquent leur propre masque : le symbole
 *   reste dans la zone sûre (cercle central de 80 % du côté).
 */
export const ICONES = [
  { chemin: 'public/icones/icone-192.png', taille: 192, forme: 'arrondie', echelle: 0.88 },
  { chemin: 'public/icones/icone-512.png', taille: 512, forme: 'arrondie', echelle: 0.88 },
  { chemin: 'public/icones/icone-maskable-512.png', taille: 512, forme: 'pleine', echelle: 0.76 },
  { chemin: 'app/apple-icon.png', taille: 180, forme: 'pleine', echelle: 0.82 },
];

/**
 * Seuls fichiers permis dans public/ : les icônes, la page hors ligne, le service worker et les deux avis de polices.
 * Aucune photo, de membre ou de tiers, ne doit y entrer sans décision écrite.
 */
export const FICHIERS_PUBLICS = [
  ...ICONES.filter((icone) => icone.chemin.startsWith('public/')).map((icone) => icone.chemin),
  PAGE_HORS_LIGNE,
  'public/hors-ligne.css',
  'public/sw.js',
  'public/licences/barlow-condensed-OFL-1.1.txt',
  'public/licences/inter-OFL-1.1.txt',
];

/** SVG d'une icône carrée de 140 unités : fond graphite (arrondi ou plein) et symbole centré, à l'échelle donnée. */
export function svgIcone(symbole, { forme, echelle }) {
  const arrondi = forme === 'arrondie' ? ' rx="30"' : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">` +
    `<rect width="140" height="140"${arrondi} fill="${FOND_ICONES}"/>` +
    `<g transform="translate(70 70) scale(${echelle}) translate(-65 -70)">${symbole}</g></svg>\n`
  );
}

/** Largeur et hauteur d'une image PNG, lues dans son en-tête (IHDR) ; null si ce n'est pas un PNG. */
export function dimensionsPng(octets) {
  if (octets.length < 24) return null;
  if (octets.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  if (octets.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  return { largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20) };
}
