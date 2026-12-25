/**
 * Données de démonstration, jouées sur les deux stockages : tout est étiqueté, les totaux viennent du calcul, et elles ne
 * se mêlent jamais à de vrais comptes.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  campagneParAdresse,
  campagnesPourEquipe,
  catalogueCampagnes,
  mesCampagnes,
  reconcilierCampagne,
} from '@/lib/serveur/campagnes';
import { avisDe } from '@/lib/serveur/avis';
import { concoursPourEquipe, verifierTirage } from '@/lib/serveur/concours';
import { catalogueClubs, gestionClub, pageClub } from '@/lib/serveur/clubs';
import { etatConnexions } from '@/lib/serveur/connexions';
import type { Stockage } from '@/lib/serveur/depots';
import {
  espacePartenaire,
  lireCode,
  marquesPourEquipe,
  pagePartenaires,
  partenairesDuChallenge,
} from '@/lib/serveur/partenaires';
import { receptionsPourEquipe, relancerReception } from '@/lib/serveur/receptions';
import { chargerDemonstration } from '../../scripts/donnees-demonstration';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE = { usagerId: 'equipe', estAdmin: true };
/** Mercredi et dimanche soir : les dates du jeu suivent le jour du chargement. */
const JOURS = [new Date('2026-12-23T16:00:00Z'), new Date('2027-03-15T03:30:00Z')];

