/**
 * Tirages d'un challenge collectif, joués sur les deux stockages : qui participe, ordre refait et vérifié, gagnants
 * d'avant écartés, tirage final, suite donnée à une personne, et tout ce qui bloque un concours réel.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { TIRAGE_FINAL, VALIDATIONS_CONCOURS, type SaisieConcours } from '@/lib/domain/concours';
import type { SaisieLot } from '@/lib/domain/partenaires';
import { creerCampagne, publierCampagne, quitterCampagne, rejoindreCampagne } from '@/lib/serveur/campagnes';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import {
  concoursPourEquipe,
  noterValidation,
  ouvrirConcours,
  reglerConcours,
  retirerValidation,
  simulerTirage,
  suivreGagnant,
  tirerAuSort,
  verifierTirage,
} from '@/lib/serveur/concours';
import { cloreSemainesEchues } from '@/lib/serveur/contributions';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie } from '@/lib/serveur/journal';
import {
  approuverPartenariat,
  confirmer,
  creerMarque,
  enregistrerLot,
  espacePartenaire,
  modifierPartenariat,
  ouvrirAcces,
  partenairesDuChallenge,
  proposerPartenariat,
  signerAccord,
  supprimerLot,
} from '@/lib/serveur/partenaires';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import { SAISIE } from './campagnes-serveur';
import { LOT } from './partenaires-serveur';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const PUBLIC: Vue = { usagerId: null, estAdmin: false };
const REGLES: SaisieConcours = {
  exclusion: 'une-fois',
  semainesFinal: '1',
  delaiReponseJours: '14',
  territoires: [],
};
/** Premier jour courable de chaque semaine du challenge d'essai (décembre 2026). */
const JOURS = ['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-23', '2026-12-30'];
const GRAINE = 'a1'.repeat(32);

