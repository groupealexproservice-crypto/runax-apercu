import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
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

  it('refuse la récupération sans accord actuel, après retrait et dans la mémoire dérivée', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-intel-consent',
        courriel: 'intel-consent@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    const autre = await creerCompte(
      {
        pseudo: 'test-intel-autre',
        courriel: 'intel-autre@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    const id = cree.usagerId;
    const bilan = { fatigue: 4, sommeilMin: 420, qualiteSommeil: 3, note: null };
    const sansAccord = async (o = options()) => {
      const instantane = await lireIntelligenceDe(id, o);
      expect(instantane.recuperation.valeur).toBeNull();
      expect(instantane.signaux.map((signal) => signal.code)).not.toContain('fatigue-declaree');
      expect(instantane.adaptation.code).not.toBe('recuperer');
    };
    // Un bilan rémanant sans droit actif ne doit pas être exploité, même s’il existe en base.
    await stockage.transaction(async (d) => {
      await d.bilansRecuperation.enregistrer({
        athleteId: id,
        dateBilan: '2026-12-26',
        // Saisi une heure plus tôt : l’accord ne se renouvelle qu’après l’heure des anciennes données.
        saisiLe: new Date(maintenant.getTime() - 3_600_000).toISOString(),
        ...bilan,
      });
    });
    await sansAccord();
    await stockage.transaction(async (d) => {
      await d.consentements.inserer({
        id: '00000000-0000-4000-8000-000000000001',
        usagerId: id,
        type: 'recuperation',
        version: '2020-01-01',
        langue: 'fr',
        accordeLe: maintenant.toISOString(),
        retireLe: null,
      });
      await d.bilansRecuperation.enregistrer({
        athleteId: id,
        dateBilan: '2026-12-26',
        saisiLe: new Date(maintenant.getTime() - 3_600_000).toISOString(),
        ...bilan,
      });
    });
    expect(await stockage.lire((d) => d.bilansRecuperation.deAthlete(id))).toHaveLength(1);
    await sansAccord();
    await accorderConsentement(id, 'recuperation', 'fr', options());
    await enregistrerBilanDuJour(id, bilan, options());
    const autorise = await lireIntelligenceDe(id, options());
    expect(autorise.recuperation.valeur).not.toBeNull();
    expect(autorise.signaux.map((signal) => signal.code)).toContain('fatigue-declaree');
    expect(autorise.adaptation.code).toBe('recuperer');
    await accorderConsentement(autre.usagerId, 'recuperation', 'fr', options());
    await enregistrerBilanDuJour(autre.usagerId, { ...bilan, fatigue: 2 }, options());
    const isole = await lireIntelligenceDe(autre.usagerId, options());
    expect(isole.signaux.map((signal) => signal.code)).not.toContain('fatigue-declaree');
    expect(isole.adaptation.code).not.toBe('recuperer');

    const reponse = await poserQuestionCoach(id, 'Comment est ma récupération ?', 'fr', options());
    expect(reponse.texte).toMatch(/Indice de récupération estimé/);
    await poserQuestionCoach(id, 'Quel est mon risque ?', 'fr', options());
    await poserQuestionCoach(id, 'Quel est mon plan ?', 'fr', options());
    await poserQuestionCoach(id, 'Quel est mon volume ?', 'fr', options());
    expect(await memoireCoachDe(id, options())).toHaveLength(4);
    expect(await memoireCoachDe(autre.usagerId, options())).toEqual([]);

    const apres = { stockage, maintenant: new Date('2026-12-26T16:00:00.000Z') };
    expect(await retirerConsentement(id, 'recuperation', apres)).toBe(true);
    await sansAccord(apres);
    expect((await memoireCoachDe(id, apres)).map((echange) => echange.intention)).toEqual(['volume']);
    // Le retrait d’un utilisateur ne modifie pas les droits de l’autre.
    expect((await lireIntelligenceDe(autre.usagerId, apres)).recuperation.valeur).not.toBeNull();

    const nouveau = { stockage, maintenant: new Date('2026-12-26T17:00:00.000Z') };
    await accorderConsentement(id, 'recuperation', 'fr', nouveau);
    expect((await memoireCoachDe(id, nouveau)).map((echange) => echange.intention)).toEqual(['volume']);
    expect(await stockage.lire((d) => d.coachEchanges.liste({ usagerId: id }))).toHaveLength(4);
  });

  it('ne laisse pas une sortie Strava effacer une séance prévue manquée', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-intel-plan-strava',
        courriel: 'intel-plan-strava@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    const id = cree.usagerId;
    for (const date of ['2026-12-20', '2026-12-22']) {
      await enregistrerPrevuLab(id, { date, dureeS: 2400, distanceM: 8_000 }, options());
    }
    const avant = await lireIntelligenceDe(id, options());
    expect(avant.adaptation.code).toBe('alleger');
    for (const date of ['2026-12-20', '2026-12-22']) {
      await creerSortie(
        id,
        {
          date,
          titre: 'Sortie Strava fictive',
          distanceM: 8_000,
          dureeS: 2400,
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
    }
    const apres = await lireIntelligenceDe(id, options());
    expect(apres.stravaExclues).toBe(2);
    expect(apres.adaptation).toEqual(avant.adaptation);
    expect(apres.metres7).toBe(avant.metres7);
  });
});
