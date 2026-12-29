/**
 * Ce que la personne lit au laboratoire : l'estimation avec sa confiance et ses raisons, puis les signaux du Risk Monitor,
 * dans les mots de la page Intelligence. La parité des résultats est jouée par tests/partages/parite-signaux-services.ts.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LecturesLab } from '@/components/performance/LecturesLab';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { CATALOGUE_FACTEURS } from '@/lib/intelligence/facteurs';
import { signauxPrudents, type CodeSignal } from '@/lib/intelligence/risque';
import { assemblerMoteurs } from '@/lib/performance-lab/moteurs';

const JOUR = '2026-12-26';
const LANGUES = ['fr', 'en'] as const;
/** La typographie pose des espaces insécables ; la phrase, elle, ne change pas. */
const plat = (texte: string) => texte.replace(/\s/g, ' ');

type Entree = Parameters<typeof assemblerMoteurs>[0];
/** 10 km en 45:00 il y a trois jours, 10 km visés : confiance élevée, aucun signal. */
const CALME: Entree = {
  ...{ aujourdhui: JOUR, distanceCibleM: 10_000, joursSansSeance: 3, joursJournal: 40, seancesRpeEleve: 0 },
  ...{ effort: { distanceM: 10_000, dureeS: 2700, date: ajouterJoursIso(JOUR, -3) }, allureRalentie: false },
  ...{ chargeRecente: null, chargePrecedente: null, fatigueDeclaree: null },
  ...{ discipline: null, objectif: null, versionProfil: null, sorties: [], tests: [] },
};
const lire = (champs: Partial<Entree>, langue: (typeof LANGUES)[number]) =>
  plat(
    renderToStaticMarkup(createElement(LecturesLab, { moteurs: assemblerMoteurs({ ...CALME, ...champs }), langue })),
  );

describe('signaux : le laboratoire parle comme la page Intelligence', () => {
  /** Toutes les conditions vraies à la fois : la liste complète des codes du moteur. */
  const codes: CodeSignal[] = signauxPrudents({
    ...{ joursJournal: 1, chargeRecente: 200, chargePrecedente: 100, seancesRpeEleve: 2, fatigueDeclaree: 5 },
    ...{ acwr: 2, joursSansSeance: 10, monotonie: 3, allureRalentie: true },
  }).map((signal) => signal.code);

  it('huit codes, chacun avec la même phrase sur les deux pages et dans les deux langues', () => {
    expect(codes).toHaveLength(8);
    for (const langue of LANGUES) {
      const { labSignal } = textesPerformance[langue];
      expect(Object.keys(labSignal).sort()).toEqual([...codes].sort());
      for (const code of codes)
        expect(plat(labSignal[code]), `${langue} ${code}`).toBe(CATALOGUE_FACTEURS[code][langue]);
    }
  });

  it('montre chaque signal que le moteur rend, y compris les trois que le laboratoire ignorait', () => {
    for (const langue of LANGUES) {
      const ecran = lire({ joursSansSeance: 12, acwr: 1.6, monotonie: 2.4 }, langue);
      for (const code of ['acwr-eleve', 'reprise-apres-interruption', 'monotonie-elevee'] as const) {
        expect(ecran, `${langue} ${code}`).toContain(CATALOGUE_FACTEURS[code][langue]);
      }
    }
  });

  it('sans signal, dit que ce n’est pas une assurance ; sans comparaison d’allure, le dit aussi', () => {
    for (const langue of LANGUES) {
      const absente = plat(textesIntelligence[langue].allureIndisponible);
      expect(lire({}, langue)).toContain(plat(textesPerformance[langue].labAucunSignal));
      expect(lire({}, langue)).not.toContain(absente);
      expect(lire({ allureRalentie: null }, langue)).toContain(absente);
    }
    expect(plat(textesPerformance.fr.labAucunSignal)).toContain('n’est pas une assurance');
  });

  it('dit que la fatigue déclarée n’est pas lue ici, et où elle l’est', () => {
    expect(lire({}, 'fr')).toContain('La fatigue déclarée n’est pas lue ici : c’est une donnée de santé.');
    expect(lire({}, 'fr')).toContain('La page Intelligence la lit avec votre accord.');
    expect(lire({}, 'en')).toContain('Reported fatigue is not read here: it is health data.');
  });
});

describe('estimation : la confiance et ses raisons', () => {
  it('confiance élevée : le niveau, sans raison à donner', () => {
    expect(lire({}, 'fr')).toContain('Confiance : élevée.');
    expect(lire({}, 'fr')).not.toContain('La confiance baisse');
    expect(lire({}, 'en')).toContain('Confidence: high.');
  });

  it('confiance moyenne : chaque raison, juste après le niveau', () => {
    const champs = { distanceCibleM: 42_195, joursSansSeance: 14 };
    for (const [langue, niveau] of [
      ['fr', 'Confiance : moyenne.'],
      ['en', 'Confidence: moderate.'],
    ] as const) {
      const ecran = lire(champs, langue);
      const apres = ecran.slice(ecran.indexOf(niveau), ecran.indexOf('<h3>'));
      expect(ecran).toContain(niveau);
      expect(apres).toContain(CATALOGUE_FACTEURS['distance-eloignee'][langue]);
      expect(apres).toContain(CATALOGUE_FACTEURS['reprise-confiance-baisse'][langue]);
      expect(apres.match(/<li>/g)).toHaveLength(2);
    }
  });

  it('un test validé n’est pas une raison de baisse', () => {
    expect(lire({ sourcePrediction: 'test-valide' }, 'fr')).not.toContain('<li>');
  });

  it('sans effort : ni temps, ni confiance, ni raison', () => {
    const ecran = lire({ effort: null }, 'fr');
    expect(ecran).toContain(plat(textesPerformance.fr.labPredictionAbsente));
    expect(ecran).not.toMatch(/Confiance|La confiance baisse/);
  });
});
