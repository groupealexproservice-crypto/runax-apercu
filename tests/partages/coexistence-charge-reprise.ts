/**
 * La charge partagée d'une sortie et la reprise après sauvegarde, dans le même scénario et sur chaque stockage (registre
 * nº 46, commentaire 8141169026) : la copie est prise pendant que le coach lit 520 points, puis la personne reprend son
 * partage. Restaurée, cette copie ne sait rien du retrait : elle garde les lignes, et n'ouvre rien à personne.
 * Le scénario est joué deux fois : la clé du journal des révocations reste la même, ou change entre la copie et le retrait.
 *
 * Deux choses à ne pas confondre : ce qui est conservé (lu dans les données brutes de la copie) et ce qui peut être lu
 * (demandé aux services de l'application). Données fictives : le jeu commun, et les deux comptes du scénario.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Stockage } from '@/lib/serveur/depots';
import { sortiePourLecteur } from '@/lib/serveur/journal';
import type { Donnees } from '@/lib/serveur/modele';
import { objectifDe } from '@/lib/serveur/objectifs';
import { deriverCles, rangDeCle, type ClesRevocations } from '@/lib/serveur/revocations/journal';
import { evaluerPreuve } from '@/lib/serveur/revocations/preuve';
import { creerStockageJournalise, lireAncres } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import { A, COACH, etapesChargeObjectif, MONTREE, RETIREE, SUIVI } from './charge-objectif-partage';
import { LECTURES_DU_COACH, vide } from './sec2-lectures-tiers';
import { nombres, perdues } from './sec2-reprise';
import type { StockageDeTest } from './stockages';

/** Ce qu'un serveur lancé sur ces données obtiendrait. */
export interface EssaiServeur {
  lecture: string;
  ecriture: string;
}

/** La copie restaurée, vue par la commande de reprise (`stockage`), telle qu'elle est gardée (`brut`) et par un serveur. */
export interface CopieIsolee {
  stockage: Stockage;
  brut(): Promise<Donnees>;
  servir(): Promise<EssaiServeur>;
}

/** Une application en service, sa sauvegarde chiffrée prise maintenant, et la restauration de cette sauvegarde. */
export interface EnService extends StockageDeTest {
  brut(): Promise<Donnees>;
  sauvegarder(): Promise<void>;
  restaurer(): Promise<CopieIsolee>;
}

/** Le jeu commun, sans sa ligne d'exemple au journal des révocations : l'application ouvre elle-même le sien. */
export const donneesEnService = (): Donnees => ({ ...genererDonneesFictives(5), revocations: [] });

const QUARANTAINE: EssaiServeur = { lecture: 'quarantaine', ecriture: 'quarantaine' };

/** Clés fictives du journal des révocations : celle d'avant la copie, et celle qui la remplace. */
const [ANCIENNE, NOUVELLE] = [7, 8].map((octet) => Buffer.alloc(32, octet)) as [Buffer, Buffer];
const AVANT_LA_COPIE = deriverCles(ANCIENNE);
const CAS = [
  { cas: 'même clé du journal', auRetrait: AVANT_LA_COPIE, rangs: [0, 0] },
  { cas: 'clé du journal changée après la copie', auRetrait: deriverCles(NOUVELLE, [ANCIENNE]), rangs: [1, 0] },
];

/** Lire puis écrire, comme le ferait un serveur : le nombre de comptes, ou la raison du refus. */
export async function essayerServeur(stockage: Stockage): Promise<EssaiServeur> {
  const essayer = (action: Promise<number>) =>
    action.then(
      (nombre) => `${nombre} compte(s)`,
      (erreur: Error) => (/quarantaine/.test(erreur.message) ? 'quarantaine' : erreur.message),
    );
  return {
    lecture: await essayer(stockage.lire((d) => d.usagers.compter())),
    ecriture: await essayer(stockage.transaction((d) => d.usagers.compter())),
  };
}

