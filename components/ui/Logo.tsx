/* eslint-disable @next/next/no-img-element -- le logo officiel est un SVG servi tel quel, sans transformation. */
/** Logo officiel BENEX ATHLETIC, fichier fourni utilisé sans modification (empreinte vérifiée par scripts/verif-marque.mjs). */
export function Logo({ width = 140, alt = 'BENEX ATHLETIC' }: { width?: number; alt?: string }) {
  return <img src="/marque/runax-logo-officiel.svg" alt={alt} width={width} height={Math.round((width * 140) / 560)} />;
}
