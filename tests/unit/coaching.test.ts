import { describe, expect, it } from 'vitest';
import {
  CONTENU_PROGRAMME_MAX,
  STATUTS_AFFECTATION,
  STATUTS_PROGRAMME,
  TITRE_PROGRAMME_MAX,
  affectationOuverte,
  estStatutProgramme,
  libelleActionProgramme,
  libelleStatutAffectation,
  libelleStatutProgramme,
  programmeVisible,
  statutsAccessibles,
  validerContenuProgramme,
  validerTitreProgramme,
} from '@/lib/domain/coaching';

describe('titre d’un programme', () => {
  it('retire les espaces autour et accepte de 3 à 120 caractères', () => {
    expect(validerTitreProgramme('  Séance facile  ')).toEqual({ ok: true, valeur: 'Séance facile' });
    expect(validerTitreProgramme('abc')).toMatchObject({ ok: true, valeur: 'abc' });
    expect(validerTitreProgramme('x'.repeat(TITRE_PROGRAMME_MAX))).toMatchObject({ ok: true });
    expect(validerTitreProgramme('x'.repeat(TITRE_PROGRAMME_MAX + 1))).toMatchObject({ ok: false });
  });

  it('refuse un titre trop court, avec un message rattaché au champ titre', () => {
    expect(validerTitreProgramme('  ')).toMatchObject({ ok: false, erreurs: [{ champ: 'titre' }] });
    expect(validerTitreProgramme('ab')).toMatchObject({ ok: false });
  });

  it('retire les caractères de contrôle', () => {
    expect(validerTitreProgramme('Sortie\u0007 facile')).toEqual({ ok: true, valeur: 'Sortie facile' });
  });
});

describe('texte d’un programme', () => {
  it('garde les retours à la ligne, mais retire les autres caractères de contrôle', () => {
    expect(validerContenuProgramme('Lundi : 30 min\nMardi : repos\u0007')).toEqual({
      ok: true,
      valeur: 'Lundi : 30 min\nMardi : repos',
    });
  });

  it('refuse un texte trop court, ou plus long que la limite', () => {
    expect(validerContenuProgramme('court')).toMatchObject({ ok: false, erreurs: [{ champ: 'contenu' }] });
    expect(validerContenuProgramme('x'.repeat(CONTENU_PROGRAMME_MAX))).toMatchObject({ ok: true });
    expect(validerContenuProgramme('x'.repeat(CONTENU_PROGRAMME_MAX + 1))).toMatchObject({ ok: false });
  });
});

describe('visibilité d’un programme', () => {
  it('n’est visible de l’athlète que publié, pendant une affectation active', () => {
    expect(programmeVisible({ statut: 'publie' }, { statut: 'active' })).toBe(true);
    for (const statut of ['brouillon', 'archive'] as const) {
      expect(programmeVisible({ statut }, { statut: 'active' })).toBe(false);
    }
  });

  it('reste invisible sans affectation active, même publié', () => {
    for (const statut of ['proposee', 'refusee', 'terminee'] as const) {
      expect(programmeVisible({ statut: 'publie' }, { statut })).toBe(false);
    }
    expect(programmeVisible({ statut: 'publie' }, null)).toBe(false);
  });
});

describe('statuts', () => {
  it('propose, pour chaque statut de programme, les deux autres', () => {
    expect(statutsAccessibles('publie')).toEqual(['brouillon', 'archive']);
    expect(statutsAccessibles('brouillon')).toEqual(['publie', 'archive']);
    expect(statutsAccessibles('archive')).toEqual(['brouillon', 'publie']);
  });

  it('ne reconnaît que les statuts de programme connus', () => {
    for (const statut of STATUTS_PROGRAMME) expect(estStatutProgramme(statut)).toBe(true);
    expect(estStatutProgramme('supprime')).toBe(false);
    expect(estStatutProgramme('')).toBe(false);
  });

  it('considère ouvertes seulement les affectations proposées et actives', () => {
    expect(affectationOuverte('proposee')).toBe(true);
    expect(affectationOuverte('active')).toBe(true);
    expect(affectationOuverte('refusee')).toBe(false);
    expect(affectationOuverte('terminee')).toBe(false);
  });

  it('a un libellé pour chaque statut et chaque bouton', () => {
    for (const statut of STATUTS_AFFECTATION) expect(libelleStatutAffectation(statut)).not.toBe('');
    for (const statut of STATUTS_PROGRAMME) {
      expect(libelleStatutProgramme(statut)).not.toBe('');
      expect(libelleActionProgramme(statut)).not.toBe('');
    }
  });
});
