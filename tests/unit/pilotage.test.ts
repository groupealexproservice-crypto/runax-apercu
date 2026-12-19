import { describe, expect, it } from 'vitest';
import { signauxDeSuivi, statutInitial, syntheseHebdo, type SeancePilotage } from '@/lib/domain/pilotage';
import { rendreMarkdown } from '@/lib/domain/markdown';
import { acwrDe, monotonieDe } from '@/lib/domain/fenetres';

const JOUR = '2026-12-18';

function seance(partiel: Partial<SeancePilotage> & Pick<SeancePilotage, 'date'>): SeancePilotage {
  return { rpe: 5, dureeS: 1800, ressenti: '', notes: '', ...partiel };
}

describe('synthèse hebdo', () => {
  it('reste insuffisante sous deux efforts notés, sans charge inventée', () => {
    const une = syntheseHebdo([seance({ date: JOUR, rpe: 6 })], JOUR);
    expect(une.suffisant).toBe(false);
    expect(une.charge).toBe(0);
    expect(une.seancesRpe).toBe(1);
  });

  it('additionne seulement les séances avec un effort', () => {
    const deux = syntheseHebdo(
      [seance({ date: JOUR, rpe: 6, dureeS: 1800 }), seance({ date: '2026-12-17', rpe: 4, dureeS: 1800 })],
      JOUR,
    );
    expect(deux.suffisant).toBe(true);
    expect(deux.charge).toBe(6 * 30 + 4 * 30);
  });
});

describe('signaux de suivi', () => {
  it('signale trois jours de suite à effort 7, le silence d’un programme publié, et une douleur', () => {
    const signaux = signauxDeSuivi(
      [
        seance({ date: '2026-12-16', rpe: 7 }),
        seance({ date: '2026-12-17', rpe: 8 }),
        seance({ date: JOUR, rpe: 7, ressenti: 'Douleur au mollet' }),
      ],
      JOUR,
      true,
    );
    expect(signaux.map((s) => s.code)).toEqual(expect.arrayContaining(['rpe-consecutif', 'mots-cles']));
    expect(signaux.find((s) => s.code === 'mots-cles')?.immediat).toBe(true);
    expect(statutInitial(true, false)).toBe('a_valider_coach');
    expect(statutInitial(false, false)).toBe('detectee');
  });

  it('signale l’absence de séance quand un programme est publié', () => {
    const signaux = signauxDeSuivi([], JOUR, true);
    expect(signaux.map((s) => s.code)).toContain('silence');
  });
});

describe('markdown assaini', () => {
  it('garde la mise en forme et retire un script', () => {
    const html = rendreMarkdown('**fort**\n\n<script>alert(1)</script>');
    expect(html).toContain('<strong>fort</strong>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('alert(1)');
  });

  it('n’ouvre pas une adresse javascript', () => {
    const html = rendreMarkdown('[x](javascript:alert(1))');
    expect(html).not.toContain('javascript');
    expect(html).not.toContain('<a');
  });
});

describe('lectures de charge', () => {
  it('refuse la monotonie sous 3 jours et le rapport avant 28 jours', () => {
    const seances = [{ date: JOUR, distanceM: 5000, dureeS: 1800, rpe: 5 }];
    expect(monotonieDe(seances, JOUR).ok).toBe(false);
    expect(acwrDe(seances, JOUR).ok).toBe(false);
    expect(acwrDe(seances, JOUR).message).toMatch(/28 jours/);
  });
});
