import { describe, expect, it } from 'vitest';
import { autreLangue, estLangue } from '../src/i18n/langue';
import { clesManquantes, remplir, textesDe } from '../src/i18n/textes';

describe('navigation FR/EN', () => {
  it('fournit les mêmes clés dans les deux langues, sans texte vide', () => {
    expect(clesManquantes()).toEqual([]);
  });

  it('nomme les trois lectures dans chaque langue', () => {
    expect(textesDe('fr').nav).toEqual({ aujourdhui: 'Aujourd’hui', journal: 'Journal', calendrier: 'Calendrier' });
    expect(textesDe('en').nav).toEqual({ aujourdhui: 'Today', journal: 'Journal', calendrier: 'Calendar' });
  });

  it('bascule la langue et refuse une valeur inconnue', () => {
    expect(autreLangue('fr')).toBe('en');
    expect(estLangue('de')).toBe(false);
  });

  it('remplit le prénom sans inventer un nom', () => {
    expect(remplir(textesDe('fr').aujourdhui.salutNom, { name: 'Camille' })).toBe('Bonjour, Camille');
  });
});
