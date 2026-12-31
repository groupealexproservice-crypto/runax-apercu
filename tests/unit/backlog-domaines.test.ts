import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BACKLOG, backlogAligne, backlogParId } from '@/lib/ecosysteme/backlog';
import { DOMAINES_IDS } from '@/lib/ecosysteme/domaines';

describe('backlog des douze domaines', () => {
  it('classe chaque domaine une fois, avec une preuve qui existe, sans le déclarer autorisé', () => {
    expect(BACKLOG.map((ligne) => ligne.id)).toEqual([...DOMAINES_IDS]);
    expect(backlogAligne()).toBe(true);
    for (const ligne of BACKLOG) {
      expect(existsSync(ligne.preuve), ligne.preuve).toBe(true);
      expect(ligne.critere.length).toBeGreaterThan(20);
      expect(ligne.manque.length).toBeGreaterThan(10);
      expect(ligne.dependance.length).toBeGreaterThan(10);
      expect(`${ligne.critere} ${ligne.manque}`).not.toMatch(
        /fonction terminée|domaine terminé|en service|autorisé à ouvrir/i,
      );
    }
  });

  it('garde les réservations, les paiements et les montres hors de toute ouverture', () => {
    expect(backlogParId('camps')?.dependance).toMatch(/0044/);
    expect(backlogParId('enterprise')?.dependance).toMatch(/0045/);
    expect(backlogParId('marketplace')?.dependance).toMatch(/Paiements désactivés/);
    expect(backlogParId('data-hub')?.dependance).toMatch(/Aucune connexion présentée comme active/);
    expect(backlogParId('nutrition')?.critere).toMatch(/pas un diagnostic/);
    expect(backlogParId('academy')?.critere).toMatch(/ni un coach, ni l’équipe/);
  });
});
