export type Onglet = 'aujourdhui' | 'journal' | 'calendrier';

export const ONGLETS: readonly Onglet[] = ['aujourdhui', 'journal', 'calendrier'];

export function estOnglet(valeur: string): valeur is Onglet {
  return (ONGLETS as readonly string[]).includes(valeur);
}
