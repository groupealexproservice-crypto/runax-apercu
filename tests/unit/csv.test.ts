import { describe, expect, it } from 'vitest';
import { versCsv } from '@/lib/domain/csv';

/** Tableau ouvert dans un tableur : accents, nombres dans la langue, et aucun texte lu comme une formule. */
describe('tableau pour un tableur', () => {
  it('écrit les nombres et les séparateurs du tableur de chaque langue', () => {
    const lignes = [
      ['Mesure', 'Valeur'],
      ['Taux de sudation', 1.25],
      ['Température', -5],
      ['VO₂ max', null],
    ];
    expect(versCsv(lignes, 'fr')).toBe(
      '\uFEFFMesure;Valeur\r\nTaux de sudation;1,25\r\nTempérature;-5\r\nVO₂ max;\r\n',
    );
    expect(versCsv(lignes, 'en')).toBe(
      '\uFEFFMesure,Valeur\r\nTaux de sudation,1.25\r\nTempérature,-5\r\nVO₂ max,\r\n',
    );
  });

  it('garde entier un texte qui contient un séparateur, un guillemet ou un retour à la ligne', () => {
    expect(versCsv([['a;b', 'dit « "oui" »', 'un\ndeux', 'simple, court']], 'fr')).toBe(
      '\uFEFF"a;b";"dit « ""oui"" »";"un\ndeux";simple, court\r\n',
    );
    expect(versCsv([['a;b', 'simple, court']], 'en')).toBe('\uFEFFa;b,"simple, court"\r\n');
  });

  it('ne laisse aucun texte se faire lire comme une formule', () => {
    expect(versCsv([['=1+1', '+33', '-2', '@SOMME(A1)', '\t=1', 'a=b']], 'fr')).toBe(
      "\uFEFF'=1+1;'+33;'-2;'@SOMME(A1);'\t=1;a=b\r\n",
    );
  });
});