export function suiteDemonstration(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
  });
  afterEach(() => base.fermer());

  describe('données de démonstration', () => {
    it('un challenge en cours, un à venir, un terminé : étiquetés, avec des totaux que le recalcul confirme', async () => {
      for (const maintenant of JOURS) {
        const essai = await fabrique();
        const options = { stockage: essai.stockage, maintenant };
        try {
          const { comptes, motDePasse } = await chargerDemonstration(options);
          expect(comptes.every((courriel) => courriel.endsWith('@example.test'))).toBe(true);
          expect(motDePasse.length).toBeGreaterThanOrEqual(16);

          const cartes = await catalogueCampagnes(options);
          expect(cartes.map((c) => [c.phase, c.demonstration])).toEqual([
            ['en-cours', true],
            ['a-venir', true],
            ['terminee', true],
          ]);
          const enCours = cartes[0]!;
          expect(enCours.total?.participants).toBeGreaterThanOrEqual(5);
          expect(enCours.total?.metres).toBeGreaterThan(0);
          const toutes = await campagnesPourEquipe(EQUIPE, options);
          expect(toutes.filter((c) => c.statut === 'brouillon')).toHaveLength(1);
          for (const { id, statut } of toutes) {
            if (statut === 'brouillon') continue;
            const bilan = await reconcilierCampagne(EQUIPE, id, options);
            expect(bilan).toEqual({ lignes: 0, avant: bilan.apres, apres: bilan.apres });
          }

          // La première personne montre ce qu'un membre peut rencontrer : semaine validée, sorties écartées et leur raison.
          const premiere = await essai.stockage.lire((d) => d.usagers.parCourriel(comptes[0] ?? ''));
          const vue = { usagerId: premiere?.id ?? '', estAdmin: false };
          const page = await campagneParAdresse(enCours.slug, vue, options);
          expect(page?.semaines[0]?.close).toBe(true);
          expect(page?.moi?.semaines[0]?.admissible).toBe(true);
          expect(new Set(page?.moi?.sorties.map((s) => s.raison))).toEqual(
            new Set([null, 'distance', 'doublon', 'sport']),
          );
          expect(page?.reglement).toHaveLength(2);
          expect(await mesCampagnes(vue.usagerId, options)).toHaveLength(1);

          // Sa connexion d'essai : une sortie reçue, un message en échec que l'équipe relance avec succès.
          const connexion = { statut: 'active', enAttente: 0, sorties: 1, enEchec: 1 };
          expect(await etatConnexions(vue.usagerId, options)).toMatchObject([connexion]);
          const { echecs } = await receptionsPourEquipe(EQUIPE, options);
          expect(await relancerReception(EQUIPE, echecs[0]?.id ?? '', options)).toBe('appliquee');
          expect(await etatConnexions(vue.usagerId, options)).toMatchObject([{ ...connexion, sorties: 2, enEchec: 0 }]);
        } finally {
          await essai.fermer();
        }
      }
    });

    it('deux clubs, dont le nom dit qu’ils sont inventés : l’exemple est membre de l’un et tient l’autre', async () => {
      for (const maintenant of JOURS) {
        const essai = await fabrique();
        const options = { stockage: essai.stockage, maintenant };
        try {
          const { comptes, adresses } = await chargerDemonstration(options);
          const ana = (await essai.stockage.lire((d) => d.usagers.parCourriel(comptes[0] ?? '')))?.id ?? '';
          const clubs = await catalogueClubs(ana, options);
          expect(clubs.map((c) => [c.nom, c.acces, c.role, c.estCreateur, c.effectif])).toEqual([
            ['Foulées de démonstration', 'public', 'membre', false, 6],
            ['Piste de démonstration', 'prive', 'admin', true, 3],
          ]);
          for (const { slug } of clubs) expect(adresses).toContain(`/clubs/${slug}`);

          // Le club ouvert : ce qu'un visiteur en lit, puis ce qu'un membre y trouve.
          const [ouvert, prive] = clubs.map((c) => c.slug);
          const visiteur = await pageClub(null, ouvert ?? '', options);
          expect(visiteur?.effectif).toBe(6);
          expect(JSON.stringify(visiteur)).not.toMatch(/fictif\)|demo-/);
          const vue = await pageClub(ana, ouvert ?? '', options);
          expect(vue?.sorties.map((s) => [s.titre, s.maReponse, s.annulee])).toEqual([
            ['Footing en groupe', 'oui', false],
            ['Séance de côtes', null, false],
            ['Sortie longue', 'oui', true],
          ]);
          expect(vue?.publications).toHaveLength(2);
          expect(vue?.regularite.length).toBeGreaterThanOrEqual(5);
          expect((await avisDe(ana, options)).map((x) => [x.type, x.lu])).toContainEqual(['sortie-annulee', false]);

          const gestion = await gestionClub(ana, prive ?? '', options);
          expect(gestion?.membres.map((m) => m.role)).toEqual(['admin', 'animateur', 'membre']);
          expect(gestion?.invitations.map((i) => [i.etat, i.utilisees])).toEqual([['valable', 3]]);
          expect(gestion?.exclus).toHaveLength(1);
        } finally {
          await essai.fermer();
        }
      }
    });

    it('une marque inventée soutient le challenge en cours : lots, codes, espace à elle et un tirage d’essai', async () => {
      for (const maintenant of JOURS) {
        const essai = await fabrique();
        const options = { stockage: essai.stockage, maintenant };
        const compte = async (prenom: string) =>
          (await essai.stockage.lire((d) => d.usagers.parCourriel(`demo-${prenom}@example.test`)))?.id ?? '';
        try {
          await chargerDemonstration(options);
          const [enCours] = await catalogueCampagnes(options);
          const campagneId = enCours?.id ?? '';
          const ana = await compte('ana');
          const vu = await partenairesDuChallenge(campagneId, { usagerId: ana, estAdmin: false }, options);
          expect(vu.partenaires.map((p) => [p.nom, p.demonstration, p.site])).toEqual([
            ['Marque de démonstration', true, null],
          ]);
          expect(vu.lots.map((lot) => lot.semaine)).toEqual([1, 2, 0]);
          expect(vu.avantages.map((a) => [a.phase, a.acces, a.peutLire])).toEqual([
            ['ouvert', 'inscrits', true],
            ['a-venir', 'sortie-comptee', false],
          ]);
          expect(await lireCode(ana, vu.avantages[0]?.id ?? '', options)).toBe('EXEMPLE-10');
          // Une marque inventée n'est jamais nommée parmi les partenaires.
          expect((await pagePartenaires(options)).marques).toEqual([]);

          const [espace] = await espacePartenaire(await compte('marque'), options);
          const [partenariat] = espace?.partenariats ?? [];
          expect(partenariat?.chiffres).toMatchObject({ inscrits: 8, actifs: 8 });
          // Les mêmes semaines closes que sur la page du challenge.
          const page = await campagneParAdresse(enCours?.slug ?? '', { usagerId: null, estAdmin: false }, options);
          const closes = page?.semaines.filter((s) => s.close).map((s) => s.numero);
          expect(closes).toContain(1);
          expect(partenariat?.semaines.map((s) => s.numero)).toEqual(closes);
          expect(partenariat?.lots.map((lot) => lot.confirmePar)).toEqual(['marque', 'equipe', null, 'marque']);

          const reglages = { ...options, administrateurs: ['demo-equipe@example.test'] };
          const fiche = await concoursPourEquipe(EQUIPE, campagneId, reglages);
          expect(fiche?.ouvertLe).toBeNull();
          const tirage = fiche?.tirages.find((t) => t.semaine === 1);
          expect(tirage?.reel).toBeNull();
          expect(tirage?.essai?.personnes).toHaveLength(2);
          expect((await verifierTirage(EQUIPE, tirage?.essai?.id ?? '', reglages)).etat).toBe('identique');

          const { marques, demandes } = await marquesPourEquipe(EQUIPE, options);
          expect(marques.map((m) => [m.nom, m.statut, m.demonstration])).toEqual([
            ['Marque de démonstration', 'active', true],
          ]);
          expect(demandes.map((d) => [d.courriel, d.statut])).toEqual([['demo-boutique@example.test', 'nouvelle']]);
        } finally {
          await essai.fermer();
        }
      }
    });

    it('aucun courriel ne part, aucun compte n’attend de confirmation', async () => {
      await chargerDemonstration({ stockage, maintenant: JOURS[0] });
      const enFile = await stockage.lire((d) => d.courriels.compterParStatut());
      expect(Object.values(enFile).reduce((somme, n) => somme + n, 0)).toBe(0);
    });

    it('refuse un stockage qui contient déjà un compte, réel ou de démonstration, sans rien écrire', async () => {
      await insererUsagers(stockage, usagerDeTest('ana'));
      await expect(chargerDemonstration({ stockage, maintenant: JOURS[0] })).rejects.toThrow(/déjà des comptes/);
      expect(await stockage.lire((d) => d.usagers.compter())).toBe(1);
      expect(await catalogueCampagnes({ stockage, maintenant: JOURS[0] })).toEqual([]);
    });
  });
}
