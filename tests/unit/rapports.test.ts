/** Rapport figé : ce que disait le journal ce jour-là, sans phrase ni verdict, relisible dans chaque langue. */
import { describe, expect, it } from 'vitest';
import type { Mesure } from '@/lib/domain/mesures';
import { composerRapport, lireRapport, validerRapport, type SortieDeRapport } from '@/lib/domain/rapports';

const AUJOURDHUI = '2026-12-25';
let rang = 0;
const sortie = (date: string, partiel: Partial<SortieDeRapport> = {}): SortieDeRapport => ({
  id: `s${(rang += 1)}`,
  date,
  titre: 'Sortie',
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  distanceM: 8_000,
  dureeS: 2_880,
  deniveleM: 30,
  fcMoyenne: null,
  fcMax: null,
  rpe: 4,
  passages: null,
  doublonDe: null,
  natureChiffres: 'mesuree',
  ...partiel,
});
const mesure = (partiel: Partial<Mesure>): Mesure => ({
  id: 'm1',
  indicateur: 'fc-max',
  nature: 'mesuree',
  source: 'capteur',
  valeur: 188,
  methode: 'Fin de côte',
  realisePar: '',
  note: 'À moi seul',
  mesureLe: '2026-12-01',
  remplaceId: null,
  retireeLe: null,
  motifRetrait: null,
  creeLe: '2026-12-01T10:00:00.000Z',
  ...partiel,
});
const DEMANDE = { titre: 'Bloc de décembre', note: 'Reprise', debut: '2026-12-07', semaines: 2 };

describe('demande de rapport', () => {
  it('part d’un lundi, sur une à douze semaines, et refuse un texte trop long', () => {
    const saisie = { titre: ' Bloc ', note: '', debut: '2026-12-09', semaines: '2' };
    expect(validerRapport(saisie, AUJOURDHUI, 'fr')).toEqual({
      ok: true,
      valeur: { titre: 'Bloc', note: '', debut: '2026-12-07', semaines: 2 },
    });
    const champs = (partiel: Partial<typeof saisie>) => {
      const resultat = validerRapport({ ...saisie, ...partiel }, AUJOURDHUI, 'fr');
      return resultat.ok ? [] : resultat.erreurs.map((erreur) => erreur.champ);
    };
    expect(champs({ debut: '2026-12-28' })).toEqual(['debut']);
    expect(champs({ semaines: '0' })).toEqual(['semaines']);
    expect(champs({ titre: 'x'.repeat(81), note: 'x'.repeat(1_001) })).toEqual(['titre', 'note']);
  });
});

describe('contenu d’un rapport', () => {
  const journal = [
    sortie('2026-11-24'),
    sortie('2026-12-08'),
    sortie('2026-12-13', { type: 'course', distanceM: 10_050, dureeS: 2_700, rpe: 9 }),
    sortie('2026-12-15', { terrain: null, rpe: null }),
    sortie('2026-12-22', { distanceM: 5_000, dureeS: 1_100, type: 'course' }),
  ];
  const rapport = composerRapport(DEMANDE, journal, [mesure({})], AUJOURDHUI);

  it('compare la période à la même durée juste avant, semaine par semaine', () => {
    expect(rapport).toMatchObject({ v: 1, titre: 'Bloc de décembre', note: 'Reprise' });
    expect(rapport.blocs.avant).toMatchObject({ debut: '2026-11-23', fin: '2026-12-06', courses: 1 });
    expect(rapport.blocs.apres).toMatchObject({ debut: '2026-12-07', fin: '2026-12-20', courses: 3 });
    expect(rapport.semaines).toEqual([
      { debut: '2026-12-07', distanceM: 18_050, courses: 2, charge: 192 + 405 },
      // Une sortie sans effort noté : sa charge n'est pas zéro, elle est inconnue.
      { debut: '2026-12-14', distanceM: 8_000, courses: 1, charge: null },
    ]);
  });

  it('ne garde que les temps faits pendant la période, et estime à partir du meilleur effort d’alors', () => {
    expect(rapport.temps).toEqual([{ distance: '10km', dureeS: 2_700, date: '2026-12-13', nature: 'mesuree' }]);
    expect(rapport.estimation?.performance).toEqual({ distanceM: 10_050, dureeS: 2_700, date: '2026-12-13' });
    expect(rapport.estimation?.temps.map(({ distance }) => distance)).toEqual(['5km', 'semi', 'marathon']);
  });

  it('ne prend pas une allure impossible pour un meilleur temps', () => {
    const fausse = sortie('2026-12-16', { distanceM: 10_000, dureeS: 1_200 });
    const avec = composerRapport(DEMANDE, [...journal, fausse], [], AUJOURDHUI);
    expect(avec.temps).toEqual([{ distance: '10km', dureeS: 2_700, date: '2026-12-13', nature: 'mesuree' }]);
    expect(avec.donnees.aVerifier).toBe(1);
  });

  it('reprend la valeur, la nature, la source et la date d’une mesure, jamais ses notes', () => {
    expect(rapport.mesures).toEqual([
      { indicateur: 'fc-max', nature: 'mesuree', source: 'capteur', valeur: 188, mesureLe: '2026-12-01' },
    ]);
    const tardive = mesure({ id: 'm2', valeur: 192, mesureLe: '2026-12-22' });
    expect(composerRapport(DEMANDE, journal, [mesure({}), tardive], AUJOURDHUI).mesures[0]?.valeur).toBe(188);
  });

  it('dit ce qui manquait aux données de la période', () => {
    expect(rapport.donnees).toEqual({ sorties: 3, sansEffort: 1, sansTerrain: 1, aVerifier: 0 });
  });

  it('se relit après un passage en texte, et refuse un contenu abîmé', () => {
    expect(lireRapport(JSON.stringify(rapport))).toEqual(rapport);
    expect(() => lireRapport('{"v":2}')).toThrow();
    expect(() => lireRapport('pas du JSON')).toThrow();
  });
});
