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
import { enregistrerPrevuLab, enregistrerTestLab } from '@/lib/serveur/performance-lab';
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

    const reponse = await poserQuestionCoach(cree.usagerId, 'Quel est mon volume cette semaine ?', 'fr', options());
    expect(reponse.texte).toMatch(/10,0 km/);
    expect(reponse.texte).not.toMatch(/21/);
    expect(await memoireCoachDe(cree.usagerId, options())).toHaveLength(1);
    expect(await effacerMemoireCoach(cree.usagerId, options())).toBe(1);
    expect(await memoireCoachDe(cree.usagerId, options())).toHaveLength(0);
  });

  it('lit une séance prévue manquée et un test validé depuis le stockage', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-intel-lab',
        courriel: 'intel-lab@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    await enregistrerPrevuLab(cree.usagerId, { date: '2026-12-20', dureeS: 2400, distanceM: 8_000 }, options());
    await enregistrerPrevuLab(cree.usagerId, { date: '2026-12-22', dureeS: 1800, distanceM: 6_000 }, options());
    await enregistrerTestLab(
      cree.usagerId,
      {
        protocole: '10 km',
        contexte: 'piste',
        date: '2026-12-21',
        distanceM: 10_000,
        dureeS: 2400,
        valideHumain: true,
      },
      options(),
    );
    const instantane = await lireIntelligenceDe(cree.usagerId, options());
    expect(instantane.adaptation.code).toBe('alleger');
    expect(instantane.adaptation.appliquee).toBe(false);
    expect(instantane.sourcePrediction).toBe('test-valide');
    expect(instantane.athlete.dernierTestValide?.protocole).toBe('10 km');
  });

  it('ne compte pas une sortie Strava comme séance prévue réalisée', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-intel-strava',
        courriel: 'intel-strava@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    await enregistrerPrevuLab(cree.usagerId, { date: '2026-12-20', dureeS: 2400, distanceM: 8_000 }, options());
    await enregistrerPrevuLab(cree.usagerId, { date: '2026-12-22', dureeS: 1800, distanceM: 6_000 }, options());
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-20',
        titre: 'Sortie Strava fictive',
        distanceM: 8_000,
        dureeS: 2400,
        type: 'facile',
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
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-22',
        titre: 'Autre sortie Strava fictive',
        distanceM: 6_000,
        dureeS: 1800,
        type: 'facile',
        sport: 'course',
        terrain: null,
        rpe: 4,
        deniveleM: null,
        notes: '',
        ressenti: '',
      },
      'strava',
      options(),
    );
    const instantane = await lireIntelligenceDe(cree.usagerId, options());
    expect(instantane.stravaExclues).toBe(2);
    expect(instantane.adaptation.code).toBe('alleger');
    expect(instantane.adaptation.appliquee).toBe(false);
  });

  it('ne compte pas une marche autorisée comme séance de course prévue', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-intel-marche',
        courriel: 'intel-marche@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    await enregistrerPrevuLab(cree.usagerId, { date: '2026-12-20', dureeS: 2400, distanceM: 8_000 }, options());
    await enregistrerPrevuLab(cree.usagerId, { date: '2026-12-22', dureeS: 1800, distanceM: 6_000 }, options());
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-20',
        titre: 'Marche fictive',
        distanceM: 8_000,
        dureeS: 2400,
        type: 'facile',
        sport: 'marche',
        terrain: null,
        rpe: 3,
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
        date: '2026-12-22',
        titre: 'Autre sport fictif',
        distanceM: 6_000,
        dureeS: 1800,
        type: 'facile',
        sport: 'autre',
        terrain: null,
        rpe: 4,
        deniveleM: null,
        notes: '',
        ressenti: '',
      },
      'saisie',
      options(),
    );
    const instantane = await lireIntelligenceDe(cree.usagerId, options());
    expect(instantane.adaptation.code).toBe('alleger');
    expect(instantane.adaptation.appliquee).toBe(false);
  });

  it('ne compte pas un doublon autorisé d’une course Strava comme séance prévue', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-intel-doublon',
        courriel: 'intel-doublon@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    await enregistrerPrevuLab(cree.usagerId, { date: '2026-12-20', dureeS: 2400, distanceM: 8_000 }, options());
    await enregistrerPrevuLab(cree.usagerId, { date: '2026-12-22', dureeS: 1800, distanceM: 6_000 }, options());
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-20',
        titre: 'Course Strava fictive',
        distanceM: 8_000,
        dureeS: 2400,
        type: 'facile',
        sport: 'course',
        terrain: null,
        rpe: 5,
        deniveleM: null,
        notes: '',
        ressenti: '',
      },
      'strava',
      { ...options(), maintenant: new Date('2026-12-20T10:00:00.000Z') },
    );
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-20',
        titre: 'Doublon fichier fictif',
        distanceM: 8_000,
        dureeS: 2400,
        type: 'facile',
        sport: 'course',
        terrain: null,
        rpe: 5,
        deniveleM: null,
        notes: '',
        ressenti: '',
      },
      'fichier',
      { ...options(), maintenant: new Date('2026-12-20T12:00:00.000Z') },
    );
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-22',
        titre: 'Autre course Strava fictive',
        distanceM: 6_000,
        dureeS: 1800,
        type: 'facile',
        sport: 'course',
        terrain: null,
        rpe: 4,
        deniveleM: null,
        notes: '',
        ressenti: '',
      },
      'strava',
      { ...options(), maintenant: new Date('2026-12-22T10:00:00.000Z') },
    );
    await creerSortie(
      cree.usagerId,
      {
        date: '2026-12-22',
        titre: 'Autre doublon fichier fictif',
        distanceM: 6_000,
        dureeS: 1800,
        type: 'facile',
        sport: 'course',
        terrain: null,
        rpe: 4,
        deniveleM: null,
        notes: '',
        ressenti: '',
      },
      'fichier',
      { ...options(), maintenant: new Date('2026-12-22T12:00:00.000Z') },
    );
    const instantane = await lireIntelligenceDe(cree.usagerId, options());
    expect(instantane.stravaExclues).toBe(2);
    expect(instantane.hub.doublons).toBe(2);
    expect(instantane.adaptation.code).toBe('alleger');
    expect(instantane.adaptation.appliquee).toBe(false);
  });
});
