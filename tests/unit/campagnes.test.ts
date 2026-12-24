import { describe, expect, it } from 'vitest';
import {
  controlerPublication,
  lireRegles,
  phaseCampagne,
  phrasesDuReglement,
  REGLES_PAR_DEFAUT,
  semainesDeCampagne,
  slugDepuis,
  validerCampagne,
  versionEnVigueur,
  type ReglesCampagne,
  type SaisieCampagne,
} from '@/lib/domain/campagnes';

const PERIODE = { debut: '2026-12-01', fin: '2026-12-31', fuseau: 'America/Montreal' };

const SAISIE: SaisieCampagne = {
  slug: 'decembre-ensemble',
  titreFr: 'Décembre ensemble',
  titreEn: 'December together',
  accrocheFr: 'Un mois, une somme commune.',
  accrocheEn: 'One month, one shared total.',
  descriptionFr: 'Chaque sortie compte.',
  descriptionEn: 'Every run counts.',
  debut: PERIODE.debut,
  fin: PERIODE.fin,
  fuseau: PERIODE.fuseau,
  objectifKm: '2000',
};

describe('challenge collectif : dates', () => {
  it('découpe la période en semaines du lundi au dimanche', () => {
    expect(semainesDeCampagne(PERIODE.debut, PERIODE.fin)).toEqual([
      { numero: 1, debut: '2026-12-01', fin: '2026-12-06' },
      { numero: 2, debut: '2026-12-07', fin: '2026-12-13' },
      { numero: 3, debut: '2026-12-14', fin: '2026-12-20' },
      { numero: 4, debut: '2026-12-21', fin: '2026-12-27' },
      { numero: 5, debut: '2026-12-28', fin: '2026-12-31' },
    ]);
    expect(semainesDeCampagne('2026-12-06', '2026-12-06')).toEqual([
      { numero: 1, debut: '2026-12-06', fin: '2026-12-06' },
    ]);
  });

  it('commence et finit à minuit, à l’heure du challenge', () => {
    const phase = (instant: string) => phaseCampagne(PERIODE, new Date(instant));
    expect(phase('2026-12-01T04:59:59.999Z')).toBe('a-venir');
    expect(phase('2026-12-01T05:00:00.000Z')).toBe('en-cours');
    expect(phase('2027-01-01T04:59:59.999Z')).toBe('en-cours');
    expect(phase('2027-01-01T05:00:00.000Z')).toBe('terminee');
  });
});

describe('challenge collectif : règlement', () => {
  const version = (numero: number, effetLe: string) => ({ version: numero, effetLe });

  it('applique la version en vigueur le jour de la sortie', () => {
    const versions = [version(1, '2026-12-01'), version(2, '2026-12-14')];
    expect(versionEnVigueur(versions, '2026-12-13')?.version).toBe(1);
    expect(versionEnVigueur(versions, '2026-12-14')?.version).toBe(2);
    // Avant la première date d'effet, la première version s'applique : il n'y a jamais de jour sans règle.
    expect(versionEnVigueur(versions, '2026-11-30')?.version).toBe(1);
    expect(versionEnVigueur([], '2026-12-14')).toBeNull();
  });

  it('relit des règles gardées et refuse celles qui ne tiennent pas', () => {
    expect(lireRegles(REGLES_PAR_DEFAUT)).toEqual(REGLES_PAR_DEFAUT);
    expect(lireRegles(JSON.parse(JSON.stringify(REGLES_PAR_DEFAUT)))).toEqual(REGLES_PAR_DEFAUT);
    expect(lireRegles({ ...REGLES_PAR_DEFAUT, sports: [] })).toBeNull();
    expect(lireRegles({ ...REGLES_PAR_DEFAUT, sports: ['velo'] })).toBeNull();
    expect(lireRegles({ ...REGLES_PAR_DEFAUT, distanceMinM: -1 })).toBeNull();
    expect(lireRegles({ ...REGLES_PAR_DEFAUT, plafondJourM: 500 })).toBeNull();
    expect(lireRegles(null)).toBeNull();
  });

  it('écrit ses phrases depuis les paramètres appliqués', () => {
    const regles: ReglesCampagne = {
      ...REGLES_PAR_DEFAUT,
      sports: ['course', 'marche'],
      terrains: ['route', 'sentier'],
      saisieManuelle: false,
      plafondJourM: 42_000,
    };
    const fr = phrasesDuReglement(regles, PERIODE, 'fr').join('\n');
    expect(fr).toContain('Du 1er décembre 2026 au 31 décembre 2026, à l’heure de Montréal');
    expect(fr).toContain('à partir de 1 km, cette distance comprise');
    expect(fr).toContain('course à pied et marche');
    expect(fr).toContain('route et sentier');
    expect(fr).toContain('écrite à la main ne compte pas');
    expect(fr).toContain('à partir du jour de votre inscription, ce jour compris');
    expect(fr).toContain('42 km par jour');
    const parDefaut = phrasesDuReglement(REGLES_PAR_DEFAUT, PERIODE, 'fr').join('\n');
    expect(parDefaut).not.toContain('par jour');
    expect(parDefaut).not.toContain('Terrains');
    expect(parDefaut).toContain('écrite à la main compte');
    const en = phrasesDuReglement(regles, PERIODE, 'en').join('\n');
    expect(en).toContain('from 1 km, that distance included');
    expect(en).toContain('running and walking');
    expect(phrasesDuReglement(regles, PERIODE, 'en')).toHaveLength(phrasesDuReglement(regles, PERIODE, 'fr').length);
    expect(phrasesDuReglement({ ...regles, depuis: 'debut' }, PERIODE, 'fr').join('\n')).toContain(
      'depuis le premier jour du challenge',
    );
  });
});

