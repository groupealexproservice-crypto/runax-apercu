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
    // L'accord « recuperation » dit ce que voit le coach, que les alertes ne sont pas un diagnostic, et ce que le
    // retrait efface.
    expect(TEXTES_CONSENTEMENT.recuperation.textes.fr.texte).toContain('durée moyenne de mon sommeil');
    expect(TEXTES_CONSENTEMENT.recuperation.textes.fr.texte).toContain('ne sont pas un diagnostic');
    expect(TEXTES_CONSENTEMENT.recuperation.textes.en.texte).toContain('withdraw this consent at any time');
    // L'accord « performance-lab » dit que la fréquence des sorties y sert aussi, et ce que le retrait efface.
    expect(TEXTES_CONSENTEMENT['performance-lab'].textes.fr.texte).toContain('lise la fréquence cardiaque');
    expect(TEXTES_CONSENTEMENT['performance-lab'].textes.fr.texte).toMatch(
      /rapports qui en reprennent, sont alors effacés/,
    );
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
      'sante 2026-12-22 fr': 'e17eec5d4823d01d2c21e461bd307458f2bb60ff811caf468f1492781f11938d',
      'sante 2026-12-22 en': 'b99a2bafd0a95da137e2bcecf8cde3af2327c24c4bd8297f1a11de23bd17f5de',
      'avertissement-coaching 2026-12-22 fr': '14428ea4207daeb2c127be379702e56835cd1f1b71f0d2df83c875a5485a83a1',
      'avertissement-coaching 2026-12-22 en': '362937efc8a23ac02cc710307b1dc9b416823f6b8b3c3539658ae3e0db715a98',
      'recuperation 2026-12-24 fr': '0cb94e9e4aeed3f5ed42fd6f6eda91cc1607dd2bf11e442c6fecba87b011082a',
      'recuperation 2026-12-24 en': '5db4cb5bdb6f7fdd7795b3a74cbff0efa78d04080f5d32fbe76d51b24db713cb',
      'performance-lab 2026-12-25 fr': '8c8d3c7bbf859b8fa1b89a08a8be0691e99ac6730813f634b6ea7298aeaa3b22',
      'performance-lab 2026-12-25 en': 'f32f3df809b78821f156a71fdd2bc4c4d01172006b6ea595ae91e64b7be586e3',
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
