/**
 * SEC-P0-B — clés, rotation simulée, purge d’essai après 35 jours au total (30 + 5), journal d’accès. Données et clés fictives.
 * Rien n’est activé. Les gardiens restent à désigner hors essai.
 */
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ErreurGestionCles,
  executerRotationEssai,
  exigerDoubleControle,
  exigerHorsDepot,
  genererCle,
  encoderCle,
  detruireDossierEssai,
} from '@/lib/serveur/revocations/cles-gestion';
import { DUREE_HYPOTHESE_JOURS, MARGE_HYPOTHESE_JOURS } from '@/lib/serveur/revocations/conservation';
import { deriverCles, empreinteEntree } from '@/lib/serveur/revocations/journal';
import { ligneAcces, noterAcces } from '@/lib/serveur/revocations/journal-acces';
import { MENTION_VALIDATION } from '@/lib/serveur/revocations/purge';
import { chiffrerEntree, dechiffrerEntree } from '@/lib/serveur/revocations/temoin';
import { suitePurgeEssai } from '../partages/sec-p0b-purge-essai';
import { stockageJsonDeTest } from '../partages/stockages';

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

suitePurgeEssai(stockageJsonDeTest);

describe('SEC-P0-B gestion des clés et conservation d’essai', () => {
  let racine: string;

  beforeEach(async () => {
    racine = await mkdtemp(path.join(os.tmpdir(), 'runax-p0b-cles-'));
  });
  afterEach(() => rm(racine, { recursive: true, force: true }));

  it('D7 garde 35 jours au total (30 + 5), sans durée plus courte', () => {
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
