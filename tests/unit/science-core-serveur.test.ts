import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { lireIntelligenceDe, lireIntelligenceEtContratDe } from '@/lib/serveur/intelligence';
import { creerSortie, versJournal } from '@/lib/serveur/journal';
import { lireMoteursDe } from '@/lib/serveur/performance-lab';
import { lireContratDomaineDe, lireContratIntelligenceDe, lireContratLabDe } from '@/lib/serveur/science';
import { creerMagasin } from '@/lib/serveur/stockage';
import { adapterDepuisIntelligence, adapterDepuisLab, adapterPerformanceLab } from '@/lib/science';
import { QUEBEC } from '../partages/stockages';

vi.mock('server-only', () => ({}));

describe('contrat CORE côté serveur, stockage JSON', () => {
  let dossier = '';
  let stockage: Stockage;
  const maintenant = new Date('2026-12-26T15:00:00.000Z');
  const options = () => ({ stockage, maintenant });

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-science-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('lit le même athlète persisté et aligne charge et volume via le contrat', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'athlete-core',
        courriel: 'athlete-core@example.test',
        motDePasse: 'une phrase de passe de test',
        ...QUEBEC,
      },
      options(),
    );
    const base = {
      type: 'facile' as const,
      sport: 'course' as const,
      terrain: null,
      deniveleM: null,
      notes: '',
      ressenti: '',
    };
    await creerSortie(
      cree.usagerId,
      { ...base, date: '2026-12-24', titre: 'Rapide', distanceM: 10_000, dureeS: 2400, rpe: 7 },
      'saisie',
      options(),
    );
    await creerSortie(
      cree.usagerId,
      { ...base, date: '2026-12-22', titre: 'Lente', distanceM: 10_000, dureeS: 3600, rpe: 4 },
      'saisie',
      options(),
    );
    await creerSortie(
      cree.usagerId,
      { ...base, date: '2026-12-20', titre: 'Sans RPE', distanceM: 8000, dureeS: 2400, rpe: null },
      'saisie',
      options(),
    );
    await creerSortie(
      cree.usagerId,
      { ...base, date: '2026-12-18', titre: 'Marche', distanceM: 4000, dureeS: 3600, rpe: 3, sport: 'marche' },
      'saisie',
      options(),
    );
    await creerSortie(
      cree.usagerId,
      { ...base, date: '2026-12-25', titre: 'Strava', distanceM: 21_000, dureeS: 7000, rpe: 5 },
      'strava',
      options(),
    );

    const intel = await lireIntelligenceDe(cree.usagerId, options());
    const lab = await lireMoteursDe(cree.usagerId, options());
    const seances = await stockage.lire(async (d) =>
      versJournal(await d.sorties.deAuteur(cree.usagerId)).map((s) => ({
        date: s.date,
        distanceM: s.distanceM,
        dureeS: s.dureeS,
        rpe: s.rpe,
        doublonDe: s.doublonDe,
        sport: s.sport,
        origine: s.origine,
      })),
    );

    expect(intel.metres7).toBe(28_000);
    expect(intel.charge7).toBe(520);
    expect(lab.athlete.seancesJournal).toBe(3);
    expect(lab.athlete.metresConnus).toBe(28_000);

    const viaIntel = adapterDepuisIntelligence(seances, '2026-12-26');
    const viaLab = adapterDepuisLab(seances, '2026-12-26');
    const enveloppe = adapterPerformanceLab(lab, seances, '2026-12-26');
    expect(viaIntel.charge7.valeur).toBe(viaLab.charge7.valeur);
    expect(viaIntel.charge7.etat).toBe('partielle');
    expect(viaIntel.volume7.valeur).toBe(28_000);
    expect(enveloppe.moteurs.athlete.metresConnus).toBe(28_000);
    expect(enveloppe.charge7.valeur).toBe(520);

    const contratIntel = await lireContratIntelligenceDe(cree.usagerId, options());
    const contratLab = await lireContratLabDe(cree.usagerId, options());
    const contratDomaine = await lireContratDomaineDe(cree.usagerId, options());
    expect(contratIntel.instantane.charge7).toBe(520);
    expect(contratIntel.canonique.charge7).toMatchObject({ valeur: 520, etat: 'partielle' });
    expect(contratLab.lab.moteurs.athlete.metresConnus).toBe(28_000);
    expect(contratLab.lab.charge7.valeur).toBe(contratIntel.canonique.charge7.valeur);
    expect(contratDomaine.semaine?.charge).toBe(1103);
    expect(contratDomaine.semaine?.chargeEtat).toBe('partielle');
    expect(contratDomaine.canonique.charge7.valeur).toBe(520);
    expect(contratDomaine.canonique.volume7.valeur).toBe(28_000);

    const natif = await lireIntelligenceEtContratDe(cree.usagerId, options());
    expect(natif.instantane.charge7).toBe(intel.charge7);
    expect(natif.instantane.score.valeur).toBe(intel.score.valeur);
    expect(natif.contrat.charge7).toMatchObject({ valeur: 520, etat: 'partielle' });
    expect(natif.contrat.score.valeur).toBeNull();
  });
});
