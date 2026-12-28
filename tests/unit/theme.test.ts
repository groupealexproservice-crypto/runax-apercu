import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { SCRIPT_THEME } from '@/components/layout/ThemeInitial';
import { ANCIENNE_CLE_THEME, choixGarde, CLE_THEME, COULEUR_BARRE, THEME_PAR_DEFAUT } from '@/lib/theme';

/**
 * Thème gardé par le navigateur. Le script écrit dans la page le pose avant le premier affichage ; le bouton le relit
 * ensuite avec `choixGarde`. Les deux doivent lire la même chose et laisser le même stockage, y compris pour une personne
 * qui avait choisi son thème avant le changement de nom.
 */

function stockage(contenu: Record<string, string>) {
  const valeurs = new Map(Object.entries(contenu));
  return {
    getItem: (cle: string) => valeurs.get(cle) ?? null,
    setItem: (cle: string, valeur: string) => void valeurs.set(cle, valeur),
    removeItem: (cle: string) => void valeurs.delete(cle),
    contenu: () => Object.fromEntries(valeurs),
  };
}

/** Exécute le script de la page : le thème qu'il pose, la couleur de la barre, et ce qu'il laisse dans le stockage. */
function auChargement(contenu: Record<string, string>) {
  const localStorage = stockage(contenu);
  const dataset: { theme: string } = { theme: THEME_PAR_DEFAUT };
  const balises: { content?: string }[] = [];
  const document = {
    documentElement: { dataset },
    createElement: () => ({}),
    head: { prepend: (balise: { content?: string }) => void balises.push(balise) },
  };
  vm.runInNewContext(SCRIPT_THEME, { document, localStorage });
  return { theme: dataset.theme, barre: balises.map(({ content }) => content), garde: localStorage.contenu() };
}

const CAS: { nom: string; avant: Record<string, string>; choix: 'sombre' | 'clair' | null; apres: object }[] = [
  { nom: 'aucun choix', avant: {}, choix: null, apres: {} },
  { nom: 'choix sombre', avant: { [CLE_THEME]: 'sombre' }, choix: 'sombre', apres: { [CLE_THEME]: 'sombre' } },
  { nom: 'choix clair', avant: { [CLE_THEME]: 'clair' }, choix: 'clair', apres: { [CLE_THEME]: 'clair' } },
  { nom: 'choix illisible', avant: { [CLE_THEME]: 'vert' }, choix: null, apres: { [CLE_THEME]: 'vert' } },
  {
    nom: 'choix fait sous l’ancien nom : repris une fois, puis rangé sous la nouvelle clé',
    avant: { [ANCIENNE_CLE_THEME]: 'clair' },
    choix: 'clair',
    apres: { [CLE_THEME]: 'clair' },
  },
  {
    nom: 'les deux clés : le choix le plus récent l’emporte, l’ancien s’en va',
    avant: { [ANCIENNE_CLE_THEME]: 'clair', [CLE_THEME]: 'sombre' },
    choix: 'sombre',
    apres: { [CLE_THEME]: 'sombre' },
  },
  { nom: 'ancien choix illisible', avant: { [ANCIENNE_CLE_THEME]: 'vert' }, choix: null, apres: {} },
];

describe('thème gardé par le navigateur', () => {
  it.each(CAS)('$nom', ({ avant, choix, apres }) => {
    const charge = auChargement(avant);
    expect(charge.theme).toBe(choix ?? THEME_PAR_DEFAUT);
    expect(charge.barre).toEqual(choix ? [COULEUR_BARRE[choix]] : []);
    expect(charge.garde).toEqual(apres);
    // Le bouton, sans le script : même lecture, même stockage.
    const lu = stockage(avant);
    expect(choixGarde(lu)).toBe(choix);
    expect(lu.contenu()).toEqual(apres);
    // Puis après le script : rien ne change plus.
    const ensuite = stockage(charge.garde);
    expect(choixGarde(ensuite)).toBe(choix);
    expect(ensuite.contenu()).toEqual(apres);
  });

  it('un navigateur qui refuse le stockage garde le thème de départ, sans erreur', () => {
    const dataset = { theme: THEME_PAR_DEFAUT };
    const refus = {
      getItem: () => {
        throw new Error('stockage refusé');
      },
    };
    expect(() =>
      vm.runInNewContext(SCRIPT_THEME, { document: { documentElement: { dataset } }, localStorage: refus }),
    ).not.toThrow();
    expect(dataset.theme).toBe(THEME_PAR_DEFAUT);
  });
});
