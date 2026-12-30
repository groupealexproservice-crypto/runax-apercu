/**
 * La copie du témoin vérifiée par une autre personne, sans la base (docs/operations/sec-p0b-gardiens-de-cles.md) : la vraie
 * commande, avec la copie, la clé et les ancres notées ailleurs. Aucun stockage n'y sert : elle n'est pas rejouée sur PostgreSQL.
 */
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ligneAncre } from '@/lib/serveur/revocations/ancres';
import { deriverCles, type EntreeRevocation } from '@/lib/serveur/revocations/journal';
import { evaluerCopie } from '@/lib/serveur/revocations/preuve';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { copierTemoin, creerTemoinDossier, nomDeConfirmation, nomDEntree } from '@/lib/serveur/revocations/temoin';
import { stockageJsonDeTest } from '../partages/stockages';

const HEURE = 3_600_000;
const CLE = Buffer.alloc(32, 7);
const cles = deriverCles(CLE);

describe('copie du témoin vérifiée sans la base', () => {
  let racine: string;
  let poste: string;
  let entrees: EntreeRevocation[];

  /** Trois entrées, une par heure, la dernière à `fin` ; puis la copie seule, loin de la base et du témoin. */
  const preparer = async (fin: number) => {
    const base = await stockageJsonDeTest();
    const temoin = path.join(racine, `temoin-${fin}`);
    await mkdir(temoin);
    let heure = fin - 2 * HEURE;
    const stockage = creerStockageJournalise(base.stockage, {
      cles,
      temoin: creerTemoinDossier(temoin, cles),
      horloge: () => new Date(heure),
      journal: { info: () => undefined, error: () => undefined },
    });
    for (; heure <= fin; heure += HEURE) await stockage.battre();
    poste = path.join(racine, `poste-${fin}`);
    expect(await copierTemoin(temoin, poste, cles)).toMatchObject({ copies: 3, desaccords: [], disparues: [] });
    entrees = (await creerTemoinDossier(poste, cles).toutLire()).entrees;
    await base.fermer();
    await rm(temoin, { recursive: true });
  };
  /** Rien d'autre que la clé : ni base, ni témoin, ni ancre dans l'environnement. */
  const verifier = (args: string[], env: Record<string, string> = {}, cle = CLE.toString('base64')) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      ['--import', './scripts/chargeur-ts.mjs', 'scripts/revocations.ts', 'verifier', '--de', poste, ...args],
      { encoding: 'utf8', env: { PATH: process.env.PATH, RUNAX_REVOCATIONS_CLE: cle, ...env } as never },
    );
    const texte = stdout + stderr;
    for (const secret of [cle, racine]) expect(texte).not.toContain(secret || 'jamais affiché');
    return { code: status, texte };
  };
  const ligne = (numero: number) => ligneAncre(entrees[numero - 1]!);

  beforeEach(async () => {
    racine = await mkdtemp(path.join(os.tmpdir(), 'runax-copie-'));
    await preparer(Date.now() - 30 * 60_000);
  });
  afterEach(() => rm(racine, { recursive: true, force: true }));

  it('avec la ligne du registre : jusqu’à quelle heure les retraits sont prouvés, et rien au-delà', async () => {
    const avant = await readdir(poste);
    const derniere = verifier(['--ancre', ligne(3)]);
    expect(derniere).toMatchObject({ code: 0, texte: expect.stringContaining('Copie lisible, suite entière.') });
    expect(derniere.texte).toContain(`Retraits prouvés jusqu’à ${entrees[2]!.le} : 1 ancre(s) retrouvée(s)`);
    expect(derniere.texte).not.toContain('il peut en manquer');
    // Une ligne plus ancienne prouve moins, et la commande le dit.
    const ancienne = verifier(['--ancre', ligne(1)]);
    expect(ancienne).toMatchObject({ code: 0, texte: expect.stringContaining(`jusqu’à ${entrees[0]!.le}`) });
    expect(ancienne.texte).toContain('2 entrée(s) ensuite : connues, mais il peut en manquer.');
    expect(await readdir(poste)).toEqual(avant);
  }, 30_000);

  it('avec le journal du serveur : toutes ses ancres doivent être dans la copie', async () => {
    const journal = path.join(racine, 'serveur.log');
    await writeFile(journal, ['démarrage', ligne(1), ligne(2), 'autre ligne', ligne(3)].join('\n'));
    expect(verifier(['--journal', journal])).toMatchObject({
      code: 0,
      texte: expect.stringContaining(`${entrees[2]!.le} : 3 ancre(s) retrouvée(s)`),
    });
    // La fin de la copie effacée avec sa confirmation : le journal du serveur le montre, la copie seule non.
    await rm(path.join(poste, nomDEntree(3)));
    await rm(path.join(poste, nomDeConfirmation(3)));
    expect(verifier(['--journal', journal])).toMatchObject({
      code: 1,
      texte: expect.stringContaining('ancre 3 : non retrouvée'),
    });
    // Une tâche planifiée peut ne lire que le code de sortie : une copie dont rien n'est prouvé ne rend jamais 0.
    const seule = verifier([]);
    expect(seule).toMatchObject({ code: 1, texte: expect.stringContaining('Retraits prouvés jusqu’à : rien.') });
    // LIMITE : avec la seule ancre 2, rien ne montre l'entrée perdue ; l'heure affichée s'arrête avant elle.
    expect(verifier(['--ancre', ligne(2)])).toMatchObject({
      code: 0,
      texte: expect.stringContaining(`jusqu’à ${entrees[1]!.le}`),
    });
  }, 30_000);

  it('ancre périmée, redatée, coupée ou absente ; mauvaise clé ; option de trop : code 1', async () => {
    const perimee = verifier(['--ancre', ligne(1)], { RUNAX_REVOCATIONS_ANCRE_AGE_MAX_HEURES: '2' });
    expect(perimee).toMatchObject({
      code: 1,
      texte: expect.stringContaining(`Ancre périmée : les retraits faits après ${entrees[0]!.le} sont inconnus.`),
    });
    const redatee = ligneAncre({ ...entrees[0]!, le: entrees[2]!.le });
    expect(verifier(['--ancre', redatee])).toMatchObject({
      code: 1,
      texte: expect.stringContaining('ancre 1 : date changée'),
    });
    expect(verifier(['--ancre', ligne(3).slice(0, 60)])).toMatchObject({
      code: 1,
      texte: expect.stringContaining('illisible'),
    });
    const vide = path.join(racine, 'vide.log');
    await writeFile(vide, 'aucune ancre ici');
    expect(verifier(['--journal', vide])).toMatchObject({ code: 1, texte: expect.stringContaining('Aucune ligne') });
    expect(verifier(['--journal', `${vide}-absent`])).toMatchObject({
      code: 1,
      texte: 'Refus : Le fichier de --journal ne se lit pas.\n',
    });
    expect(verifier(['--ancre', ligne(3), '--journal', vide]).code).toBe(1);
    expect(verifier(['--ancre', ligne(3)], {}, Buffer.alloc(32, 8).toString('base64'))).toMatchObject({
      code: 1,
      texte: expect.stringContaining('Refus : Cette clé n’ouvre pas cette copie'),
    });
    expect(verifier(['--ancre', ligne(3)], {}, '')).toMatchObject({
      code: 1,
      texte: expect.stringContaining('RUNAX_REVOCATIONS_CLE est absente'),
    });
    // Ignorée, cette option ferait croire que l'arrêt a été pris en compte.
    expect(verifier(['--depuis', '2026-12-28T10:00:00Z'])).toMatchObject({
      code: 1,
      texte: expect.stringContaining('ne va pas avec cette commande'),
    });
  }, 30_000);

  it('horloge du poste en retard, ou journal daté du futur : heure douteuse, jamais « prouvé » sans réserve', async () => {
    await preparer(Date.now() + HEURE);
    expect(verifier(['--ancre', ligne(1)])).toMatchObject({
      code: 1,
      texte: expect.stringContaining('Heure douteuse'),
    });
  }, 30_000);

  it('le jugement, cas par cas : un défaut n’importe où, et la copie ne prouve rien', async () => {
    const lire = () => creerTemoinDossier(poste, cles).toutLire();
    const juger = async (numeros: number[], maintenant = Date.parse(entrees[2]!.le)) =>
      evaluerCopie(
        await lire(),
        numeros.map((n) => entrees[n - 1]!),
        cles,
        new Date(maintenant),
      );
    const fin = Date.parse(entrees[2]!.le);
    expect(await juger([2, 1])).toEqual({
      motifs: [],
      prouveJusquA: entrees[1]!.le,
      fraicheur: 'fraiche',
      apresLAncre: 1,
    });
    expect((await juger([2], Date.parse(entrees[1]!.le) + 26 * HEURE)).fraicheur).toBe('fraiche');
    expect((await juger([2], Date.parse(entrees[1]!.le) + 26 * HEURE + 1)).fraicheur).toBe('perimee');
    for (const heure of [fin - 1, Number.NaN]) expect((await juger([1], heure)).fraicheur).toBe('douteuse');
    expect(await juger([])).toEqual({ motifs: [], prouveJusquA: null, fraicheur: null, apresLAncre: 0 });
    const intacte = path.join(racine, 'intacte');
    await cp(poste, intacte, { recursive: true });
    for (const numero of [1, 2, 3]) {
      await rm(path.join(poste, nomDEntree(numero)));
      const verdict = await juger([1, 3]);
      expect(verdict.motifs.length, `entrée ${numero}`).toBeGreaterThan(0);
      expect(verdict).toMatchObject({ prouveJusquA: null, fraicheur: null });
      await cp(intacte, poste, { recursive: true });
    }
    await rm(poste, { recursive: true });
    expect(verifier([])).toMatchObject({ code: 1, texte: 'Refus : Le dossier de --de ne se lit pas.\n' });
    await mkdir(poste);
    expect((await juger([])).motifs).toContain('copie vide');
  });
});
