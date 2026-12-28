/** Contre-lecture du journal des révocations sur PostgreSQL : suite commune, puis verrous, pool et processus. */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { definirPartagesSuivi } from '@/lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { creerPoolPostgres, creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier, type Temoin } from '@/lib/serveur/revocations/temoin';
import {
  attendre,
  clesAttaque,
  CLE_ATTAQUE,
  ENFANT,
  lancerEnfant,
  suiteAttaque,
  type StockageAttaque,
} from '../partages/revocations-attaque';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { creerSchemaDeTest, decrireSiPostgres, URL_TEST } from './aide';

const tracer = (texte: string) => {
  if (process.env.ATT_TRACE) process.stderr.write(`[attaque] ${texte}\n`);
};

/** Le pool de l'application, avec ses vrais délais, limité au schéma du test. */
async function fabrique(): Promise<StockageAttaque> {
  const schema = await creerSchemaDeTest();
  const url = new URL(URL_TEST!);
  url.searchParams.set('options', `-c search_path=${schema.schema}`);
  const stockage = creerStockagePostgres(creerPoolPostgres(url.href, { journal: { error: () => undefined } }));
  return {
    stockage,
    acces: { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: url.href },
    fermer: async () => {
      await stockage.fermer();
      await schema.fermer();
    },
  };
}

