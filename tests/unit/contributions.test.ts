import { describe, expect, it } from 'vitest';
import { REGLES_PAR_DEFAUT, semainesDeCampagne, type ReglesCampagne } from '@/lib/domain/campagnes';
import {
  allureInvraisemblable,
  evaluerSorties,
  statutsDesSemaines,
  type ContexteEvaluation,
  type SortieEvaluable,
} from '@/lib/domain/contributions';
import { dejaAuJournal, doublonsParmi, sontLaMemeSortie } from '@/lib/domain/doublons';

const PERIODE = { debut: '2026-12-01', fin: '2026-12-31', fuseau: 'America/Montreal' };

function sortie(id: string, champs: Partial<SortieEvaluable> = {}): SortieEvaluable {
  return {
    id,
    date: '2026-12-10',
    debutLe: null,
    distanceM: 5000,
    dureeS: 1500,
    sport: 'course',
    terrain: null,
    origine: 'fichier',
    masquee: false,
    distincte: false,
    empreinteFichier: null,
    creeLe: '2026-12-10T20:00:00.000Z',
    ...champs,
  };
}

function contexte(regles: Partial<ReglesCampagne> = {}, champs: Partial<ContexteEvaluation> = {}): ContexteEvaluation {
  return {
    periode: PERIODE,
    semaines: semainesDeCampagne(PERIODE.debut, PERIODE.fin).map((s) => ({ ...s, id: `s${s.numero}`, close: false })),
    versions: [{ version: 1, effetLe: PERIODE.debut, regles: { ...REGLES_PAR_DEFAUT, ...regles } }],
    inscritLe: '2026-12-05T18:00:00.000Z',
    ...champs,
  };
}

const juger = (sorties: SortieEvaluable[], c = contexte()) =>
  Object.fromEntries(evaluerSorties(sorties, c).map((e) => [e.sortieId, e.raison ?? e.metres]));

