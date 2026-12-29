/**
 * Verdict SEC-P0-A, côté équipe : ce qu'un compte de l'équipe lit des membres, comparé à ce qui est écrit ici, et le refus
 * de chacune de ses lectures à toute autre personne (docs/securite/acces-autrui.md). Même jeu marqué et même recherche que
 * tests/partages/sec-p0a-lectures.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { abonnementsPourSuivi } from '@/lib/serveur/abonnement';
import { journalPourEquipe } from '@/lib/serveur/audit';
import { avisPourEquipe, avisRecents } from '@/lib/serveur/avis-incident';
import { campagneParAdresse, campagnePourEquipe, campagnesPourEquipe } from '@/lib/serveur/campagnes';
import { clientsCoachingPourEquipe } from '@/lib/serveur/clients-coaching';
import { affectationsPourEquipe, coachsPourEquipe } from '@/lib/serveur/coaching';
import { filCommunautaire, profilPublic, signalementsPourEquipe, sortieCommunautaire } from '@/lib/serveur/communaute';
import { concoursPourEquipe } from '@/lib/serveur/concours';
import { chercherCompte } from '@/lib/serveur/equipe';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { lireIndicateurs } from '@/lib/serveur/indicateurs';
import { sortiePourLecteur } from '@/lib/serveur/journal';
import type { Donnees, SignalementStocke, SortieStockee } from '@/lib/serveur/modele';
import { contestationsPourEquipe } from '@/lib/serveur/moderation';
import { organisationsPourEquipe } from '@/lib/serveur/organisations';
import { marquePourEquipe, marquesPourEquipe, partenairesDuChallenge } from '@/lib/serveur/partenaires';
import { receptionsPourEquipe } from '@/lib/serveur/receptions';
import { demandesDuStage, stagePour, stagePourEquipe, stagesPourEquipe } from '@/lib/serveur/stages';
import { filPourEquipe, filsRecents } from '@/lib/serveur/suivi';
import {
  AUTRUI,
  champsLus,
  donneesDans,
  donneesMarquees,
  LE,
  liensDe,
  marquesDe,
  type Appels,
  type BaseDeTest,
  type Lecteur,
  type Lue,
  type Regle,
} from './sec-p0a-lectures';

/** Les lectures réservées à l'équipe : un membre et un visiteur y sont refusés. */
export const RESERVEES: Record<string, Appels> = {
  'abonnement.abonnementsPourSuivi': ({ vue, o }) => [() => abonnementsPourSuivi(vue, o)],
  'audit.journalPourEquipe': ({ vue, o }) => [() => journalPourEquipe(vue, 500, o)],
  'avis-incident.avisPourEquipe': ({ vue, d, o }) =>
    (d.avisIncidents ?? []).map((a) => () => avisPourEquipe(vue, a.id, o)),
  'avis-incident.avisRecents': ({ vue, o }) => [() => avisRecents(vue, o)],
  'campagnes.campagnePourEquipe': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => campagnePourEquipe(vue, c.id, o)),
  'campagnes.campagnesPourEquipe': ({ vue, o }) => [() => campagnesPourEquipe(vue, o)],
  'clients-coaching.clientsCoachingPourEquipe': ({ vue, o }) => [() => clientsCoachingPourEquipe(vue, o)],
  'coaching.affectationsPourEquipe': ({ vue, o }) => [() => affectationsPourEquipe(vue, o)],
  'coaching.coachsPourEquipe': ({ vue, o }) => [() => coachsPourEquipe(vue, o)],
  'communaute.signalementsPourEquipe': ({ vue, o }) => [() => signalementsPourEquipe(vue, o)],
  'concours.concoursPourEquipe': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => concoursPourEquipe(vue, c.id, o)),
  'equipe.chercherCompte': ({ vue, d, o }) =>
    d.usagers.flatMap((u) => [() => chercherCompte(vue, u.pseudo, o), () => chercherCompte(vue, u.courriel, o)]),
  'indicateurs.lireIndicateurs': ({ vue, o }) => [() => lireIndicateurs(vue, o)],
  'moderation.contestationsPourEquipe': ({ vue, o }) => [() => contestationsPourEquipe(vue, o)],
  'organisations.organisationsPourEquipe': ({ vue, o }) => [() => organisationsPourEquipe(vue, o)],
  'partenaires.marquePourEquipe': ({ vue, d, o }) => (d.marques ?? []).map((m) => () => marquePourEquipe(vue, m.id, o)),
  'partenaires.marquesPourEquipe': ({ vue, o }) => [() => marquesPourEquipe(vue, o)],
  'receptions.receptionsPourEquipe': ({ vue, o }) => [() => receptionsPourEquipe(vue, o)],
  'stages.demandesDuStage': ({ vue, d, o }) => (d.stages ?? []).map((s) => () => demandesDuStage(vue, s.id, o)),
  'stages.stagePourEquipe': ({ vue, d, o }) => (d.stages ?? []).map((s) => () => stagePourEquipe(vue, s.id, o)),
  'stages.stagesPourEquipe': ({ vue, o }) => [() => stagesPourEquipe(vue, o)],
  'suivi.filPourEquipe': ({ id, vue, d, o }) =>
    (d.affectations ?? []).map((a) => () => filPourEquipe(id, a.athleteId, a.coachId, vue.estAdmin, o)),
  'suivi.filsRecents': ({ vue, o }) => [() => filsRecents(vue, 100, o)],
};

