/** Journal des révocations : réglages acceptés ou refusés, et serveur qui ne démarre pas sur une base en désaccord. */
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { verifierDemarrage, verifierRevocationsAuDemarrage } from '@/lib/serveur/demarrage';
import type { Stockage } from '@/lib/serveur/depots';
import { lireConfigurationRevocations } from '@/lib/serveur/revocations/configuration';
import { lireAncres, ligneAncre } from '@/lib/serveur/revocations/ancres';

const CLE = Buffer.alloc(32, 3).toString('base64');
const DOSSIER = '/mnt/temoin-fictif';

describe('réglages du journal des révocations', () => {
  it('absents : rien ne change ; complets : clé et dossier', () => {
    expect(lireConfigurationRevocations({})).toBeNull();
    expect(lireConfigurationRevocations({ RUNAX_REVOCATIONS_CLE: CLE, RUNAX_REVOCATIONS_DOSSIER: DOSSIER })).toEqual({
      cle: Buffer.alloc(32, 3),
      dossier: DOSSIER,
      premiereActivation: false,
      ancre: null,
      ageMaxAncreMs: 26 * 3_600_000,
      precedentes: [],
    });
    // L'autorisation vaut le jour dit et le lendemain (UTC). Oubliée, elle expire ; en avance, elle ne vaut pas encore.
    const reglages = {
      RUNAX_REVOCATIONS_CLE: CLE,
      RUNAX_REVOCATIONS_DOSSIER: DOSSIER,
      RUNAX_REVOCATIONS_PREMIERE_ACTIVATION: '2026-12-28',
    };
    const vaut = (le: string) => lireConfigurationRevocations(reglages, new Date(le))?.premiereActivation;
    expect(
      ['2026-12-27T23:59:59Z', '2026-12-28T00:00:00Z', '2026-12-29T23:59:59Z', '2026-12-30T00:00:00Z'].map(vaut),
    ).toEqual([false, true, true, false]);
  });

  it('âge permis de l’ancre : de deux heures à trois jours', () => {
    const lu = (heures: string) =>
      lireConfigurationRevocations({
        RUNAX_REVOCATIONS_CLE: CLE,
        RUNAX_REVOCATIONS_DOSSIER: DOSSIER,
        RUNAX_REVOCATIONS_ANCRE_AGE_MAX_HEURES: heures,
      })!.ageMaxAncreMs / 3_600_000;
    expect(['', '2', '72'].map(lu)).toEqual([26, 2, 72]);
    // Une limite trop longue éteindrait le contrôle ; illisible, elle ne vaut pas « sans limite ».
    for (const heures of ['0', '1', '73', '8760', '-26', '26.5', 'Infinity', 'deux']) {
      expect(() => lu(heures), heures).toThrow('RUNAX_REVOCATIONS_ANCRE_AGE_MAX_HEURES');
    }
  });

  it.each([
    ['clé seule', { RUNAX_REVOCATIONS_CLE: CLE }],
    ['dossier seul', { RUNAX_REVOCATIONS_DOSSIER: DOSSIER }],
    ['clé trop courte', { RUNAX_REVOCATIONS_CLE: 'courte', RUNAX_REVOCATIONS_DOSSIER: DOSSIER }],
    [
      'clé des sauvegardes',
      { RUNAX_REVOCATIONS_CLE: CLE, RUNAX_SAUVEGARDE_CLE: CLE, RUNAX_REVOCATIONS_DOSSIER: DOSSIER },
    ],
    [
      'première activation mal écrite',
      {
        RUNAX_REVOCATIONS_CLE: CLE,
        RUNAX_REVOCATIONS_DOSSIER: DOSSIER,
        RUNAX_REVOCATIONS_PREMIERE_ACTIVATION: '2026-13-45',
      },
    ],
    [
      'ancre incomplète',
      {
        RUNAX_REVOCATIONS_CLE: CLE,
        RUNAX_REVOCATIONS_DOSSIER: DOSSIER,
        RUNAX_REVOCATIONS_ANCRE: 'runax:revocations-ancre numero=3',
      },
    ],
    [
      'ancienne clé égale à la clé courante',
      { RUNAX_REVOCATIONS_CLE: CLE, RUNAX_REVOCATIONS_DOSSIER: DOSSIER, RUNAX_REVOCATIONS_CLES_PRECEDENTES: CLE },
    ],
    ['chemin relatif', { RUNAX_REVOCATIONS_CLE: CLE, RUNAX_REVOCATIONS_DOSSIER: 'temoin' }],
    [
      'témoin rangé avec les données',
      { RUNAX_REVOCATIONS_CLE: CLE, RUNAX_DATA_DIR: '/srv/d', RUNAX_REVOCATIONS_DOSSIER: '/srv/d/temoin' },
    ],
    ['dossier par défaut', { RUNAX_REVOCATIONS_CLE: CLE, RUNAX_REVOCATIONS_DOSSIER: path.resolve('.donnees') }],
  ])('%s : le serveur ne démarre pas, et la clé n’est pas affichée', (_, env) => {
    const arreter = vi.fn();
    const error = vi.fn();
    verifierDemarrage(env, arreter, { error, warn: vi.fn() });
    expect(arreter).toHaveBeenCalledWith(1);
    const texte = error.mock.calls.flat().join('\n');
    expect(texte).toContain('Journal des révocations refusé');
    expect(texte).not.toContain(CLE);
  });
});

describe('démarrage', () => {
  const lancer = async (stockage: () => unknown) => {
    const arreter = vi.fn();
    const error = vi.fn();
    await verifierRevocationsAuDemarrage(stockage as () => Stockage, arreter, { error, warn: vi.fn() });
    return { arrets: arreter.mock.calls.length, texte: error.mock.calls.flat().join('\n') };
  };
  const journalise = (controler: () => Promise<string | null>) => () => ({
    battre: vi.fn(),
    resoudre: async () => false,
    controler,
  });
  const sansJournal = (entrees: number) => () => ({
    lire: (action: (d: unknown) => unknown) => action({ revocations: { compter: async () => entrees } }),
  });

  it('sans journal, ou en accord : le serveur démarre', async () => {
    expect((await lancer(sansJournal(0))).arrets).toBe(0);
    expect((await lancer(journalise(async () => null))).arrets).toBe(0);
  });

  it('une base qui porte un journal ne s’ouvre pas sans ses réglages', async () => {
    expect((await lancer(sansJournal(1))).arrets).toBe(1);
  });

  it('en désaccord, une instance voisine peut finir son retrait pendant le contrôle : il est refait', async () => {
    const reponses = ['1 de retard', null];
    expect((await lancer(journalise(async () => reponses.shift() ?? null))).arrets).toBe(0);
  });

  it('en désaccord, ou contrôle impossible : il s’arrête, sans détail du support', async () => {
    expect(await lancer(journalise(async () => 'base plus ancienne'))).toEqual({
      arrets: 1,
      texte: '[démarrage] Journal des révocations refusé : base plus ancienne',
    });
    const panne = await lancer(journalise(() => Promise.reject(new Error('postgres://secret'))));
    expect(panne.arrets).toBe(1);
    expect(panne.texte).not.toContain('secret');
  });
});

it('les ancres se relisent dans un journal d’hébergeur ; une ligne coupée est comptée', () => {
  const ancre = { numero: 12, empreinte: 'a'.repeat(64), le: '2026-12-20T10:00:00.000Z' };
  const texte = `{"m":"${ligneAncre(ancre)}"}\nautre ligne\n${ligneAncre(ancre).slice(0, 60)}`;
  expect(lireAncres(texte)).toEqual({ ancres: [ancre], illisibles: 1 });
});
