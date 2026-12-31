import { describe, expect, it } from 'vitest';
import {
  lireJournalSeanceRepetitions,
  seancesRepetitionsPourCalendrier,
} from '@/lib/domain/lecture-seance-repetitions';

const JOUR = '2026-12-31';
const COURSE = {
  date: JOUR,
  sport: 'course' as const,
  distanceM: 3000,
  dureeS: 1080,
  titre: 'Footing autre',
  doublonDe: null,
};
const MARCHE = { ...COURSE, sport: 'marche' as const, titre: 'Marche', distanceM: 2000 };
const DOUBLON = { ...COURSE, titre: 'Copie', doublonDe: 'sortie-1' };

describe('lecture du journal pour une séance à répétitions', () => {
  it('une course le même jour ne confirme pas les répétitions', () => {
    expect(lireJournalSeanceRepetitions({ status: 'planned', localDay: JOUR }, [COURSE])).toEqual({
      etat: 'partielle',
      distanceM: 3000,
      dureeS: 1080,
      titres: ['Footing autre'],
    });
  });

  it('sans course ce jour, la lecture reste insuffisante', () => {
    expect(lireJournalSeanceRepetitions({ status: 'planned', localDay: JOUR }, [])).toEqual({ etat: 'insuffisante' });
    expect(lireJournalSeanceRepetitions({ status: 'planned', localDay: JOUR }, [MARCHE])).toEqual({
      etat: 'insuffisante',
    });
    expect(
      lireJournalSeanceRepetitions({ status: 'planned', localDay: JOUR }, [{ ...COURSE, date: '2026-12-30' }]),
    ).toEqual({ etat: 'insuffisante' });
  });

  it('un doublon n’ajoute rien ; seule une séance déjà marquée faite est confirmée', () => {
    expect(lireJournalSeanceRepetitions({ status: 'planned', localDay: JOUR }, [COURSE, DOUBLON])).toMatchObject({
      etat: 'partielle',
      titres: ['Footing autre'],
    });
    expect(lireJournalSeanceRepetitions({ status: 'done', localDay: JOUR }, [COURSE])).toEqual({ etat: 'confirmee' });
  });

  it('le calendrier garde une séance passée et ne la marque pas réalisée après une course', () => {
    const seance = {
      status: 'planned' as const,
      localDay: '2026-12-30',
      blocks: [
        { phase: 'work' as const, rep: 1, metres: 400, targetSecKm: 300 },
        { phase: 'recovery' as const, seconds: 90 },
        { phase: 'work' as const, rep: 2, metres: 400, targetSecKm: 300 },
      ],
    };
    expect(seancesRepetitionsPourCalendrier([seance], [{ ...COURSE, date: '2026-12-30' }])).toEqual([
      {
        index: 0,
        localDay: '2026-12-30',
        status: 'planned',
        nombre: 2,
        metres: 400,
        allureSecKm: 300,
        journal: { etat: 'partielle', distanceM: 3000, dureeS: 1080, titres: ['Footing autre'] },
      },
    ]);
  });
});
