/**
 * Ce qu'un compte de l'équipe a le droit de lire d'un membre (SEC-P0-A, docs/securite/acces-autrui.md), lecture par lecture,
 * écrit d'après les lignes gardées comme tests/partages/sec-p0a-regles.ts.
 */
import type { SignalementStocke, SortieStockee } from '@/lib/serveur/modele';
import { AUTRUI, type Liens, type Regle } from './sec-p0a-regles';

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
