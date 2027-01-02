/**
 * SEC-P0-B — clés, rotation simulée, purge d’essai après 35+5 jours, journal d’accès. Données et clés fictives.
 * Rien n’est activé. Les gardiens restent à désigner hors essai.
 */
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ligneAncre } from '@/lib/serveur/revocations/ancres';
import {
  ErreurGestionCles,
  executerRotationEssai,
  exigerDoubleControle,
  exigerHorsDepot,
  genererCle,
  encoderCle,
  detruireDossierEssai,
  MARQUE_ESSAI,
} from '@/lib/serveur/revocations/cles-gestion';
import { DUREE_HYPOTHESE_JOURS, MARGE_HYPOTHESE_JOURS } from '@/lib/serveur/revocations/conservation';
import { deriverCles, empreinteEntree, type EntreeRevocation } from '@/lib/serveur/revocations/journal';
import { ligneAcces, noterAcces } from '@/lib/serveur/revocations/journal-acces';
import { MENTION_VALIDATION, purgerJournalEssai } from '@/lib/serveur/revocations/purge';
import { chiffrerEntree, creerTemoinDossier, dechiffrerEntree } from '@/lib/serveur/revocations/temoin';
import { stockageJsonDeTest } from '../partages/stockages';

const JOUR = 24 * 60 * 60 * 1000;
const DEBUT = Date.parse('2026-10-01T10:00:00.000Z');
const GARDIENS = ['gardien-essai-a@example.test', 'gardien-essai-b@example.test'] as const;

function commande(args: string[], env: Record<string, string> = {}) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['--import', './scripts/chargeur-ts.mjs', 'scripts/revocations.ts', ...args],
    { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } as never },
  );
  return { code: status, texte: stdout + stderr, stdout, stderr };
}

async function ecrireJournal(dossier: string, cles: ReturnType<typeof deriverCles>, jours: readonly number[]) {
  const temoin = creerTemoinDossier(dossier, cles);
  const entrees: EntreeRevocation[] = [];
  for (const [i, jour] of jours.entries()) {
    const avant = entrees.at(-1);
    const numero = i + 1;
    const corps = {
      id: `p0b-${numero}`,
      numero,
      type: (numero === 1 ? 'ouverture' : numero === jours.length ? 'battement' : 'sante') as EntreeRevocation['type'],
      compte: 'c'.repeat(64),
      objet: 'd'.repeat(64),
      le: new Date(DEBUT + jour * JOUR).toISOString(),
      precedente: avant?.empreinte ?? '',
      finLot: numero,
    };
    const entree = { ...corps, empreinte: empreinteEntree(cles, corps) };
    expect(await temoin.ajouter(entree)).toBe(true);
    await temoin.confirmer(entree);
    entrees.push(entree);
  }
  return entrees;
}