decrireSiPostgres('PostgreSQL', () => {
  suiteAttaque(fabrique);

  decrireSiPostgres('verrous, pool et processus, avec les vrais délais', () => {
    let base: StockageAttaque;
    let dossier: string;
    let temoin: Temoin;
    const journal = { info: () => undefined, error: () => undefined };
    const muet = () => new Promise<never>(() => undefined);
    const ouvrir = (dessous: Stockage, avec: Temoin = temoin) =>
      creerStockageJournalise(dessous, { cles: clesAttaque, temoin: avec, journal });
    const temoinMuet = (): Temoin => ({
      ajouter: muet,
      lire: muet,
      dernier: muet,
      toutLire: muet,
      confirmer: muet,
      dernierConfirme: muet,
    });
    const preparer = async (nombre: number) => {
      const ids = Array.from({ length: nombre }, (_, i) => `att-p${i}`);
      await insererUsagers(base.stockage, ...ids.map((id) => usagerDeTest(id)));
      for (const id of ids) await accorderConsentement(id, 'sante', 'fr', { stockage: base.stockage });
      return ids;
    };
    const refus = (resultats: PromiseSettledResult<unknown>[]) =>
      resultats.flatMap((r) => (r.status === 'rejected' ? [String((r.reason as Error).message)] : []));

    beforeEach(async () => {
      base = await fabrique();
      dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-attaque-'));
      temoin = creerTemoinDossier(dossier, clesAttaque);
      await ouvrir(base.stockage).battre();
    });
    afterEach(async () => {
      await base.fermer();
      await rm(dossier, { recursive: true, force: true });
    });

    it('DÉFAUT CORRIGÉ · témoin lent mais sous son délai (4 s) : un retrait n’est jamais refusé parce qu’un autre écrit', async () => {
      const [a, b, coach] = (await preparer(3)) as [string, string, string];
      const quand = new Date().toISOString();
      await base.stockage.transaction((d) =>
        d.affectations.inserer({
          id: 'att-suivi',
          coachId: coach,
          athleteId: a,
          statut: 'active',
          proposeeParId: coach,
          proposeeLe: quand,
          repondueLe: quand,
          termineeLe: null,
        }),
      );
      await definirPartagesSuivi(a, 'att-suivi', ['journal', 'plans', 'tests'], { stockage: base.stockage });
      const lent: Temoin = {
        ...temoin,
        ajouter: (e) => attendre(4000).then(() => temoin.ajouter(e)),
        lire: (n) => attendre(4000).then(() => temoin.lire(n)),
      };
      const stockage = ouvrir(base.stockage, lent);
      const resultats = await Promise.allSettled([
        definirPartagesSuivi(a, 'att-suivi', [], { stockage }),
        attendre(300).then(() => retirerConsentement(b, 'sante', { stockage })),
      ]);
      expect(refus(resultats)).toEqual([]);
    }, 90_000);

    it('DÉFAUT CORRIGÉ · témoin muet : douze retraits ne doivent pas prendre toutes les connexions de l’application', async () => {
      const ids = await preparer(12);
      const stockage = ouvrir(base.stockage, temoinMuet());
      const retraits = Promise.allSettled(ids.map((id) => retirerConsentement(id, 'sante', { stockage })));
      await attendre(200);
      // Une page ordinaire, sans rapport avec une révocation.
      const page = await Promise.allSettled([base.stockage.lire((d) => d.usagers.parId(ids[0]!))]);
      const refuses = refus(await retraits);
      expect({ page: refus(page), retraits: refuses }).toEqual({ page: [], retraits: [] });
    }, 110_000);

    it('DÉFAUT CORRIGÉ · 300 retraits simultanés, témoin en bon état : sans journal ils passent, avec lui aussi', async () => {
      const ids = await preparer(300);
      const lancer = async (stockage: Stockage, type: 'sante' | 'recuperation') => {
        const debut = performance.now();
        const resultats = await Promise.allSettled(ids.map((id) => retirerConsentement(id, type, { stockage })));
        const refuses = refus(resultats);
        tracer(`300 retraits (${type}) : ${Math.round(performance.now() - debut)} ms, ${refuses.length} refus`);
        return [...new Set(refuses)];
      };
      // Référence, sur les mêmes comptes et le même pool : sans journal, aucun refus.
      for (const id of ids) await accorderConsentement(id, 'recuperation', 'fr', { stockage: base.stockage });
      expect(await lancer(base.stockage, 'recuperation')).toEqual([]);
      expect(await lancer(ouvrir(base.stockage), 'sante')).toEqual([]);
    }, 90_000);

    it('TIENT · orpheline adoptée par un autre pendant que sa personne agit : interblocage rejoué, rien de perdu', async () => {
      const ids = await preparer(6);
      const [a] = ids as [string];
      await accorderConsentement(a, 'recuperation', 'fr', { stockage: base.stockage });
      const coupe: Stockage = {
        ...base.stockage,
        transaction: (action) =>
          base.stockage.transaction(async (d: Depots) => {
            await action(d);
            throw new Error('coupure');
          }),
      };
      await expect(retirerConsentement(a, 'sante', { stockage: ouvrir(coupe) })).rejects.toThrow('coupure');
      const stockage = ouvrir(base.stockage);
      const resultats = await Promise.allSettled([
        retirerConsentement(a, 'recuperation', { stockage }),
        ...ids.slice(1).map((id) => retirerConsentement(id, 'sante', { stockage })),
      ]);
      expect(refus(resultats)).toEqual([]);
      expect(await stockage.controler()).toBeNull();
      const restants = await base.stockage.lire((d) => d.consentements.de(a));
      expect(restants.filter((c) => c.retireLe === null)).toEqual([]);
    }, 60_000);

    it('trois processus concurrents, tués et relancés : la reprise documentée suffit', async () => {
      const ids = await preparer(3);
      const env = {
        ...base.acces,
        RUNAX_REVOCATIONS_CLE: CLE_ATTAQUE.toString('base64'),
        RUNAX_REVOCATIONS_DOSSIER: dossier,
      };
      const lancer = (id: string) => lancerEnfant(ENFANT, { ...env, ATT_COMPTE: id });
      const enfants = ids.map(lancer);
      const stockage = ouvrir(base.stockage);
      try {
        for (let tour = 0; tour < 9; tour++) {
          const i = tour % 3;
          const cible = enfants[i]!;
          const limite = Date.now() + 15_000;
          while (!cible.sortie().includes('retire 2') && Date.now() < limite) await attendre(3);
          await attendre(tour * 2);
          cible.enfant.kill('SIGKILL');
          await cible.fini;
          expect(cible.erreurs()).toBe('');
          enfants[i] = lancer(ids[i]!);
        }
      } finally {
        for (const e of enfants) e.enfant.kill('SIGKILL');
        await Promise.all(enfants.map((e) => e.fini));
      }
      await attendre(300);
      const avant = await stockage.controler();
      await stockage.resoudre();
      tracer(`trois processus, après la dernière mort : ${avant ?? 'concordent'}`);
      expect(await stockage.controler()).toBeNull();
    }, 110_000);
  });
});
