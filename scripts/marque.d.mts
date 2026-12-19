export const LOGO: string;
export const EMPREINTE_LOGO: string;
export const FOND_ICONES: string;

export interface Icone {
  chemin: string;
  taille: number;
  forme: 'arrondie' | 'pleine';
  echelle: number;
}

export const ICONES: Icone[];
export const FICHIERS_PUBLICS: string[];

export function symboleDuLogo(svg: string): string;
export function svgIcone(symbole: string, options: Pick<Icone, 'forme' | 'echelle'>): string;
export function dimensionsPng(octets: Buffer): { largeur: number; hauteur: number } | null;
