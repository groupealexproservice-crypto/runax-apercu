export type ActifValorisation = {
  id: string;
  nom: string;
  source: string;
  construit: boolean;
  preuveTechnique: string | null;
  preuveJuridique: string | null;
  coutCentimes: number | null;
  preuveCout: string | null;
};

export const CIBLE_CENTIMES = 50_000_000;

export const actifsInitiaux: readonly ActifValorisation[] = [
  { id: 'A01', nom: 'Comptes, sessions et journal', source: 'README', construit: true, preuveTechnique: null, preuveJuridique: null, coutCentimes: null, preuveCout: null },
  { id: 'A02', nom: 'Import GPX, TCX, FIT', source: 'README', construit: true, preuveTechnique: null, preuveJuridique: null, coutCentimes: null, preuveCout: null },
  { id: 'A03', nom: 'Communauté et modération', source: 'README', construit: true, preuveTechnique: null, preuveJuridique: null, coutCentimes: null, preuveCout: null },
  { id: 'A04', nom: 'PostgreSQL', source: 'README', construit: true, preuveTechnique: null, preuveJuridique: null, coutCentimes: null, preuveCout: null },
  { id: 'A05', nom: 'Planification', source: 'PR 22', construit: false, preuveTechnique: null, preuveJuridique: null, coutCentimes: null, preuveCout: null },
  { id: 'A06', nom: 'GPS et clubs', source: 'PR 19', construit: false, preuveTechnique: null, preuveJuridique: null, coutCentimes: null, preuveCout: null },
  { id: 'A07', nom: 'Récupération', source: 'PR 18', construit: false, preuveTechnique: null, preuveJuridique: null, coutCentimes: null, preuveCout: null },
];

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
    construits++;
    if (actif.preuveTechnique?.trim()) techniques++;
    if (actif.preuveJuridique?.trim()) juridiques++;
    if (actif.coutCentimes !== null && actif.preuveCout?.trim() && actif.preuveTechnique?.trim()) {
      if (!Number.isSafeInteger(actif.coutCentimes) || actif.coutCentimes < 0) throw new Error('Coût invalide');
      cout += actif.coutCentimes;
      if (!Number.isSafeInteger(cout)) throw new Error('Total invalide');
      chiffres++;
    }
  }
  return { construits, techniques, juridiques, chiffres, coutCentimes: chiffres ? cout : null };
}
