import { describe, expect, it } from 'vitest';
import { calendrierDuPlan } from '@/lib/domain/calendrier-plan';
import { genererPlan } from '@/lib/domain/plan';
import {
  analyserTendancesCharge,
  comparerSemainePlanEtJournal,
  estAutoriseePourIa,
  evaluerContexteSante,
  MENTION_EXEMPLE_COACH,
  proposerAdaptationSemaine,
  type SeanceChargeIa,
} from '@/lib/domain/ia';
import { fournisseurIaDesactive, obtenirFournisseurIa } from '@/lib/ia/fournisseur';

describe('IA BENEX — garde-fous santé et conformité', () => {
  it('exclut strictement les données Strava et celles marquées usageIaAutorise: false', () => {
    expect(estAutoriseePourIa({ origine: 'manuel' })).toBe(true);
    expect(estAutoriseePourIa({ origine: 'gpx', usageIaAutorise: true })).toBe(true);
    expect(estAutoriseePourIa({ origine: 'strava', usageIaAutorise: true })).toBe(false);
    expect(estAutoriseePourIa({ origine: 'fit', usageIaAutorise: false })).toBe(false);
  });

  it('détecte les signaux de santé sensibles dans une note libre sans poser de diagnostic', () => {
    const douleur = evaluerContexteSante({
      noteLibre: 'Douleur au genou droit après la sortie longue (athlète test-01).',
    });
    expect(douleur.alerteMedicale).toBe(true);
    expect(douleur.signauxDetectes).toContain('douleur');
    expect(douleur.messagePrudence).toMatch(/professionnel de la santé/i);

    const fatigue = evaluerContexteSante({ noteLibre: 'Jambes lourdes et fatigue cette semaine.' });
    expect(fatigue.alerteMedicale).toBe(false);
    expect(fatigue.fatigueSignalee).toBe(true);
  });
});

describe('IA BENEX — F2 analyse de charge et écarts de séances', () => {
  it('gère un journal vide sans erreur', () => {
    const res = analyserTendancesCharge([], '2026-12-24');
    expect(res.tendance).toBe('vide');
    expect(res.alerteSurcharge).toBe(false);
    expect(res.semaines).toHaveLength(4);
    expect(res.avertissementSante).toMatch(/avis médical/i);
  });

  it('exclut les sorties Strava du calcul de charge et compte les exclusions', () => {
    const seances: SeanceChargeIa[] = [
      { id: 'test-s1', date: '2026-12-15', distanceM: 10000, dureeS: 3600, origine: 'manuel' },
      { id: 'test-s2', date: '2026-12-22', distanceM: 50000, dureeS: 18000, origine: 'strava' },
      { id: 'test-s3', date: '2026-12-23', distanceM: 10000, dureeS: 3600, origine: 'gpx' },
    ];
    const res = analyserTendancesCharge(seances, '2026-12-24', 4);
    expect(res.sortiesExclues).toBe(1);
    expect(res.tendance).toBe('stable');
    expect(res.alerteSurcharge).toBe(false);
  });

  it('détecte une hausse marquée (> +25 %) et active alerteSurcharge', () => {
    const seances: SeanceChargeIa[] = [
      { id: 'test-w1', date: '2026-12-03', distanceM: 20000, dureeS: 7200, origine: 'manuel' },
      { id: 'test-w2', date: '2026-12-10', distanceM: 20000, dureeS: 7200, origine: 'manuel' },
      { id: 'test-w3', date: '2026-12-17', distanceM: 20000, dureeS: 7200, origine: 'manuel' },
      { id: 'test-w4', date: '2026-12-22', distanceM: 32000, dureeS: 11520, origine: 'manuel' },
    ];
    const res = analyserTendancesCharge(seances, '2026-12-24', 4);
    expect(res.tendance).toBe('hausse_marquee');
    expect(res.variationPourcent).toBe(60);
    expect(res.alerteSurcharge).toBe(true);
    expect(res.repere).toMatch(/allègement|entraîneur/i);
  });

  it('compare les séances prévues d’une semaine de plan au journal fictif', () => {
    const plan = genererPlan({
      discipline: 'route',
      objectif: '10km',
      niveau: 'intermediaire',
      semaines: 4,
      joursDisponibles: [1, 3, 5, 6],
    });
    const calendrier = calendrierDuPlan(plan, '2026-12-14');
    const semaine1 = calendrier[0]!;
    const sortiesFictives: SeanceChargeIa[] = [
      { id: 'test-a', date: '2026-12-15', distanceM: 7000, dureeS: 2400, origine: 'manuel' },
      { id: 'test-b', date: '2026-12-19', distanceM: 12000, dureeS: 4200, origine: 'strava' },
    ];
    const ecart = comparerSemainePlanEtJournal(semaine1, sortiesFictives);
    expect(ecart.seancesPrevues).toBe(4);
    expect(ecart.sortiesRealisees).toBe(1);
    expect(ecart.sortiesExclues).toBe(1);
    expect(ecart.tauxAdherencePourcent).toBe(25);
  });
});