/** Les pages des membres qui reçoivent aussi le droit de l'équipe : il ne doit y ouvrir que ce qui est écrit plus bas. */
export const PARTAGEES: Record<string, Appels> = {
  'campagnes.campagneParAdresse': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => campagneParAdresse(c.slug, vue, o)),
  'communaute.filCommunautaire': ({ vue, o }) => [1, 2].map((page) => () => filCommunautaire(vue, page, o)),
  'communaute.profilPublic': ({ vue, d, o }) => d.usagers.map((u) => () => profilPublic(vue, u.pseudo, o)),
  'communaute.sortieCommunautaire': ({ vue, d, o }) => d.sorties.map((s) => () => sortieCommunautaire(vue, s.id, o)),
  'journal.sortiePourLecteur': ({ vue, id, d, o }) =>
    d.sorties.map((s) => () => sortiePourLecteur({ id, estAdmin: vue.estAdmin }, s.id, o)),
  'partenaires.partenairesDuChallenge': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => partenairesDuChallenge(c.id, vue, o)),
  'stages.stagePour': ({ vue, d, o }) => (d.stages ?? []).map((s) => () => stagePour(s.slug, vue, o)),
};

const un = <T>(ligne: unknown) => ligne as T;
const estLe = (liste: readonly object[] | undefined, champ: string, qui: string | null) =>
  (liste ?? []).some((ligne) => (ligne as Record<string, unknown>)[champ] === qui);

/** Une sortie partagée, même masquée ; une sortie privée seulement sous un signalement encore ouvert. */
const accessible = (s: SortieStockee, { d }: Liens) =>
  s.partage === 'membres' ||
  d.signalements.some((g) => g.statut === 'ouvert' && (g.cibleId === s.id || g.sortieId === s.id));
const sortie: Regle = (_l, m, x) => accessible(un<SortieStockee>(m.ligne), x);
const dessous: Regle = (_l, m, x) => accessible(un<SortieStockee>(m.parent), x);

/** Vrai si un signalement de l'équipe vise ce contenu. */
const vise = ({ d }: Liens, type: SignalementStocke['cibleType'], id: unknown, ouvert = false) =>
  d.signalements.some((g) => g.cibleType === type && g.cibleId === id && (!ouvert || g.statut === 'ouvert'));
/** Suspendu par une reprise, un commentaire ne se lit que sous un signalement encore ouvert qui le vise, lui. */
const enPlace = (x: Liens, { id, suspenduLe }: { id?: unknown; suspenduLe?: unknown }) =>
  suspenduLe === null || vise(x, 'commentaire', id, true);
const commentaire: Regle = (l, m, x) => dessous(l, m, x) && enPlace(x, m.ligne);
const parDessus: Regle = (_l, m, x) =>
  x.d.sorties.some(
    (s) => accessible(s, x) && (s.auteurId === m.a || s.commentaires.some((c) => c.auteurId === m.a && enPlace(x, c))),
  );
