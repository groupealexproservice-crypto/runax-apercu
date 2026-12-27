import { describe, expect, it } from 'vitest';
import { rattacherAuxSuivis } from '@/lib/serveur/rattachement';
import { ACCORDS, ACTUEL, ATHLETE, INSTANTS, SUIVIS } from '../partages/rattachement';

type Ligne = Record<string, unknown>;

function ancienFichier() {
  const lignes = (champs: (id: string, quand: string) => Ligne) => INSTANTS.map(([id, quand]) => champs(id, quand));
  return {
    affectations: SUIVIS.map((s) => ({ ...s, athleteId: ATHLETE })),
    consentements: ACCORDS.map((c) => ({ ...c, usagerId: ATHLETE })),
    sorties: lignes((id, creeLe) => ({ id, auteurId: ATHLETE, creeLe })),
    plans: lignes((id, creeLe) => ({ id, usagerId: ATHLETE, creeLe })),
    labTests: lignes((id, saisiLe) => ({ id, usagerId: ATHLETE, saisiLe })),
    labCourses: [{ usagerId: ATHLETE, date: '2027-03-01' }],
    programmes: lignes((id, creeLe) => ({ id, athleteId: ATHLETE, coachId: ACTUEL, creeLe })),
    bilansRecuperation: lignes((id, saisiLe) => ({ id, athleteId: ATHLETE, saisiLe })),
    alertesSuivi: [
      ...lignes((id, detecteeLe) => ({ id, athleteId: ATHLETE, code: 'mots-cles', detecteeLe })),
      ...lignes((id, detecteeLe) => ({ id: `charge-${id}`, athleteId: ATHLETE, code: 'charge-hausse', detecteeLe })),
    ],
  };
}

describe('reprise d’un fichier JSON d’avant la migration 0029', () => {
  it('rattache chaque ligne à la période qui la contient strictement, sinon à aucune', () => {
    const fichier = ancienFichier();
    rattacherAuxSuivis(fichier);
    const suivis = INSTANTS.map(([, , suivi]) => suivi);
    for (const nom of ['sorties', 'plans', 'labTests', 'bilansRecuperation'] as const) {
      expect((fichier[nom] as Ligne[]).map((l) => l.affectationId)).toEqual(suivis);
    }
    // Un programme n'appartient qu'à un suivi de son coach.
    expect((fichier.programmes as Ligne[]).map((l) => l.affectationId)).toEqual(
      suivis.map((s) => (s === 'suivi-2' ? s : null)),
    );
    const accords = INSTANTS.map(([, , , accord]) => accord);
    expect((fichier.bilansRecuperation as Ligne[]).map((l) => l.consentementId)).toEqual(accords);
    expect((fichier.alertesSuivi as Ligne[]).map((l) => l.consentementId)).toEqual([
      ...accords,
      ...accords.map(() => null),
    ]);
    expect((fichier.labCourses as Ligne[])[0]?.affectationId).toBeNull();
    expect((fichier.sorties as Ligne[]).every((l) => l.accordsNotes === null)).toBe(true);
  });

  it('ne change pas un identifiant déjà écrit, même nul, et supporte un fichier incomplet', () => {
    const actuel = INSTANTS.find(([id]) => id === 'suivi-2-accord-1')!;
    const fichier = {
      affectations: SUIVIS.map((s) => ({ ...s, athleteId: ATHLETE })),
      bilansRecuperation: [{ athleteId: ATHLETE, saisiLe: actuel[1], affectationId: null, consentementId: null }],
      sorties: 'illisible',
    };
    rattacherAuxSuivis(fichier);
    expect(fichier.bilansRecuperation[0]).toMatchObject({ affectationId: null, consentementId: null });
    expect(() => rattacherAuxSuivis({})).not.toThrow();
  });
});
