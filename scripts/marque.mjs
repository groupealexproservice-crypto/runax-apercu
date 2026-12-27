/**
 * Icônes provisoires du site et fichiers permis dans public/. Partagé par scripts/verif-marque.mjs (contrôle) et
 * scripts/generer-icones.mjs (production des icônes).
 *
 * Aucun logo n'est fourni pour le nom actuel : l'icône reprend ses initiales, « BA », et le trait orange de la charte.
 * Le jour où un logo est fourni, seule la fonction `symbole` change ; `npm run icones` refait alors toutes les tailles.
 * Ce module ne lit et n'écrit rien de lui-même : il ne fait que décrire et calculer.
 */

/** Couleurs de la charte (app/styles/base.css) : graphite, blanc et orange. */
export const FOND_ICONES = '#111114';
const LETTRES = '#ffffff';
const TRAIT = '#ff6038';

/**
 * Contour des lettres « B » et « A » de Barlow Condensed ExtraBold, la police des titres du site
 * (app/fonts/barlow-condensed-latin-800-normal.woff2, licence SIL OFL), en unités de la police : 700 unités de haut, de
 * x = 35 à x = 971. Les lettres sont tracées, et non écrites : l'icône est la même partout, sans police installée.
 */
const INITIALES = [
  'M249 700H47Q42 700 38 696Q35 693 35 688V12Q35 7 38 4Q42 0 47 0H223Q327 0 386 48Q446 97 446 194Q446 290 383 335',
  'Q378 338 382 341Q458 397 458 505Q458 599 399 650Q340 700 249 700ZM201 147V275Q201 280 206 280H225Q253 280 268 262',
  'Q283 245 283 212Q283 178 268 160Q253 142 225 142H206Q201 142 201 147ZM292 480Q292 443 277 421Q262 399 237 399H206',
  'Q201 399 201 404V552Q201 557 206 557H236Q262 557 277 537Q292 517 292 480Z',
  'M802 689 789 602Q789 597 783 597H675Q669 597 669 602L657 689Q656 700 644 700H502Q489 700 492 687L637 11Q639 0 650 0',
  'H813Q824 0 826 11L970 687L971 691Q971 700 960 700H815Q803 700 802 689ZM695 469H762Q766 469 766 464L730 236',
  'Q729 232 727 232Q725 232 724 236L691 464Q691 469 695 469Z',
].join('');

/** Symbole de 100 unités de large, centré sur l'origine : les initiales, puis un trait orange dessous. */
export function symbole() {
  return (
    `<path fill="${LETTRES}" transform="translate(-50 -47) scale(0.1068) translate(-35 0)" d="${INITIALES}"/>` +
    `<rect fill="${TRAIT}" x="-50" y="38" width="100" height="9"/>`
  );
}

/** Icône du site (onglet du navigateur), en SVG : produite, elle aussi, par `npm run icones`. */
export const ICONE_SITE = { chemin: 'app/icon.svg', forme: 'arrondie', echelle: 0.98 };

/**
 * Icônes de l'application installable (A5), en PNG :
 * - « arrondie » : fond aux coins arrondis, comme l'icône du site ;
 * - « pleine » : fond carré plein. Android (icône « maskable ») et iOS y appliquent leur propre masque : le symbole
 *   reste dans la zone sûre (cercle central de 80 % du côté).
 */
export const ICONES = [
  { chemin: 'public/icones/icone-192.png', taille: 192, forme: 'arrondie', echelle: 0.98 },
  { chemin: 'public/icones/icone-512.png', taille: 512, forme: 'arrondie', echelle: 0.98 },
  { chemin: 'public/icones/icone-maskable-512.png', taille: 512, forme: 'pleine', echelle: 0.78 },
  { chemin: 'app/apple-icon.png', taille: 180, forme: 'pleine', echelle: 0.88 },
];

/**
 * Seuls fichiers permis dans public/ : les icônes, la page hors ligne, le service worker et les deux avis de polices.
 * Aucune photo de RUNAX, de
 * membre ou de tiers ne doit y entrer sans décision écrite.
 */
export const FICHIERS_PUBLICS = [
  ...ICONES.filter((icone) => icone.chemin.startsWith('public/')).map((icone) => icone.chemin),
  'public/hors-ligne.html',
  'public/hors-ligne.css',
  'public/sw.js',
  'public/licences/barlow-condensed-OFL-1.1.txt',
  'public/licences/inter-OFL-1.1.txt',
];

/** SVG d'une icône carrée : fond graphite (arrondi ou plein) et symbole centré à l'échelle donnée. */
export function svgIcone({ forme, echelle }) {
  const arrondi = forme === 'arrondie' ? ' rx="30"' : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">` +
    `<rect width="140" height="140"${arrondi} fill="${FOND_ICONES}"/>` +
    `<g transform="translate(70 70) scale(${echelle})">${symbole()}</g></svg>\n`
  );
}

/** Largeur et hauteur d'une image PNG, lues dans son en-tête (IHDR) ; null si ce n'est pas un PNG. */
export function dimensionsPng(octets) {
  if (octets.length < 24) return null;
  if (octets.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  if (octets.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  return { largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20) };
}
