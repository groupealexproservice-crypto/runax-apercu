import { describe, expect, it } from 'vitest';
import { activiteFit, activiteNommee, lireActiviteGpx, lireActiviteTcx } from '@/lib/domain/activite-source';

describe('activité dite par une montre (FIT)', () => {
  it('course, marche et randonnée sont reconnues ; une autre activité reste « autre »', () => {
    expect(activiteFit(1)).toEqual({ sport: 'course', terrain: null });
    expect(activiteFit(11)).toEqual({ sport: 'marche', terrain: null });
    expect(activiteFit(17)).toEqual({ sport: 'marche', terrain: null });
    expect(activiteFit(2)).toEqual({ sport: 'autre', terrain: null });
  });

  it('le sous-type donne le terrain d’une course, jamais celui d’une autre activité', () => {
    expect(activiteFit(1, 1).terrain).toBe('tapis');
    expect(activiteFit(1, 45).terrain).toBe('tapis');
    expect(activiteFit(1, 2).terrain).toBe('route');
    expect(activiteFit(1, 3).terrain).toBe('sentier');
    expect(activiteFit(1, 4).terrain).toBe('piste');
    expect(activiteFit(1, 0).terrain).toBeNull();
    expect(activiteFit(2, 3)).toEqual({ sport: 'autre', terrain: null });
  });

  it('une montre muette ou « générique » ne dit rien : la personne choisira', () => {
    for (const code of [undefined, 0, 254]) expect(activiteFit(code)).toEqual({ sport: null, terrain: null });
  });
});

describe('activité nommée dans un fichier (GPX, TCX)', () => {
  it.each([
    ['running', 'course', null],
    ['Running', 'course', null],
    ['trail_running', 'course', 'sentier'],
    ['Trail Run', 'course', 'sentier'],
    ['treadmill_running', 'course', 'tapis'],
    ['VirtualRun', 'course', 'tapis'],
    ['track_running', 'course', 'piste'],
    ['street_running', 'course', 'route'],
    ['course à pied', 'course', null],
    ['9', 'course', null],
    ['walking', 'marche', null],
    ['hiking', 'marche', null],
    ['Randonnée', 'marche', null],
    ['cycling', 'autre', null],
    ['Biking', 'autre', null],
    ['mountain_biking', 'autre', null],
    ['1', 'autre', null],
  ])('« %s » : %s, terrain %s', (nom, sport, terrain) => {
    expect(activiteNommee(nom)).toEqual({ sport, terrain });
  });

  it('« Other », un numéro inconnu ou rien : aucune réponse n’est inventée', () => {
    for (const nom of ['Other', 'other', 'generic', 'Unknown', '42', '', '   ', undefined]) {
      expect(activiteNommee(nom)).toEqual({ sport: null, terrain: null });
    }
  });

  it('GPX : le type de la trace', () => {
    expect(lireActiviteGpx('<gpx><trk><name>Matin</name><type>trail_running</type></trk></gpx>')).toEqual({
      sport: 'course',
      terrain: 'sentier',
      debut: null,
    });
    expect(lireActiviteGpx('<gpx><trk/></gpx>')).toEqual({ sport: null, terrain: null, debut: null });
    expect(() => lireActiviteGpx('<!DOCTYPE gpx><gpx/>')).toThrow();
  });

  it('TCX : le sport de l’activité et son heure de départ, même sans aucun point', () => {
    const tcx = (sport: string, id: string) =>
      `<TrainingCenterDatabase><Activities><Activity Sport="${sport}"><Id>${id}</Id></Activity></Activities></TrainingCenterDatabase>`;
    expect(lireActiviteTcx(tcx('Running', '2026-05-01T12:00:00Z'))).toEqual({
      sport: 'course',
      terrain: null,
      debut: '2026-05-01T12:00:00.000Z',
    });
    expect(lireActiviteTcx(tcx('Other', '2026-05-01T08:00:00-04:00')).debut).toBe('2026-05-01T12:00:00.000Z');
    // Une heure sans fuseau ne situe aucun instant.
    expect(lireActiviteTcx(tcx('Biking', '2026-05-01T12:00:00'))).toEqual({
      sport: 'autre',
      terrain: null,
      debut: null,
    });
  });
});