const visee: Regle = (l, m, x) => sortie(l, m, x) && vise(x, 'sortie', m.ligne.id);
const commentaireVise: Regle = (l, m, x) => commentaire(l, m, x) && vise(x, 'commentaire', m.ligne.id);
/** La sortie signalée, ou celle d'un commentaire signalé. */
const citee: Regle = (l, m, x) =>
  visee(l, m, x) || (sortie(l, m, x) && x.d.signalements.some((g) => g.sortieId === m.ligne.id));
const auteurVise: Regle = (_l, m, x) =>
  vise(x, 'membre', m.a) ||
  (x.d.clubs ?? []).some((c) => c.createurId === m.a && vise(x, 'club', c.id)) ||
  x.d.sorties.some(
    (s) =>
      (s.auteurId === m.a && vise(x, 'sortie', s.id)) ||
      s.commentaires.some((c) => c.auteurId === m.a && enPlace(x, c) && vise(x, 'commentaire', c.id)),
  );
const profilVise: Regle = (_l, m, x) => vise(x, 'membre', m.a, m.ligne.profilPublic !== true);

/** Une décision contestée par son auteur : il demande lui-même à l'équipe de relire. */
const contestee: Regle = (_l, m) => m.ligne.contestation === 'ouverte';
const aConteste: Regle = (_l, m, x) =>
  (x.d.decisions ?? []).some((y) => y.auteurId === m.a && y.contestation === 'ouverte');
const relue =
  (type: 'sortie' | 'commentaire'): Regle =>
  (_l, m, x) =>
    (x.d.decisions ?? []).some(
      (y) => y.cibleType === type && y.contestation === 'ouverte' && y.cibleId === m.ligne.id && y.auteurId === m.a,
    );
const titreRelu: Regle = (l, m, x) =>
  relue('sortie')(l, m, x) ||
  (sortie(l, m, x) && (x.d.decisions ?? []).some((y) => y.contestation === 'ouverte' && y.sortieId === m.ligne.id));

const suivis: Regle = (_l, m, x) =>
  estLe(x.d.affectations, 'coachId', m.a) || estLe(x.d.affectations, 'athleteId', m.a);
const demandeur: Regle = (_l, m, x) =>
  (x.d.stageInterets ?? []).some((i) => i.usagerId === m.a && i.suspendueLe === null);
const toujours: Regle = () => true;

/** Ce que chaque lecture montre d'un membre à l'équipe, et la règle qui le permet. Une lecture absente n'en montre rien. */
export const EQUIPE: Record<string, Record<string, Regle>> = {
  'abonnement.abonnementsPourSuivi': { 'usagers.pseudo': (_l, m, x) => estLe(x.d.abonnements, 'usagerId', m.a) },
  'avis-incident.avisPourEquipe': {
    'usagers.pseudo': (_l, m, x) =>
      (x.d.avisIncidents ?? []).some((a) => a.statut !== 'envoye' && a.destinataires.includes(m.a ?? '')),
  },
  // La liste des comptes et de leur suivi de coaching : le pseudo, jamais l'adresse.
  'clients-coaching.clientsCoachingPourEquipe': { 'usagers.pseudo': toujours },
  'coaching.affectationsPourEquipe': { 'usagers.pseudo': suivis },
  'coaching.coachsPourEquipe': { 'usagers.pseudo': (_l, m, x) => estLe(x.d.coachs, 'usagerId', m.a) },
  'communaute.signalementsPourEquipe': {
    'signalements.precision': toujours,
    'usagers.pseudo': auteurVise,
    'usagers.biographie': profilVise,
    'sorties.titre': citee,
    'sorties.notes': visee,
    'commentaires.texte': commentaireVise,
    'clubs.nom': (_l, m, x) => vise(x, 'club', m.ligne.id),
    'clubs.description': (_l, m, x) => vise(x, 'club', m.ligne.id),
  },
  'concours.concoursPourEquipe': { 'usagers.pseudo': (_l, m, x) => estLe(x.d.gagnants, 'usagerId', m.a) },
  // Un compte à la fois, trouvé par son pseudo ou son adresse exacts.
  'equipe.chercherCompte': { 'usagers.pseudo': toujours },
  'moderation.contestationsPourEquipe': {
    'usagers.pseudo': aConteste,
    'decisions.explication': contestee,
    'decisions.contestationTexte': contestee,
    'decisions.anciennePresentation': contestee,
    'sorties.titre': titreRelu,
    'commentaires.texte': (l, m, x) => relue('commentaire')(l, m, x) && enPlace(x, m.ligne),
  },
  // L'équipe crée l'organisation : elle en lit le nom et des nombres, jamais un pseudo.
  'organisations.organisationsPourEquipe': { 'organisations.nom': toujours },
  'partenaires.marquePourEquipe': { 'usagers.pseudo': (_l, m, x) => estLe(x.d.marqueAcces, 'usagerId', m.a) },
  'partenaires.marquesPourEquipe': {
    'demandesPartenariat.entreprise': toujours,
    'demandesPartenariat.nom': toujours,
    'demandesPartenariat.courriel': toujours,
    'demandesPartenariat.message': toujours,
  },
  // La personne a demandé qu'on lui écrive au sujet du stage : son adresse n'est montrée que là.
  'stages.demandesDuStage': { 'usagers.pseudo': demandeur, 'usagers.courriel': demandeur },
  'stages.stagePourEquipe': { 'usagers.pseudo': (_l, m, x) => estLe(x.d.stages, 'reluParId', m.a) },
  'suivi.filPourEquipe': { 'usagers.pseudo': suivis, 'messagesCoach.texte': toujours },
  'suivi.filsRecents': { 'usagers.pseudo': suivis },

  // Le droit de l'équipe n'ajoute rien au fil ni aux profils.
  'communaute.filCommunautaire': AUTRUI['communaute.filCommunautaire']!,
  'communaute.profilPublic': AUTRUI['communaute.profilPublic']!,
  'communaute.sortieCommunautaire': {
    'usagers.pseudo': parDessus,
    'sorties.titre': sortie,
    'sorties.notes': sortie,
    'commentaires.texte': commentaire,
  },
  'journal.sortiePourLecteur': { 'sorties.titre': sortie, 'sorties.traceGps': sortie },
};
type Liens = ReturnType<typeof liensDe>;

