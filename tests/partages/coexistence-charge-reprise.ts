/**
 * La charge partagée d'une sortie et la reprise après sauvegarde, dans le même scénario et sur chaque stockage (registre
 * nº 46, commentaire 8141169026) : la copie est prise pendant que le coach lit 520 points, puis la personne reprend son
 * partage. Restaurée, cette copie ne sait rien du retrait : elle garde les lignes, et n'ouvre rien à personne.
 *
 * Deux choses à ne pas confondre : ce qui est conservé (lu dans les données brutes de la copie) et ce qui peut être lu
 * (demandé aux services de l'application). Données fictives : le jeu commun, et les deux comptes du scénario.
 */
import { cp, mkdtemp, rm, truncate } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Stockage } from '@/lib/serveur/depots';
import { sortiePourLecteur } from '@/lib/serveur/journal';
import type { Donnees } from '@/lib/serveur/modele';
import { objectifDe } from '@/lib/serveur/objectifs';
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import { deriverCles, type ClesRevocations } from '@/lib/serveur/revocations/journal';
import { evaluerPreuve } from '@/lib/serveur/revocations/preuve';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier, nomDEntree } from '@/lib/serveur/revocations/temoin';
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

    it.each<[string, number]>([
      ['sans changement de clé', 1],
      ['clé du journal changée entre la sauvegarde et le retrait', 2],
      ['rotation K1 → K2 → K3', 3],
    ])(
      'la personne garde ses 520 points partout ; son coach ne les relit ni sur la source, ni dans la copie : %s',
      async (_, version) => {
        // Le journal des révocations (migration 0036) écrit chaque retrait dans la base et hors d'elle.
        const [k1, k2] = [Buffer.alloc(32, 7), Buffer.alloc(32, 8)];
        const avantChangement = deriverCles(k1);
        const k3 = Buffer.alloc(32, 9);
        const ouverture = '2026-12-20T10:00:00.000Z';
        const coupure = '2026-12-20T10:02:00.000Z';
        let heure = ouverture;
        const cles = version > 1 ? deriverCles(k2, [k1]) : avantChangement;
        const finales = version === 3 ? deriverCles(k3, [k2, k1]) : cles;
        const lignes: string[] = [];
        const journaliser = (dessous: Stockage, avec: ClesRevocations = cles) =>
          creerStockageJournalise(dessous, {
            ...{ cles: avec, temoin: creerTemoinDossier(temoin, avec) },
            horloge: () => new Date(heure),
            journal: { info: (ligne: string) => void lignes.push(ligne), error: () => {} },
          });
        const retraits = async (lu: Stockage) =>
          (await lu.lire((d) => d.revocations.liste())).filter((r) => r.type === 'partage').length;
        const source = journaliser(service.stockage);
        const premiere = journaliser(service.stockage, avantChangement);
        await premiere.battre();
        const depart = etapesChargeObjectif(premiere);
        const { options, ...etapes } = etapesChargeObjectif(source);

        // 1. En service : 520 points avant et après la liaison, pour la personne et pour son coach, sans doublon.
        const ids = await depart.preparer();
        expect(await depart.relever()).toEqual(MONTREE);
        await depart.relier(ids);
        expect(await depart.relever()).toEqual(MONTREE);

        // 2. La copie est prise ici, partage ouvert ; la personne le reprend ensuite.
        await service.sauvegarder();
        const auMoment = await service.brut();
        expect(await etapes.relever()).toEqual(MONTREE);
        const anciennes = lireAncres(lignes.join('\n')).ancres;
        expect(anciennes.at(-1)?.le).toBe(ouverture);
        heure = '2026-12-20T10:01:00.000Z';
        await etapes.retirer();
        expect(await etapes.relever()).toEqual(RETIREE);
        expect(await retraits(source)).toBe(1);

        // 3. Restaurée, la copie est fermée à tout serveur, et ignore le retrait. Le témoin gardé hors d'elle le sait.
        const copie = await service.restaurer();
        expect(await copie.servir()).toEqual(QUARANTAINE);
        expect(await retraits(copie.stockage)).toBe(0);
        expect(await journaliser(copie.stockage).controler()).toMatch(/^base plus ancienne que son témoin \(1 entrée/);

        // La coupure est fixée avant le scénario, indépendamment du battement reçu.
        heure = '2026-12-20T10:02:00.000Z';
        const fin = journaliser(service.stockage, finales);
        expect(await fin.battre({ force: true })).toBe(true);
        const { ancres } = lireAncres(lignes.join('\n'));
        expect(ancres.at(-1)?.le).toBe(coupure);
        const manquantes =
          version === 3
            ? [deriverCles(k3, [k2]), deriverCles(k3, [k1]), deriverCles(k2, [k1])]
            : version === 2
              ? [deriverCles(k2), avantChangement]
              : [deriverCles(k2)];
        const tronque = await mkdtemp(path.join(os.tmpdir(), 'runax-tronque-'));
        const temoinVide = await mkdtemp(path.join(os.tmpdir(), 'runax-vide-'));
        try {
          await cp(temoin, tronque, { recursive: true });
          const numero = ancres.at(-1)!.numero;
          await truncate(path.join(tronque, nomDEntree(numero)), 1);
          for (const jeu of [anciennes, ancres]) {
            for (const dossier of [temoin, tronque, temoinVide]) {
              const juger = async (avec: ClesRevocations) => {
                const lecture = await creerTemoinDossier(dossier, avec).toutLire();
                return evaluerPreuve(copie.stockage, lecture, jeu, avec, coupure);
              };
              const support = creerTemoinDossier(dossier, finales);
              const controle = creerStockageJournalise(copie.stockage, {
                cles: finales,
                temoin: support,
                ancre: jeu.at(-1)!,
              });
              expect(await controle.controler()).not.toBeNull();
              const verdict = await juger(finales);
              if (dossier === tronque) {
                expect((await support.toutLire()).illisibles).toEqual([numero]);
                expect(verdict).toMatchObject({ complete: false, prouveJusquA: null, depuisLaCopie: [] });
              } else if (dossier === temoinVide) {
                expect((await support.toutLire()).entrees).toEqual([]);
                expect(verdict).toMatchObject({ complete: false, prouveJusquA: null, depuisLaCopie: [] });
              } else {
                // Le témoin conserve le retrait même si l'ancre ne garantit pas la fin de la période.
                expect(verdict.depuisLaCopie.filter((e) => e.type === 'partage').map((e) => e.le)).toEqual([
                  '2026-12-20T10:01:00.000Z',
                ]);
                expect(verdict).toMatchObject(
                  jeu === ancres
                    ? { complete: true, motifs: [], prouveJusquA: coupure }
                    : {
                        complete: false,
                        motifs: ['retraits inconnus entre la dernière ancre et la coupure'],
                        prouveJusquA: ouverture,
                      },
                );
              }
              for (const incompletes of manquantes) {
                const refus = await juger(incompletes).catch((erreur: Error) => erreur.message);
                if (typeof refus === 'string') expect(refus).toBe('Confirmation fausse.');
                else expect(refus).toMatchObject({ complete: false, prouveJusquA: null, depuisLaCopie: [] });
              }
              expect(await copie.servir()).toEqual(QUARANTAINE);
              expect(await etapes.relever(copie.stockage)).toEqual(RETIREE);
            }
          }
          for (const incompletes of manquantes)
            expect(await journaliser(copie.stockage, incompletes).controler()).not.toBeNull();
          // Témoin intact, mais relu avec une clé qui ne l’a pas signé : aucune preuve, copie toujours fermée.
          const autreCle = deriverCles(Buffer.alloc(32, 4));
          const lectureAutre = await creerTemoinDossier(temoin, autreCle)
            .toutLire()
            .catch((erreur: Error) => erreur.message);
          expect(lectureAutre).toBe('Confirmation fausse.');
          const controleAutre = await creerStockageJournalise(copie.stockage, {
            cles: autreCle,
            temoin: creerTemoinDossier(temoin, autreCle),
            ancre: ancres.at(-1)!,
          })
            .controler()
            .catch((erreur: Error) => erreur.message);
          expect(controleAutre).not.toBeNull();
          expect(await copie.servir()).toEqual(QUARANTAINE);
          expect(await etapes.relever(copie.stockage)).toEqual(RETIREE);
          // Preuve locale : le retrait est dans la source. Preuve durable indépendante : le témoin le porte, pas la copie.
          expect(await retraits(source)).toBe(1);
          expect(await retraits(copie.stockage)).toBe(0);
          expect((await creerTemoinDossier(temoin, finales).toutLire()).entrees.some((e) => e.type === 'partage')).toBe(
            true,
          );
          // Un témoin introuvable ne se lit pas : aucun verdict, et la copie reste refusée.
          const introuvable = creerTemoinDossier(path.join(temoinVide, 'introuvable'), finales);
          await expect(introuvable.toutLire()).rejects.toThrow();
          const sansTemoin = { cles: finales, temoin: introuvable, ancre: ancres.at(-1)! };
          expect(await creerStockageJournalise(copie.stockage, sansTemoin).controler()).not.toBeNull();
          expect(await etapes.relever(copie.stockage)).toEqual(RETIREE);
        } finally {
          await rm(tronque, { recursive: true, force: true });
          await rm(temoinVide, { recursive: true, force: true });
        }
        expect(await copie.servir()).toEqual(QUARANTAINE);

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
        expect(await retraits(fin)).toBe(1);
      },
      120_000,
    );
  });
}
