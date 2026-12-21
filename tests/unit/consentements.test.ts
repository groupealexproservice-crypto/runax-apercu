import { createHash } from 'node:crypto';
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
import { locales } from '@/lib/i18n/locales';

const VERSION = TEXTES_CONSENTEMENT.sante.version;

function accord(champs: Partial<Consentement> = {}): Consentement {
  return { type: 'sante', version: VERSION, accordeLe: '2026-12-13T10:00:00.000Z', retireLe: null, ...champs };
}

describe('consentements', () => {
  it('chaque type a, dans chaque langue de l’interface, un titre et un texte, sous une version datée commune', () => {
    for (const type of TYPES_CONSENTEMENT) {
      const { version, textes } = TEXTES_CONSENTEMENT[type];
      expect(version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Object.keys(textes)).toEqual([...locales]);
      for (const langue of locales) {
        expect(textes[langue].titre.length, `${type} ${langue}`).toBeGreaterThan(10);
        expect(textes[langue].texte.length, `${type} ${langue}`).toBeGreaterThan(100);
      }
      expect(textes.en.titre).not.toBe(textes.fr.titre);
      expect(textes.en.texte).not.toBe(textes.fr.texte);
    }
    // Le texte santé dit qui voit la donnée et comment la retirer ; l'avertissement renvoie à un professionnel.
    expect(TEXTES_CONSENTEMENT.sante.textes.fr.texte).toContain('retirer');
    expect(TEXTES_CONSENTEMENT.sante.textes.en.texte).toContain('withdraw this consent at any time');
    expect(TEXTES_CONSENTEMENT['avertissement-coaching'].textes.fr.texte).toContain('professionnel de la santé');
    expect(TEXTES_CONSENTEMENT['avertissement-coaching'].textes.en.texte).toContain('health professional');
  });

  it('un texte déjà présenté ne change pas sans nouvelle version, dans aucune langue', () => {
    // Empreinte du titre et du texte de chaque version, par langue. Corriger un texte déjà présenté demande une
    // nouvelle version (lib/domain/consentements.ts), puis de nouvelles empreintes. Tant que l'anglais n'a jamais été
    // servi (RUNAX_LANGUES), le texte anglais n'a été présenté à personne : sa correction après relecture ne demande
    // qu'une nouvelle empreinte.
    const empreintes = Object.fromEntries(
      TYPES_CONSENTEMENT.flatMap((type) => {
        const { version, textes } = TEXTES_CONSENTEMENT[type];
        return locales.map((langue) => [
          `${type} ${version} ${langue}`,
          createHash('sha256').update(`${textes[langue].titre}\n${textes[langue].texte}`).digest('hex'),
        ]);
      }),
    );
    expect(empreintes).toEqual({
      'sante 2026-12-13 fr': '747541eda3d488d673b5481aa8dfa631eb368cbcc8e3929d35a271e1547aaaa1',
      'sante 2026-12-13 en': '4ce3fdccc7d0de6f76b5a9d5c98876c15542b55a550f30790b32e9261f10ba19',
      'avertissement-coaching 2026-12-13 fr': '0b0ad80de3093cd06b743a9bff2e0fee04827ac4147da269d34360fa5c4ac6ee',
      'avertissement-coaching 2026-12-13 en': '7c29a6abeea934563b1f940e70aca2e893f86572c74c32b3f11deab72bd91261',
    });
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
