/**
 * Règle de calcul patrimonial. Un coût n’entre dans le total que s’il a une preuve de coût
 * et une preuve technique. Un identifiant vide ou dupliqué est refusé.
 * Une estimation interne de remplacement n’est pas un coût prouvé, ni une valeur de marché.
 */

export interface ActifValorisation {
  id: string;
  construit: boolean;
  preuveTechnique: string | null;
  preuveJuridique: string | null;
  coutCentimes: number | null;
  preuveCout: string | null;
}

export function bilanValorisation(actifs: readonly ActifValorisation[]) {
  const ids = new Set<string>();
  let cout = 0;
  let chiffres = 0;
  let construits = 0;
  let techniques = 0;
  let juridiques = 0;
  for (const actif of actifs) {
    if (!actif.id.trim() || ids.has(actif.id)) throw new Error('Identifiant vide ou dupliqué');
    ids.add(actif.id);
    if (!actif.construit) continue;
    construits += 1;
    if (actif.preuveTechnique?.trim()) techniques += 1;
    if (actif.preuveJuridique?.trim()) juridiques += 1;
    if (actif.coutCentimes !== null && actif.preuveCout?.trim() && actif.preuveTechnique?.trim()) {
      if (!Number.isSafeInteger(actif.coutCentimes) || actif.coutCentimes < 0) throw new Error('Coût invalide');
      cout += actif.coutCentimes;
      if (!Number.isSafeInteger(cout)) throw new Error('Total invalide');
      chiffres += 1;
    }
  }
  return { construits, techniques, juridiques, chiffres, coutCentimes: chiffres ? cout : null };
}
