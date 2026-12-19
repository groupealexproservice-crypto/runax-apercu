import { Fragment, type ReactNode } from 'react';

/** Balise d'un texte traduit : « <nom>contenu</nom> », sans imbrication ni attribut. */
const BALISE = /<(\w+)>([^<]*)<\/\1>/g;

/** Noms des balises d'un texte, triés : chaque langue doit avoir les mêmes (tests/unit/langues.test.ts). */
export function balisesDe(texte: string): string[] {
  return [...texte.matchAll(BALISE)].map((m) => m[1] ?? '').sort();
}

/**
 * Texte traduit qui contient des liens : « J’ai lu la <privacy>politique de confidentialité</privacy> ». Le
 * traducteur place le lien dans sa phrase ; le composant dit ce que devient chaque balise. Une balise sans rendu est
 * affichée comme son seul contenu. Utilisable par le serveur comme par le navigateur (aucun hook).
 */
export function texteRiche(texte: string, rendus: Record<string, (contenu: string) => ReactNode>): ReactNode {
  const morceaux: ReactNode[] = [];
  let position = 0;
  for (const m of texte.matchAll(BALISE)) {
    const [tout, nom = '', contenu = ''] = m;
    const debut = m.index;
    if (debut > position) morceaux.push(<Fragment key={`t${position}`}>{texte.slice(position, debut)}</Fragment>);
    const rendu = rendus[nom];
    morceaux.push(<Fragment key={`b${debut}`}>{rendu ? rendu(contenu) : contenu}</Fragment>);
    position = debut + tout.length;
  }
  if (position < texte.length) morceaux.push(<Fragment key={`t${position}`}>{texte.slice(position)}</Fragment>);
  return morceaux;
}
