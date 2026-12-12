import { describe, expect, it } from 'vitest';
import { disponibles, routes, traduites } from '@/i18n/routes';
import { fr } from '@/i18n/fr';
import { en } from '@/i18n/en';

const cles = (o: object, prefixe = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? cles(v, `${prefixe}${k}.`) : [`${prefixe}${k}`],
  );

describe('routes et langues', () => {
  it('donne à chaque route un chemin préfixé par sa langue', () => {
    for (const [id, chemins] of Object.entries(routes)) {
      if (id === 'design') continue;
      expect(chemins.fr.startsWith('/fr')).toBe(true);
      expect(chemins.en.startsWith('/en')).toBe(true);
    }
  });
  it("n'annonce aucune page anglaise comme traduite", () => {
    expect(traduites.en).toEqual([]);
  });
  it('ne déclare traduite qu’une page disponible', () => {
    for (const id of traduites.fr) expect(disponibles.fr).toContain(id);
  });
  it('fournit exactement les mêmes clés de messages en français et en anglais', () => {
    expect(cles(en).sort()).toEqual(cles(fr).sort());
  });
});