describe('contribution d’une sortie', () => {
  it('compte 1 000 m, pas 999 m', () => {
    expect(
      juger([
        sortie('mille', { distanceM: 1000, dureeS: 360 }),
        sortie('trop-court', { distanceM: 999, dureeS: 360, date: '2026-12-11' }),
      ]),
    ).toEqual({ mille: 1000, 'trop-court': 'distance' });
  });

  it('compte à partir du jour de l’inscription, ce jour compris, ou depuis le début si la règle le dit', () => {
    const sorties = [sortie('veille', { date: '2026-12-04' }), sortie('jour-meme', { date: '2026-12-05' })];
    expect(juger(sorties)).toEqual({ veille: 'avant-inscription', 'jour-meme': 5000 });
    expect(juger(sorties, contexte({ depuis: 'debut' }))).toEqual({ veille: 5000, 'jour-meme': 5000 });
  });

  it('range une sortie au jour du fuseau du challenge quand son heure est connue', () => {
    const dernier = sortie('dernier-soir', { date: '2026-12-31', debutLe: '2027-01-01T04:30:00.000Z' });
    const apres = sortie('apres-minuit', { date: '2026-12-31', debutLe: '2027-01-01T05:00:00.000Z', dureeS: 1400 });
    const [premiere, seconde] = evaluerSorties([dernier, apres], contexte());
    expect(premiere).toMatchObject({ sortieId: 'dernier-soir', statut: 'comptee', periodeId: 's5' });
    expect(seconde).toMatchObject({ sortieId: 'apres-minuit', raison: 'hors-periode', periodeId: null, metres: 0 });
  });

  it('ne garde aucune ligne pour une sortie loin de la période', () => {
    expect(evaluerSorties([sortie('octobre', { date: '2026-10-10' })], contexte())).toEqual([]);
  });

  it('écarte un sport, un terrain, une saisie à la main, une sortie masquée et Strava selon les règles', () => {
    const regles = contexte({ terrains: ['route'], saisieManuelle: false });
    expect(
      juger(
        [
          sortie('velo', { sport: 'autre', date: '2026-12-06' }),
          sortie('marche', { sport: 'marche', date: '2026-12-07' }),
          sortie('sentier', { terrain: 'sentier', date: '2026-12-08' }),
          sortie('sans-terrain', { date: '2026-12-09' }),
          sortie('main', { origine: 'saisie', terrain: 'route', date: '2026-12-10' }),
          sortie('masquee', { masquee: true, terrain: 'route', date: '2026-12-11' }),
          sortie('strava', { origine: 'strava', terrain: 'route', date: '2026-12-12' }),
          sortie('route', { terrain: 'route', date: '2026-12-13' }),
        ],
        regles,
      ),
    ).toEqual({
      velo: 'sport',
      marche: 'sport',
      sentier: 'terrain',
      'sans-terrain': 'terrain',
      main: 'saisie-manuelle',
      masquee: 'masquee',
      strava: 'origine',
      route: 5000,
    });
  });

  it('demande de vérifier une allure plus rapide que les records du monde', () => {
    expect(allureInvraisemblable(1000, 120)).toBe(true);
    expect(allureInvraisemblable(1000, 150)).toBe(false);
    expect(allureInvraisemblable(10_000, 1500)).toBe(true);
    expect(allureInvraisemblable(10_000, 1600)).toBe(false);
    expect(allureInvraisemblable(42_195, 7000)).toBe(true);
    expect(allureInvraisemblable(42_195, 7300)).toBe(false);
    expect(juger([sortie('eclair', { distanceM: 20_000, dureeS: 1200 })])).toEqual({ eclair: 'a-verifier' });
  });

  it('plafonne les mètres d’un jour, dans l’ordre des sorties', () => {
    const c = contexte({ plafondJourM: 12_000 });
    expect(
      juger(
        [
          sortie('matin', { distanceM: 10_000, dureeS: 3000, creeLe: '2026-12-10T12:00:00.000Z' }),
          sortie('midi', { distanceM: 5000, dureeS: 1700, creeLe: '2026-12-10T18:00:00.000Z' }),
          sortie('soir', { distanceM: 6000, dureeS: 1900, creeLe: '2026-12-10T23:00:00.000Z' }),
          sortie('lendemain', { distanceM: 6000, dureeS: 1900, date: '2026-12-11' }),
        ],
        c,
      ),
    ).toEqual({ matin: 10_000, midi: 2000, soir: 'plafond', lendemain: 6000 });
  });

  it('applique la version du règlement en vigueur le jour de la sortie', () => {
    const versions = [
      { version: 1, effetLe: '2026-12-01', regles: REGLES_PAR_DEFAUT },
      { version: 2, effetLe: '2026-12-14', regles: { ...REGLES_PAR_DEFAUT, distanceMinM: 6000 } },
    ];
    const evaluations = evaluerSorties(
      [sortie('avant', { date: '2026-12-13' }), sortie('apres', { date: '2026-12-14' })],
      contexte({}, { versions }),
    );
    expect(evaluations.map((e) => [e.sortieId, e.versionRegles, e.raison])).toEqual([
      ['avant', 1, null],
      ['apres', 2, 'distance'],
    ]);
  });

  it('ne change plus une semaine close', () => {
    const c = contexte();
    c.semaines = c.semaines.map((s) => ({ ...s, close: s.debut === '2026-12-07' }));
    expect(juger([sortie('tardive', { date: '2026-12-10' }), sortie('ouverte', { date: '2026-12-15' })], c)).toEqual({
      tardive: 'semaine-close',
      ouverte: 5000,
    });
  });
});

