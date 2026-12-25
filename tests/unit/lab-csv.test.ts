import { describe, expect, it } from 'vitest';
import type { Bloc } from '@/lib/domain/blocs';
import { csvDesMesures, csvDuRapport } from '@/lib/domain/lab-csv';
import type { Mesure } from '@/lib/domain/mesures';
import type { ContenuRapport } from '@/lib/domain/rapports';

/** Fichiers du Performance Lab pour un tableur : chaque valeur garde sa nature, sa date et son état. */
const mesure = (autres: Partial<Mesure>): Mesure => ({
  id: 'm1',
  indicateur: 'vo2max',
  nature: 'mesuree',
  source: 'laboratoire',
  valeur: 52.4,
  mesureLe: '2026-06-02',
  methode: 'Tapis',
  realisePar: 'Labo d’essai',
  note: '',
  remplaceId: null,
  retireeLe: null,
  motifRetrait: null,
  creeLe: '2026-06-03T02:30:00.000Z',
  ...autres,
});

const lignes = (csv: string) => csv.replace('\uFEFF', '').trimEnd().split('\r\n');

describe('historique des mesures', () => {
  it('donne une ligne par valeur, y compris celles qui ne comptent plus, dans l’ordre des pages puis des dates', () => {
    const csv = csvDesMesures(
      [
        mesure({
          id: 'm3',
          indicateur: 'allure-seuil-2',
          valeur: 275,
          source: 'saisie',
          nature: 'declaree',
          realisePar: '',
        }),
        mesure({}),
        mesure({
          id: 'm2',
          valeur: 49,
          mesureLe: '2025-12-01',
          retireeLe: '2026-06-04T12:00:00.000Z',
          motifRetrait: 'corrigee',
        }),
        mesure({
          id: 'm4',
          indicateur: 'fc-max',
          valeur: 190,
          retireeLe: '2026-06-04T12:00:00.000Z',
          motifRetrait: 'erreur',
        }),
      ],
      'fr',
    );
    expect(lignes(csv)).toEqual([
      'Mesure;Valeur;Unité;Nature;Source;Date;Méthode;Mesurée par;Note;État;Enregistrée le',
      'Fréquence cardiaque maximale;190;bpm;Mesurée;Un laboratoire;2026-06-02;Tapis;Labo d’essai;;Retirée;2026-06-02',
      'Allure au second seuil;4:35;/km;Déclarée;Je la connais, sans preuve;2026-06-02;Tapis;;;En vigueur;2026-06-02',
      'VO₂ max;49;ml/kg/min;Mesurée;Un laboratoire;2025-12-01;Tapis;Labo d’essai;;Corrigée depuis;2026-06-02',
      'VO₂ max;52,4;ml/kg/min;Mesurée;Un laboratoire;2026-06-02;Tapis;Labo d’essai;;En vigueur;2026-06-02',
    ]);
  });
});

describe('chiffres d’un rapport', () => {
  const bloc = (autres: Partial<Bloc>): Bloc => ({
    debut: '2026-11-02',
    fin: '2026-11-15',
    courses: 5,
    distanceM: 48_200,
    dureeCourseS: 15_600,
    plusLongueM: 16_000,
    seances: 6,
    dureeS: 18_000,
    charge: 1_250,
    sansEffort: 0,
    joursSansSeance: 8,
    minutes: { facile: 200, soutenu: 60, dur: 40, inconnu: 0 },
    ...autres,
  });
  const contenu: ContenuRapport = {
    v: 1,
    titre: '=Titre',
    note: 'Rien',
    blocs: { avant: bloc({ debut: '2026-10-19', fin: '2026-11-01', charge: null }), apres: bloc({}), reserves: [] },
    semaines: [{ debut: '2026-11-02', distanceM: 24_000, courses: 3, charge: 600 }],
    temps: [{ distance: '10km', dureeS: 2_640, date: '2026-11-08', nature: 'declaree' }],
    estimation: {
      performance: { distanceM: 10_000, dureeS: 2_640, date: '2026-11-08' },
      temps: [{ distance: 'semi', temps: { basse: 5_610, centrale: 5_820, haute: 6_060, methode: 'riegel' } }],
    },
    mesures: [{ indicateur: 'vo2max', nature: 'estimee', source: 'montre', valeur: 51, mesureLe: '2026-11-01' }],
    donnees: { sorties: 5, sansEffort: 0, sansTerrain: 1, aVerifier: 0 },
  };

  it('range chaque chiffre avec ses dates, son unité et sa nature ; une charge inconnue reste vide', () => {
    const lues = lignes(csvDuRapport(contenu, 'fr'));
    expect(lues[0]).toBe('Rubrique;Ligne;Du;Au;Valeur;Valeur haute;Unité;Nature');
    expect(lues).toContain('Période d’avant;Charge;2026-10-19;2026-11-01;;;;');
    expect(lues).toContain('Période du rapport;Distance courue;2026-11-02;2026-11-15;48,2;;km;');
    expect(lues).toContain('Période du rapport;Temps de course;2026-11-02;2026-11-15;4:20:00;;h:min:s;');
    expect(lues).toContain('Période du rapport;Facile (1 à 4);2026-11-02;2026-11-15;200;;min;');
    expect(lues).toContain('Semaine;Distance;2026-11-02;2026-11-08;24;;km;');
    expect(lues).toContain('Meilleur temps;10 km;2026-11-08;2026-11-08;44:00;;h:min:s;Déclarée');
    expect(lues).toContain('Temps estimé;Semi-marathon;;;1:33:30;1:41:00;h:min:s;Estimée');
    expect(lues).toContain('Mesure;VO₂ max;2026-11-01;2026-11-01;51;;ml/kg/min;Estimée');
  });

  it('se lit en anglais avec les séparateurs du tableur anglais', () => {
    const lues = lignes(csvDuRapport(contenu, 'en'));
    expect(lues[0]).toBe('Section,Line,From,To,Value,High value,Unit,Kind');
    expect(lues).toContain('Estimated time,Half marathon,,,1:33:30,1:41:00,h:min:s,Estimated');
  });
});
