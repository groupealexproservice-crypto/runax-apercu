export const LOGO_OFFICIEL: string;
export const EMPREINTE_LOGO: string;
export const MODULE_LOGO: string;
export const PAGE_HORS_LIGNE: string;
export const FOND_ICONES: string;
export const RAYON_SYMBOLE: number;

export interface IconeDessinee {
  chemin: string;
  forme: 'arrondie' | 'pleine';
  echelle: number;
}

export interface Icone extends IconeDessinee {
  taille: number;
}

export const ICONE_SITE: IconeDessinee;
export const ICONES: Icone[];
export const FICHIERS_PUBLICS: string[];

export function tracesDuLogo(svg: string): string;
export function symboleDuLogo(svg: string): string;
export function moduleDuLogo(svg: string): string;
export function pageAvecLogo(page: string, svg: string): string;
export function svgIcone(symbole: string, options: Pick<IconeDessinee, 'forme' | 'echelle'>): string;
export function dimensionsPng(octets: Buffer): { largeur: number; hauteur: number } | null;
