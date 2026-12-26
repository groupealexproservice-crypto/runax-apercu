import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import {
  effacerMemoireCoach,
  lireIntelligenceDe,
  memoireCoachDe,
  poserQuestionCoach,
} from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { creerMagasin } from '@/lib/serveur/stockage';
import { QUEBEC } from '../partages/stockages';

vi.mock('server-only', () => ({}));

describe('intelligence côté serveur', () => {
  let dossier = '';
  let stockage: Stockage;
  const maintenant = new Date('2026-12-26T15:00:00.000Z');
  const options = () => ({ stockage, maintenant });

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-intelligence-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('enregistre la question, exclut Strava et permet d’effacer la mémoire', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-intel',
        courriel: 'intel@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-24',
        titre: 'Sortie fictive',
        distanceM: 10_000,
        dureeS: 3000,
        type: 'facile',
        sport: 'course',
        terrain: null,
        rpe: 4,
        deniveleM: null,
        notes: '',
        ressenti: '',
      },
      'saisie',
      options(),
    );
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-25',
        titre: 'Sortie Strava fictive',
        distanceM: 21_000,
        dureeS: 7000,
        type: 'longue',
        sport: 'course',
        terrain: null,
        rpe: 5,
        deniveleM: null,
        notes: '',
        ressenti: '',
      },
      'strava',
      options(),
    );

    const instantane = await lireIntelligenceDe(cree.usagerId, options());
    expect(instantane.stravaExclues).toBe(1);
    expect(instantane.metres7).toBe(10_000);
    expect(instantane.prediction.distanceCibleM).toBeNull();
    expect(instantane.prediction.estimeS).toBeNull();
    expect(instantane.adaptation.code).toBe('indisponible');

    const reponse = await poserQuestionCoach(cree.usagerId, 'Quel est mon volume cette semaine ?', 'fr', options());
    expect(reponse.texte).toMatch(/10,0 km/);
    expect(reponse.texte).not.toMatch(/21/);
    expect(await memoireCoachDe(cree.usagerId, options())).toHaveLength(1);
    expect(await effacerMemoireCoach(cree.usagerId, options())).toBe(1);
    expect(await memoireCoachDe(cree.usagerId, options())).toHaveLength(0);
  });
});
