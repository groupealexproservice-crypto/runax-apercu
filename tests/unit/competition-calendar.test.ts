import { describe, expect, it } from 'vitest';
import { construireCalendrier, libellesCalendrier } from '@/lib/competition-calendar/calendrier';

const e = {
  id: 'fixture-a',
  titre: 'Course fictive A',
  dateLocale: '2028-02-29',
  fuseau: 'America/Toronto',
  statut: 'confirme',
  distance: { valeur: 21.0975, unite: 'km' },
  objectifDeclareS: 5400,
  source: 'fixture',
  observationDateUtc: '2028-02-01',
};
const calculer = (entrees: unknown[]) => construireCalendrier(entrees, '2028-02-08', 7);
describe('calendrier compétition déclaratif', () => {
  it('conserve le jour civil et le fuseau, normalise la distance exacte et la fraîcheur inclusive', () => {
    const r = calculer([e]);
    expect(r.evenements).toEqual([
      {
        id: 'fixture-a',
        titre: 'Course fictive A',
        dateLocale: '2028-02-29',
        fuseau: 'America/Toronto',
        statut: 'confirme',
        distanceM: 21097.5,
        objectifDeclareS: 5400,
        source: 'fixture',
        observationDateUtc: '2028-02-01',
        fraicheur: 'recente',
        ageJours: 7,
      },
    ]);
    expect(calculer([{ ...e, observationDateUtc: '2028-01-31' }]).evenements[0]).toMatchObject({
      fraicheur: 'ancienne',
      ageJours: 8,
    });
    expect(calculer([{ ...e, dateLocale: '2028-03-12' }]).evenements[0]?.dateLocale).toBe('2028-03-12');
  });
  it('préserve explicitement les absences et les états non confirmés, sans fabriquer un chrono', () => {
    const r = calculer([
      {
        ...e,
        statut: 'reporte',
        dateLocale: null,
        distance: null,
        objectifDeclareS: null,
        observationDateUtc: null,
        source: 'declaration',
      },
    ]);
    expect(r.evenements[0]).toMatchObject({
      statut: 'reporte',
      dateLocale: null,
      distanceM: null,
      objectifDeclareS: null,
      ageJours: null,
      fraicheur: 'inconnue',
    });
    expect(libellesCalendrier(r.evenements[0]!, 'fr')).toEqual({
      statut: 'Reporté',
      source: 'Déclaré, non vérifié',
      fraicheur: 'Fraîcheur inconnue',
      date: 'Date inconnue',
      distance: 'Distance inconnue',
      objectif: 'Aucun objectif déclaré',
    });
    expect(libellesCalendrier(r.evenements[0]!, 'en')).toEqual({
      statut: 'Postponed',
      source: 'Declared, not verified',
      fraicheur: 'Freshness unknown',
      date: 'Date unknown',
      distance: 'Distance unknown',
      objectif: 'No declared goal',
    });
    expect(calculer([])).toEqual({
      statut: 'valide',
      evenements: [],
      invalides: [],
      doublons: 0,
      conflitsIdentite: [],
      collisionsDate: [],
    });
  });
  it.each([
    { dateLocale: '2027-02-29' },
    { dateLocale: '2028-02-30' },
    { dateLocale: null },
    { dateLocale: '2028-2-9' },
    { fuseau: 'PST' },
    { fuseau: '+05:00' },
    { fuseau: 'Mars/Olympus' },
    { statut: 'live' },
    { distance: { valeur: Infinity, unite: 'm' } },
    { distance: { valeur: NaN, unite: 'm' } },
    { distance: { valeur: 0, unite: 'm' } },
    { distance: { valeur: -5, unite: 'km' } },
    { distance: { valeur: 2, unite: 'mi' } },
    { distance: { valeur: 0.1, unite: 'm' } },
    { distance: null },
    { objectifDeclareS: NaN },
    { objectifDeclareS: -1 },
    { objectifDeclareS: 1.5 },
    { objectifDeclareS: Infinity },
    { source: 'external' },
    { observationDateUtc: '2028-02-09' },
    { observationDateUtc: '2028-02-30' },
    { observationDateUtc: undefined },
    { id: ' espace' },
    { titre: '' },
  ])('refuse l’entrée hors contrat %j', (changement) => {
    expect(calculer([{ ...e, ...changement }])).toMatchObject({ evenements: [], invalides: [0] });
  });
  it('refuse les propriétés étrangères, accesseurs et trous sans déclencher de lecture', () => {
    let lectures = 0;
    const avecAccesseur = {
      ...e,
      get titre() {
        lectures++;
        return 'inattendu';
      },
    };
    expect(calculer([{ ...e, participant: 'fixture' }, avecAccesseur, ,])).toMatchObject({
      evenements: [],
      invalides: [0, 1, 2],
    });
    expect(lectures).toBe(0);
  });
  it('déduplique la même identité normalisée sans masquer un conflit de statut', () => {
    const autreUnite = { ...e, distance: { valeur: 21097.5, unite: 'm' } };
    expect(calculer([e, autreUnite])).toMatchObject({
      evenements: [expect.objectContaining({ id: e.id })],
      doublons: 1,
      conflitsIdentite: [],
    });
    for (const corpus of [
      [e, { ...e, statut: 'annule' }],
      [{ ...e, statut: 'annule' }, e],
    ]) {
      expect(calculer(corpus)).toMatchObject({ evenements: [], conflitsIdentite: [e.id] });
    }
  });
  it('signale uniquement les chevauchements potentiels le même jour local dans le même fuseau, sans fusionner des identités', () => {
    const corpus = [
      e,
      { ...e, id: 'fixture-b' },
      { ...e, id: 'fixture-c', statut: 'annule' },
      { ...e, id: 'fixture-d', fuseau: 'Europe/Paris' },
      { ...e, id: 'fixture-e', statut: 'inconnu' },
      { ...e, id: 'fixture-f', statut: 'reporte', dateLocale: null },
    ];
    const r = calculer(corpus);
    expect(r.evenements.map((x) => x.id)).toEqual([
      'fixture-a',
      'fixture-b',
      'fixture-c',
      'fixture-d',
      'fixture-e',
      'fixture-f',
    ]);
    expect(r.collisionsDate).toEqual([
      { dateLocale: '2028-02-29', fuseau: 'America/Toronto', ids: ['fixture-a', 'fixture-b'] },
    ]);
    expect(calculer(corpus.reverse())).toEqual(r);
  });
  it('refuse un contexte ambigu, des seuils hors domaine et une taille non bornée', () => {
    for (const [date, seuil] of [
      ['2028-02-30', 7],
      ['2028-02-08', -1],
      ['2028-02-08', 366],
      ['2028-02-08', NaN],
    ] as const) {
      expect(construireCalendrier([e], date, seuil)).toMatchObject({ statut: 'contexte-invalide', evenements: [] });
    }
    expect(calculer(Array(1001).fill(e))).toMatchObject({ statut: 'contexte-invalide', evenements: [] });
  });
  it('date et distance ne varient pas selon la langue ; la déclaration n’est jamais annoncée comme vérifiée', () => {
    const x = calculer([e]).evenements[0]!;
    expect(libellesCalendrier(x, 'fr')).toMatchObject({
      date: '2028-02-29',
      statut: 'Confirmation déclarée',
      objectif: '5400 s',
    });
    expect(libellesCalendrier(x, 'en')).toMatchObject({
      date: '2028-02-29',
      statut: 'Declared confirmed',
      objectif: '5400 s',
    });
    expect(libellesCalendrier(x, 'fr').distance).toMatch(/21\s?097,5 m/);
    expect(libellesCalendrier(x, 'en').distance).toBe('21,097.5 m');
  });
});
