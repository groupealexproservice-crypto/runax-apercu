export const FOND_ICONES: string;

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

export function symbole(): string;
export function svgIcone(options: Pick<IconeDessinee, 'forme' | 'echelle'>): string;
export function dimensionsPng(octets: Buffer): { largeur: number; hauteur: number } | null;
