/** Rapport de contraste de deux couleurs « #rrggbb », selon WCAG 2.2 : 4,5 pour un texte, 3 pour un grand titre ou un cadre. */
export function contraste(une: string, autre: string): number {
  const [claire, foncee] = [luminance(une), luminance(autre)].sort((a, b) => b - a) as [number, number];
  return (claire + 0.05) / (foncee + 0.05);
}

/** Rouge, vert et bleu, de 0 à 255. */
export function composantes(couleur: string): [number, number, number] {
  const lue = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(couleur);
  if (!lue) throw new Error(`Couleur illisible : ${couleur}`);
  return [parseInt(lue[1]!, 16), parseInt(lue[2]!, 16), parseInt(lue[3]!, 16)];
}

function luminance(couleur: string): number {
  const [rouge, vert, bleu] = composantes(couleur).map((valeur) => {
    const part = valeur / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu;
}