export function suiteCoexistenceChargeReprise(lancer: () => Promise<EnService>): void {
  describe('charge partagée, retrait, puis reprise d’une copie d’avant le retrait', () => {
    let service: EnService;
    let temoin: string;
    beforeEach(async () => {
      service = await lancer();
      temoin = await mkdtemp(path.join(os.tmpdir(), 'runax-temoin-'));
    }, 60_000);
    afterEach(async () => {
      await service.fermer();
      await rm(temoin, { recursive: true, force: true });
    });

    it.each(CAS)(
      '$cas : 520 points gardés, plus rien pour le coach, copie fermée',
      async ({ auRetrait, rangs }) => {
        // Le journal des révocations (migration 0036) écrit chaque retrait dans la base et hors d'elle.
        const lignes: string[] = [];
        const journaliser = (dessous: Stockage, cles: ClesRevocations) =>
          creerStockageJournalise(dessous, {
            ...{ cles, temoin: creerTemoinDossier(temoin, cles) },
            journal: { info: (ligne) => void lignes.push(ligne), error: () => {} },
          });
        const retraits = async (lu: Stockage) =>
          (await lu.lire((d) => d.revocations.liste())).filter((r) => r.type === 'partage').length;
        // Changer de clé, c'est relancer l'application : les étapes gardent la même source, et la clé change dessous.
        let application = journaliser(service.stockage, AVANT_LA_COPIE);
        const source: Stockage = {
          ...service.stockage,
          lire: (action) => application.lire(action),
          transaction: (action) => application.transaction(action),
        };
        await application.battre();
        const { options, ...etapes } = etapesChargeObjectif(source);

        // 1. En service : 520 points avant et après la liaison, pour la personne et pour son coach, sans doublon.
        const ids = await etapes.preparer();
        expect(await etapes.relever()).toEqual(MONTREE);
        await etapes.relier(ids);
        expect(await etapes.relever()).toEqual(MONTREE);

        // 2. La copie est prise ici, partage ouvert ; la personne le reprend ensuite.
        await service.sauvegarder();
        const auMoment = await service.brut();
        application = journaliser(service.stockage, auRetrait);
        await etapes.retirer();
        expect(await etapes.relever()).toEqual(RETIREE);
        expect(await retraits(source)).toBe(1);

        // 3. Restaurée, la copie est fermée à tout serveur, et ignore le retrait. Le témoin gardé hors d'elle le sait.
        const copie = await service.restaurer();
        expect(await copie.servir()).toEqual(QUARANTAINE);
        expect(await retraits(copie.stockage)).toBe(0);
        expect(await journaliser(copie.stockage, auRetrait).controler()).toMatch(
          /^base plus ancienne que son témoin \(1 entrée/,
        );

        // La preuve : avec toutes les clés, le retrait est retrouvé. S'il en manque une, rien n'est prouvé, et c'est dit.
        await application.battre({ force: true });
        const { ancres } = lireAncres(lignes.join('\n'));
        const prouver = async (cles: ClesRevocations) => {
          const lecture = await creerTemoinDossier(temoin, cles)
            .toutLire()
            .catch(() => ({ entrees: [], illisibles: [1], confirme: 0 }));
          return evaluerPreuve(copie.stockage, lecture, ancres, cles, ancres.at(-1)!.le);
        };
        const preuve = await prouver(auRetrait);
        expect(preuve).toMatchObject({ complete: true, motifs: [] });
        expect(preuve.depuisLaCopie.filter((e) => e.type === 'partage')).toHaveLength(1);
        expect(await prouver(deriverCles(NOUVELLE))).toMatchObject({
          complete: false,
          prouveJusquA: null,
          depuisLaCopie: [],
        });
        const journal = await source.lire((d) => d.revocations.liste());
        expect([journal[0]!, journal.at(-1)!].map((ligne) => rangDeCle(auRetrait, ligne))).toEqual(rangs);

        // 4. Conservation : chaque ligne est là. Seul le partage a déjà changé : aucun ne revient ouvert.
        const avant = await copie.brut();
        expect(nombres(avant)).toEqual(nombres(auMoment));
        expect(avant.sorties).toEqual(auMoment.sorties);
        expect(avant.objectifsCourse).toEqual(auMoment.objectifsCourse);
        expect(avant.objectifsCourse?.find((o) => o.id === ids.objectif)).toMatchObject({ usagerId: A });
        expect(auMoment.partagesSuivi?.filter((p) => p.usagerId === A && p.retireLe === null)).toHaveLength(1);
        expect(avant.partagesSuivi?.filter((p) => p.retireLe === null)).toEqual([]);
        expect(await etapes.relever(copie.stockage)).toEqual(RETIREE);

        // 5. Accès fermés : le coach n'a plus rien à lire de cette personne, qui garde sa charge et son résultat.
        await fermerAcces(copie.stockage, { maintenant: options().maintenant });
        const apres = await copie.brut();
        const { sessions, jetons, coachs, clubInvitations, marqueAcces } = nombres(avant);
        expect(perdues(avant, apres)).toEqual({ sessions, jetons, coachs, clubInvitations, marqueAcces });
        expect([avant, apres].map((d) => d.affectations?.find((a) => a.id === SUIVI)?.statut)).toEqual([
          'active',
          'terminee',
        ]);
        expect(apres.sorties.filter((s) => s.auteurId === A)).toEqual(avant.sorties.filter((s) => s.auteurId === A));
        expect(apres.objectifsCourse).toEqual(avant.objectifsCourse);
        const lus = options(copie.stockage);
        expect(await etapes.relever(copie.stockage)).toEqual(RETIREE);
        expect(await objectifDe(A, ids.objectif, lus)).toMatchObject({ sortie: { id: ids.course } });
        expect(await sortiePourLecteur({ id: COACH, estAdmin: false }, ids.course, lus)).toBeNull();
        for (const [nom, lire] of Object.entries(LECTURES_DU_COACH)) {
          expect(vide(await lire(COACH, A, lus)), nom).toBe(true);
        }

        // 6. Fermer les accès n'ouvre pas la copie à un serveur, et rien de tout cela n'a touché la source.
        expect(await copie.servir()).toEqual(QUARANTAINE);
        expect(await etapes.relever()).toEqual(RETIREE);
        expect(await retraits(source)).toBe(1);
      },
      120_000,
    );
  });
}
