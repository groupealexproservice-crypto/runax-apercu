import type { ContenuImage } from './contenu-image';
import { COULEURS_IMAGE } from '@/lib/ecosysteme/couleurs-image';
import { MARQUE } from '@/lib/ecosysteme/marque';

/** Format vertical des histoires : 9 sur 16. */
export const TAILLE_RECAP = { largeur: 1080, hauteur: 1920 } as const;
/** Rien d'écrit plus haut ni plus bas : les applications y posent leurs boutons. */
export const ZONE_LISIBLE = { haut: 250, bas: 1700 } as const;

const MARGE = 84;
const LARGEUR_UTILE = TAILLE_RECAP.largeur - 2 * MARGE;
/** Marge des noms de barres, à gauche de la ligne de départ. */
const DEPART = 262;
/** Hauteur d'un couloir : cinq ou six semaines, ou douze mois. */
const hauteurDeCouloir = (nombre: number) => (nombre > 6 ? 38 : 60);

export interface Polices {
  titre: string;
  texte: string;
}
export type Mesurer = (texte: string, police: string) => number;

/**
 * Attend les polices du site : demandées au premier texte, elles arriveraient après le dessin. La première famille
 * seulement : la police de secours qui la suit vient de l'appareil, et le navigateur refuse tout quand elle y manque. Sans
 * réseau, l'image se fait avec ce qu'il a.
 */
export async function attendrePolices(fonts: Pick<FontFaceSet, 'load'>, { titre, texte }: Polices): Promise<void> {
  const famille = (liste: string) => liste.split(',')[0] ?? liste;
  await Promise.allSettled([
    fonts.load(`800 100px ${famille(titre)}`),
    fonts.load(`700 46px ${famille(titre)}`),
    fonts.load(`500 40px ${famille(texte)}`),
  ]);
}

export interface Ligne {
  texte: string;
  police: string;
  couleur: string;
  x: number;
  /** Ligne de base. */
  y: number;
  alignement: 'left' | 'right';
}
export interface MiseEnPage {
  lignes: Ligne[];
  /** Barres dessinées en couloirs, du haut vers le bas. */
  couloirs: { y: number; hauteur: number; part: number }[];
}

function couper(texte: string, police: string, mesurer: Mesurer): string[] {
  const lignes: string[] = [];
  for (const mot of texte.split(' ')) {
    const derniere = lignes.at(-1);
    const essai = derniere === undefined ? mot : `${derniere} ${mot}`;
    if (derniere !== undefined && mesurer(essai, police) <= LARGEUR_UTILE) lignes[lignes.length - 1] = essai;
    else lignes.push(mot);
  }
  return lignes;
}

/** Plus grand corps, jusqu'à `max`, où chaque ligne tient dans la largeur. */
function corpsQuiTient(lignes: readonly string[], famille: string, max: number, mesurer: Mesurer): number {
  const large = Math.max(...lignes.map((ligne) => mesurer(ligne, `800 100px ${famille}`)));
  return Math.min(max, Math.floor((LARGEUR_UTILE / large) * 100));
}

function ecrire(contenu: ContenuImage, polices: Polices, mesurer: Mesurer, echelle: number) {
  const lignes: Ligne[] = [];
  let y: number = ZONE_LISIBLE.haut;
  const poser = (texte: string, corps: number, champs: Partial<Ligne> & { police: string }, avant = 0) => {
    y += avant * echelle + corps;
    lignes.push({ texte, couleur: COULEURS_IMAGE.texte, x: MARGE, y, alignement: 'left', ...champs });
  };

  poser(MARQUE, 46, { police: `700 46px ${polices.titre}` });
  if (contenu.pseudo) {
    lignes.push({
      texte: contenu.pseudo,
      police: `500 36px ${polices.texte}`,
      couleur: COULEURS_IMAGE.discret,
      x: TAILLE_RECAP.largeur - MARGE,
      y,
      alignement: 'right',
    });
  }
  const titre = contenu.titre.map((ligne) => ligne.toLocaleUpperCase());
  const corps = Math.floor(corpsQuiTient(titre, polices.titre, titre.length > 1 ? 250 : 420, mesurer) * echelle);
  // Une majuscule occupe environ les trois quarts de son corps : les deux lignes se touchent presque, comme un dossard.
  titre.forEach((ligne, rang) =>
    poser(ligne, corps * 0.78, { police: `800 ${corps}px ${polices.titre}` }, rang === 0 ? 70 : 24),
  );
  if (contenu.precision) {
    poser(contenu.precision, 40, { police: `400 40px ${polices.texte}`, couleur: COULEURS_IMAGE.discret }, 34);
  }
  if (contenu.km) {
    const corpsKm = Math.floor(corpsQuiTient([contenu.km], polices.titre, 230, mesurer) * echelle);
    poser(
      contenu.km,
      corpsKm * 0.78,
      { police: `800 ${corpsKm}px ${polices.titre}`, couleur: COULEURS_IMAGE.chiffre },
      90,
    );
  }
  contenu.lignes.forEach((ligne, rang) => {
    const corpsLigne = Math.floor(58 * echelle);
    poser(ligne, corpsLigne, { police: `600 ${corpsLigne}px ${polices.texte}` }, rang === 0 ? 44 : 22);
  });
  contenu.reperes.forEach((repere, rang) => {
    const corpsRepere = Math.floor(40 * echelle);
    const police = `400 ${corpsRepere}px ${polices.texte}`;
    couper(repere, police, mesurer).forEach((ligne, i) =>
      poser(ligne, corpsRepere, { police }, i > 0 ? 12 : rang === 0 ? 48 : 26),
    );
  });
  return { lignes, bas: y };
}

