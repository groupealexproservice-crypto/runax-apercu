import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { empreinteDeListe, nouvelleGraine, ordreDuTirage } from '@/lib/serveur/tirage';

const sha = (texte: string) => createHash('sha256').update(texte, 'utf8').digest('hex');
const GRAINE = sha('graine de test');
const TIRAGE = { graine: GRAINE, campagneId: 'c1', semaine: 2 };

describe('ordre d’un tirage', () => {
  it('se refait avec la formule écrite dans la documentation : sha256(graine|challenge|semaine|personne)', () => {
    const personnes = ['ana', 'bo', 'cam', 'dan'];
    const attendu = [...personnes].sort((a, b) => (sha(`${GRAINE}|c1|2|${a}`) < sha(`${GRAINE}|c1|2|${b}`) ? -1 : 1));
    expect(ordreDuTirage(TIRAGE, personnes)).toEqual(attendu);
    // L'ordre de la liste reçue ne compte pas.
    expect(ordreDuTirage(TIRAGE, [...personnes].reverse())).toEqual(attendu);
  });

  it('retirer une personne ne change pas l’ordre des autres ; une autre graine ou une autre semaine, si', () => {
    const personnes = Array.from({ length: 30 }, (_, i) => `p${i}`);
    const ordre = ordreDuTirage(TIRAGE, personnes);
    expect(ordreDuTirage(TIRAGE, personnes.slice(1))).toEqual(ordre.filter((p) => p !== 'p0'));
    expect(ordreDuTirage({ ...TIRAGE, semaine: 3 }, personnes)).not.toEqual(ordre);
    expect(ordreDuTirage({ ...TIRAGE, graine: sha('autre') }, personnes)).not.toEqual(ordre);
  });

  it('donne à chacun la même chance', () => {
    const personnes = ['ana', 'bo', 'cam', 'dan'];
    const premiers = new Map(personnes.map((p) => [p, 0]));
    for (let i = 0; i < 4000; i += 1) {
      const [premier] = ordreDuTirage({ ...TIRAGE, graine: sha(`essai ${i}`) }, personnes);
      premiers.set(premier as string, (premiers.get(premier as string) ?? 0) + 1);
    }
    // 1000 attendus ; l'écart type est de 27 : 5 écarts types de marge, sur des graines fixes.
    for (const fois of premiers.values()) expect(Math.abs(fois - 1000)).toBeLessThan(137);
  });

  it('l’empreinte d’une liste ne dépend que de ses membres, et ne les nomme pas', () => {
    expect(empreinteDeListe(['bo', 'ana'])).toBe(empreinteDeListe(['ana', 'bo']));
    expect(empreinteDeListe(['ana'])).not.toBe(empreinteDeListe(['ana', 'bo']));
    expect(empreinteDeListe([])).toMatch(/^[0-9a-f]{64}$/);
    expect(nouvelleGraine()).toMatch(/^[0-9a-f]{64}$/);
    expect(nouvelleGraine()).not.toBe(nouvelleGraine());
  });
});
