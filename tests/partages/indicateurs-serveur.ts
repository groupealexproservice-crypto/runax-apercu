/**
 * Indicateurs de l'équipe lus sur les deux stockages : qui les lit, ce qu'ils comptent et ce qu'ils laissent dehors
 * (exemples, Strava, comptes supprimés). Aucun ne dit de qui il s'agit.
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import type { SortieValidee } from '@/lib/domain/sorties';
import { creerCampagne, publierCampagne, rejoindreCampagne } from '@/lib/serveur/campagnes';
import { cloreSemainesEchues } from '@/lib/serveur/contributions';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIndicateurs } from '@/lib/serveur/indicateurs';
import { creerSortie } from '@/lib/serveur/journal';
import type { ReceptionStockee } from '@/lib/serveur/modele-decrit';
import {
  approuverPartenariat,
  confirmer,
  creerMarque,
  enregistrerAvantage,
  lireCode,
  modifierPartenariat,
  noterUtilisations,
  proposerPartenariat,
  signerAccord,
} from '@/lib/serveur/partenaires';
import { SAISIE } from './campagnes-serveur';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const COURSE: SortieValidee = {
  date: '2026-12-03',
  type: 'facile',
  sport: 'course',
  terrain: null,
  titre: 'Sortie d’essai',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: 'Note privée.',
  ressenti: '',
  rpe: 4,
};

export function suiteIndicateursServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (jour: string) => ({ stockage, maintenant: new Date(`${jour}T15:00:00Z`) });
  const lire = (jour = '2026-12-25') => lireIndicateurs(EQUIPE, le(jour));
  const inscrire = (id: string, jour: string, confirme = true) =>
    insererUsagers(stockage, {
      ...usagerDeTest(id, `test-${id}`, `${jour}T15:00:00.000Z`),
      ...(confirme ? {} : { courrielVerifieLe: null }),
    });
  const courir = (
    usagerId: string,
    champs: Partial<SortieValidee> = {},
    origine: Parameters<typeof creerSortie>[2] = 'saisie',
  ) => {
    const sortie = { ...COURSE, ...champs };
    return creerSortie(usagerId, sortie, origine, le(sortie.date));
  };

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await inscrire('equipe', '2026-01-10');
  });
  afterEach(() => base.fermer());

  it('se refuse à toute autre personne que l’équipe', async () => {
    for (const vue of [
      { usagerId: 'equipe', estAdmin: false },
      { usagerId: null, estAdmin: false },
    ]) {
      await expect(lireIndicateurs(vue, le('2026-12-25'))).rejects.toThrow(/réservé à l’équipe/);
    }
  });

  it('sans rien à compter, dit zéro personne sur zéro, et aucune ligne', async () => {
    expect(await lire()).toEqual({
      leJour: '2026-12-25',
      adresses: { nombre: 0, sur: 0 },
      activation: { nombre: 0, sur: 0 },
      retour: [],
      actifs: { nombre: 0, sur: 1 },
      semaines: [],
      doublons: 0,
      messages: { nombre: 0, sur: 0 },
      codes: [],
    });
  });

  it('suit les nouveaux comptes : adresse confirmée, première course, retour', async () => {
    // Quatre-vingt-dix jours comptés à rebours du 25 décembre : du 27 septembre à aujourd'hui.
    await inscrire('trop-ancien', '2026-09-26');
    await inscrire('limite', '2026-09-27');
    await inscrire('ana', '2026-12-02');
    await inscrire('bo', '2026-12-02', false);
    await courir('ana', { date: '2026-12-08' });
    await courir('ana', { date: '2026-12-10' });
    await courir('bo', { date: '2026-12-11' });
    const lu = await lire();
    expect(lu.adresses).toEqual({ nombre: 2, sur: 3 });
    expect(lu.activation).toEqual({ nombre: 1, sur: 3 });
    expect(lu.retour).toEqual([
      { mois: '2026-12', comptes: 2, j7: { nombre: 2, sur: 2 }, j28: { nombre: 0, sur: 0 } },
      { mois: '2026-09', comptes: 2, j7: { nombre: 0, sur: 2 }, j28: { nombre: 0, sur: 2 } },
    ]);
    expect(lu.actifs).toEqual({ nombre: 2, sur: 5 });
    expect(JSON.stringify(lu)).not.toMatch(/ana|bo\b|limite|Note privée|example\.test/);
  });

  it('un membre actif a noté une activité dans les vingt-huit derniers jours, d’où qu’elle vienne sauf de Strava', async () => {
    for (const id of ['ana', 'bo', 'cleo', 'dan']) await inscrire(id, '2026-01-10');
    await courir('ana', { date: '2026-11-27' });
    await courir('bo', { date: '2026-11-28', sport: 'marche' });
    await courir('cleo', { date: '2026-12-24' }, 'strava');
    await courir('dan', { date: '2026-12-26' });
    expect((await lire()).actifs).toEqual({ nombre: 1, sur: 5 });
    expect((await lire('2026-12-26')).actifs).toEqual({ nombre: 1, sur: 5 });
    expect((await lire('2026-12-24')).actifs).toEqual({ nombre: 2, sur: 5 });
  });

  it('dernière semaine close de chaque challenge, sans les exemples ; une sortie arrivée deux fois compte une fois', async () => {
    const avant = le('2026-11-25');
    const ouvrir = async (champs: Partial<typeof SAISIE>) => {
      const id = await creerCampagne(EQUIPE, { ...SAISIE, ...champs }, avant);
      await publierCampagne(EQUIPE, id, avant);
      return id;
    };
    const vrai = await ouvrir({});
    const second = await ouvrir({ slug: 'second-d-essai', titreFr: 'Second d’essai', debut: '2026-12-08' });
    const exemple = await ouvrir({ slug: 'exemple', titreFr: 'Exemple' });
    await stockage.transaction((d) => d.campagnes.modifier({ id: exemple }, { demonstration: true }));
    for (const id of ['ana', 'bo']) {
      await inscrire(id, '2026-11-01');
      for (const campagneId of [vrai, second, exemple]) {
        await rejoindreCampagne(id, campagneId, 'fr', le('2026-12-01'));
      }
    }
    await courir('ana');
    await courir('ana', { date: '2026-12-09' });
    await courir('ana', { date: '2026-12-09', distanceM: 5020, dureeS: 1805 }, 'fichier');
    expect((await lire('2026-12-08')).semaines).toEqual([]);
    await cloreSemainesEchues(le('2026-12-17'));
    const lu = await lire('2026-12-17');
    expect(lu.semaines).toEqual([
      {
        campagneId: vrai,
        titre: SAISIE.titreFr,
        numero: 2,
        debut: '2026-12-07',
        fin: '2026-12-13',
        part: { nombre: 1, sur: 2 },
      },
      expect.objectContaining({ campagneId: second, numero: 1, part: { nombre: 1, sur: 2 } }),
    ]);
    expect(lu.doublons).toBe(1);
  });

  it('codes d’un partenaire : lus par des personnes, et l’usage que la marque déclare ; jamais une marque d’exemple', async () => {
    const avant = le('2026-12-01');
    const campagneId = await creerCampagne(EQUIPE, SAISIE, avant);
    await publierCampagne(EQUIPE, campagneId, avant);
    const marqueId = await creerMarque(
      EQUIPE,
      { nom: 'Marque d’essai', site: '', presentationFr: 'Présentation.', presentationEn: 'Presentation.' },
      {},
      avant,
    );
    await signerAccord(EQUIPE, marqueId, { accordLe: '2026-11-20', accordReference: 'Dossier d’essai' }, avant);
    const partenariatId = await proposerPartenariat(EQUIPE, marqueId, campagneId, avant);
    await modifierPartenariat(EQUIPE, partenariatId, { texteFr: 'Texte.', texteEn: 'Text.', brief: '' }, avant);
    await approuverPartenariat(EQUIPE, partenariatId, avant);
    const avantageId = await enregistrerAvantage(
      EQUIPE,
      partenariatId,
      null,
      {
        titreFr: 'Dix pour cent',
        titreEn: 'Ten per cent',
        conditionsFr: 'Une fois.',
        conditionsEn: 'Once.',
        code: 'ESSAI-10',
        debut: '2026-12-01',
        fin: '2026-12-31',
        acces: 'inscrits',
      },
      avant,
    );
    await confirmer(EQUIPE, { type: 'avantage', id: avantageId, confirme: true }, avant);
    await inscrire('ana', '2026-11-01');
    await rejoindreCampagne('ana', campagneId, 'fr', le('2026-12-02'));
    const ligne = { marqueId, marque: 'Marque d’essai', avantage: 'Dix pour cent' };
    expect((await lire()).codes).toEqual([{ ...ligne, lus: 0, declares: null, declaresLe: null }]);
    await lireCode('ana', avantageId, le('2026-12-03'));
    await noterUtilisations(EQUIPE, avantageId, '7', le('2026-12-20'));
    expect((await lire()).codes).toEqual([{ ...ligne, lus: 1, declares: 7, declaresLe: '2026-12-20T15:00:00.000Z' }]);
    await stockage.transaction((d) => d.marques.modifier({ id: marqueId }, { demonstration: true }));
    expect((await lire()).codes).toEqual([]);
  });

  it('messages des services : appliqués, sur ceux qui devaient l’être ; un abandon reste un échec', async () => {
    const message = (id: string, champs: Partial<ReceptionStockee>): ReceptionStockee => ({
      id,
      fournisseur: 'essai',
      evenementId: `evenement-${id}`,
      usagerId: null,
      geste: 'activite',
      emisLe: '2026-12-20T10:00:00.000Z',
      contenu: null,
      statut: 'appliquee',
      raison: null,
      essais: 1,
      prochainEssaiLe: null,
      recueLe: '2026-12-20T10:00:00.000Z',
      traiteeLe: '2026-12-20T10:00:01.000Z',
      ...champs,
    });
    await stockage.transaction(async (d) => {
      for (const id of ['a', 'b', 'c']) await d.receptions.inserer(message(id, {}));
      await d.receptions.inserer(message('d', { statut: 'echec', raison: 'erreur' }));
      await d.receptions.inserer(message('e', { statut: 'ignoree', raison: 'abandon' }));
      await d.receptions.inserer(message('f', { statut: 'ignoree', raison: 'plus-ancien' }));
      await d.receptions.inserer(
        message('g', { statut: 'attente', prochainEssaiLe: '2026-12-20T10:05:00.000Z', traiteeLe: null }),
      );
    });
    expect((await lire()).messages).toEqual({ nombre: 3, sur: 5 });
  });
}