/**
 * Place chaque texte de l'image, puis les couloirs au bas de la zone lisible. Si tout ne tient pas, les textes rapetissent
 * ensemble : rien de ce que la personne a coché ne disparaît.
 */
export function mettreEnPage(contenu: ContenuImage, polices: Polices, mesurer: Mesurer): MiseEnPage {
  const nombre = contenu.barres?.length ?? 0;
  const hauteur = hauteurDeCouloir(nombre);
  const haut = ZONE_LISIBLE.bas - nombre * hauteur;
  const limite = nombre === 0 ? ZONE_LISIBLE.bas : haut - 60;
  let echelle = 1;
  let { lignes, bas } = ecrire(contenu, polices, mesurer, echelle);
  while (bas > limite && echelle > 0.5) {
    echelle -= 0.05;
    ({ lignes, bas } = ecrire(contenu, polices, mesurer, echelle));
  }
  const couloirs = (contenu.barres ?? []).map(({ nom, part }, rang) => {
    const y = haut + rang * hauteur;
    lignes.push({
      texte: nom,
      police: `500 30px ${polices.texte}`,
      couleur: COULEURS_IMAGE.discret,
      x: DEPART - 24,
      y: y + hauteur / 2 + 11,
      alignement: 'right',
    });
    return { y, hauteur, part };
  });
  return { lignes, couloirs };
}

/** Dessine l'image entière. Les couloirs partent de la ligne de départ et sortent du cadre à droite, comme une piste. */
export function dessiner(ctx: CanvasRenderingContext2D, contenu: ContenuImage, polices: Polices): void {
  const { largeur, hauteur } = TAILLE_RECAP;
  const { lignes, couloirs } = mettreEnPage(contenu, polices, (texte, police) => {
    ctx.font = police;
    return ctx.measureText(texte).width;
  });
  ctx.fillStyle = COULEURS_IMAGE.fond;
  ctx.fillRect(0, 0, largeur, hauteur);
  const longueur = largeur - DEPART;
  for (const { y, hauteur: h, part } of couloirs) {
    ctx.fillStyle = COULEURS_IMAGE.tartan;
    ctx.globalAlpha = 0.16;
    ctx.fillRect(DEPART, y, longueur, h);
    ctx.globalAlpha = 1;
    // La plus longue barre s'arrête un peu avant le bord : on voit où elle finit.
    ctx.fillRect(DEPART, y, longueur * 0.94 * part, h);
  }
  ctx.fillStyle = COULEURS_IMAGE.texte;
  const [premier] = couloirs;
  const dernier = couloirs.at(-1);
  if (premier && dernier) {
    ctx.globalAlpha = 0.5;
    for (const { y } of couloirs) ctx.fillRect(DEPART, y, longueur, 2);
    ctx.fillRect(DEPART, dernier.y + dernier.hauteur, longueur, 2);
    ctx.globalAlpha = 1;
    ctx.fillRect(DEPART - 6, premier.y, 6, dernier.y + dernier.hauteur + 2 - premier.y);
  }
  for (const ligne of lignes) {
    ctx.font = ligne.police;
    ctx.fillStyle = ligne.couleur;
    ctx.textAlign = ligne.alignement;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ligne.texte, ligne.x, ligne.y);
  }
}
