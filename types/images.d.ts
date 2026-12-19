/**
 * Le contrôle de types tourne avant `next build`, et `next-env.d.ts` n’est pas versionné.
 * Cette déclaration reprend celle de Next pour les images importées comme modules.
 */
declare module '*.png' {
  const contenu: import('next/dist/shared/lib/image-external').StaticImageData;
  export default contenu;
}