export function suiteLecturesDeLEquipe(ouvrir: (donnees: Donnees) => Promise<BaseDeTest>): void {
  describe('SEC-P0-A : ce que l’équipe lit des membres', () => {
    let base: BaseDeTest;
    let d: Donnees;
    beforeAll(async () => {
      base = await ouvrir(donneesMarquees());
      d = await base.brut();
    }, 60_000);
    afterAll(() => base?.fermer());

    const lecteur = (id: string | null, estAdmin: boolean): Lecteur => ({
      id: id ?? '',
      vue: { usagerId: id, estAdmin },
      d,
      o: { stockage: base.stockage, maintenant: LE },
    });

    it('chaque lecture montre exactement ce qui est écrit, et rien de plus', async () => {
      const marques = marquesDe(d);
      const liens = liensDe(d);
      const { id } = d.usagers[9]!;
      const lues: Lue[] = [];
      for (const [lecture, appels] of Object.entries({ ...RESERVEES, ...PARTAGEES })) {
        for (const appel of appels(lecteur(id, true))) {
          for (const donnee of donneesDans(await appel(), marques)) {
            if (donnee.a !== id || donnee.champ === 'effacée') lues.push({ ...donnee, lecture, lecteur: id });
          }
        }
      }
      const interdites = lues.filter((lue) => !EQUIPE[lue.lecture]?.[lue.champ]?.(id, lue, liens));
      expect([...new Set(interdites.map((x) => `${x.lecture} : ${x.champ} ${String(x.ligne.id)}`))]).toEqual([]);
      const prevus = Object.entries(EQUIPE).map(([lecture, regles]) => [lecture, Object.keys(regles).sort()]);
      expect(champsLus(lues)).toEqual(Object.fromEntries(prevus));
    }, 60_000);

    it.each([
      ['un membre', () => d.usagers[9]!.id],
      ['un visiteur', () => null],
    ])(
      '%s est refusé à chacune des lectures réservées',
      async (_qui, id) => {
        for (const [lecture, appels] of Object.entries(RESERVEES)) {
          const refuses = appels(lecteur(id(), false));
          expect(refuses.length, lecture).toBeGreaterThan(0);
          for (const appel of refuses) {
            const reponse = await appel().catch((erreur: unknown) => erreur);
            expect(reponse === null || reponse instanceof ErreurMetier, lecture).toBe(true);
            if (reponse instanceof ErreurMetier) expect(reponse.message, lecture).toContain('réservé à l’équipe');
          }
        }
      },
      60_000,
    );
  });
}