describe('IA BENEX — F1 adaptation de plan structuré (plans 4 et 24 semaines)', () => {
  const plan4 = genererPlan({
    discipline: 'route',
    objectif: '5km',
    niveau: 'debutant',
    semaines: 4,
    joursDisponibles: [1, 3, 6],
  });

  const plan24 = genererPlan({
    discipline: 'route',
    objectif: 'marathon',
    niveau: 'avance',
    semaines: 24,
    joursDisponibles: [0, 1, 2, 4, 5, 6],
  });

  it('maintient la semaine d’exemple quand la charge est stable et l’adhérence suffisante (4 semaines)', () => {
    const prop = proposerAdaptationSemaine(plan4, {
      numeroSemaine: 2,
      tauxAdherencePourcent: 80,
      tendanceCharge: 'stable',
    });
    expect(prop.exemple).toBe(true);
    expect(prop.decision).toBe('maintien');
    expect(prop.facteurVolume).toBe(1);
    expect(prop.semaineProposee.dureeTotaleMin).toBe(prop.semaineOriginale.dureeTotaleMin);
    expect(prop.mentionCoach).toBe(MENTION_EXEMPLE_COACH);
  });

  it('allège et retire l’intensité sur hausse marquée dans un plan de 24 semaines (jamais de hausse auto)', () => {
    const prop = proposerAdaptationSemaine(plan24, {
      numeroSemaine: 12,
      tauxAdherencePourcent: 100,
      tendanceCharge: 'hausse_marquee',
    });
    expect(prop.decision).toBe('allegement_surcharge');
    expect(prop.facteurVolume).toBeLessThan(1);
    expect(prop.semaineProposee.allegee).toBe(true);
    expect(prop.semaineProposee.dureeTotaleMin).toBeLessThanOrEqual(
      prop.semaineOriginale.dureeTotaleMin,
    );
    const aDesSeancesIntenses = prop.semaineProposee.seances.some(
      (s) => s.type === 'fractionne' || s.type === 'seuil' || s.type === 'cotes',
    );
    expect(aDesSeancesIntenses).toBe(false);
  });

  it('propose une reprise douce sans rattrapage brutal quand l’adhérence est < 50 %', () => {
    const prop = proposerAdaptationSemaine(plan24, {
      numeroSemaine: 8,
      tauxAdherencePourcent: 25,
      tendanceCharge: 'baisse',
    });
    expect(prop.decision).toBe('reprise_douce');
    expect(prop.semaineProposee.allegee).toBe(true);
    expect(prop.semaineProposee.dureeTotaleMin).toBeLessThanOrEqual(
      prop.semaineOriginale.dureeTotaleMin,
    );
  });

  it('met la semaine en pause prudence santé en cas de blessure déclarée', () => {
    const prop = proposerAdaptationSemaine(plan4, {
      numeroSemaine: 3,
      tendanceCharge: 'stable',
      sante: { noteLibre: 'Tendinite au tendon d’Achille depuis hier.' },
    });
    expect(prop.decision).toBe('pause_prudence_sante');
    expect(prop.facteurVolume).toBe(0);
    expect(prop.semaineProposee.dureeTotaleMin).toBe(0);
    expect(prop.semaineProposee.seances.every((s) => s.type === 'repos')).toBe(true);
    expect(prop.avertissementSante).toMatch(/professionnel de la santé/i);
  });

  it('lève une erreur si le numéro de semaine est hors bornes', () => {
    expect(() =>
      proposerAdaptationSemaine(plan4, { numeroSemaine: 9, tendanceCharge: 'stable' }),
    ).toThrow(RangeError);
  });
});

describe('IA BENEX — interface fournisseur LLM désactivée par défaut', () => {
  it('retourne le fournisseur désactivé et ne réalise aucun appel externe', async () => {
    const fournisseur = obtenirFournisseurIa();
    expect(fournisseur).toBe(fournisseurIaDesactive);
    expect(fournisseur.actif).toBe(false);
    expect(fournisseur.mode).toBe('desactive');

    const reponse = await fournisseur.generer({
      tache: 'explication-plan',
      contexteMinimise: { semaines: 4, niveau: 'debutant' },
      langue: 'fr-CA',
    });
    expect(reponse.ok).toBe(false);
    if (!reponse.ok) {
      expect(reponse.raison).toBe('desactive_par_defaut');
    }
  });
});
