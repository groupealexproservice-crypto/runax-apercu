/**
 * Partenaires des challenges collectifs, joués sur les deux stockages : accord et accès d'une marque, ce que le public
 * voit, lots et codes, espace partenaire sans donnée personnelle, demandes reçues, export et suppression d'un compte.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import type { SaisieAvantage, SaisieDemande, SaisieLot } from '@/lib/domain/partenaires';
import {
  archiverCampagne,
  creerCampagne,
  creerPilote,
  publierCampagne,
  quitterCampagne,
  rejoindreCampagne,
} from '@/lib/serveur/campagnes';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerSortie } from '@/lib/serveur/journal';
import {
  approuverPartenariat,
  confirmer,
  creerMarque,
  enregistrerAvantage,
  enregistrerLot,
  envoyerDemande,
  espacePartenaire,
  fermerAcces,
  lireCode,
  marquePourEquipe,
  marquesPourEquipe,
  modifierMarque,
  modifierPartenariat,
  noterUtilisations,
  ouvrirAcces,
  pagePartenaires,
  partenairesDuChallenge,
  proposerPartenariat,
  retirerPartenariat,
  signerAccord,
  supprimerAvantage,
  supprimerDemande,
  supprimerLot,
  terminerAccord,
  traiterDemande,
} from '@/lib/serveur/partenaires';
import { purgerDonneesExpirees } from '@/lib/serveur/taches';
import { SAISIE } from './campagnes-serveur';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const PUBLIC: Vue = { usagerId: null, estAdmin: false };
const membre = (usagerId: string): Vue => ({ usagerId, estAdmin: false });
const JEUDI = new Date('2026-12-10T15:00:00Z');
const MEMBRES = ['ana', 'bo', 'cam', 'dan', 'eli'];

const MARQUE = {
  nom: 'Marque d’essai',
  site: 'https://marque.example.test/course',
  presentationFr: 'Présentation d’essai.',
  presentationEn: 'Trial presentation.',
};
const ACCORD = { accordLe: '2026-12-01', accordReference: 'Dossier d’essai no 1' };
const TEXTES = { texteFr: 'Elle soutient ce challenge.', texteEn: 'It supports this challenge.', brief: 'Bannière.' };

export const LOT: SaisieLot = {
  titreFr: 'Sac d’essai',
  titreEn: 'Trial bag',
  detailsFr: 'Taille unique.',
  detailsEn: 'One size.',
  quantite: '2',
  valeur: '49,99',
  semaine: '1',
};

const AVANTAGE: SaisieAvantage = {
  titreFr: 'Dix pour cent',
  titreEn: 'Ten per cent',
  conditionsFr: 'Une fois par personne.',
  conditionsEn: 'Once per person.',
  code: 'ESSAI-10',
  debut: '2026-12-08',
  fin: '2026-12-31',
  acces: 'inscrits',
};

const DEMANDE: SaisieDemande = {
  entreprise: 'Entreprise d’essai',
  nom: 'Personne d’essai',
  courriel: 'Contact@Example.test',
  message: 'Nous aimerions soutenir un challenge.',
  accord: true,
};

export function suitePartenairesServeur(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const options = (maintenant = JEUDI) => ({ stockage, maintenant });
  const le = (jour: string) => options(new Date(`${jour}T15:00:00Z`));

  async function refus(appel: Promise<unknown>): Promise<string> {
    const erreur = await appel.catch((e: unknown) => e);
    if (!(erreur instanceof ErreurMetier)) throw new Error('Un refus était attendu.', { cause: erreur });
    return erreur.cle ?? erreur.message;
  }

  /** Challenge publié et marque à l'accord signé, reliés par un partenariat approuvé. */
  async function monter({ slug = SAISIE.slug, nom = MARQUE.nom } = {}) {
    const campagneId = await creerCampagne(EQUIPE, { ...SAISIE, slug }, options());
    await publierCampagne(EQUIPE, campagneId, options());
    const marqueId = await creerMarque(EQUIPE, { ...MARQUE, nom }, {}, options());
    await signerAccord(EQUIPE, marqueId, ACCORD, options());
    const partenariatId = await proposerPartenariat(EQUIPE, marqueId, campagneId, options());
    await modifierPartenariat(EQUIPE, partenariatId, TEXTES, options());
    await approuverPartenariat(EQUIPE, partenariatId, options());
    return { campagneId, marqueId, partenariatId };
  }

  const publics = async (campagneId: string, vue = PUBLIC, quand = options()) =>
    partenairesDuChallenge(campagneId, vue, quand);
  const actions = () => stockage.lire(async (d) => (await d.audit.recents(50)).map((e) => e.action));

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, ...['equipe', 'marque', 'rivale', ...MEMBRES].map((id) => usagerDeTest(id)), {
      ...usagerDeTest('nouveau'),
      courrielVerifieLe: null,
    });
  });
  afterEach(() => base.fermer());

  describe('marque, accord et accès', () => {
    it('seule l’équipe crée, signe, approuve ou lit une marque', async () => {
      const { marqueId, partenariatId, campagneId } = await monter();
      const ana = membre('ana');
      const reserve = 'Accès réservé à l’équipe BENEX ATHLETIC.';
      for (const appel of [
        () => marquesPourEquipe(ana, options()),
        () => marquePourEquipe(ana, marqueId, options()),
        () => creerMarque(ana, MARQUE, {}, options()),
        () => modifierMarque(ana, marqueId, MARQUE, options()),
        () => signerAccord(ana, marqueId, ACCORD, options()),
        () => terminerAccord(ana, marqueId, options()),
        () => ouvrirAcces(ana, marqueId, 'test-ana', options()),
        () => fermerAcces(ana, marqueId, 'ana', options()),
        () => proposerPartenariat(ana, marqueId, campagneId, options()),
        () => modifierPartenariat(ana, partenariatId, TEXTES, options()),
        () => approuverPartenariat(ana, partenariatId, options()),
        () => retirerPartenariat(ana, partenariatId, options()),
        () => enregistrerLot(ana, partenariatId, null, LOT, options()),
        () => enregistrerAvantage(ana, partenariatId, null, AVANTAGE, options()),
        () => supprimerLot(ana, 'absent', options()),
        () => supprimerAvantage(ana, 'absent', options()),
        () => traiterDemande(ana, 'absente', options()),
        () => supprimerDemande(ana, 'absente', options()),
      ]) {
        expect(await refus(appel())).toBe(reserve);
      }
    });

    it('un compte n’ouvre l’espace d’une marque qu’avec un accord signé et une adresse confirmée', async () => {
      const marqueId = await creerMarque(EQUIPE, MARQUE, {}, options());
      expect(await refus(ouvrirAcces(EQUIPE, marqueId, 'test-marque', options()))).toContain('accord signé');
      await signerAccord(EQUIPE, marqueId, ACCORD, options());
      expect(await refus(ouvrirAcces(EQUIPE, marqueId, 'personne', options()))).toContain('Aucun compte');
      expect(await refus(ouvrirAcces(EQUIPE, marqueId, 'test-nouveau', options()))).toContain('pas confirmé');
      await ouvrirAcces(EQUIPE, marqueId, ' Test-Marque ', options());
      expect(await refus(ouvrirAcces(EQUIPE, marqueId, 'test-marque', options()))).toContain('déjà');
      expect((await marquePourEquipe(EQUIPE, marqueId, options()))?.acces).toMatchObject([{ pseudo: 'test-marque' }]);
      expect((await espacePartenaire('marque', options())).map((m) => m.nom)).toEqual([MARQUE.nom]);
      expect(await espacePartenaire('ana', options())).toEqual([]);

      await fermerAcces(EQUIPE, marqueId, 'marque', options());
      expect(await espacePartenaire('marque', options())).toEqual([]);
      expect(await actions()).toEqual(['marque.fermer-acces', 'marque.ouvrir-acces', 'marque.signer']);
    });

    it('la fin d’un accord ferme les accès et retire la marque des pages publiques', async () => {
      const { campagneId, marqueId } = await monter();
      await ouvrirAcces(EQUIPE, marqueId, 'test-marque', options());
      expect((await publics(campagneId)).partenaires).toHaveLength(1);
      await terminerAccord(EQUIPE, marqueId, options());
      expect((await publics(campagneId)).partenaires).toEqual([]);
      expect((await pagePartenaires(options())).marques).toEqual([]);
      expect(await espacePartenaire('marque', options())).toEqual([]);
      expect(await refus(terminerAccord(EQUIPE, marqueId, options()))).toContain('pas d’accord en cours');
      // Un nouvel accord la remet, sans rouvrir les accès d'avant.
      await signerAccord(EQUIPE, marqueId, { ...ACCORD, accordLe: '2026-12-09' }, options());
      expect((await publics(campagneId)).partenaires).toHaveLength(1);
      expect(await espacePartenaire('marque', options())).toEqual([]);
    });
  });

  describe('partenariat', () => {
    it('le public ne voit une marque qu’avec un accord signé, un partenariat approuvé et un challenge publié', async () => {
      const brouillon = await creerCampagne(EQUIPE, SAISIE, options());
      const marqueId = await creerMarque(EQUIPE, MARQUE, {}, options());
      const partenariatId = await proposerPartenariat(EQUIPE, marqueId, brouillon, options());
      expect(await refus(approuverPartenariat(EQUIPE, partenariatId, options()))).toContain(
        'accord signé, texte français et texte anglais',
      );
      await modifierPartenariat(EQUIPE, partenariatId, TEXTES, options());
      expect(await refus(approuverPartenariat(EQUIPE, partenariatId, options()))).toContain('accord signé.');
      await signerAccord(EQUIPE, marqueId, ACCORD, options());
      await approuverPartenariat(EQUIPE, partenariatId, options());

      expect((await publics(brouillon)).partenaires).toEqual([]);
      // L'équipe lit l'aperçu de son brouillon.
      expect((await publics(brouillon, EQUIPE)).partenaires).toHaveLength(1);
      expect((await pagePartenaires(options())).marques).toEqual([]);
      await publierCampagne(EQUIPE, brouillon, options());
      const [vu] = (await publics(brouillon)).partenaires;
      expect(vu).toMatchObject({ nom: MARQUE.nom, site: MARQUE.site, texteFr: TEXTES.texteFr, demonstration: false });
      expect(JSON.stringify(vu)).not.toContain(TEXTES.brief);
      expect((await pagePartenaires(options())).marques).toMatchObject([
        { nom: MARQUE.nom, challenges: [{ slug: SAISIE.slug }] },
      ]);
      // Un challenge archivé garde la trace de qui l'a soutenu.
      await archiverCampagne(EQUIPE, brouillon, options());
      expect((await publics(brouillon)).partenaires).toHaveLength(1);

      await retirerPartenariat(EQUIPE, partenariatId, options());
      expect((await publics(brouillon)).partenaires).toEqual([]);
      expect(await actions()).toEqual([
        'partenariat.retirer',
        'campagne.archiver',
        'campagne.publier',
        'partenariat.approuver',
        'marque.signer',
      ]);
    });

    it('un texte approuvé reste dans les deux langues ; une marque et un challenge ne se relient qu’une fois', async () => {
      const { campagneId, marqueId, partenariatId } = await monter();
      expect(await refus(modifierPartenariat(EQUIPE, partenariatId, { ...TEXTES, texteEn: '' }, options()))).toContain(
        'texte anglais',
      );
      expect(await refus(proposerPartenariat(EQUIPE, marqueId, campagneId, options()))).toContain('déjà');
      expect(await refus(proposerPartenariat(EQUIPE, 'absente', campagneId, options()))).toContain('introuvable');
      expect(await refus(proposerPartenariat(EQUIPE, marqueId, 'absent', options()))).toContain('introuvable');
    });

    it('une marque d’exemple ne se relie qu’à un challenge d’exemple, et l’inverse', async () => {
      const vrai = await creerCampagne(EQUIPE, SAISIE, options());
      const exemple = await creerPilote(EQUIPE, options());
      const demonstration = await stockage.lire((d) => d.campagnes.trouver({ id: exemple }));
      const reelle = await creerMarque(EQUIPE, MARQUE, {}, options());
      const fictive = await creerMarque(EQUIPE, { ...MARQUE, nom: 'Exemple' }, { demonstration: true }, options());
      expect(await refus(proposerPartenariat(EQUIPE, fictive, vrai, options()))).toContain('exemple');
      await stockage.transaction((d) => d.campagnes.modifier({ id: exemple }, { demonstration: true }));
      expect(demonstration).not.toBeNull();
      expect(await refus(proposerPartenariat(EQUIPE, reelle, exemple, options()))).toContain('exemple');
      await proposerPartenariat(EQUIPE, fictive, exemple, options());
    });
  });

  describe('lots', () => {
    it('un lot se rattache à une semaine du challenge ; le corriger retire sa confirmation', async () => {
      const { partenariatId, marqueId } = await monter();
      await ouvrirAcces(EQUIPE, marqueId, 'test-marque', options());
      expect(await refus(enregistrerLot(EQUIPE, partenariatId, null, { ...LOT, semaine: '9' }, options()))).toContain(
        'tirage de la liste',
      );
      const lotId = await enregistrerLot(EQUIPE, partenariatId, null, LOT, options());
      const lire = () => stockage.lire((d) => d.lots.trouver({ id: lotId }));
      expect(await lire()).toMatchObject({ semaine: 1, quantite: 2, valeurCents: 4999, confirmeLe: null });

      await confirmer(membre('marque'), { type: 'lot', id: lotId, confirme: true }, options());
      expect(await lire()).toMatchObject({ confirmeLe: JEUDI.toISOString(), confirmePar: 'marque' });
      // Enregistré sans changement : la confirmation tient.
      await enregistrerLot(EQUIPE, partenariatId, lotId, LOT, options());
      expect((await lire())?.confirmePar).toBe('marque');
      await enregistrerLot(EQUIPE, partenariatId, lotId, { ...LOT, quantite: '3' }, options());
      expect(await lire()).toMatchObject({ quantite: 3, confirmeLe: null, confirmePar: null });

      await confirmer(EQUIPE, { type: 'lot', id: lotId, confirme: true }, options());
      expect((await lire())?.confirmePar).toBe('equipe');
      await confirmer(membre('marque'), { type: 'lot', id: lotId, confirme: false }, options());
      expect((await lire())?.confirmeLe).toBeNull();
      await supprimerLot(EQUIPE, lotId, options());
      expect(await lire()).toBeNull();
    });

    it('une marque ne touche ni aux lots ni aux codes d’une autre', async () => {
      const premiere = await monter();
      const seconde = await monter({ slug: 'autre-essai', nom: 'Marque rivale' });
      await ouvrirAcces(EQUIPE, premiere.marqueId, 'test-marque', options());
      await ouvrirAcces(EQUIPE, seconde.marqueId, 'test-rivale', options());
      const lotId = await enregistrerLot(EQUIPE, premiere.partenariatId, null, LOT, options());
      const avantageId = await enregistrerAvantage(EQUIPE, premiere.partenariatId, null, AVANTAGE, options());
      for (const qui of ['rivale', 'ana']) {
        const vue = membre(qui);
        for (const appel of [
          () => confirmer(vue, { type: 'lot', id: lotId, confirme: true }, options()),
          () => confirmer(vue, { type: 'avantage', id: avantageId, confirme: true }, options()),
          () => noterUtilisations(vue, avantageId, '4', options()),
        ]) {
          expect(await refus(appel())).toBe('partners.notFound');
        }
      }
      const espace = JSON.stringify(await espacePartenaire('rivale', options()));
      expect(espace).toContain('Marque rivale');
      expect(espace).not.toContain(LOT.titreFr);
      expect(espace).not.toContain(AVANTAGE.code);
    });

    it('partout, les lots se lisent dans l’ordre des tirages, le final en dernier', async () => {
      const { campagneId, marqueId, partenariatId } = await monter();
      await ouvrirAcces(EQUIPE, marqueId, 'test-marque', options());
      for (const semaine of ['0', '3', '1']) {
        const id = await enregistrerLot(EQUIPE, partenariatId, null, { ...LOT, semaine }, options());
        await confirmer(EQUIPE, { type: 'lot', id, confirme: true }, options());
      }
      // Un exemple montre ses lots sans concours ouvert.
      await stockage.transaction(async (d) => {
        await d.campagnes.modifier({ id: campagneId }, { demonstration: true });
        await d.marques.modifier({ id: marqueId }, { demonstration: true });
      });
      const [espace] = await espacePartenaire('marque', options());
      const fiche = await marquePourEquipe(EQUIPE, marqueId, options());
      for (const lots of [
        (await publics(campagneId)).lots,
        espace?.partenariats[0]?.lots,
        fiche?.partenariats[0]?.lots,
      ]) {
        expect(lots?.map((lot) => lot.semaine)).toEqual([1, 3, 0]);
      }
    });

    it('sans concours ouvert, un vrai challenge ne montre aucun lot au public', async () => {
      const { campagneId, partenariatId } = await monter();
      const lotId = await enregistrerLot(EQUIPE, partenariatId, null, LOT, options());
      await confirmer(EQUIPE, { type: 'lot', id: lotId, confirme: true }, options());
      const page = await publics(campagneId);
      expect(page.lots).toEqual([]);
      expect(JSON.stringify(page)).not.toContain(LOT.titreFr);
    });
  });

  describe('codes', () => {
    async function avecCode(champs: Partial<SaisieAvantage> = {}) {
      const monte = await monter();
      const avantageId = await enregistrerAvantage(
        EQUIPE,
        monte.partenariatId,
        null,
        { ...AVANTAGE, ...champs },
        options(),
      );
      return { ...monte, avantageId };
    }

    it('un code se lit une fois inscrit, confirmé et pendant ses dates ; le public n’en voit que l’existence', async () => {
      const { campagneId, avantageId } = await avecCode();
      expect((await publics(campagneId)).avantages).toEqual([]);
      expect(await refus(lireCode('ana', avantageId, options()))).toBe('partners.notFound');
      await confirmer(EQUIPE, { type: 'avantage', id: avantageId, confirme: true }, options());

      const [offre] = (await publics(campagneId)).avantages;
      expect(offre).toMatchObject({ titreFr: AVANTAGE.titreFr, phase: 'ouvert', code: null, acces: 'inscrits' });
      expect(JSON.stringify(await publics(campagneId))).not.toContain(AVANTAGE.code);

      expect(await refus(lireCode('ana', avantageId, options()))).toBe('partners.codeNeedsEnrolment');
      await rejoindreCampagne('ana', campagneId, 'fr', options());
      expect(await refus(lireCode('ana', avantageId, le('2026-12-07')))).toBe('partners.codeNotOpen');
      expect(await refus(lireCode('ana', avantageId, le('2027-01-02')))).toBe('partners.codeOver');
      expect((await publics(campagneId, membre('ana'))).avantages[0]).toMatchObject({ code: null, peutLire: true });

      expect(await Promise.all([1, 2, 3].map(() => lireCode('ana', avantageId, options())))).toEqual(
        Array(3).fill(AVANTAGE.code),
      );
      expect(await stockage.lire((d) => d.codesRemis.liste())).toEqual([
        { avantageId, usagerId: 'ana', remisLe: JEUDI.toISOString() },
      ]);
      expect((await publics(campagneId, membre('ana'))).avantages[0]).toMatchObject({ code: AVANTAGE.code });
      expect((await publics(campagneId, membre('bo'))).avantages[0]).toMatchObject({ code: null, peutLire: false });

      // Le challenge fini, un code encore valable se relit ; après un départ, non.
      await quitterCampagne('ana', campagneId, options());
      expect((await publics(campagneId, membre('ana'))).avantages[0]).toMatchObject({ code: null });
      expect(await refus(lireCode('ana', avantageId, options()))).toBe('partners.codeNeedsEnrolment');
    });

    it('un code réservé aux sorties comptées demande une sortie comptée, sans regarder la distance', async () => {
      const { campagneId, avantageId } = await avecCode({ acces: 'sortie-comptee' });
      await confirmer(EQUIPE, { type: 'avantage', id: avantageId, confirme: true }, options());
      await rejoindreCampagne('ana', campagneId, 'fr', options());
      expect(await refus(lireCode('ana', avantageId, options()))).toBe('partners.codeNeedsRun');
      expect((await publics(campagneId, membre('ana'))).avantages[0]).toMatchObject({ peutLire: false });
      await courir('ana');
      expect(await lireCode('ana', avantageId, options())).toBe(AVANTAGE.code);
    });

    it('un partenariat retiré, un accord terminé ou un code corrigé ferment le code', async () => {
      const { campagneId, marqueId, partenariatId, avantageId } = await avecCode();
      const ouvrir = () => confirmer(EQUIPE, { type: 'avantage', id: avantageId, confirme: true }, options());
      await ouvrir();
      await rejoindreCampagne('ana', campagneId, 'fr', options());
      await enregistrerAvantage(EQUIPE, partenariatId, avantageId, { ...AVANTAGE, code: 'NOUVEAU-15' }, options());
      expect(await refus(lireCode('ana', avantageId, options()))).toBe('partners.notFound');
      await ouvrir();
      expect(await lireCode('ana', avantageId, options())).toBe('NOUVEAU-15');
      await retirerPartenariat(EQUIPE, partenariatId, options());
      expect(await refus(lireCode('ana', avantageId, options()))).toBe('partners.notFound');
      await approuverPartenariat(EQUIPE, partenariatId, options());
      expect(await lireCode('ana', avantageId, options())).toBe('NOUVEAU-15');
      await terminerAccord(EQUIPE, marqueId, options());
      expect(await refus(lireCode('ana', avantageId, options()))).toBe('partners.notFound');
    });
  });

  const courir = (usagerId: string) =>
    creerSortie(
      usagerId,
      {
        date: '2026-12-10',
        type: 'facile',
        sport: 'course',
        terrain: null,
        titre: `Sortie de ${usagerId}`,
        distanceM: 5000,
        dureeS: 1500,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: null,
      },
      'saisie',
      options(),
    );

  describe('espace partenaire', () => {
    it('ne montre que des sommes, et rien sous cinq personnes', async () => {
      const { campagneId, marqueId, partenariatId } = await monter();
      await ouvrirAcces(EQUIPE, marqueId, 'test-marque', options());
      const avantageId = await enregistrerAvantage(EQUIPE, partenariatId, null, AVANTAGE, options());
      await confirmer(membre('marque'), { type: 'avantage', id: avantageId, confirme: true }, options());
      const chiffres = async () => (await espacePartenaire('marque', options()))[0]?.partenariats[0]?.chiffres;

      for (const id of MEMBRES.slice(0, 4)) {
        await rejoindreCampagne(id, campagneId, 'fr', options());
        await courir(id);
        await lireCode(id, avantageId, options());
      }
      // Quatre personnes : aucun nombre, zéro compris, pour qu'un partenaire ne devine personne.
      expect(await chiffres()).toEqual({ inscrits: null, actifs: null, sorties: null, metres: null });
      const lireOffre = async () => (await espacePartenaire('marque', options()))[0]?.partenariats[0]?.avantages[0];
      expect(await lireOffre()).toMatchObject({ remis: null, utilisations: null });

      await rejoindreCampagne('eli', campagneId, 'fr', options());
      expect(await chiffres()).toEqual({ inscrits: 5, actifs: null, sorties: null, metres: null });
      await courir('eli');
      await lireCode('eli', avantageId, options());
      expect(await chiffres()).toEqual({ inscrits: 5, actifs: 5, sorties: 5, metres: 25_000 });
      await noterUtilisations(membre('marque'), avantageId, ' 3 ', options());
      expect(await lireOffre()).toMatchObject({ remis: 5, utilisations: 3, utilisationsLe: JEUDI.toISOString() });
      expect(await refus(noterUtilisations(membre('marque'), avantageId, 'trois', options()))).toBe(
        'partners.usesInvalid',
      );

      const tout = JSON.stringify(await espacePartenaire('marque', options()));
      for (const id of MEMBRES) {
        expect(tout).not.toContain(`test-${id}`);
        expect(tout).not.toContain(`"${id}"`);
        expect(tout).not.toContain(`Sortie de ${id}`);
      }
      expect(tout).not.toContain('@');
      expect(tout).toContain(TEXTES.brief);
    });
  });

  describe('demandes de partenariat', () => {
    it('se garde avec l’accord lu, se traite, et se supprime sans laisser de texte au journal', async () => {
      const id = await envoyerDemande(DEMANDE, 'en', options());
      const { demandes } = await marquesPourEquipe(EQUIPE, options());
      expect(demandes).toMatchObject([
        { id, courriel: 'contact@example.test', langue: 'en', statut: 'nouvelle', accordVersion: '2026-12-24' },
      ]);
      await traiterDemande(EQUIPE, id, options());
      expect((await marquesPourEquipe(EQUIPE, options())).demandes[0]).toMatchObject({ statut: 'traitee' });
      await supprimerDemande(EQUIPE, id, options());
      expect((await marquesPourEquipe(EQUIPE, options())).demandes).toEqual([]);
      expect(await refus(supprimerDemande(EQUIPE, id, options()))).toContain('introuvable');
      const [trace] = await stockage.lire((d) => d.audit.recents(1));
      expect(trace).toMatchObject({ action: 'demande.supprimer', cibleType: 'demande', cibleId: id });
      // Aucun courriel ne part.
      expect(await stockage.lire((d) => d.courriels.de('equipe'))).toEqual([]);
    });

    it('s’efface au bout de douze mois', async () => {
      await envoyerDemande(DEMANDE, 'fr', options());
      const purge = (jour: string) => purgerDonneesExpirees(le(jour));
      expect(await purge('2027-12-10')).toMatchObject({ demandesPartenariat: 0 });
      expect(await purge('2027-12-11')).toMatchObject({ demandesPartenariat: 1 });
    });
  });

  describe('comptes', () => {
    it('l’export dit les accès et les codes lus ; la suppression du compte les emporte', async () => {
      const { campagneId, marqueId, partenariatId } = await monter();
      const avantageId = await enregistrerAvantage(EQUIPE, partenariatId, null, AVANTAGE, options());
      await confirmer(EQUIPE, { type: 'avantage', id: avantageId, confirme: true }, options());
      await ouvrirAcces(EQUIPE, marqueId, 'test-ana', options());
      await rejoindreCampagne('ana', campagneId, 'fr', options());
      await lireCode('ana', avantageId, options());
      expect((await exporterDonnees('ana', options())).partenaires).toEqual({
        acces: [{ marque: MARQUE.nom, ouvertLe: JEUDI.toISOString() }],
        codesLus: [{ marque: MARQUE.nom, offre: AVANTAGE.titreFr, luLe: JEUDI.toISOString() }],
        tirages: [],
      });
      await supprimerCompte('ana', options());
      expect(await stockage.lire((d) => d.codesRemis.compter())).toBe(0);
      expect(await stockage.lire((d) => d.marqueAcces.compter())).toBe(0);
    });
  });
}
