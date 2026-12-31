import { describe, expect, it } from 'vitest';
import { assemblerAthleteNumerique } from '@/lib/performance-lab/athlete-numerique';
import { lireHub } from '@/lib/performance-lab/hub';
import { METHODES, methodeParId } from '@/lib/performance-lab/methodes';
import { assemblerMoteurs } from '@/lib/performance-lab/moteurs';
import { margePrediction, predireCourse } from '@/lib/performance-lab/prediction';
import { signauxPrudents } from '@/lib/performance-lab/signaux';
import { predireRiegel } from '@/lib/domain/riegel';

describe('méthodes, prédiction, signaux, athlète et hub', () => {
  it('documente chaque méthode avec limites et date de révision', () => {
    expect(METHODES.map((m) => m.id)).toEqual([
      'riegel-1981',
      'charge-rpe',
      'monotonie-foster',
      'acwr-journal',
      'passages-allure-constante',
    ]);
    expect(methodeParId('acwr-journal')?.limites).toContain('pas un prédicteur fiable de blessure');
    expect(methodeParId('inconnue')).toBeNull();
  });

  it('prédit avec la formule de Riegel, une fourchette et une confiance, sans promettre le chrono', () => {
    const effort = { distanceM: 10_000, dureeS: 2400, date: '2026-12-21' };
    const prediction = predireCourse(effort, 10_000, '2026-12-25');
    expect(prediction.estimeS).toBe(Math.round(predireRiegel(2400, 10, 10)));
    expect(prediction.nature).toBe('estimation');
    expect(prediction.confiance).toBe('moyenne');
    expect(prediction.hypotheses).toMatch(/indisponible/);
    expect(predireCourse({ ...effort, deniveleM: 0 }, 10_000, '2026-12-25').confiance).toBe('elevee');
    expect(prediction.basS).toBe(Math.round(2400 * 0.97));
    expect(prediction.hautS).toBe(Math.round(2400 * 1.03));
    expect(margePrediction(5_000, 42_195)).toBe(0.06);
    expect(predireCourse(null, 10_000, '2026-12-25').confiance).toBe('insuffisante');
    expect(predireCourse(effort, null, '2026-12-25').estimeS).toBeNull();
    expect(predireCourse(effort, null, '2026-12-25').distanceCibleM).toBeNull();
    expect(predireCourse(effort, 10_000, '2026-12-25').estimeS).not.toBeNull();
    const avecDenivele = predireCourse({ ...effort, deniveleM: 120 }, 10_000, '2026-12-25');
    expect(avecDenivele.estimeS).toBe(prediction.estimeS);
    expect(avecDenivele.confiance).toBe('moyenne');
    expect(avecDenivele.hypotheses).toMatch(/120 m/);
  });

  it('signale une hausse de charge sans poser de diagnostic', () => {
    const signaux = signauxPrudents({
      chargeRecente: 400,
      chargePrecedente: 200,
      seancesRpeEleve: 2,
      fatigueDeclaree: 4,
      joursJournal: 10,
    });
    expect(signaux.map((s) => s.code)).toEqual(['historique-court', 'charge-hausse', 'rpe-eleve', 'fatigue-declaree']);
    expect(signaux.every((s) => s.diagnostic === false)).toBe(true);
    expect(signaux.some((s) => /blessure|maladie|diagnostic/i.test(s.texte) && !s.texte.includes('pas un avis'))).toBe(
      false,
    );
  });

  it('compte le journal une fois et ignore un test non validé', () => {
    const athlete = assemblerAthleteNumerique({
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      seances: [
        { distanceM: 10_000, doublonDe: null },
        { distanceM: 10_000, doublonDe: 'a' },
      ],
      tests: [
        { protocole: '10km', date: '2026-12-14', distanceM: 10_000, dureeS: 2520, valideHumain: false },
        { protocole: '10km', date: '2026-12-10', distanceM: 10_000, dureeS: 2500, valideHumain: true },
        { protocole: '10km', date: '2026-12-30', distanceM: 10_000, dureeS: 2400, valideHumain: true },
      ],
      aujourdhui: '2026-12-25',
    });
    expect(athlete.nature).toBe('statistique');
    expect(athlete.seancesJournal).toBe(1);
    expect(athlete.metresConnus).toBe(10_000);
    expect(athlete.dernierTestValide?.dureeS).toBe(2500);
  });

  it('lit le hub en mètres, secondes et jour de Montréal', () => {
    expect(
      lireHub([
        { origine: 'fichier', doublonDe: null },
        { origine: 'saisie', doublonDe: 'x' },
        { origine: 'strava', doublonDe: null },
      ]),
    ).toEqual({
      uniteDistance: 'm',
      uniteDuree: 's',
      fuseau: 'America/Montreal',
      seances: 3,
      doublons: 1,
      sources: { saisie: 1, fichier: 1, autre: 1 },
    });
  });

  it('assemble les lectures sans modifier le contrat v1', () => {
    const moteurs = assemblerMoteurs({
      aujourdhui: '2026-12-25',
      effort: { distanceM: 10_000, dureeS: 2400, date: '2026-12-21' },
      distanceCibleM: 10_000,
      chargeRecente: null,
      chargePrecedente: null,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 40,
      discipline: null,
      objectif: null,
      versionProfil: null,
      sorties: [{ distanceM: 10_000, origine: 'saisie', doublonDe: null }],
      tests: [],
    });
    expect(moteurs.version).toBe(1);
    expect(moteurs.prediction.estimeS).toBe(2400);
    expect(moteurs.hub.seances).toBe(1);
    expect(moteurs.athlete.dernierTestValide).toBeNull();
  });
});
