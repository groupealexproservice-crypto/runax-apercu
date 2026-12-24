/**
 * Connecteurs, joués sur les deux stockages : un message reçu dix fois ne compte qu'une fois, corrections et suppressions
 * suivent, dans n'importe quel ordre ; ce que la personne a corrigé ou supprimé l'emporte ; un échec se reprend.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lireEvenement, type EvenementRecu } from '@/lib/domain/connecteurs';
import { creerCampagne, publierCampagne, rejoindreCampagne } from '@/lib/serveur/campagnes';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { connecterCompte, connecterEssai, etatConnexions, retirerAcces } from '@/lib/serveur/connexions';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie, journalDe, modifierSortie, supprimerSortie } from '@/lib/serveur/journal';
import type { SortieStockee } from '@/lib/serveur/modele';
import {
  abandonnerReception,
  receptionsPourEquipe,
  recevoirEvenement,
  relancerReception,
  traiterReceptionsDues,
} from '@/lib/serveur/receptions';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import { SAISIE } from './campagnes-serveur';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE = { usagerId: 'equipe', estAdmin: true };
/** Jeudi, 10 h à Montréal. */
const JEUDI = new Date('2026-12-10T15:00:00Z');
const apres = (minutes: number) => new Date(JEUDI.getTime() + minutes * 60_000);

const ACTIVITE = {
  id: 'a-1',
  nom: 'Sortie du matin',
  sport: 'running',
  debut: '2026-12-10T07:00:00-05:00',
  fuseau: 'America/Montreal',
  dureeS: 1500,
  distanceM: 5000,
  deniveleM: 40,
};

