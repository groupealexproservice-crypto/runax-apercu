import { describe, expect, it } from 'vitest';
import {
  departGardable,
  indicateurs,
  lireNombre,
  peutPartager,
  usageIaAutorise,
  validerSortie,
  type SaisieSortie,
} from '@/lib/domain/sorties';

const aujourdhui = '2026-12-12';

const saisie = (surcharge: Partial<SaisieSortie> = {}): SaisieSortie => ({
  date: '2026-12-10',
  type: 'longue',
  titre: '',
  distance: '18,4',
  duree: '1:45:30',
  denivele: '210',
  notes: 'Bien',
  ...surcharge,
});

describe('validation d’une sortie', () => {
  it('convertit la saisie en mètres et en secondes', () => {
    const resultat = validerSortie(saisie(), aujourdhui);
    expect(resultat.ok).toBe(true);
    if (resultat.ok) {
      expect(resultat.valeur.distanceM).toBe(18400);
      expect(resultat.valeur.dureeS).toBe(6330);
      expect(resultat.valeur.deniveleM).toBe(210);
      expect(resultat.valeur.type).toBe('longue');
    }
  });

  it('donne un titre par défaut lisible quand le titre est vide', () => {
    const resultat = validerSortie(saisie(), aujourdhui);
    expect(resultat.ok && resultat.valeur.titre.startsWith('Sortie longue, ')).toBe(true);
  });

  it('accepte une date de demain, mais pas au-delà', () => {
    expect(validerSortie(saisie({ date: '2026-12-13' }), aujourdhui).ok).toBe(true);
    const future = validerSortie(saisie({ date: '2026-12-20' }), aujourdhui);
    expect(future.ok).toBe(false);
    if (!future.ok) expect(future.erreurs.map((e) => e.champ)).toContain('date');
  });

  it("refuse une date qui n'existe pas", () => {
    const resultat = validerSortie(saisie({ date: '2026-02-30' }), aujourdhui);
    expect(resultat.ok).toBe(false);
  });

  it('refuse un type inconnu', () => {
    const resultat = validerSortie(saisie({ type: 'piscine' }), aujourdhui);
    expect(resultat.ok).toBe(false);
  });

  it('borne la distance entre 0,1 et 300 km', () => {
    expect(validerSortie(saisie({ distance: '0' }), aujourdhui).ok).toBe(false);
    expect(validerSortie(saisie({ distance: '301' }), aujourdhui).ok).toBe(false);
    expect(validerSortie(saisie({ distance: 'dix' }), aujourdhui).ok).toBe(false);
    expect(validerSortie(saisie({ distance: '10.5' }), aujourdhui).ok).toBe(true);
  });

  it('exige une durée au format h:mm:ss ou mm:ss', () => {
    expect(validerSortie(saisie({ duree: '52' }), aujourdhui).ok).toBe(false);
    expect(validerSortie(saisie({ duree: '0:00' }), aujourdhui).ok).toBe(false);
    expect(validerSortie(saisie({ duree: '1:75' }), aujourdhui).ok).toBe(false);
    expect(validerSortie(saisie({ duree: '52:30' }), aujourdhui).ok).toBe(true);
  });

  it('accepte un dénivelé vide et refuse un nombre négatif', () => {
    const vide = validerSortie(saisie({ denivele: '' }), aujourdhui);
    expect(vide.ok && vide.valeur.deniveleM).toBe(null);
    expect(validerSortie(saisie({ denivele: '-5' }), aujourdhui).ok).toBe(false);
  });

  it('refuse un titre de plus de 80 caractères', () => {
    expect(validerSortie(saisie({ titre: 'a'.repeat(81) }), aujourdhui).ok).toBe(false);
  });

  it('garde les sauts de ligne des notes mais retire les contrôles', () => {
    const resultat = validerSortie(saisie({ notes: 'Ligne un\nLigne\u0007 deux' }), aujourdhui);
    expect(resultat.ok && resultat.valeur.notes).toBe('Ligne un\nLigne deux');
  });
});

describe('lecture des nombres', () => {
  it('accepte la virgule et le point', () => {
    expect(lireNombre('10,2')).toBe(10.2);
    expect(lireNombre('10.25')).toBe(10.25);
    expect(lireNombre('1,2,3')).toBe(null);
  });
});

describe('indicateurs', () => {
  it("calcule l'allure et la vitesse", () => {
    const resultat = indicateurs(10000, 3000);
    expect(resultat.allure).toBe('5:00 /km');
    expect(resultat.vitesseKmh).toBeCloseTo(12, 5);
  });

  it('donne un tiret quand la distance ou la durée est nulle', () => {
    expect(indicateurs(0, 100)).toEqual({ allureSKm: null, allure: '—', vitesseKmh: null });
  });
});

describe('usage des données d’origine Strava', () => {
  it('interdit le partage et le recours à l’intelligence artificielle', () => {
    expect(peutPartager('strava')).toBe(false);
    expect(usageIaAutorise('strava')).toBe(false);
  });

  it('autorise le partage des sorties saisies ou importées par la personne', () => {
    expect(peutPartager('saisie')).toBe(true);
    expect(peutPartager('fichier')).toBe(true);
  });
});

describe('activité, terrain et heure de départ', () => {
  it('lit une activité et un terrain connus ; sans réponse, une course sans terrain', () => {
    expect(validerSortie(saisie(), aujourdhui)).toMatchObject({ valeur: { sport: 'course', terrain: null } });
    expect(validerSortie(saisie({ sport: 'marche', terrain: 'sentier' }), aujourdhui)).toMatchObject({
      valeur: { sport: 'marche', terrain: 'sentier' },
    });
    expect(validerSortie(saisie({ sport: 'velo', terrain: 'lune' }), aujourdhui)).toMatchObject({
      ok: false,
      erreurs: [{ champ: 'sport' }, { champ: 'terrain' }],
    });
  });

  it('garde l’heure de départ qui tombe le jour écrit, à l’heure du lieu', () => {
    // 23 h 30 à Montréal : déjà le lendemain en UTC.
    const soir = '2026-12-11T04:30:00Z';
    expect(departGardable(soir, 'America/Montreal', '2026-12-10')).toEqual({
      debutLe: '2026-12-11T04:30:00.000Z',
      fuseau: 'America/Montreal',
    });
    expect(departGardable('2026-12-10T23:30:00-05:00', 'America/Montreal', '2026-12-10').debutLe).toBe(
      '2026-12-11T04:30:00.000Z',
    );
    // La personne a corrigé la date : l'heure du fichier ne la contredit pas.
    expect(departGardable(soir, 'America/Montreal', '2026-12-11')).toEqual({ debutLe: null, fuseau: null });
  });

  it('sans fuseau connu, accepte un jour d’écart ; écarte une heure illisible', () => {
    const midi = '2026-12-10T12:00:00Z';
    for (const jour of ['2026-12-09', '2026-12-10', '2026-12-11']) {
      expect(departGardable(midi, '', jour)).toEqual({ debutLe: '2026-12-10T12:00:00.000Z', fuseau: null });
    }
    expect(departGardable(midi, 'Lune/Mer', '2026-12-10').fuseau).toBeNull();
    for (const brut of ['', 'hier', '2026-12-10', '2026-12-10T12:00:00', '2026-13-40T12:00:00Z']) {
      expect(departGardable(brut, '', '2026-12-10')).toEqual({ debutLe: null, fuseau: null });
    }
    expect(departGardable(midi, '', '2026-12-08')).toEqual({ debutLe: null, fuseau: null });
  });
});
