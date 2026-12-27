import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Locale } from '@/lib/i18n/locales';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { repondreCoach } from '@/lib/intelligence/coach';
import type { BilanIndex } from '@/lib/intelligence/recovery-index';

const rendu = vi.hoisted(() => ({ langue: 'fr' as Locale, lecture: null as unknown }));
vi.mock('@/lib/i18n/serveur', () => ({ langueDeLaRequete: async () => rendu.langue }));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: 'athlete-test' }) }));
vi.mock('@/lib/serveur/intelligence', () => ({
  lireIntelligenceDe: async () => rendu.lecture,
  memoireCoachDe: async () => [],
}));
vi.mock('@/components/espace/FormulaireCoachIa', () => ({
  FormulaireCoachIa: () => null,
  BoutonEffacerMemoire: () => null,
}));

const JOUR = '2026-12-25';
const ancien = { date: '2026-01-01', fatigue: 5, sommeilMin: 450, qualiteSommeil: 4 };

function instantane(bilans: BilanIndex[], accordRecuperation = true) {
  return assemblerIntelligence({
    aujourdhui: JOUR,
    sorties: [],
    accordRecuperation,
    bilans,
    distanceCibleM: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    tests: [],
    seancesManquees: null,
  });
}

describe('fraîcheur du bilan pour un conseil quotidien', () => {
  it('ne transforme pas un bilan du 1er janvier en fatigue actuelle le 25 décembre', () => {
    const lecture = instantane([ancien]);
    expect(lecture.signaux.map((signal) => signal.code)).not.toContain('fatigue-declaree');
    expect(lecture.adaptation.code).toBe('indisponible');
    expect(lecture.recuperation).toMatchObject({ valeur: 52, dateBilan: ancien.date, nature: 'estimation' });
    for (const [question, langue] of [
      ['Comment est ma récupération ?', 'fr'],
      ['How is my recovery?', 'en'],
    ] as const) {
      const reponse = repondreCoach(question, lecture, langue);
      expect(reponse.texte).toContain('2026-01-01');
      expect(reponse.texte).toContain('52/100');
      expect(reponse.diagnostic).toBe(false);
    }
  });

  it('conserve le signal et le conseil si une fatigue forte valide est saisie aujourd’hui, même si le composite est incomplet', () => {
    const lecture = instantane([{ date: JOUR, fatigue: 5, sommeilMin: null, qualiteSommeil: null }, ancien]);
    expect(lecture.signaux.map((signal) => signal.code)).toContain('fatigue-declaree');
    expect(lecture.adaptation.code).toBe('recuperer');
    expect(lecture.recuperation.valeur).toBeNull();
  });

  it('ne reprend aucune fatigue ancienne lorsque celle du jour manque ou est hors échelle, ni lorsque le bilan est futur', () => {
    for (const bilan of [
      { ...ancien, date: JOUR, fatigue: null },
      { ...ancien, date: JOUR, fatigue: 6 },
      { ...ancien, date: JOUR, fatigue: Number.NaN },
      { ...ancien, date: '2026-12-26' },
    ]) {
      const lecture = instantane([ancien, bilan]);
      expect(lecture.signaux.map((signal) => signal.code)).not.toContain('fatigue-declaree');
      expect(lecture.adaptation.code).toBe('indisponible');
    }
  });

  it('ne lit ni le bilan ni sa date sans accord', () => {
    const lecture = instantane([{ ...ancien, date: JOUR }], false);
    expect(lecture.signaux.map((signal) => signal.code)).not.toContain('fatigue-declaree');
    expect(lecture.adaptation.code).toBe('indisponible');
    expect(lecture.recuperation).toMatchObject({ valeur: null, dateBilan: null });
  });
});

describe('affichage daté du composite, sans confondre avec la fatigue du jour', () => {
  it('affiche le bilan ancien en FR et EN et n’affiche pas sa date sans consentement', async () => {
    const { default: Page } = await import('@/app/mon-espace/intelligence/page');
    rendu.lecture = instantane([ancien]);
    rendu.langue = 'fr';
    const fr = renderToStaticMarkup(await Page());
    expect(fr).toContain('52/100');
    expect(fr).toContain('janvier 2026');
    expect(fr).toContain('pas une mesure physiologique du jour');
    rendu.langue = 'en';
    const en = renderToStaticMarkup(await Page());
    expect(en).toContain('52/100');
    expect(en).toContain('January 1, 2026');
    expect(en).toContain('not a physiological measurement today');
    rendu.lecture = instantane([ancien], false);
    const sansAccord = renderToStaticMarkup(await Page());
    expect(sansAccord).not.toContain('January 1, 2026');
    expect(sansAccord).not.toContain('52/100');
  });
});
