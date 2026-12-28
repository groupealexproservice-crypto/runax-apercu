/**
 * Données de démonstration, jouées sur les deux stockages : tout est étiqueté, les totaux viennent du calcul, et elles ne
 * se mêlent jamais à de vrais comptes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jourDans } from '@/lib/domain/fuseaux';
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
import { consentementsDe } from '@/lib/serveur/consentements';
import { journalDe } from '@/lib/serveur/journal';
import { objectifsDe } from '@/lib/serveur/objectifs';
import {
  espacePartenaire,
  lireCode,
  marquesPourEquipe,
  pagePartenaires,
  partenairesDuChallenge,
} from '@/lib/serveur/partenaires';
import { plansDe } from '@/lib/serveur/plans-enregistres';
import { receptionsPourEquipe, relancerReception } from '@/lib/serveur/receptions';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { chargerDemonstration } from '../../scripts/donnees-demonstration';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE = { usagerId: 'equipe', estAdmin: true };
/** Mercredi et dimanche soir : les dates du jeu suivent le jour du chargement. */
const JOURS = ['2026-12-23T16:00:00Z', '2027-03-15T03:30:00Z'];

export function suiteDemonstration(fabrique: FabriqueStockage): void {
  describe.each(JOURS)('données de démonstration, chargées le %s', (jour) => {
    const maintenant = new Date(jour);
    let base: StockageDeTest;
    let options: { stockage: StockageDeTest['stockage']; maintenant: Date };
    let jeu: Awaited<ReturnType<typeof chargerDemonstration>>;

    beforeAll(async () => {
      base = await fabrique();
      options = { stockage: base.stockage, maintenant };
      jeu = await chargerDemonstration(options);
    });
    afterAll(() => base.fermer());

    const compte = async (prenom: string) =>
      (await base.stockage.lire((d) => d.usagers.parCourriel(`demo-${prenom}@example.test`)))?.id ?? '';

    it('aucun courriel ne part, aucun compte n’attend de confirmation', async () => {
      const enFile = await base.stockage.lire((d) => d.courriels.compterParStatut());
      expect(Object.values(enFile).reduce((somme, n) => somme + n, 0)).toBe(0);
    });

    it('un challenge en cours, un à venir, un terminé : étiquetés, avec des totaux que le recalcul confirme', async () => {
      expect(jeu.comptes.every((courriel) => courriel.endsWith('@example.test'))).toBe(true);
      expect(jeu.motDePasse.length).toBeGreaterThanOrEqual(16);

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
      const premiere = await base.stockage.lire((d) => d.usagers.parCourriel(jeu.comptes[0] ?? ''));
      const vue = { usagerId: premiere?.id ?? '', estAdmin: false };
      const page = await campagneParAdresse(enCours.slug, vue, options);
      expect(page?.semaines[0]?.close).toBe(true);
      expect(page?.moi?.semaines[0]?.admissible).toBe(true);
      expect(new Set(page?.moi?.sorties.map((s) => s.raison))).toEqual(new Set([null, 'distance', 'doublon', 'sport']));
      expect(page?.reglement).toHaveLength(2);
      expect(await mesCampagnes(vue.usagerId, options)).toHaveLength(1);

      // Sa connexion d'essai : une sortie reçue, un message en échec que l'équipe relance avec succès.
      const connexion = { statut: 'active', enAttente: 0, sorties: 1, enEchec: 1 };
      expect(await etatConnexions(vue.usagerId, options)).toMatchObject([connexion]);
      const { echecs } = await receptionsPourEquipe(EQUIPE, options);
      expect(await relancerReception(EQUIPE, echecs[0]?.id ?? '', options)).toBe('appliquee');
      expect(await etatConnexions(vue.usagerId, options)).toMatchObject([{ ...connexion, sorties: 2, enEchec: 0 }]);
    });

    it('deux clubs, dont le nom dit qu’ils sont inventés : l’exemple est membre de l’un et tient l’autre', async () => {
      const ana = (await base.stockage.lire((d) => d.usagers.parCourriel(jeu.comptes[0] ?? '')))?.id ?? '';
      const clubs = await catalogueClubs(ana, options);
      expect(clubs.map((c) => [c.nom, c.acces, c.role, c.estCreateur, c.effectif])).toEqual([
        ['Foulées de démonstration', 'public', 'membre', false, 6],
        ['Piste de démonstration', 'prive', 'admin', true, 3],
      ]);
      for (const { slug } of clubs) expect(jeu.adresses).toContain(`/clubs/${slug}`);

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
    });

    it('une marque inventée soutient le challenge en cours : lots, codes, espace à elle et un tirage d’essai', async () => {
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
    });

    it('l’espace de l’exemple est rempli : profil, plan en cours, deux courses à venir, et aucune donnée de santé', async () => {
      const ana = await compte('ana');
      expect((await profilCoureurDe(ana, options))?.discipline).toBe('route');
      const [plan, ...autresPlans] = await plansDe(ana, options);
      expect(autresPlans).toEqual([]);
      expect(plan?.plan.semaines).toHaveLength(12);
      const seances = plan?.plan.seancesStructurees ?? [];
      expect(seances.map((seance) => seance.status)).toEqual(['planned', 'planned', 'planned']);
      expect(seances[0]?.localDay).toBe(jourDans(maintenant, 'America/Montreal'));
      const jourDuPlan = Math.floor((maintenant.getTime() - Date.parse(plan?.creeLe ?? '')) / 86_400_000);
      expect(jourDuPlan).toBeGreaterThanOrEqual(21);
      expect(jourDuPlan).toBeLessThan(28);
      const { objectifs } = await objectifsDe(ana, options);
      expect(objectifs.map((o) => [o.titre, o.priorite, o.etat, Date.parse(o.date) > maintenant.getTime()])).toEqual([
        ['5 km de démonstration', 'B', 'prevu', true],
        ['10 km de démonstration', 'A', 'prevu', true],
      ]);
      expect(await consentementsDe(ana, options)).toEqual([]);
      const sorties = await journalDe(ana, options);
      expect(sorties.length).toBeGreaterThanOrEqual(12);
      // Ce que le connecteur d'essai apporte arrive sans effort noté : la charge de sa semaine se dit incomplète.
      const sansEffort = sorties.filter((sortie) => sortie.rpe === null);
      expect(new Set(sansEffort.map((sortie) => sortie.origine))).toEqual(new Set(['connecteur']));
      expect(sorties.every((sortie) => /de démonstration$/i.test(sortie.titre) && sortie.fcMoyenne === null)).toBe(
        true,
      );
    });
  });

  it('la démonstration refuse un stockage qui contient déjà un compte, réel ou non, sans rien écrire', async () => {
    const { stockage, fermer } = await fabrique();
    const options = { stockage, maintenant: new Date(JOURS[0] ?? '') };
    try {
      await insererUsagers(stockage, usagerDeTest('ana'));
      await expect(chargerDemonstration(options)).rejects.toThrow(/déjà des comptes/);
      expect(await stockage.lire((d) => d.usagers.compter())).toBe(1);
      expect(await catalogueCampagnes(options)).toEqual([]);
    } finally {
      await fermer();
    }
  });
}