describe('challenge collectif : saisie de l’équipe', () => {
  it('accepte une saisie complète et la nettoie', () => {
    const lu = validerCampagne({ ...SAISIE, titreFr: '  Décembre ensemble  ', objectifKm: '2 000,5' });
    expect(lu).toEqual({
      ok: true,
      valeur: {
        slug: 'decembre-ensemble',
        titreFr: 'Décembre ensemble',
        titreEn: 'December together',
        accrocheFr: 'Un mois, une somme commune.',
        accrocheEn: 'One month, one shared total.',
        descriptionFr: 'Chaque sortie compte.',
        descriptionEn: 'Every run counts.',
        debut: '2026-12-01',
        fin: '2026-12-31',
        fuseau: 'America/Montreal',
        objectifM: 2_000_500,
      },
    });
    expect(validerCampagne({ ...SAISIE, objectifKm: '' })).toMatchObject({ ok: true, valeur: { objectifM: null } });
  });

  it('tire une adresse lisible du titre quand elle est laissée vide', () => {
    expect(slugDepuis('Décembre ensemble : l’été, à Montréal !')).toBe('decembre-ensemble-l-ete-a-montreal');
    expect(validerCampagne({ ...SAISIE, slug: '' })).toMatchObject({ ok: true, valeur: { slug: 'decembre-ensemble' } });
  });

  it('nomme chaque champ à corriger', () => {
    const lu = validerCampagne({
      ...SAISIE,
      slug: 'Pas Valide',
      titreFr: '',
      debut: '2026-02-30',
      fin: '2026-01-01',
      fuseau: 'Montréal',
      objectifKm: 'beaucoup',
    });
    expect(lu.ok).toBe(false);
    if (lu.ok) return;
    expect(new Set(lu.erreurs.map((e) => e.champ))).toEqual(
      new Set(['slug', 'titreFr', 'debut', 'fuseau', 'objectifKm']),
    );
    const longue = validerCampagne({ ...SAISIE, fin: '2028-01-01' });
    expect(longue.ok ? [] : longue.erreurs.map((e) => e.champ)).toEqual(['fin']);
    const inverse = validerCampagne({ ...SAISIE, fin: '2026-11-30' });
    expect(inverse.ok ? [] : inverse.erreurs.map((e) => e.champ)).toEqual(['fin']);
  });

  it('refuse une publication incomplète et dit ce qui manque', () => {
    const complet = {
      titreFr: 'A',
      titreEn: 'A',
      accrocheFr: 'B',
      accrocheEn: 'B',
      descriptionFr: 'C',
      descriptionEn: 'C',
      ...PERIODE,
    };
    const maintenant = new Date('2026-11-20T12:00:00.000Z');
    expect(controlerPublication(complet, REGLES_PAR_DEFAUT, maintenant)).toEqual([]);
    expect(
      controlerPublication({ ...complet, titreEn: '', descriptionEn: ' ' }, REGLES_PAR_DEFAUT, maintenant),
    ).toEqual(['titreEn', 'descriptionEn']);
    expect(controlerPublication(complet, null, maintenant)).toEqual(['regles']);
    expect(controlerPublication(complet, REGLES_PAR_DEFAUT, new Date('2027-01-02T12:00:00.000Z'))).toEqual(['fin']);
  });
});
