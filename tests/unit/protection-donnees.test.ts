import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { lireFichierDonnees } from '@/lib/serveur/migration/transfert';
import { completerDonnees, type Donnees } from '@/lib/serveur/modele';
import { suiteProtectionDonnees } from '../partages/protection-donnees';
import { stockageJsonDeTest } from '../partages/stockages';

suiteProtectionDonnees(stockageJsonDeTest);

describe('fichier écrit avant la migration 0019', () => {
  const ancien = () => ({
    version: 1,
    usagers: [],
    sessions: [],
    sorties: [],
    blocages: [],
    signalements: [],
    clubs: [{ id: 'club-1' }],
    signalementsSocial: [
      {
        id: 'g1',
        signaleParId: 'membre',
        cibleType: 'club',
        cibleId: 'club-1',
        motif: 'spam',
        precision: '',
        creeLe: '2026-12-20T10:00:00.000Z',
        statut: 'ouvert',
      },
      {
        id: 'g2',
        signaleParId: null,
        cibleType: 'evenement',
        cibleId: 'disparu',
        motif: 'spam',
        precision: 'Précision.',
        creeLe: '2026-12-21T10:00:00.000Z',
        statut: 'classe',
      },
    ],
  });
  const attendus = [
    { id: 'g1', cibleType: 'club', sortieId: null, statut: 'ouvert', cibleSupprimee: false, fermeLe: null },
    {
      id: 'g2',
      cibleType: 'evenement',
      sortieId: null,
      statut: 'classe',
      cibleSupprimee: true,
      fermeLe: '2026-12-21T10:00:00.000Z',
    },
  ];

  it('l’application range ses signalements sociaux avec les autres, une seule fois', () => {
    const donnees = completerDonnees(ancien() as unknown as Donnees);
    expect(donnees.signalements).toMatchObject(attendus);
    expect('signalementsSocial' in donnees).toBe(false);
    expect(completerDonnees(donnees).signalements).toHaveLength(2);
  });

  it('l’outil de migration lit le même fichier de la même façon', async () => {
    const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-0019-'));
    try {
      await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien()));
      const lu = (await lireFichierDonnees(dossier)) as Donnees;
      expect(lu.signalements).toMatchObject(attendus);
      expect('signalementsSocial' in lu).toBe(false);
    } finally {
      await rm(dossier, { recursive: true, force: true });
    }
  });
});
