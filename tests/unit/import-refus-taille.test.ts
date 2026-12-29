import { it, expect } from 'vitest';
import { choisirImport } from '@/lib/domain/import-journal';
it('un fichier trop lourd remplace la sélection enregistrable sans lire ses octets', () => {
  const precedent = { fichier: { nom: 'essai.gpx' }, annonce: 'Prêt' };
  const source = {
    size: 10 * 1024 * 1024 + 1,
    arrayBuffer() {
      throw new Error('Lecture interdite');
    },
  };
  expect({ ...precedent, ...choisirImport(source) }).toEqual({ fichier: null, annonce: '', tropGros: true });
});
it('la limite de dix Mio reste inclusive', () =>
  expect(choisirImport({ size: 10 * 1024 * 1024 })).toMatchObject({ tropGros: false }));
it('une annulation sans fichier ne remplace pas la sélection', () => expect(choisirImport(undefined)).toBeNull());
