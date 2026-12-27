import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metresCourus } from '@/lib/domain/comptage';
import { usageIaAutorise } from '@/lib/domain/sorties';
import { assemblerIntelligence } from '@/lib/intelligence/assemblage';
import { creerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie, journalDe } from '@/lib/serveur/journal';
import { creerMagasin } from '@/lib/serveur/stockage';
import { QUEBEC } from '../partages/stockages';

vi.mock('server-only', () => ({}));

const SORTIE = {
  type: 'facile' as const,
  sport: 'course' as const,
  terrain: null,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 4,
};

describe('non-régression Strava hors IA, journal personnel conservé', () => {
  let dossier = '';
  let stockage: Stockage;
  const maintenant = new Date('2026-12-26T15:00:00.000Z');
  const options = () => ({ stockage, maintenant });

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-audit-strava-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('laisse saisie, fichier, direct et connecteur dans le journal et dans l’IA, et n’écarte que Strava du calcul', async () => {
    expect(usageIaAutorise('saisie')).toBe(true);
    expect(usageIaAutorise('fichier')).toBe(true);
    expect(usageIaAutorise('direct')).toBe(true);
    expect(usageIaAutorise('connecteur')).toBe(true);
    expect(usageIaAutorise('strava')).toBe(false);

    const cree = await creerCompte(
      {
        pseudo: 'audit-strava',
        courriel: 'audit-strava@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );

    const origines = [
      ['saisie', '2026-12-20', 5_000, 'Saisie manuelle'],
      ['fichier', '2026-12-21', 6_000, 'Import fichier'],
      ['direct', '2026-12-22', 7_000, 'Sortie directe'],
      ['connecteur', '2026-12-23', 8_000, 'Connecteur autorisé'],
      ['strava', '2026-12-24', 21_000, 'Sortie Strava personnelle'],
    ] as const;

    for (const [origine, date, distanceM, titre] of origines) {
      await creerSortie(
        cree.usagerId,
        { ...SORTIE, date, distanceM, dureeS: Math.round(distanceM / 3), titre },
        origine,
        options(),
      );
    }

    const journal = await journalDe(cree.usagerId, options());
    expect(journal).toHaveLength(5);
    expect(journal.map((sortie) => sortie.origine).sort()).toEqual(
      ['connecteur', 'direct', 'fichier', 'saisie', 'strava'].sort(),
    );
    expect(journal.some((sortie) => sortie.titre === 'Sortie Strava personnelle')).toBe(true);
    expect(metresCourus(journal)).toBe(47_000);

    const instantane = await lireIntelligenceDe(cree.usagerId, options());
    expect(instantane.stravaExclues).toBe(1);
    expect(instantane.hub.seances).toBe(4);
    expect(instantane.metres7).toBe(26_000);
    expect(instantane.athlete.seancesJournal).toBe(4);
    expect(instantane.athlete.metresConnus).toBe(26_000);

    const contrat = assemblerIntelligence({
      aujourdhui: '2026-12-26',
      effort: null,
      distanceCibleM: null,
      chargeRecente: null,
      chargePrecedente: null,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 7,
      discipline: null,
      objectif: null,
      versionProfil: null,
      sorties: journal.map((sortie) => ({
        date: sortie.date,
        distanceM: sortie.distanceM,
        dureeS: sortie.dureeS,
        rpe: sortie.rpe,
        sport: sortie.sport,
        origine: sortie.origine,
        doublonDe: sortie.doublonDe,
      })),
      tests: [],
      bilans: [],
      joursSansSeance: 2,
      seancesManquees: 0,
    });
    expect(contrat.intelligence.stravaExclues).toBe(1);
    expect(contrat.dataHub.lecture.seances).toBe(4);
    expect(contrat.digitalAthlete.lecture.metresConnus).toBe(26_000);
  });
});