describe('même sortie venue de deux sources', () => {
  const montre = sortie('montre', { debutLe: '2026-12-10T12:00:00.000Z', dureeS: 1500, distanceM: 5000 });
  const telephone = sortie('telephone', {
    debutLe: '2026-12-10T12:00:40.000Z',
    dureeS: 1450,
    distanceM: 5180,
    origine: 'direct',
  });

  it('se reconnaît à ses heures quand elles sont connues, sinon au jour, à la distance et à la durée', () => {
    expect(sontLaMemeSortie(montre, telephone)).toBe(true);
    // Deux trajets de même longueur, matin et soir : ce sont deux sorties.
    expect(sontLaMemeSortie(montre, { ...montre, debutLe: '2026-12-10T22:00:00.000Z' })).toBe(false);
    // L'échauffement finit quand la course commence.
    expect(sontLaMemeSortie(montre, { ...montre, debutLe: '2026-12-10T12:24:50.000Z' })).toBe(false);
    const main = sortie('main', { origine: 'saisie', distanceM: 5040, dureeS: 1530 });
    expect(sontLaMemeSortie(montre, main)).toBe(true);
    expect(sontLaMemeSortie(montre, { ...main, distanceM: 5060 })).toBe(false);
    expect(sontLaMemeSortie(montre, { ...main, date: '2026-12-11' })).toBe(false);
  });

  it('ne compte qu’une fois, en gardant la source mesurée', () => {
    const main = sortie('main', { origine: 'saisie', creeLe: '2026-12-10T13:00:00.000Z' });
    expect(juger([main, montre, telephone])).toEqual({ montre: 5000, telephone: 'doublon', main: 'doublon' });
    expect(doublonsParmi([main, montre, telephone])).toEqual(
      new Map([
        ['telephone', 'montre'],
        ['main', 'montre'],
      ]),
    );
  });

  it('compte les deux quand la personne dit que ce sont deux sorties', () => {
    const main = sortie('main', { origine: 'saisie', distincte: true });
    expect(juger([montre, main])).toEqual({ montre: 5000, main: 5000 });
  });

  it('n’accuse pas un doublon écarté par une autre règle', () => {
    const main = sortie('main', { origine: 'saisie' });
    const trop = sortie('fichier-velo', { sport: 'autre' });
    expect(juger([main, trop])).toEqual({ main: 5000, 'fichier-velo': 'sport' });
  });

  it('laisse importer deux trajets de même longueur le même jour, à des heures différentes', () => {
    const matin = { date: '2026-12-10', distanceM: 5000, dureeS: 1500, debutLe: '2026-12-10T12:00:00.000Z' };
    const soir = { ...matin, debutLe: '2026-12-10T22:00:00.000Z' };
    expect(dejaAuJournal([matin], soir)).toBe(false);
    expect(dejaAuJournal([matin], { ...matin, debutLe: '2026-12-10T12:00:30.000Z' })).toBe(true);
    // Sans heure, la ressemblance ne suffit pas à refuser ; les totaux, eux, n'en comptent qu'une.
    expect(dejaAuJournal([{ ...matin, debutLe: null }], soir)).toBe(false);
    expect(sontLaMemeSortie({ ...matin, debutLe: null }, soir)).toBe(true);
  });
});

describe('semaines d’une personne', () => {
  it('valide une semaine avec une seule sortie comptée et dit pourquoi une autre ne l’est pas', () => {
    const c = contexte();
    const evaluations = evaluerSorties(
      [
        sortie('ok', { date: '2026-12-08' }),
        sortie('courte', { date: '2026-12-15', distanceM: 800, dureeS: 300 }),
        sortie('autre', { date: '2026-12-16', sport: 'autre' }),
      ],
      c,
    );
    expect(statutsDesSemaines(evaluations, c.semaines)).toEqual([
      { periodeId: 's1', admissible: false, raison: 'aucune-sortie', metres: 0, comptees: 0 },
      { periodeId: 's2', admissible: true, raison: null, metres: 5000, comptees: 1 },
      { periodeId: 's3', admissible: false, raison: 'distance', metres: 0, comptees: 0 },
      { periodeId: 's4', admissible: false, raison: 'aucune-sortie', metres: 0, comptees: 0 },
      { periodeId: 's5', admissible: false, raison: 'aucune-sortie', metres: 0, comptees: 0 },
    ]);
  });
});
