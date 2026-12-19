import { describe, expect, it } from 'vitest';
import {
  accordActif,
  accordEnCours,
  FC_MAX,
  FC_MIN,
  frequenceGardable,
  frequencesGardables,
  TEXTES_CONSENTEMENT,
  TYPES_CONSENTEMENT,
  type Consentement,
} from '@/lib/domain/consentements';

const VERSION = TEXTES_CONSENTEMENT.sante.version;

function accord(champs: Partial<Consentement> = {}): Consentement {
  return { type: 'sante', version: VERSION, accordeLe: '2026-12-13T10:00:00.000Z', retireLe: null, ...champs };
}

describe('consentements', () => {
  it('chaque type a un titre, un texte et une version datée', () => {
    for (const type of TYPES_CONSENTEMENT) {
      const texte = TEXTES_CONSENTEMENT[type];
      expect(texte.titre.length).toBeGreaterThan(10);
      expect(texte.texte.length).toBeGreaterThan(100);
      expect(texte.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    // Le texte santé dit qui voit la donnée et comment la retirer ; l'avertissement renvoie à un professionnel.
    expect(TEXTES_CONSENTEMENT.sante.texte).toContain('retirer');
    expect(TEXTES_CONSENTEMENT['avertissement-coaching'].texte).toContain('professionnel de la santé');
  });

  it('un accord en cours est actif et porte sur la version actuelle du texte', () => {
    expect(accordEnCours([accord()], 'sante')).not.toBeNull();
    expect(accordEnCours([accord({ retireLe: '2026-12-13T11:00:00.000Z' })], 'sante')).toBeNull();
    expect(accordEnCours([accord({ version: '2026-01-01' })], 'sante')).toBeNull();
    expect(accordEnCours([accord()], 'avertissement-coaching')).toBeNull();
    // Un accord actif sur un ancien texte reste actif, mais n'est plus « en cours ».
    expect(accordActif([accord({ version: '2026-01-01' })], 'sante')?.version).toBe('2026-01-01');
    expect(accordActif([accord({ retireLe: '2026-12-13T11:00:00.000Z' })], 'sante')).toBeNull();
  });

  it('ne garde qu’une fréquence cardiaque plausible, arrondie', () => {
    expect(frequenceGardable(142.6)).toBe(143);
    expect(frequenceGardable(FC_MIN)).toBe(FC_MIN);
    expect(frequenceGardable(FC_MAX)).toBe(FC_MAX);
    expect(frequenceGardable(FC_MIN - 1)).toBeNull();
    expect(frequenceGardable(FC_MAX + 1)).toBeNull();
    expect(frequenceGardable(Number.NaN)).toBeNull();
    expect(frequenceGardable(Number.POSITIVE_INFINITY)).toBeNull();
    expect(frequenceGardable(null)).toBeNull();
    expect(frequenceGardable(undefined)).toBeNull();
  });

  it('refuse une maximale sous la moyenne, et garde une valeur seule', () => {
    expect(frequencesGardables(150, 182)).toEqual({ fcMoyenne: 150, fcMax: 182 });
    expect(frequencesGardables(150, 140)).toEqual({ fcMoyenne: null, fcMax: null });
    expect(frequencesGardables(150, null)).toEqual({ fcMoyenne: 150, fcMax: null });
    expect(frequencesGardables(10, 182)).toEqual({ fcMoyenne: null, fcMax: 182 });
  });
});