export function suiteConcoursServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (jour: string) => ({
    stockage,
    maintenant: new Date(`${jour}T15:00:00Z`),
    administrateurs: ['equipe@example.test'],
  });
  const APRES = '2027-01-10';

  async function refus(appel: Promise<unknown>): Promise<string> {
    const erreur = await appel.catch((e: unknown) => e);
    if (!(erreur instanceof ErreurMetier)) throw new Error('Un refus était attendu.', { cause: erreur });
    return erreur.message;
  }

  let campagneId: string;
  let marqueId: string;
  let partenariatId: string;

  /** Challenge publié, avec les personnes qui ont couru chaque semaine, puis toutes ses semaines closes. */
  async function courir(parSemaine: readonly string[][], cloreLe = APRES) {
    const personnes = [...new Set(parSemaine.flat())];
    for (const id of personnes) await rejoindreCampagne(id, campagneId, 'fr', le('2026-12-01'));
    for (const [rang, qui] of parSemaine.entries()) {
      const date = JOURS[rang] as string;
      for (const usagerId of qui) {
        await creerSortie(
          usagerId,
          {
            date,
            type: 'facile',
            sport: 'course',
            terrain: null,
            titre: 'Sortie d’essai',
            // Les kilomètres ne changent rien aux chances : la première personne court dix fois plus.
            distanceM: usagerId === personnes[0] ? 50_000 : 5000,
            dureeS: 15_000,
            deniveleM: null,
            notes: '',
            ressenti: '',
            rpe: null,
          },
          'saisie',
          le(date),
        );
      }
    }
    await cloreSemainesEchues(le(cloreLe));
  }

  const lot = (champs: Partial<SaisieLot> = {}) =>
    enregistrerLot(EQUIPE, partenariatId, null, { ...LOT, quantite: '1', ...champs }, le('2026-12-01'));
  const essai = (semaine: number, plus: object = {}) =>
    simulerTirage(EQUIPE, campagneId, semaine, { ...le(APRES), ...plus });
  const gagnants = (tirageId: string) => stockage.lire((d) => d.gagnants.liste({ tirageId }));
  const noms = async (tirageId: string) => (await gagnants(tirageId)).map((g) => g.usagerId);
  const fiche = async (jour = APRES) => {
    const lue = await concoursPourEquipe(EQUIPE, campagneId, le(jour));
    if (!lue) throw new Error('Fiche introuvable.');
    return lue;
  };
  const tirageLu = async (semaine: number) => (await fiche()).tirages.find((t) => t.semaine === semaine);

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      ...['equipe', 'coach', 'marque', 'ana', 'bo', 'cam', 'dan', 'eli'].map((id) => usagerDeTest(id)),
      { ...usagerDeTest('paris'), pays: 'FR' },
      { ...usagerDeTest('ancien'), pays: null },
    );
    const avant = le('2026-11-25');
    campagneId = await creerCampagne(EQUIPE, SAISIE, avant);
    await publierCampagne(EQUIPE, campagneId, avant);
    marqueId = await creerMarque(
      EQUIPE,
      { nom: 'Marque d’essai', site: '', presentationFr: '', presentationEn: '' },
      {},
      avant,
    );
    await signerAccord(EQUIPE, marqueId, { accordLe: '2026-11-20', accordReference: 'Dossier 1' }, avant);
    partenariatId = await proposerPartenariat(EQUIPE, marqueId, campagneId, avant);
    await modifierPartenariat(EQUIPE, partenariatId, { texteFr: 'Texte.', texteEn: 'Text.', brief: '' }, avant);
    await approuverPartenariat(EQUIPE, partenariatId, avant);
  });
  afterEach(() => base.fermer());

  it('seule l’équipe règle, valide, tire ou lit un concours', async () => {
    const ana: Vue = { usagerId: 'ana', estAdmin: false };
    const o = le(APRES);
    for (const appel of [
      () => concoursPourEquipe(ana, campagneId, o),
      () => reglerConcours(ana, campagneId, REGLES, o),
      () => noterValidation(ana, campagneId, 'juridique', 'Avis 1', o),
      () => retirerValidation(ana, campagneId, 'juridique', o),
      () => ouvrirConcours(ana, campagneId, o),
      () => simulerTirage(ana, campagneId, 1, o),
      () => tirerAuSort(ana, campagneId, 1, o),
      () => suivreGagnant(ana, 'absent', 1, { statut: 'verifie', raison: null }, o),
      () => verifierTirage(ana, 'absent', o),
    ]) {
      expect(await refus(appel())).toContain('réservé à l’équipe');
    }
  });

  describe('qui participe', () => {
    it('un essai attend une semaine close et un lot', async () => {
      expect(await refus(essai(1))).toContain('aucun lot');
      await lot();
      expect(await refus(essai(1))).toContain('pas encore close');
      expect(await refus(essai(9))).toContain('introuvable');
      await courir([['ana']], '2026-12-10');
      expect(await noms(await simulerTirage(EQUIPE, campagneId, 1, le('2026-12-10')))).toEqual(['ana']);
      await lot({ semaine: '0' });
      expect(await refus(simulerTirage(EQUIPE, campagneId, TIRAGE_FINAL, le('2026-12-10')))).toContain(
        'toutes les semaines',
      );
    });

    it('une chance par personne qui a validé la semaine ; ni équipe, ni coach, ni partenaire, ni personne partie', async () => {
      await stockage.transaction((d) =>
        d.coachs.inserer({ usagerId: 'coach', accordeLe: '2026-11-01T00:00:00.000Z', accordeParId: 'equipe' }),
      );
      await ouvrirAcces(EQUIPE, marqueId, 'test-marque', le('2026-12-01'));
      await lot({ quantite: '10' });
      await courir([['ana', 'bo', 'cam', 'equipe', 'coach', 'marque'], ['dan']]);
      await quitterCampagne('cam', campagneId, le(APRES));
      const tirageId = await essai(1);
      expect((await noms(tirageId)).sort()).toEqual(['ana', 'bo']);
      expect(await stockage.lire((d) => d.tirages.trouver({ id: tirageId }))).toMatchObject({
        nature: 'simulation',
        candidats: 2,
        faitParId: 'equipe',
      });
      // Dix lots, deux personnes : huit lots restent.
      const lu = (await tirageLu(1))?.essai;
      expect(lu?.restants).toEqual([{ titre: LOT.titreFr, quantite: 8 }]);
      expect(lu?.personnes.map((p) => p.pseudo).sort()).toEqual(['test-ana', 'test-bo']);
    });

    it('un tirage réservé à des territoires ne lit que le pays déclaré à l’inscription', async () => {
      await lot({ quantite: '10' });
      await courir([['ana', 'paris', 'ancien']]);
      await reglerConcours(EQUIPE, campagneId, { ...REGLES, territoires: ['FR'] }, le(APRES));
      expect(await noms(await essai(1))).toEqual(['paris']);
      await reglerConcours(EQUIPE, campagneId, REGLES, le(APRES));
      expect((await noms(await essai(1))).length).toBe(3);
      expect(await refus(reglerConcours(EQUIPE, campagneId, { ...REGLES, territoires: ['XX'] }, le(APRES)))).toContain(
        'territoires de la liste',
      );
      expect(await refus(reglerConcours(EQUIPE, campagneId, { ...REGLES, semainesFinal: '6' }, le(APRES)))).toContain(
        'de 1 à 5',
      );
    });

    it('le tirage final demande le nombre de semaines validées choisi', async () => {
      await lot({ semaine: '0', quantite: '10' });
      await courir([['ana', 'bo'], ['ana'], ['ana', 'cam'], [], []]);
      expect((await noms(await essai(TIRAGE_FINAL))).sort()).toEqual(['ana', 'bo', 'cam']);
      await reglerConcours(EQUIPE, campagneId, { ...REGLES, semainesFinal: '2' }, le(APRES));
      expect(await noms(await essai(TIRAGE_FINAL))).toEqual(['ana']);
    });

    it('les gagnants d’avant sont écartés : de tout le challenge, ou des autres semaines seulement', async () => {
      await lot();
      await lot({ semaine: '2', quantite: '10' });
      await lot({ semaine: '0', quantite: '10' });
      await courir([
        ['ana', 'bo'],
        ['ana', 'bo'],
      ]);
      const [premier] = await noms(await essai(1));
      const autre = premier === 'ana' ? 'bo' : 'ana';
      expect(await noms(await essai(2))).toEqual([autre]);
      expect(await noms(await essai(TIRAGE_FINAL))).toEqual([]);

      await reglerConcours(EQUIPE, campagneId, { ...REGLES, exclusion: 'semaines' }, le(APRES));
      expect((await noms(await essai(TIRAGE_FINAL))).sort()).toEqual(['ana', 'bo']);
      expect(await noms(await essai(2))).toEqual([autre]);
      // Seul le dernier essai de chaque semaine compte ; une personne écartée peut encore gagner ailleurs.
      const dernier = await essai(1);
      const [retenue] = await noms(dernier);
      await suivreGagnant(EQUIPE, dernier, 1, { statut: 'ecarte', raison: 'non-admissible' }, le(APRES));
      expect(await noms(await essai(2))).toContain(retenue);
    });
  });

  describe('preuve', () => {
    it('la même graine rend le même ordre ; une liste changée ou un résultat retouché se voient', async () => {
      await lot({ quantite: '3' });
      await courir([['ana', 'bo', 'cam', 'dan', 'eli']]);
      const tirageId = await essai(1, { graine: GRAINE });
      const ordre = await noms(tirageId);
      expect(ordre).toHaveLength(3);
      expect(await noms(await essai(1, { graine: GRAINE }))).toEqual(ordre);
      expect(await verifierTirage(EQUIPE, tirageId, le(APRES))).toEqual({ etat: 'identique', candidats: 5 });

      const perdante = ['ana', 'bo', 'cam', 'dan', 'eli'].find((id) => !ordre.includes(id)) as string;
      await stockage.transaction((d) => d.gagnants.modifier({ tirageId, rang: 2 }, { usagerId: perdante }));
      expect((await verifierTirage(EQUIPE, tirageId, le(APRES))).etat).toBe('different');
      await stockage.transaction((d) => d.gagnants.modifier({ tirageId, rang: 2 }, { usagerId: ordre[1] ?? null }));
      await quitterCampagne(perdante, campagneId, le(APRES));
      expect(await verifierTirage(EQUIPE, tirageId, le(APRES))).toEqual({ etat: 'liste-changee', candidats: 4 });
    });

    it('chaque graine sort du hasard du serveur, et un essai ne prévient personne', async () => {
      await lot();
      await courir([['ana', 'bo']]);
      // Les semaines closes se disent à qui les a validées ; un tirage n'y ajoute rien.
      const avant = await stockage.lire((d) => d.avis.compter());
      await essai(1);
      await essai(1);
      const graines = (await stockage.lire((d) => d.tirages.liste())).map((t) => t.graine);
      expect(new Set(graines).size).toBe(2);
      expect(graines.every((graine) => /^[0-9a-f]{64}$/.test(graine))).toBe(true);
      expect(await stockage.lire((d) => d.avis.compter())).toBe(avant);
      for (const id of ['ana', 'bo']) expect(await stockage.lire((d) => d.courriels.de(id))).toEqual([]);
      const trace = await stockage.lire((d) => d.audit.recents(2));
      expect(trace.map((e) => e.action)).toEqual(['tirage.simuler', 'tirage.simuler']);
      // Rien ne s'affiche : ni gagnant, ni lot.
      const page = await partenairesDuChallenge(campagneId, PUBLIC, le(APRES));
      expect(page.lots).toEqual([]);
    });
  });

  describe('suite donnée à une personne', () => {
    it('est vérifiée avant tout, a un délai pour répondre, et son lot passe à la suivante si elle est écartée', async () => {
      await lot({ quantite: '1' });
      await courir([['ana', 'bo', 'cam']]);
      const tirageId = await essai(1, { graine: GRAINE });
      const suivre = (rang: number, statut: string, raison: string | null = null, jour = APRES) =>
        suivreGagnant(EQUIPE, tirageId, rang, { statut, raison } as never, le(jour));
      expect(await refus(suivre(1, 'accepte'))).toContain('étape');
      expect(await refus(suivre(9, 'verifie'))).toContain('introuvable');
      await suivre(1, 'verifie');
      expect((await gagnants(tirageId))[0]).toMatchObject({ statut: 'verifie', repondreAvant: '2027-01-24' });
      expect(await refus(suivre(1, 'ecarte'))).toContain('raison');
      expect(await refus(suivre(1, 'ecarte', 'sans-reponse', '2027-01-24'))).toContain('24 janvier 2027');
      expect(await suivre(1, 'ecarte', 'sans-reponse', '2027-01-25')).toEqual({ remplacant: 2 });
      const [premiere, seconde] = await gagnants(tirageId);
      expect(premiere).toMatchObject({ statut: 'ecarte', raison: 'sans-reponse' });
      expect(seconde).toMatchObject({ rang: 2, statut: 'tire', lotId: premiere?.lotId, repondreAvant: null });
      expect(seconde?.usagerId).not.toBe(premiere?.usagerId);

      expect(await refus(suivre(2, 'ecarte', 'refus'))).toContain('raison');
      await suivre(2, 'verifie');
      expect(await suivre(2, 'ecarte', 'refus')).toEqual({ remplacant: 3 });
      expect(new Set(await noms(tirageId)).size).toBe(3);
      await suivre(3, 'verifie');
      await suivre(3, 'accepte');
      await suivre(3, 'remis');
      expect(await refus(suivre(3, 'ecarte', 'refus'))).toContain('étape');
      expect(await verifierTirage(EQUIPE, tirageId, le(APRES))).toMatchObject({ etat: 'identique' });
    });

    it('sans personne suivante, le lot n’est pas attribué ; une personne partie est passée', async () => {
      await lot();
      await courir([['ana', 'bo']]);
      const tirageId = await essai(1);
      const [premiere] = await noms(tirageId);
      await quitterCampagne(premiere === 'ana' ? 'bo' : 'ana', campagneId, le(APRES));
      const issue = await suivreGagnant(EQUIPE, tirageId, 1, { statut: 'ecarte', raison: 'non-admissible' }, le(APRES));
      expect(issue).toEqual({ remplacant: null });
      expect((await tirageLu(1))?.essai?.restants).toEqual([{ titre: LOT.titreFr, quantite: 1 }]);
    });
  });

  describe('concours réel', () => {
    const reel = (jour = APRES) => ({ ...le(jour), concoursReels: true });

    /** Tout ce que demande l'ouverture, sauf ce que l'essai retire. */
    async function preparer({ sans = [] as string[] } = {}) {
      const lotId = await lot();
      if (!sans.includes('lot')) {
        await confirmer(EQUIPE, { type: 'lot', id: lotId, confirme: true }, le('2026-12-01'));
      }
      if (!sans.includes('territoire')) {
        await reglerConcours(EQUIPE, campagneId, { ...REGLES, territoires: ['CA-QC'] }, le('2026-12-01'));
      }
      for (const type of VALIDATIONS_CONCOURS) {
        if (!sans.includes(type)) await noterValidation(EQUIPE, campagneId, type, `Dossier ${type}`, le('2026-12-01'));
      }
      return lotId;
    }

    it('reste fermé tant qu’il manque une validation, un lot confirmé, un territoire ou le réglage du serveur', async () => {
      await preparer({ sans: ['juridique', 'lot', 'territoire'] });
      await courir([['ana', 'bo']]);
      expect((await concoursPourEquipe(EQUIPE, campagneId, le(APRES)))?.manques).toEqual([
        'interrupteur',
        'juridique',
        'aucun-territoire',
        'lot-non-confirme',
      ]);
      const message = await refus(ouvrirConcours(EQUIPE, campagneId, le(APRES)));
      expect(message).toContain('avis juridique');
      expect(message).toContain('RUNAX_CONCOURS_REELS');
      expect(await refus(tirerAuSort(EQUIPE, campagneId, 1, reel()))).toContain('n’est pas ouvert');
      // Aucun tirage réel n'est écrit, et l'essai reste possible.
      expect(await stockage.lire((d) => d.tirages.compter({ nature: 'reel' }))).toBe(0);
      await essai(1);
    });

    it('ouvert, il fige ses règles et ses lots, et ne tire chaque semaine qu’une fois, même demandé deux fois', async () => {
      const lotId = await preparer();
      await courir([['ana', 'bo', 'cam']]);
      await ouvrirConcours(EQUIPE, campagneId, reel());
      expect(await refus(ouvrirConcours(EQUIPE, campagneId, reel()))).toContain('déjà ouvert');
      expect(await refus(reglerConcours(EQUIPE, campagneId, REGLES, reel()))).toContain('ne changent plus');
      expect(await refus(supprimerLot(EQUIPE, lotId, reel()))).toContain('ne changent plus');
      expect(await refus(lot({ semaine: '2' }))).toContain('ne changent plus');
      const page = await partenairesDuChallenge(campagneId, PUBLIC, le(APRES));
      expect(page.lots).toMatchObject([{ titreFr: LOT.titreFr, semaine: 1 }]);
      expect(page.regles).toMatchObject({ territoires: ['CA-QC'] });

      const issues = await Promise.allSettled([1, 2, 3].map(() => tirerAuSort(EQUIPE, campagneId, 1, reel())));
      expect(issues.filter((i) => i.status === 'fulfilled')).toHaveLength(1);
      expect(await refus(tirerAuSort(EQUIPE, campagneId, 1, reel()))).toContain('déjà fait');
      expect(await stockage.lire((d) => d.tirages.compter({ nature: 'reel' }))).toBe(1);
      expect((await tirageLu(1))?.reel?.personnes).toHaveLength(1);
      const [trace] = await stockage.lire((d) => d.audit.recents(1));
      expect(trace?.action).toBe('tirage.tirer');
    });

    it('un essai n’ôte à personne sa chance au vrai tirage ; le serveur seul choisit la clé, et la purge garde le résultat', async () => {
      await preparer();
      const autre = await lot({ semaine: '2' });
      await confirmer(EQUIPE, { type: 'lot', id: autre, confirme: true }, le('2026-12-01'));
      await courir([['ana'], ['ana']]);
      expect(await noms(await essai(1))).toEqual(['ana']);
      await ouvrirConcours(EQUIPE, campagneId, reel());
      const tirageId = await tirerAuSort(EQUIPE, campagneId, 2, { ...reel(), graine: GRAINE });
      expect(await noms(tirageId)).toEqual(['ana']);
      expect((await tirageLu(2))?.reel?.graine).not.toBe(GRAINE);
      expect(await purgerDonneesExpirees(le('2029-01-10'))).toMatchObject({ tiragesSimules: 1 });
      expect(await noms(tirageId)).toEqual(['ana']);
    });

    it('une validation retirée, ou le réglage éteint, referme le tirage', async () => {
      await preparer();
      await courir([['ana', 'bo']]);
      await ouvrirConcours(EQUIPE, campagneId, reel());
      expect(await refus(tirerAuSort(EQUIPE, campagneId, 1, le(APRES)))).toContain('RUNAX_CONCOURS_REELS');
      await retirerValidation(EQUIPE, campagneId, 'reclamations', reel());
      expect(await refus(tirerAuSort(EQUIPE, campagneId, 1, reel()))).toContain('réclamations');
      await noterValidation(EQUIPE, campagneId, 'reclamations', 'Dossier refait', reel());
      await tirerAuSort(EQUIPE, campagneId, 1, reel());
    });

    it('une démonstration n’en ouvre jamais', async () => {
      await preparer();
      await stockage.transaction((d) => d.campagnes.modifier({ id: campagneId }, { demonstration: true }));
      expect(await refus(ouvrirConcours(EQUIPE, campagneId, reel()))).toContain('exemple');
      // Ses lots s'affichent pourtant, dits fictifs par la page.
      expect((await partenairesDuChallenge(campagneId, PUBLIC, le(APRES))).lots).toHaveLength(1);
    });
  });

  it('d’une semaine close, la marque lit combien l’ont validée, à partir de cinq personnes', async () => {
    await ouvrirAcces(EQUIPE, marqueId, 'test-marque', le('2026-12-01'));
    await courir([
      ['ana', 'bo', 'cam', 'dan', 'eli'],
      ['ana', 'bo', 'cam', 'dan'],
    ]);
    const semaines = (await espacePartenaire('marque', le(APRES)))[0]?.partenariats[0]?.semaines;
    expect(semaines?.slice(0, 3).map(({ numero, validees }) => [numero, validees])).toEqual([
      [1, 5],
      [2, null],
      [3, null],
    ]);
  });

  it('une validation demande sa référence, et chaque geste laisse sa trace', async () => {
    const o = le('2026-12-01');
    expect(await refus(noterValidation(EQUIPE, campagneId, 'juridique', ' a ', o))).toContain('référence');
    expect(await refus(noterValidation(EQUIPE, campagneId, 'autre' as never, 'Dossier', o))).toContain('liste');
    await noterValidation(EQUIPE, campagneId, 'juridique', 'Avis no 1', o);
    await noterValidation(EQUIPE, campagneId, 'juridique', 'Avis no 2', o);
    expect((await fiche('2026-12-01')).validations).toMatchObject([{ type: 'juridique', reference: 'Avis no 2' }]);
    await retirerValidation(EQUIPE, campagneId, 'juridique', o);
    expect(await refus(retirerValidation(EQUIPE, campagneId, 'juridique', o))).toContain('déjà retirée');
    const trace = await stockage.lire((d) => d.audit.recents(3));
    expect(trace.map((e) => e.action)).toEqual(['concours.valider', 'concours.valider', 'concours.valider']);
  });

  it('un compte supprimé quitte son tirage, qui garde sa place ; un essai s’efface après trente jours', async () => {
    await lot();
    await courir([['ana']]);
    const tirageId = await essai(1);
    expect((await exporterDonnees('ana', le(APRES))).partenaires).toMatchObject({
      tirages: [{ nature: 'essai de l’équipe', semaine: 1, lot: LOT.titreFr, etat: 'tire' }],
    });
    await supprimerCompte('ana', le(APRES));
    expect(await gagnants(tirageId)).toMatchObject([{ rang: 1, usagerId: null }]);
    expect((await tirageLu(1))?.essai?.personnes).toMatchObject([{ pseudo: null }]);
    expect((await verifierTirage(EQUIPE, tirageId, le(APRES))).etat).toBe('liste-changee');
    expect(await purgerDonneesExpirees(le('2027-02-09'))).toMatchObject({ tiragesSimules: 0 });
    expect(await purgerDonneesExpirees(le('2027-02-10'))).toMatchObject({ tiragesSimules: 1 });
    expect(await gagnants(tirageId)).toEqual([]);
  });
}