describe('SEC-P0-B gestion des clés et conservation d’essai', () => {
  let racine: string;

  beforeEach(async () => {
    racine = await mkdtemp(path.join(os.tmpdir(), 'runax-p0b-cles-'));
  });
  afterEach(() => rm(racine, { recursive: true, force: true }));

  it('D7 garde 35 jours et 5 de marge, sans durée plus courte', () => {
    expect(DUREE_HYPOTHESE_JOURS).toBe(35);
    expect(MARGE_HYPOTHESE_JOURS).toBe(5);
    expect(MENTION_VALIDATION).toBe('validation professionnelle requise avant activation');
  });

  it('génère une clé de 32 octets, refuse le dépôt, et le journal d’accès ne la contient pas', async () => {
    const cle = genererCle();
    expect(cle).toHaveLength(32);
    expect(encoderCle(cle)).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    expect(() => exigerHorsDepot(process.cwd())).toThrow(ErreurGestionCles);
    const journal = path.join(racine, 'acces.log');
    const tiree = commande(['generer-cle', '--journal-acces', journal]);
    expect(tiree.code).toBe(0);
    const ligneCle = tiree.stdout.trim().split('\n')[0]!;
    expect(ligneCle).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    const acces = await readFile(journal, 'utf8');
    expect(acces).toContain('action=generer-cle');
    expect(acces).not.toContain(ligneCle);
    expect(tiree.stderr).toContain('à désigner');
  });

  it('le double contrôle refuse un gardien manquant, identique, ou encore à désigner', () => {
    expect(() => exigerDoubleControle('', GARDIENS[1])).toThrow(/deux gardiens/);
    expect(() => exigerDoubleControle(GARDIENS[0], GARDIENS[0])).toThrow(/distincts/);
    expect(() => exigerDoubleControle('à désigner', GARDIENS[1])).toThrow(/à désigner/);
    expect(exigerDoubleControle(GARDIENS[0], GARDIENS[1])).toEqual([...GARDIENS]);
  });

  it('chiffre une entrée : le fichier n’est pas lisible sans la clé, et une autre clé ne l’ouvre pas', async () => {
    const cles = deriverCles(Buffer.alloc(32, 9));
    const autre = deriverCles(Buffer.alloc(32, 8));
    const corps = {
      id: 'e1',
      numero: 1,
      type: 'ouverture' as const,
      compte: 'c'.repeat(64),
      objet: 'd'.repeat(64),
      le: new Date(DEBUT).toISOString(),
      precedente: '',
      finLot: 1,
    };
    const entree = { ...corps, empreinte: empreinteEntree(cles, corps) };
    const octets = chiffrerEntree(cles, entree);
    expect(octets.subarray(0, 8).toString()).toBe('RUNAXRV1');
    expect(octets.toString('utf8')).not.toContain('ouverture');
    expect(dechiffrerEntree(cles, 1, octets).empreinte).toBe(entree.empreinte);
    expect(() => dechiffrerEntree(autre, 1, octets)).toThrow(/illisible/);
  });

  it('rotation simulée K1 → K2 : les anciennes restent lisibles, la nouvelle seule écrit', async () => {
    const bilan = await executerRotationEssai(path.join(racine, 'rotation'));
    try {
      expect(bilan).toMatchObject({
        lisibleAncienne: true,
        nouvellesSigneesParNouvelle: true,
        ancienneNEcritPlus: true,
        suiteEntiere: true,
      });
    } finally {
      await detruireDossierEssai(bilan.dossier);
    }
    const journal = path.join(racine, 'rotation.log');
    const cli = commande([
      'rotation-essai',
      '--gardien-a',
      GARDIENS[0],
      '--gardien-b',
      GARDIENS[1],
      '--journal-acces',
      journal,
    ]);
    expect(cli).toMatchObject({ code: 0, texte: expect.stringContaining('Rotation d’essai réussie.') });
    const acces = await readFile(journal, 'utf8');
    expect(acces).toContain('action=rotation-essai');
    expect(acces).toContain(GARDIENS[0]);
    expect(acces).not.toMatch(/[A-Za-z0-9+/]{43}=/);
  });

  it('refuse la rotation d’essai sans deux gardiens distincts', () => {
    const refuse = commande(['rotation-essai', '--gardien-a', GARDIENS[0], '--gardien-b', GARDIENS[0]]);
    expect(refuse.code).toBe(1);
    expect(refuse.texte).toContain('distincts');
  });

  it('purge d’essai après 35+5 jours ; refuse sans essai, en production, ou sans validation d’essai', async () => {
    const dossier = path.join(racine, 'temoin');
    await writeFile(path.join(racine, 'noop'), '');
    const { mkdir } = await import('node:fs/promises');
    await mkdir(dossier, { recursive: true });
    await writeFile(path.join(dossier, MARQUE_ESSAI), 'essai\n');
    const cle = Buffer.alloc(32, 4);
    const cles = deriverCles(cle);
    // Ouverture J0, retrait J5, copie J50, ancre J60. Au jour 60, le retrait a plus de 35 jours et l’ancre est fraîche.
    const entrees = await ecrireJournal(dossier, cles, [0, 5, 50, 60]);
    const maintenant = new Date(DEBUT + 60 * JOUR);
    const copies = [
      {
        nom: 'copie-j50',
        tete: 3,
        priseLe: new Date(DEBUT + 50 * JOUR).toISOString(),
        finRestaurabilite: new Date(DEBUT + 50 * JOUR).toISOString(),
        horsSite: true,
      },
    ];
    const base = {
      dossier,
      cles,
      copies,
      ancre: { numero: 4, empreinte: entrees[3]!.empreinte, le: entrees[3]!.le },
      maintenant,
      gardienA: GARDIENS[0],
      gardienB: GARDIENS[1],
      inventaireAtteste: true,
      sauvegardesInterrompues: false,
      gel: null,
      journalAcces: path.join(racine, 'purge.log'),
    };

    await expect(
      purgerJournalEssai({ ...base, essai: false, appliquer: true, finaliteJuridiqueLevee: true }),
    ).rejects.toThrow(/--essai/);
    await expect(
      purgerJournalEssai({
        ...base,
        essai: true,
        appliquer: true,
        finaliteJuridiqueLevee: true,
        env: { RUNAX_ENVIRONNEMENT: 'production' },
      }),
    ).rejects.toThrow(/production/);

    const sansLevee = await purgerJournalEssai({
      ...base,
      essai: true,
      appliquer: true,
      finaliteJuridiqueLevee: false,
    });
    expect(sansLevee).toMatchObject({ jusqua: 0, appliquee: false, mention: MENTION_VALIDATION });
    expect((await creerTemoinDossier(dossier, cles).toutLire()).entrees).toHaveLength(4);

    const tropTot = await purgerJournalEssai({
      ...base,
      maintenant: new Date(DEBUT + 35 * JOUR),
      essai: true,
      appliquer: true,
      finaliteJuridiqueLevee: true,
    });
    expect(tropTot.jusqua).toBe(0);
    expect(tropTot.appliquee).toBe(false);

    const stockage = await stockageJsonDeTest();
    try {
      await stockage.stockage.transaction(async (d) => {
        for (const e of entrees) await d.revocations.inserer({ ...e, temoinLe: e.le });
      });
      const fait = await purgerJournalEssai({
        ...base,
        essai: true,
        appliquer: true,
        finaliteJuridiqueLevee: true,
        stockage: stockage.stockage,
      });
      expect(fait.appliquee).toBe(true);
      expect(fait.jusqua).toBe(2);
      expect(fait.retirees).toBe(2);
      const reste = await creerTemoinDossier(dossier, cles).toutLire();
      expect(reste.entrees.map((e) => e.numero)).toEqual([3, 4]);
      expect(await stockage.stockage.lire((d) => d.revocations.compter())).toBe(2);
    } finally {
      await stockage.fermer();
    }
    const acces = await readFile(path.join(racine, 'purge.log'), 'utf8');
    expect(acces).toContain('action=purger');
    expect(acces).not.toContain(encoderCle(cle));
    expect(ligneAncre({ numero: 4, empreinte: entrees[3]!.empreinte, le: entrees[3]!.le })).toContain(
      'runax:revocations-ancre',
    );
  });

  it('le journal d’accès refuse d’écrire une clé', async () => {
    expect(() =>
      ligneAcces({
        le: new Date(DEBUT).toISOString(),
        action: 'reveler-cle',
        resultat: 'refuse',
        gardiens: [],
        motif: encoderCle(Buffer.alloc(32, 1)),
      }),
    ).toThrow(/refuse d’écrire/);
    const fichier = path.join(racine, 'ok.log');
    await noterAcces(fichier, {
      le: new Date(DEBUT).toISOString(),
      action: 'lire-temoin',
      resultat: 'accepte',
      gardiens: GARDIENS,
      motif: 'lecture d’essai',
    });
    expect(await readFile(fichier, 'utf8')).toContain('lecture d’essai');
  });
});
