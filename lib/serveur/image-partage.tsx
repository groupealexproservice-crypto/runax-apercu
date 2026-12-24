import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import type { ReactElement } from 'react';

/**
 * Images à partager, dessinées par le serveur avec la police des titres. Le dessin n'accepte ni variables CSS ni polices
 * woff2 : les couleurs du thème sombre (app/styles/base.css) sont redites ici, et un test vérifie qu'elles y sont encore.
 */
export const COULEURS_IMAGE = {
  fond: '#0a0a0c',
  texte: '#f5f4f1',
  discret: '#a7a5a0',
  tartan: '#ff6038',
} as const;

/** Images gardées en mémoire : dessiner prend du temps de calcul, et ces adresses sont publiques. */
const GARDEES_MAX = 60;
const gardees = new Map<string, Promise<ArrayBuffer>>();

/**
 * Texte sans les caractères absents de la police (sous-ensemble latin) : le moteur de dessin irait les chercher sur un
 * serveur extérieur, avec le texte à écrire.
 */
export function texteAffichable(texte: string): string {
  return texte
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/[^\u0020-\u00ff\u0131\u0152\u0153\u2010-\u2027\u20ac\u2122\u2212]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

let polices: Promise<{ name: string; data: Buffer; weight: 600 | 700; style: 'normal' }[]> | null = null;

function policesDeTitre() {
  polices ??= Promise.all(
    ([600, 700] as const).map(async (weight) => ({
      name: 'Barlow Condensed',
      data: await readFile(path.join(process.cwd(), 'app', 'fonts', `barlow-condensed-latin-${weight}-normal.woff`)),
      weight,
      style: 'normal' as const,
    })),
  ).catch((erreur: unknown) => {
    polices = null;
    throw erreur;
  });
  return polices;
}

/** PNG d'un dessin. `cle` nomme tout ce qui le fait varier : la même clé rend la même image, sans la redessiner. */
export function imagePng(
  cle: string,
  dessin: ReactElement,
  taille: { width: number; height: number },
): Promise<ArrayBuffer> {
  const gardee = gardees.get(cle);
  if (gardee) return gardee;
  const image = (async () => {
    const reponse = new ImageResponse(dessin, { ...taille, fonts: await policesDeTitre() });
    return reponse.arrayBuffer();
  })();
  const plusAncienne = gardees.keys().next();
  if (gardees.size >= GARDEES_MAX && !plusAncienne.done) gardees.delete(plusAncienne.value);
  gardees.set(cle, image);
  image.catch(() => gardees.delete(cle));
  return image;
}
