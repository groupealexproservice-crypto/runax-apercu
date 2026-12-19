/**
 * Marque RUNAX : logo officiel (empreinte SHA-256), icônes dérivées de son symbole et fichiers permis dans public/.
 * Partagé par scripts/verif-marque.mjs (contrôle) et scripts/generer-icones.mjs (production des icônes).
 * Ce module ne lit et n'écrit rien de lui-même : il ne fait que décrire et calculer.
 */

export const LOGO = 'public/marque/runax-logo-officiel.svg';
export const EMPREINTE_LOGO = 'b039b1132ffd9dc38e2afbf73b2b5ec1c94ebd87a5f2919ccb18132fbe80e884';

/** Fond des icônes : le graphite de la charte (`--graphite` dans app/styles/base.css), comme app/icon.svg. */
export const FOND_ICONES = '#111114';

/**
 * Icônes de l'application installable (A5), toutes produites par `npm run icones` à partir du symbole du logo
 * officiel (le cercle et le croisement, sans le mot « RUNAX ») :
 * - « arrondie » : fond aux coins arrondis, comme l'icône du site (app/icon.svg) ;
 * - « pleine » : fond carré plein. Android (icône « maskable ») et iOS y appliquent leur propre masque : le symbole
 *   reste dans la zone sûre (cercle central de 80 % du côté).
 */
export const ICONES = [
  { chemin: 'public/icones/runax-192.png', taille: 192, forme: 'arrondie', echelle: 0.82 },
  { chemin: 'public/icones/runax-512.png', taille: 512, forme: 'arrondie', echelle: 0.82 },
  { chemin: 'public/icones/runax-maskable-512.png', taille: 512, forme: 'pleine', echelle: 0.66 },
  { chemin: 'app/apple-icon.png', taille: 180, forme: 'pleine', echelle: 0.78 },
];

/**
 * Seuls fichiers permis dans public/ : le logo officiel, les icônes dérivées, la page hors ligne et le service worker.
 * Aucune photo de RUNAX, de membre ou de tiers ne doit y entrer sans décision écrite.
 */
export const FICHIERS_PUBLICS = [
  LOGO,
  ...ICONES.filter((icone) => icone.chemin.startsWith('public/')).map((icone) => icone.chemin),
  'public/hors-ligne.html',
  'public/hors-ligne.css',
  'public/sw.js',
  'public/images/coureur-hero.jpg',
];

/** Extrait le symbole du logo officiel (cercle et croisement), sans le mot « RUNAX ». */
export function symboleDuLogo(svg) {
  const cercle = /<circle [^>]*\/>/.exec(svg)?.[0];
  const debut = svg.indexOf('<g transform="translate(15 20)"');
  if (!cercle || debut === -1) throw new Error('Symbole introuvable dans le logo officiel.');
  const balises = /<g[\s>]|<\/g>/g;
  balises.lastIndex = debut;
  let profondeur = 0;
  for (let trouvee = balises.exec(svg); trouvee; trouvee = balises.exec(svg)) {
    profondeur += trouvee[0] === '</g>' ? -1 : 1;
    if (profondeur === 0) return `${cercle}${svg.slice(debut, trouvee.index + 4)}`;
  }
  throw new Error('Symbole mal formé dans le logo officiel.');
}

/** SVG d'une icône carrée : fond graphite (arrondi ou plein) et symbole centré à l'échelle donnée. */
export function svgIcone(symbole, { forme, echelle }) {
  const arrondi = forme === 'arrondie' ? ' rx="30"' : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">` +
    `<rect width="140" height="140"${arrondi} fill="${FOND_ICONES}"/>` +
    `<g transform="translate(70 70) scale(${echelle}) translate(-65 -70)">${symbole}</g></svg>`
  );
}

/** Largeur et hauteur d'une image PNG, lues dans son en-tête (IHDR) ; null si ce n'est pas un PNG. */
export function dimensionsPng(octets) {
  if (octets.length < 24) return null;
  if (octets.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  if (octets.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  return { largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20) };
}