export function suiteConnecteursServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const options = (maintenant = JEUDI) => ({ stockage, maintenant });

  /** Message signé et lu par l'adresse de réception. `heure` : instant du changement chez le fournisseur. */
  function message(id: string, heure: string, champs: object = {}, type = 'activite.enregistree'): EvenementRecu {
    const emisLe = `2026-12-10T${heure}:00Z`;
    const brut = { id, compte: 'compte-ana', type, emisLe, activite: { ...ACTIVITE, ...champs } };
    const lu = lireEvenement(brut, JEUDI);
    if (lu === null) throw new Error(`Message d’essai illisible : ${id}`);
    return lu;
  }
  const envoyer = (evenement: EvenementRecu, maintenant = JEUDI) =>
    recevoirEvenement('essai', evenement, options(maintenant));
  const suppression = (id: string, heure: string) => message(id, heure, {}, 'activite.supprimee');

  const journal = async () => (await journalDe('ana', options())).map((s) => [s.titre, s.distanceM, s.dureeS]);
  const receptions = () => stockage.lire((d) => d.receptions.liste());
  const issues = async () => (await receptions()).map((r) => [r.evenementId, r.statut, r.raison]);
  const total = (campagneId: string) =>
    stockage.lire(async (d) => (await d.campagneCompteurs.trouver({ campagneId }))?.metres);

  async function challenge(): Promise<string> {
    const id = await creerCampagne(EQUIPE, SAISIE, options());
    await publierCampagne(EQUIPE, id, options());
    await rejoindreCampagne('ana', id, 'fr', options());
    return id;
  }

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('equipe'), usagerDeTest('ana'), usagerDeTest('bo'));
    await connecterCompte('ana', 'essai', 'compte-ana', options(new Date('2026-12-10T11:00:00Z')));
  });
  afterEach(() => base.fermer());

  describe('réception', () => {
    it('une activité entre au journal, privée ; le même message envoyé dix fois ne compte qu’une fois', async () => {
      const id = await challenge();
      const premier = message('evt-1', '12:30');
      expect(await envoyer(premier)).toBe('nouveau');
      for (let i = 0; i < 9; i += 1) expect(await envoyer(premier)).toBe('deja-recu');
      expect(await journalDe('ana', options())).toMatchObject([
        {
          titre: 'Sortie du matin',
          date: '2026-12-10',
          debutLe: '2026-12-10T12:00:00.000Z',
          distanceM: 5000,
          sport: 'course',
          origine: 'connecteur',
          partage: 'prive',
        },
      ]);
      expect(await total(id)).toBe(5000);
      expect(await issues()).toEqual([['evt-1', 'appliquee', null]]);
      // Traité, le message ne garde rien de l'activité.
      expect((await receptions())[0]).toMatchObject({ contenu: null, traiteeLe: JEUDI.toISOString() });
    });

    it('dix envois au même instant ne créent qu’une sortie', async () => {
      const id = await challenge();
      const reponses = await Promise.all(Array.from({ length: 10 }, () => envoyer(message('evt-1', '12:30'))));
      expect(reponses.filter((r) => r === 'nouveau')).toHaveLength(1);
      expect(await journal()).toHaveLength(1);
      expect(await total(id)).toBe(5000);
    });

    it('deux messages différents pour la même activité ne créent qu’une sortie', async () => {
      await Promise.all([envoyer(message('evt-1', '12:30')), envoyer(message('evt-2', '12:30'))]);
      expect(await journal()).toEqual([['Sortie du matin', 5000, 1500]]);
    });

    it('sans distance ou hors des bornes : laissée de côté, avec sa raison', async () => {
      await envoyer(message('evt-1', '12:30', { id: 'yoga', distanceM: 0 }));
      await envoyer(message('evt-2', '12:31', { id: 'erreur', distanceM: 900_000 }));
      expect(await journal()).toEqual([]);
      expect(await issues()).toEqual([
        ['evt-1', 'ignoree', 'sans-distance'],
        ['evt-2', 'ignoree', 'hors-limites'],
      ]);
    });

    it('la même course, importée d’un fichier puis reçue du connecteur, ne compte qu’une fois', async () => {
      const id = await challenge();
      const fichier = {
        date: '2026-12-10',
        type: 'facile',
        sport: 'course',
        terrain: null,
        titre: 'Fichier',
        distanceM: 5010,
        dureeS: 1504,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: null,
      } as const;
      const depart = { debutLe: '2026-12-10T12:00:05.000Z', fuseau: 'America/Montreal' };
      await creerSortie('ana', fichier, 'fichier', { ...options(), depart });
      // Une minute plus tard : à égalité de source, la première enregistrée est gardée.
      await envoyer(message('evt-1', '12:30'), apres(1));
      expect(await journal()).toHaveLength(2);
      expect(await total(id)).toBe(5010);
    });
  });

  describe('corrections et suppressions', () => {
    it('une correction suit au journal et au total, sans toucher aux mots de la personne', async () => {
      const id = await challenge();
      await envoyer(message('evt-1', '12:30'));
      const [sortie] = await journalDe('ana', options());
      if (!sortie) throw new Error('Sortie absente.');
      await modifierSortie(
        'ana',
        sortie.id,
        { ...sortie, type: 'longue', titre: 'Avec Bo', rpe: 6, notes: 'Belle vue' },
        options(),
      );
      await envoyer(
        message('evt-2', '13:00', { nom: 'Morning run', distanceM: 5200, dureeS: 1560, sport: 'trail_running' }),
      );
      expect(await journalDe('ana', options())).toMatchObject([
        {
          titre: 'Avec Bo',
          type: 'longue',
          rpe: 6,
          notes: 'Belle vue',
          distanceM: 5200,
          dureeS: 1560,
          terrain: 'sentier',
        },
      ]);
      expect(await total(id)).toBe(5200);
    });

    it('un message plus ancien que le dernier appliqué ne défait rien, même arrivé après', async () => {
      await envoyer(message('evt-2', '13:00', { distanceM: 5200 }));
      await envoyer(message('evt-1', '12:30'));
      expect(await journal()).toEqual([['Sortie du matin', 5200, 1500]]);
      expect(await issues()).toEqual([
        ['evt-2', 'appliquee', null],
        ['evt-1', 'ignoree', 'plus-ancien'],
      ]);
    });

    it('une suppression annoncée avant une correction, et arrivée après, n’efface pas la sortie', async () => {
      await envoyer(message('evt-1', '12:30'));
      await envoyer(message('evt-3', '14:00', { distanceM: 5300 }));
      await envoyer(suppression('evt-2', '13:00'));
      expect(await journal()).toEqual([['Sortie du matin', 5300, 1500]]);
      expect((await issues())[2]).toEqual(['evt-2', 'ignoree', 'plus-ancien']);
    });

    it('une suppression retire la sortie et ses kilomètres ; un vieux message ne la ramène pas, une restauration oui', async () => {
      const id = await challenge();
      await envoyer(message('evt-1', '12:30'));
      await envoyer(suppression('evt-3', '14:00'));
      expect(await journal()).toEqual([]);
      expect(await total(id)).toBe(0);
      await envoyer(message('evt-2', '13:00', { distanceM: 5200 }));
      expect(await journal()).toEqual([]);
      await envoyer(message('evt-4', '14:30', { distanceM: 5300 }));
      expect(await journal()).toEqual([['Sortie du matin', 5300, 1500]]);
      expect(await total(id)).toBe(5300);
    });

    it('une suppression arrivée avant l’activité compte aussi', async () => {
      await envoyer(suppression('evt-2', '13:00'));
      await envoyer(message('evt-1', '12:30'));
      expect(await journal()).toEqual([]);
    });

    it('une sortie supprimée au journal par la personne ne revient jamais', async () => {
      await envoyer(message('evt-1', '12:30'));
      const [sortie] = await journalDe('ana', options());
      await supprimerSortie('ana', sortie?.id ?? '', options());
      await envoyer(message('evt-2', '14:30', { distanceM: 5200 }));
      expect(await journal()).toEqual([]);
      expect((await issues()).at(-1)).toEqual(['evt-2', 'ignoree', 'ecartee']);
    });

    it('des chiffres corrigés par la personne restent ; une suppression à la source, elle, suit', async () => {
      await envoyer(message('evt-1', '12:30'));
      const [sortie] = await journalDe('ana', options());
      if (!sortie) throw new Error('Sortie absente.');
      await modifierSortie('ana', sortie.id, { ...sortie, type: 'facile', distanceM: 4900 }, options());
      await envoyer(message('evt-2', '13:00', { distanceM: 5200 }));
      expect(await journal()).toEqual([['Sortie du matin', 4900, 1500]]);
      expect((await issues()).at(-1)).toEqual(['evt-2', 'ignoree', 'corrigee']);
      await envoyer(suppression('evt-3', '14:00'));
      expect(await journal()).toEqual([]);
    });
  });

  describe('accès', () => {
    it('un compte relié à personne : le message est laissé de côté, sans son contenu ni personne', async () => {
      await envoyer({ ...message('evt-1', '12:30'), compte: 'compte-inconnu' });
      expect(await receptions()).toMatchObject([
        { statut: 'ignoree', raison: 'compte-inconnu', usagerId: null, contenu: null },
      ]);
    });

    it('un compte n’est relié qu’à une personne ; retiré, il peut l’être à une autre, ou de nouveau', async () => {
      const refus = await connecterCompte('bo', 'essai', 'compte-ana', options()).catch((e: unknown) => e);
      expect(refus).toBeInstanceOf(ErreurMetier);
      expect((refus as ErreurMetier).cle).toBe('connections.taken');
      await retirerAcces('ana', 'essai', false, options());
      await connecterCompte('ana', 'essai', 'compte-ana', options(apres(5)));
      expect(await etatConnexions('ana', options())).toMatchObject([
        { statut: 'active', ouverteLe: apres(5).toISOString(), retireeLe: null, retireePar: null },
      ]);
    });

    it('le connecteur d’essai tire un compte au sort, et le retrouve après un retrait', async () => {
      const compte = async () => (await etatConnexions('bo', options()))[0]?.compteExterne;
      await connecterEssai('bo', options());
      const premier = await compte();
      expect(premier).toMatch(/^essai-[0-9a-f]{12}$/);
      await retirerAcces('bo', 'essai', false, options());
      await connecterEssai('bo', options());
      expect(await compte()).toBe(premier);
    });

    it('accès retiré par la personne : plus rien n’entre, et les sorties restent, ou partent si elle le demande', async () => {
      const id = await challenge();
      await envoyer(message('evt-1', '12:30'));
      await retirerAcces('ana', 'essai', false, options());
      await envoyer(message('evt-2', '13:00', { id: 'a-2' }));
      expect(await journal()).toHaveLength(1);
      expect((await issues()).at(-1)).toEqual(['evt-2', 'ignoree', 'compte-inconnu']);
      expect(await etatConnexions('ana', options())).toMatchObject([
        { statut: 'retiree', retireePar: 'personne', sorties: 1 },
      ]);
      await retirerAcces('ana', 'essai', true, options());
      expect(await journal()).toEqual([]);
      expect(await total(id)).toBe(0);
    });

    it('un retrait annoncé avant la connexion en cours, et arrivé après, ne la ferme pas', async () => {
      await envoyer(message('evt-1', '10:59', {}, 'acces.retire'));
      expect(await etatConnexions('ana', options())).toMatchObject([{ statut: 'active' }]);
      expect(await issues()).toEqual([['evt-1', 'ignoree', 'plus-ancien']]);
    });

    it('accès retiré chez le fournisseur : la connexion le dit, les sorties restent', async () => {
      await envoyer(message('evt-1', '12:30'));
      await envoyer(message('evt-2', '14:00', {}, 'acces.retire'));
      expect(await etatConnexions('ana', options())).toMatchObject([
        { statut: 'retiree', retireePar: 'source', retireeLe: '2026-12-10T14:00:00.000Z', sorties: 1 },
      ]);
      expect(await journal()).toHaveLength(1);
    });
  });

  describe('échecs et reprises', () => {
    /** Stockage dont l'écriture d'une sortie échoue tant que `enPanne` est vrai. */
    let enPanne = true;
    const fragile = (): Stockage => ({
      type: stockage.type,
      lire: stockage.lire.bind(stockage),
      transaction: (action) =>
        stockage.transaction((d) => {
          const inserer = (sortie: SortieStockee) =>
            enPanne ? Promise.reject(new Error(`Panne : ${sortie.titre}`)) : d.sorties.inserer(sortie);
          return action({ ...d, sorties: { ...d.sorties, inserer } } as Depots);
        }),
      fermer: async () => {},
    });
    const avertis: string[] = [];
    const journalDeTest = { warn: (ligne: string) => void avertis.push(ligne) };
    const enPanneA = (maintenant: Date) => ({ stockage: fragile(), maintenant, journal: journalDeTest });
    beforeEach(() => {
      enPanne = true;
      avertis.length = 0;
    });

    it('un traitement en panne est repris plus tard, sans rien perdre ni répondre une erreur', async () => {
      expect(await recevoirEvenement('essai', message('evt-1', '12:30'), enPanneA(JEUDI))).toBe('nouveau');
      expect(await receptions()).toMatchObject([
        { statut: 'attente', raison: 'erreur', essais: 1, prochainEssaiLe: apres(1).toISOString() },
      ]);
      expect(await etatConnexions('ana', options())).toMatchObject([{ enAttente: 1, enEchec: 0 }]);
      // Le journal du serveur dit la nature de la panne, jamais son message, qui cite l'activité.
      expect(avertis).toEqual(['[connecteurs] message non appliqué (Error).']);
      enPanne = false;
      expect(await traiterReceptionsDues(options(JEUDI))).toBe(0);
      expect(await traiterReceptionsDues(options(apres(1)))).toBe(1);
      expect(await journal()).toEqual([['Sortie du matin', 5000, 1500]]);
      expect(await issues()).toEqual([['evt-1', 'appliquee', null]]);
    });

    it('après cinq essais, le message attend l’équipe : elle le relance, ou l’abandonne et son contenu part', async () => {
      await recevoirEvenement('essai', message('evt-1', '12:30'), enPanneA(JEUDI));
      await recevoirEvenement('essai', message('evt-2', '12:31', { id: 'a-2' }), enPanneA(JEUDI));
      for (const minutes of [1, 6, 21, 81]) await traiterReceptionsDues(enPanneA(apres(minutes)));
      const file = await receptionsPourEquipe(EQUIPE, options());
      expect(file.nombres).toEqual({ attente: 0, appliquee: 0, ignoree: 0, echec: 2 });
      // L'équipe ne voit ni la personne, ni son compte, ni l'activité.
      expect(file.echecs).toEqual(
        (await receptions()).map(({ id }, i) => ({
          id,
          fournisseur: 'essai',
          geste: 'activite',
          emisLe: `2026-12-10T12:3${i}:00.000Z`,
          recueLe: JEUDI.toISOString(),
          traiteeLe: apres(81).toISOString(),
          essais: 5,
        })),
      );
      expect(await etatConnexions('ana', options())).toMatchObject([{ enAttente: 0, enEchec: 2 }]);

      enPanne = false;
      const [premier, second] = await receptions();
      expect(await relancerReception(EQUIPE, premier?.id ?? '', options(apres(90)))).toBe('appliquee');
      await abandonnerReception(EQUIPE, second?.id ?? '', options(apres(90)));
      expect(await journal()).toHaveLength(1);
      expect(await receptions()).toMatchObject([
        { statut: 'appliquee', contenu: null },
        { statut: 'ignoree', raison: 'abandon', contenu: null },
      ]);
      const actions = await stockage.lire((d) => d.audit.recents(2));
      expect(actions.map((e) => [e.action, e.cibleType, e.cibleId])).toEqual([
        ['reception.abandonner', 'reception', second?.id],
        ['reception.relancer', 'reception', premier?.id],
      ]);

      // Décidé, un message ne se décide pas une seconde fois.
      const decides = await receptions();
      for (const { id } of decides) {
        await expect(relancerReception(EQUIPE, id, options(apres(95)))).rejects.toThrow(/plus en échec/);
        await expect(abandonnerReception(EQUIPE, id, options(apres(95)))).rejects.toThrow(/plus en échec/);
      }
      expect(await receptions()).toEqual(decides);
    });

    it('un message resté en attente après un retrait n’est pas appliqué', async () => {
      await retirerAcces('ana', 'essai', false, options());
      await stockage.transaction((d) =>
        d.receptions.inserer({
          id: 'r-1',
          fournisseur: 'essai',
          evenementId: 'evt-1',
          usagerId: 'ana',
          geste: 'activite',
          emisLe: '2026-12-10T12:30:00.000Z',
          contenu: message('evt-1', '12:30').activite,
          statut: 'attente',
          raison: null,
          essais: 0,
          prochainEssaiLe: JEUDI.toISOString(),
          recueLe: JEUDI.toISOString(),
          traiteeLe: null,
        }),
      );
      expect(await traiterReceptionsDues(options())).toBe(1);
      expect(await journal()).toEqual([]);
      expect(await issues()).toEqual([['evt-1', 'ignoree', 'acces-retire']]);
    });

    it('la file et ses gestes sont réservés à l’équipe', async () => {
      const membre = { usagerId: 'ana', estAdmin: false };
      await expect(receptionsPourEquipe(membre, options())).rejects.toBeInstanceOf(ErreurMetier);
      await expect(relancerReception(membre, 'r', options())).rejects.toBeInstanceOf(ErreurMetier);
      await expect(abandonnerReception(membre, 'r', options())).rejects.toBeInstanceOf(ErreurMetier);
    });

    it('deux tours de tâches en même temps n’appliquent un message qu’une fois', async () => {
      const id = await challenge();
      await recevoirEvenement('essai', message('evt-1', '12:30'), enPanneA(JEUDI));
      enPanne = false;
      const traites = await Promise.all([
        traiterReceptionsDues(options(apres(2))),
        traiterReceptionsDues(options(apres(2))),
        envoyer(message('evt-2', '13:00', { distanceM: 5200 })),
      ]);
      expect(Number(traites[0]) + Number(traites[1])).toBe(1);
      expect(await journal()).toEqual([['Sortie du matin', 5200, 1500]]);
      expect(await total(id)).toBe(5200);
    });

    it('accès retiré pendant qu’un message attend : il est laissé de côté', async () => {
      await recevoirEvenement('essai', message('evt-1', '12:30'), enPanneA(JEUDI));
      enPanne = false;
      await retirerAcces('ana', 'essai', false, options());
      expect(await issues()).toEqual([['evt-1', 'ignoree', 'acces-retire']]);
      await traiterReceptionsDues(options(apres(2)));
      expect(await journal()).toEqual([]);
    });
  });

  it('l’export d’un compte dit ses connexions et leurs messages en attente ; sa suppression retire tout', async () => {
    await envoyer(message('evt-1', '12:30'));
    await envoyer(suppression('evt-2', '14:00'));
    const exporte = await exporterDonnees('ana', options());
    expect(exporte.connexions).toMatchObject({
      autorisations: [{ fournisseur: 'essai', compteExterne: 'compte-ana', statut: 'active' }],
      messages: [
        { geste: 'activite', statut: 'appliquee' },
        { geste: 'suppression', statut: 'appliquee' },
      ],
      activitesEcartees: [{ identifiant: 'a-1', par: 'source' }],
    });
    await Promise.all([supprimerCompte('ana', options()), envoyer(message('evt-3', '14:30'))]);
    await stockage.lire(async (d) => {
      expect(await d.connexions.liste()).toEqual([]);
      expect(await d.sortiesEcartees.liste()).toEqual([]);
      expect((await d.receptions.liste()).every((r) => r.usagerId === null && r.contenu === null)).toBe(true);
      expect(await d.sorties.deAuteur('ana')).toEqual([]);
    });
  });

  it('un message reçu s’efface après trente jours', async () => {
    await envoyer(message('evt-1', '12:30'));
    const dans = (jours: number) => new Date(JEUDI.getTime() + jours * 24 * 60 * 60_000);
    expect((await purgerDonneesExpirees(options(dans(29)))).receptions).toBe(0);
    expect((await purgerDonneesExpirees(options(dans(31)))).receptions).toBe(1);
    expect(await receptions()).toEqual([]);
    expect(await journal()).toHaveLength(1);
  });
}
