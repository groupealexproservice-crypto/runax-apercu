/**
 * Témoin des révocations injoignable au redémarrage : la marche à suivre de docs/mise-en-ligne.md, jouée avec le vrai
 * contrôle du démarrage et de vrais dossiers, sur les deux stockages. Données fictives.
 */
import { mkdir, mkdtemp, readdir, readFile, rename, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { verifierRevocationsAuDemarrage } from '@/lib/serveur/demarrage';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import { deriverCles } from '@/lib/serveur/revocations/journal';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { copierTemoin, creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const A = 'temoin-a';
const B = 'temoin-b';
const cles = deriverCles(Buffer.alloc(32, 9));
const INJOIGNABLE = 'témoin des révocations injoignable.';
const INCOMPLET = 'témoin incomplet ou différent de la base à l’entrée 1.';
const SANS_REGLAGES = 'cette base porte un journal, et ses réglages sont absents.';

export function suiteTemoinInjoignable(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let racine: string;
  let dossier: string;
  let lignesDuServeur: string[];

  /** Un processus neuf : rien n'y reste de la panne vue par le précédent. */
  const instance = (dessous: Stockage = base.stockage, ancre = lireAncres(lignesDuServeur.join('\n')).ancres.at(-1)) =>
    creerStockageJournalise(dessous, {
      cles,
      temoin: creerTemoinDossier(dossier, cles),
      premiereActivation: true,
      ancre: ancre ?? null,
      delaiTemoinMs: 10_000,
      journal: { info: (ligne: string) => void lignesDuServeur.push(ligne), error: () => undefined },
    });
  /** Ce que le serveur écrit en s'arrêtant, ou null s'il démarre. */
  const redemarrer = async (stockage: Stockage = instance()): Promise<string | null> => {
    const lignes: string[] = [];
    const arrets: number[] = [];
    await verifierRevocationsAuDemarrage(
      () => stockage,
      (code) => void arrets.push(code),
      { error: (ligne: string) => void lignes.push(ligne), warn: () => undefined },
    );
    expect(arrets).toEqual(lignes.length > 0 ? [1] : []);
    return lignes.length > 0 ? lignes.join('\n') : null;
  };
  const refus = (raison: string) => `[démarrage] Journal des révocations refusé : ${raison}`;
  const journal = () => base.stockage.lire((d) => d.revocations.liste());
  const accordsDe = async (id: string) =>
    (await base.stockage.lire((d) => d.consentements.de(id))).filter((c) => c.retireLe === null).length;

  beforeEach(async () => {
    base = await fabrique();
    racine = await mkdtemp(path.join(os.tmpdir(), 'runax-injoignable-'));
    dossier = path.join(racine, 'temoin');
    await mkdir(dossier);
    lignesDuServeur = [];
    const enService = instance();
    await insererUsagers(enService, usagerDeTest(A), usagerDeTest(B));
    for (const id of [A, B]) await accorderConsentement(id, 'sante', 'fr', { stockage: enService });
    await enService.battre();
    await retirerConsentement(A, 'sante', { stockage: enService });
  });
  afterEach(async () => {
    await base.fermer();
    await rm(racine, { recursive: true, force: true });
  });

  it('le serveur refuse et n’écrit rien ; le dossier revenu, il démarre, et le retrait fait pendant la panne est prouvé', async () => {
    expect(await redemarrer()).toBeNull();
    const enService = instance();
    await rename(dossier, `${dossier}-debranche`);
    await retirerConsentement(B, 'sante', { stockage: enService });
    expect(await accordsDe(B)).toBe(0);

    const avant = await journal();
    expect(await redemarrer()).toBe(refus(INJOIGNABLE));
    expect(await instance().controler()).toBe(INJOIGNABLE);
    // Un point de montage sans son disque : le dossier existe, vide. Il n'est pas pris pour le témoin.
    await mkdir(dossier);
    expect(await redemarrer()).toBe(refus(INCOMPLET));
    expect(await readdir(dossier)).toEqual([]);
    // Retirer les réglages n'ouvre pas le site.
    expect(await redemarrer(base.stockage)).toBe(refus(SANS_REGLAGES));
    expect(await journal()).toEqual(avant);

    await rm(dossier, { recursive: true });
    await rename(`${dossier}-debranche`, dossier);
    expect(await instance().controler()).toBeNull();
    expect(await redemarrer()).toBeNull();
    expect((await journal()).every((ligne) => ligne.temoinLe !== null)).toBe(true);
    expect([await accordsDe(A), await accordsDe(B)]).toEqual([0, 0]);
  });

  it('la panne a coupé un retrait : « resoudre » l’applique, puis la base et son témoin concordent', async () => {
    const coupee: Stockage = {
      ...base.stockage,
      transaction: (action) =>
        base.stockage.transaction(async (d: Depots) => {
          await action(d);
          throw new Error('coupure');
        }),
    };
    await expect(retirerConsentement(B, 'sante', { stockage: instance(coupee) })).rejects.toThrow('coupure');
    expect(await accordsDe(B)).toBe(1);
    expect(await instance().controler()).toMatch(/^base plus ancienne que son témoin \(1 entrée/);
    expect(await instance().resoudre()).toBe(true);
    expect(await instance().controler()).toBeNull();
    expect(await redemarrer()).toBeNull();
    expect(await accordsDe(B)).toBe(0);
  });

  it('dossier perdu : la copie gardée ailleurs reprend sa place, la base la complète, puis le serveur démarre', async () => {
    const copie = path.join(racine, 'copie');
    await copierTemoin(dossier, copie, cles);
    await retirerConsentement(B, 'sante', { stockage: instance() });
    await rm(dossier, { recursive: true });
    await rename(copie, dossier);

    // L'ancre des réglages vient du journal du serveur : la base la contient, elle n'est pas une vieille copie.
    expect(lireAncres(lignesDuServeur.join('\n')).ancres).toHaveLength(1);
    const derniere = (await journal()).at(-1)?.numero;
    expect(await redemarrer()).toBe(refus(`témoin incomplet ou différent de la base à l’entrée ${derniere}.`));
    expect(await instance().reparer()).toBe(1);
    expect(await instance().controler()).toBeNull();
    expect(await redemarrer()).toBeNull();
  });

  it('la page cite les messages tels que le serveur les écrit', async () => {
    const page = await readFile('docs/mise-en-ligne.md', 'utf8');
    const messages = [
      INJOIGNABLE,
      'témoin incomplet ou différent de la base',
      SANS_REGLAGES,
      'base plus ancienne que son témoin',
    ];
    for (const message of messages) {
      expect(page.replace(/\s+/g, ' ')).toContain(message.replace(/\.$/, ''));
    }
  });
}
