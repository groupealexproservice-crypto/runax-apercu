import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DOMAINES, DOMAINES_IDS, ETATS_DOMAINE, domaineParId } from '@/lib/ecosysteme/domaines';
import { textesOutils } from '@/lib/i18n/textes/outils';

describe('douze domaines', () => {
  it('nomme exactement les douze domaines, chacun une fois', () => {
    expect(DOMAINES.map((domaine) => domaine.id)).toEqual([...DOMAINES_IDS]);
    expect(new Set(DOMAINES.map((domaine) => domaine.id)).size).toBe(12);
  });

  it('donne à chaque domaine un des quatre états, et aucun n’est autorisé', () => {
    for (const domaine of DOMAINES) {
      expect(ETATS_DOMAINE).toContain(domaine.etat);
      expect(domaine.etat).not.toBe('autorise');
      expect(existsSync(domaine.preuve), domaine.preuve).toBe(true);
      expect(domaine.limite.length).toBeGreaterThan(10);
    }
  });

  it('garde le marketplace différé et le Data Hub sans montre active', () => {
    expect(domaineParId('marketplace')?.etat).toBe('differe');
    expect(domaineParId('marketplace')?.limite).toMatch(/paiements désactivés/);
    expect(domaineParId('data-hub')?.etat).toBe('differe');
    expect(domaineParId('data-hub')?.limite).toMatch(/Aucune montre reliée/);
    expect(domaineParId('data-hub')?.limite).toMatch(/Aucune connexion présentée comme active/);
  });

  it('ne reprend pas les lots réservés 0044 et 0045', () => {
    expect(domaineParId('camps')?.limite).toMatch(/0044/);
    expect(domaineParId('enterprise')?.limite).toMatch(/0045/);
  });
});

describe('nutrition non diagnostique', () => {
  it('dit en français et en anglais que l’addition n’est pas un diagnostic', () => {
    expect(textesOutils.fr.nutrition.lead).toMatch(/pas un diagnostic/);
    expect(textesOutils.en.nutrition.lead).toMatch(/not a diagnosis/);
    expect(textesOutils.fr.nutrition.lead).not.toMatch(/conseil personnalisé|objectif calorique/);
  });

  it('la page de nutrition affiche ce texte', () => {
    const page = readFileSync('app/outils/nutrition/page.tsx', 'utf8');
    expect(page).toContain('t.lead');
  });
});
