/**
 * De bout en bout, avec la vraie commande : retraits en service, copie d'avant, puis ce que `fermer-acces` dit de la preuve.
 * Données fictives seulement.
 */
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { retirerConsentement } from '@/lib/serveur/consentements';
import { supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { deriverCles } from '@/lib/serveur/revocations/journal';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier, nomDeConfirmation, nomDEntree } from '@/lib/serveur/revocations/temoin';

export interface AtelierPreuve {
  /** Base en service, jeu fictif compris. */
  service: Stockage;
  /** Prend la copie, en quarantaine, et rend de quoi lancer la commande dessus. */
  copier(): Promise<{
    lancer: (args: string[], env: Record<string, string>) => { code: number | null; sortie: string };
    lire: Stockage['lire'];
  }>;
  fermer(): Promise<void>;
}

const CLE = Buffer.alloc(32, 9);

export function suitePreuveReprise(ouvrir: () => Promise<AtelierPreuve>): void {
  describe('reprise : la preuve lue par fermer-acces', () => {
    let atelier: AtelierPreuve;
    let dossier: string;
    let copie: Awaited<ReturnType<AtelierPreuve['copier']>>;
    let retire: string;
    let supprime: string;
    let env: Record<string, string>;
    const temoin = () => path.join(dossier, 'temoin');
    const journal = () => path.join(dossier, 'serveur.log');
    const options = (coupure: string) => ['--temoin', temoin(), '--journal', journal(), '--coupure', coupure];

    beforeEach(async () => {
      atelier = await ouvrir();
      dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-preuve-'));
      await mkdir(temoin());
      env = { RUNAX_REVOCATIONS_CLE: CLE.toString('base64') };
      const cles = deriverCles(CLE);
      const lignes: string[] = ['démarrage du serveur'];
      let heure = Date.parse('2026-12-20T10:00:00.000Z');
      const stockage = creerStockageJournalise(atelier.service, {
        cles,
        temoin: creerTemoinDossier(temoin(), cles),
        horloge: () => new Date(heure),
        delaiTemoinMs: 10_000,
        journal: { info: (l: string) => void lignes.push(l), error: () => undefined },
      });
      // La ligne d'exemple du jeu fictif n'est pas signée : le journal s'ouvre pour de vrai.
      await atelier.service.transaction((d) => d.revocations.supprimer({ numero: 1 }));
      await stockage.battre();
      copie = await atelier.copier();
      const accords = await atelier.service.lire(async (d) =>
        (await Promise.all((await d.usagers.identifiants()).map((id) => d.consentements.de(id)))).flat(),
      );
      const ouverts = accords.filter((c) => c.type === 'sante' && c.retireLe === null).map((c) => c.usagerId);
      [retire, supprime] = [ouverts[0]!, ouverts[1]!];
      heure += 60_000;
      expect(await retirerConsentement(retire, 'sante', { stockage })).toBe(true);
      await supprimerCompte(supprime, { stockage });
      heure += 60_000;
      await stockage.battre({ force: true });
      await writeFile(journal(), lignes.join('\n'));
    }, 120_000);
    afterEach(async () => {
      await atelier.fermer();
      await rm(dossier, { recursive: true, force: true });
    });

    it('complète : dit les retraits depuis la copie, ferme tout, n’efface rien, garde la quarantaine', async () => {
      const essai = copie.lancer(options('2026-12-20T10:02:00Z'), env);
      expect(essai).toMatchObject({ code: 0, sortie: expect.stringContaining('complète jusqu’à la coupure') });
      expect(essai.sortie).toContain('2 retrait(s) depuis la sauvegarde');
      expect(essai.sortie).toContain('1 compte(s) supprimé(s) encore dans la copie');
      expect(essai.sortie).toContain('bilans à effacer : 0');
      for (const secret of [retire, supprime, env.RUNAX_REVOCATIONS_CLE!, dossier]) {
        expect(essai.sortie).not.toContain(secret);
      }
      const bilans = () =>
        copie.lire(
          async (d) =>
            (await Promise.all((await d.usagers.identifiants()).map((id) => d.bilansRecuperation.deAthlete(id)))).flat()
              .length,
        );
      const avant = await bilans();
      expect(copie.lancer([...options('2026-12-20T10:02:00Z'), '--appliquer'], env).code).toBe(0);
      expect(await copie.lire((d) => d.consentements.de(retire))).toEqual(
        expect.not.arrayContaining([expect.objectContaining({ type: 'sante', retireLe: null })]),
      );
      expect(await bilans()).toBe(avant);
    }, 120_000);

    it('incomplète : code 1 et motif, mais les accès sont fermés quand même', async () => {
      // Une heure de plus après la dernière ancre : des retraits peuvent manquer.
      const tard = copie.lancer(options('2026-12-20T11:02:00Z'), env);
      expect(tard).toMatchObject({ code: 1, sortie: expect.stringContaining('INCOMPLÈTE') });
      // La fin du témoin effacée avec sa confirmation : seule l'ancre du journal du serveur le montre.
      await rm(path.join(temoin(), nomDEntree(4)));
      await rm(path.join(temoin(), nomDeConfirmation(4)));
      const tronque = copie.lancer([...options('2026-12-20T10:02:00Z'), '--appliquer'], env);
      expect(tronque).toMatchObject({ code: 1, sortie: expect.stringContaining('ancre 4 : non retrouvée') });
      expect(tronque.sortie).toContain('prouvé jusqu’à : rien');
      expect(tronque.sortie).toContain('Accès fermés');
      expect(await copie.lire((d) => d.partagesSuivi.compter({ retireLe: null }))).toBe(0);
    }, 120_000);

    it('rapport montré à un coach : la copie ne le rouvre pas, témoin entier, en retard, d’une autre clé, amputé ou absent', async () => {
      const ouverts = (lire: Stockage['lire']) => lire((d) => d.labRapportsPartages.compter({ retireLe: null }));
      const rapports = (lire: Stockage['lire']) => lire((d) => d.labRapports.liste());
      const enService: Stockage['lire'] = (action) => atelier.service.lire(action);
      const gardes = await rapports(enService);
      expect(gardes.length).toBeGreaterThan(0);
      expect(await ouverts(enService)).toBeGreaterThan(0);
      const fermer = async (cas: string, code: number, coupure: string, variables = env) => {
        expect(copie.lancer([...options(coupure), '--appliquer'], variables).code, cas).toBe(code);
        expect(await ouverts(copie.lire), cas).toBe(0);
        // Seul l'accès part : les chiffres figés restent à la personne, au mot près.
        expect(await rapports(copie.lire), cas).toEqual(gardes);
      };
      expect(await ouverts(copie.lire), 'restaurée, avant toute commande').toBe(0);
      await fermer('entier', 0, '2026-12-20T10:02:00Z');
      await fermer('en retard', 1, '2026-12-20T11:02:00Z');
      const autre = { RUNAX_REVOCATIONS_CLE: Buffer.alloc(32, 8).toString('base64') };
      await fermer('autre clé', 1, '2026-12-20T10:02:00Z', autre);
      await rm(path.join(temoin(), nomDEntree(4)));
      await rm(path.join(temoin(), nomDeConfirmation(4)));
      await fermer('amputé', 1, '2026-12-20T10:02:00Z');
      await rm(temoin(), { recursive: true });
      await fermer('absent', 1, '2026-12-20T10:02:00Z');
    }, 120_000);

    it('hébergeur perdu en entier : la copie du témoin et la clé d’un seul gardien suffisent, sans rien rouvrir', async () => {
      const outil = (args: string[], cle: string, chez = temoin()) => {
        const { status, stdout, stderr } = spawnSync(
          process.execPath,
          ['--import', './scripts/chargeur-ts.mjs', path.resolve('scripts/revocations.ts'), ...args],
          {
            encoding: 'utf8',
            env: {
              PATH: process.env.PATH,
              RUNAX_REVOCATIONS_CLE: cle,
              RUNAX_REVOCATIONS_DOSSIER: chez,
              RUNAX_DATA_DIR: path.join(dossier, 'rien'),
            } as unknown as NodeJS.ProcessEnv,
          },
        );
        return { code: status, sortie: stdout + stderr };
      };
      const cle = env.RUNAX_REVOCATIONS_CLE!;
      const poste = path.join(dossier, 'poste');
      expect(outil(['copier', '--vers', poste], cle)).toMatchObject({ code: 0 });
      // Tout ce qui était chez l'hébergeur disparaît, base en service comprise : il reste une copie, le poste et la clé.
      await rm(temoin(), { recursive: true });
      const bonne = outil(['verifier', '--de', poste], cle);
      // Lisible et entière, mais aucune ancre gardée ailleurs ne la date : rien n'est prouvé, et le code le dit aussi.
      expect(bonne).toMatchObject({ code: 1, sortie: expect.stringContaining('Copie lisible, suite entière') });
      expect(bonne.sortie).toContain('Retraits prouvés jusqu’à : rien.');
      expect(bonne.sortie).toContain('runax:revocations-ancre numero=4');
      expect(bonne.sortie).not.toContain(cle);
      const mauvaiseCle = outil(['verifier', '--de', poste], Buffer.alloc(32, 8).toString('base64'));
      expect(mauvaiseCle).toMatchObject({ code: 1, sortie: expect.stringContaining('Refus') });
      expect(mauvaiseCle.sortie).not.toContain('Copie lisible');
      const [, , ...suite] = options('2026-12-20T10:02:00Z');
      const essai = copie.lancer(['--temoin', poste, ...suite, '--appliquer'], env);
      expect(essai).toMatchObject({ code: 0, sortie: expect.stringContaining('complète jusqu’à la coupure') });
      expect(essai.sortie).toContain('La quarantaine reste');
      expect(await copie.lire((d) => d.partagesSuivi.compter({ retireLe: null }))).toBe(0);
      // Un fichier manque sur le poste : la vérification le dit avant qu'on en ait besoin.
      await rm(path.join(poste, nomDEntree(2)));
      expect(outil(['verifier', '--de', poste], cle)).toMatchObject({
        code: 1,
        sortie: expect.stringContaining('inutilisable'),
      });
    }, 120_000);

    it('réglage incomplet, mauvaise clé ou témoin absent : jamais « complète »', async () => {
      const [, , ...sansTemoin] = options('2026-12-20T10:02:00Z');
      expect(copie.lancer([...sansTemoin, '--appliquer'], env)).toMatchObject({
        code: 1,
        sortie: expect.stringContaining('vont ensemble'),
      });
      expect(copie.lancer(options('hier'), env).code).toBe(1);
      expect(copie.lancer(options('2026-12-20T10:02:00Z'), {}).code).toBe(1);
      const autre = { RUNAX_REVOCATIONS_CLE: Buffer.alloc(32, 8).toString('base64') };
      const illisible = copie.lancer(options('2026-12-20T10:02:00Z'), autre);
      expect(illisible.code).toBe(1);
      expect(illisible.sortie).not.toContain('complète jusqu’à');
      await rm(temoin(), { recursive: true });
      expect(copie.lancer(options('2026-12-20T10:02:00Z'), env).code).toBe(1);
    }, 120_000);
  });
}
