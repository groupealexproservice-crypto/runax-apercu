import { describe, expect, it } from 'vitest';
import {
  CONTENU_PROGRAMME_MAX,
  CONTENU_PROGRAMME_MIN,
  STATUTS_AFFECTATION,
  STATUTS_PROGRAMME,
  TITRE_PROGRAMME_MAX,
  TITRE_PROGRAMME_MIN,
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
import type { Locale } from '@/lib/i18n/locales';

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

describe('refus d’un titre ou d’un texte', () => {
  it('se lisent dans la langue demandée ; sans langue, en français', () => {
    const attendus = [
      [
        validerTitreProgramme,
        'titre',
        TITRE_PROGRAMME_MIN - 1,
        'Le titre compte au moins 3 caractères.',
        'The title must contain at least 3 characters.',
      ],
      [
        validerTitreProgramme,
        'titre',
        TITRE_PROGRAMME_MAX + 1,
        'Le titre ne dépasse pas 120 caractères.',
        'The title must not exceed 120 characters.',
      ],
      [
        validerContenuProgramme,
        'contenu',
        CONTENU_PROGRAMME_MIN - 1,
        'Le programme compte au moins 10 caractères.',
        'The program must contain at least 10 characters.',
      ],
      [
        validerContenuProgramme,
        'contenu',
        CONTENU_PROGRAMME_MAX + 1,
        'Le programme ne dépasse pas 4000 caractères.',
        'The program must not exceed 4000 characters.',
      ],
    ] as const;
    for (const [valider, champ, longueur, francais, anglais] of attendus) {
      const refus = (langue?: Locale) => {
        const resultat = valider('x'.repeat(longueur), langue);
        return resultat.ok ? [] : resultat.erreurs;
      };
      expect(refus()).toEqual([{ champ, message: francais }]);
      expect(refus('fr')).toEqual([{ champ, message: francais }]);
      expect(refus('en')).toEqual([{ champ, message: anglais }]);
    }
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

  it('a un libellé pour chaque statut et chaque bouton, dans les deux langues', () => {
    expect(
      STATUTS_AFFECTATION.map((s) => [s, libelleStatutAffectation(s, 'fr'), libelleStatutAffectation(s, 'en')]),
    ).toEqual([
      ['proposee', 'En attente de l’accord', 'Awaiting acceptance'],
      ['active', 'Active', 'Active'],
      ['refusee', 'Refusée par l’athlète', 'Declined by the athlete'],
      ['terminee', 'Terminée', 'Ended'],
    ]);
    expect(STATUTS_PROGRAMME.map((s) => [s, libelleStatutProgramme(s, 'fr'), libelleStatutProgramme(s, 'en')])).toEqual(
      [
        ['brouillon', 'Brouillon', 'Draft'],
        ['publie', 'Publié', 'Published'],
        ['archive', 'Archivé', 'Archived'],
      ],
    );
    expect(STATUTS_PROGRAMME.map((s) => [s, libelleActionProgramme(s, 'fr'), libelleActionProgramme(s, 'en')])).toEqual(
      [
        ['brouillon', 'Repasser en brouillon', 'Move back to draft'],
        ['publie', 'Publier', 'Publish'],
        ['archive', 'Archiver', 'Archive'],
      ],
    );
  });
});
