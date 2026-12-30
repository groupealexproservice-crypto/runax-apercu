/**
 * Ce qu'une personne a le droit de lire d'une autre (SEC-P0-A, docs/securite/acces-autrui.md), lecture par lecture. Les règles
 * sont écrites d'après les lignes gardées, sans appeler une seule règle du site. Celles de l'équipe :
 * tests/partages/sec-p0a-regles-equipe.ts.
 */
import type { CategoriePartage } from '@/lib/domain/partages-suivi';
import { CODES_ALERTE_SANTE } from '@/lib/domain/pilotage';
import type {
  AlerteSuiviStockee,
  ChallengeStocke,
  ClubStocke,
  Donnees,
  EvenementSportifStocke,
  SortieStockee,
} from '@/lib/serveur/modele';
import type { ReferenceAllureStockee } from '@/lib/serveur/modele-decrit';
import { LE, type Donnee } from './sec-p0a-jeu';

/** Les liens entre les personnes, relus dans les lignes gardées. */
export function liensDe(d: Donnees, maintenant = LE) {
  const { clubMembres = [], affectations = [], partagesSuivi = [], consentements = [], clubs = [] } = d;
  const bloques = (l: string, a: string | null) =>
    d.blocages.some((b) => (b.auteurId === l && b.cibleId === a) || (b.auteurId === a && b.cibleId === l));
  const role = (club: string | null, qui: string | null) =>
    clubMembres.find((m) => m.clubId === club && m.usagerId === qui)?.role;
  const suivi = (coach: string | null, athlete: string | null) =>
    affectations.find((a) => a.statut === 'active' && a.coachId === coach && a.athleteId === athlete);
  return {
    d,
    /** Une invitation qui n'est pas échue. */
    enCours: (i: { expireLe: string }) => i.expireLe > maintenant.toISOString(),
    bloques,
    role,
    suivi,
    club: (id: string | null) => clubs.find((c) => c.id === id && !c.masque),
    partagee: (l: string, s: SortieStockee) =>
      l !== '' && s.partage === 'membres' && !s.masquee && s.origine !== 'strava' && !bloques(l, s.auteurId),
    /** Écrit pendant leur suivi, ou d'avant et montré par l'athlète. */
    duSuivi: (l: string, { a, ligne }: Donnee, categorie?: CategoriePartage) => {
      const actif = suivi(l, a);
      const montree = partagesSuivi.some(
        (p) => p.affectationId === actif?.id && p.categorie === categorie && p.retireLe === null,
      );
      return actif !== undefined && (montree || ligne.affectationId === actif.id);
    },
    accord: (qui: string | null) =>
      consentements.find((c) => c.usagerId === qui && c.type === 'recuperation' && c.retireLe === null),
  };
}
export type Liens = ReturnType<typeof liensDe>;

export type Regle = (lecteur: string, lue: Donnee, x: Liens) => boolean;
const un = <T>(ligne: unknown) => ligne as T;

const partagee: Regle = (l, m, x) => x.partagee(l, un<SortieStockee>(m.ligne));
const commentaire: Regle = (l, m, x) => {
  const sortie = un<SortieStockee>(m.parent);
  const lisible = m.ligne.masque === false && m.ligne.suspenduLe === null;
  return (sortie.auteurId === l || x.partagee(l, sortie)) && lisible && !x.bloques(l, m.a);
};
/** Le nom suit le contenu : l'auteur d'une sortie partagée, ou d'un commentaire qu'on peut lire. */
const nomAuFil: Regle = (l, m, x) =>
  x.d.sorties.some(
    (s) =>
      (s.auteurId === m.a && x.partagee(l, s)) ||
      s.commentaires.some((c) => c.auteurId === m.a && commentaire(l, { ...m, ligne: { ...c }, parent: { ...s } }, x)),
  );
const profil: Regle = (l, m, x) => l !== '' && m.ligne.profilPublic === true && !x.bloques(l, m.a);

const club: Regle = (l, { ligne, a }, x) => {
  const { id, acces, masque } = un<ClubStocke>(ligne);
  if (masque) return false;
  if (x.role(id, l) !== undefined) return true;
  return (acces === 'public' || (acces === 'membres' && l !== '')) && !x.bloques(l, a);
};
/** Une personne retirée d'un club en lit encore le nom, dans l'avis qui le lui dit. */
const clubOuRetrait: Regle = (l, m, x) =>
  club(l, m, x) ||
  (x.d.avis ?? []).some((avis) => avis.type === 'club-retrait' && avis.usagerId === l && avis.clubId === m.ligne.id);
const memeClub: Regle = (l, m, x) =>
  (x.d.clubMembres ?? []).some((moi) => moi.usagerId === l && x.role(moi.clubId, m.a) !== undefined) &&
  !x.bloques(l, m.a);
const publication: Regle = (l, m, x) => {
  const { clubId, masque } = un<{ clubId: string; masque: boolean }>(m.ligne);
  return x.role(clubId, l) !== undefined && !masque && !x.bloques(l, m.a);
};
/** Le créateur et les administrateurs lisent tous les membres et les personnes exclues, même en blocage. */
const gere: Regle = (l, m, x) =>
  (x.d.clubs ?? []).some(
    (c) =>
      !c.masque &&
      x.role(c.id, l) === 'admin' &&
      (x.role(c.id, m.a) !== undefined ||
        (x.d.clubExclusions ?? []).some((e) => e.clubId === c.id && e.usagerId === m.a)),
  );
const encadre: Regle = (l, { ligne }, x) => ['admin', 'animateur'].includes(x.role(un<ClubStocke>(ligne).id, l) ?? '');

const reponse = (l: string, evenementId: unknown, x: Liens) =>
  (x.d.evenementParticipants ?? []).find((p) => p.evenementId === evenementId && p.usagerId === l)?.reponse;
/** Un événement ouvert à tous, ou une sortie d'un club dont on est membre. Après un blocage, seule une réponse le garde. */
const evenement: Regle = (l, { ligne, a }, x) => {
  const { id, clubId, masque } = un<EvenementSportifStocke>(ligne);
  if (masque || l === '' || (x.bloques(l, a) && reponse(l, id, x) === undefined)) return false;
  return clubId === null || (x.club(clubId) !== undefined && x.role(clubId, l) !== undefined);
};
/** Sur la page d'un club ouvert à tous, une sortie à venir montre son titre et son jour, jamais son lieu. */
const evenementAnnonce: Regle = (l, m, x) => {
  const ou = x.club(un<EvenementSportifStocke>(m.ligne).clubId);
  if (evenement(l, m, x)) return true;
  return ou !== undefined && !x.bloques(l, m.a) && club(l, { ...m, a: ou.createurId, ligne: { ...ou } }, x);
};
const challenge: Regle = (l, { ligne, a }, x) => {
  const { id, clubId, masque } = un<ChallengeStocke>(ligne);
  const inscrit = (x.d.challengeParticipants ?? []).some((p) => p.challengeId === id && p.usagerId === l);
  if (masque || (x.bloques(l, a) && !inscrit)) return false;
  return clubId === null || (x.club(clubId) !== undefined && x.role(clubId, l) !== undefined);
};
const auClassement: Regle = (l, m, x) =>
  !x.bloques(l, m.a) &&
  (x.d.challenges ?? []).some(
    (c) =>
      challenge(l, { ...m, a: c.createurId, ligne: { ...c } }, x) &&
      (x.d.challengeParticipants ?? []).some((p) => p.challengeId === c.id && p.usagerId === m.a),
  );
const aRepondu: Regle = (l, m, x) =>
  !x.bloques(l, m.a) &&
  (x.d.evenementsSportifs ?? []).some(
    (e) => evenement(l, { ...m, a: e.createurId, ligne: { ...e } }, x) && reponse(m.a ?? '', e.id, x) !== undefined,
  );

const affectes = (l: string, a: string | null, x: Liens, statuts: readonly string[]) =>
  (x.d.affectations ?? []).filter(
    (s) =>
      statuts.includes(s.statut) && ((s.coachId === l && s.athleteId === a) || (s.athleteId === l && s.coachId === a)),
  );
const OUVERTES = ['proposee', 'active'];
const suiviOuvert: Regle = (l, m, x) => affectes(l, m.a, x, OUVERTES).length > 0;
const suiviActif: Regle = (l, m, x) => affectes(l, m.a, x, ['active']).length > 0;
/** Le fil reste aux deux personnes après la fin d'un suivi accepté. */
const suiviAccepte: Regle = (l, m, x) => affectes(l, m.a, x, ['active', 'terminee']).some((s) => s.repondueLe !== null);
const programme: Regle = (l, { ligne, a }, x) =>
  ligne.athleteId === l && ligne.statut === 'publie' && x.suivi(a, l) !== undefined;
const dansLeFil: Regle = (l, { ligne }) => ligne.athleteId === l || ligne.coachId === l;
const alerte: Regle = (l, m, x) => {
  const sante = CODES_ALERTE_SANTE.includes(un<AlerteSuiviStockee>(m.ligne).code);
  return x.duSuivi(l, m) && (!sante || m.ligne.consentementId === x.accord(m.a)?.id);
};
const avisRecu: Regle = (l, { ligne }) => ligne.athleteId === l && ligne.statut === 'publie';
const ecartRecu: Regle = (l, { ligne }) => ligne.usagerId === l;
/** Une demande qui attend ce coach pendant ce suivi, avec la référence en vigueur ; jamais les versions passées. */
const demandeDeReference: Regle = (l, { a, ligne }, x) => {
  const suivi = x.suivi(l, a);
  const attend = (r: ReferenceAllureStockee) => r.statut === 'a-valider' && r.affectationId === suivi?.id;
  return (
    (x.d.referencesAllure ?? []).some(attend) &&
    (attend(ligne as unknown as ReferenceAllureStockee) || ligne.statut === 'en-vigueur')
  );
};
const journal: Regle = (l, m, x) => m.ligne.origine !== 'strava' && x.duSuivi(l, m, 'journal');

const aBloque: Regle = (l, m, x) => x.d.blocages.some((b) => b.auteurId === l && b.cibleId === m.a);
/** L'export d'un compte : ses propres lignes, et le nom ou le texte d'autrui que ses pages montrent aussi. */
const nomDansLExport: Regle = (l, m, x) =>
  aBloque(l, m, x) ||
  affectes(l, m.a, x, ['proposee', 'active', 'refusee', 'terminee']).length > 0 ||
  x.d.sorties.some(
    (s) =>
      (s.auteurId === l &&
        s.commentaires.some(
          (c) => commentaire(l, { ...m, a: c.auteurId, ligne: { ...c }, parent: { ...s } }, x) && c.auteurId === m.a,
        )) ||
      (s.auteurId === m.a &&
        x.partagee(l, s) &&
        (s.bravos.includes(l) || s.commentaires.some((c) => c.auteurId === l))),
  );
const inscritAuChallenge: Regle = (l, { ligne }, x) =>
  (x.d.challengeParticipants ?? []).some((p) => p.challengeId === ligne.id && p.usagerId === l);
const aSaReponse: Regle = (l, { ligne }, x) => reponse(l, ligne.id, x) !== undefined;
const programmeRecu: Regle = (l, { ligne }) => ligne.athleteId === l && ligne.statut !== 'brouillon';
/** Le nom d'un club dont une ligne de la personne parle : adhésion, notification, retrait, sortie ou challenge. */
const clubConnu: Regle = (l, { ligne: { id } }, x) =>
  x.role(un<string>(id), l) !== undefined ||
  [...(x.d.avis ?? []), ...(x.d.clubExclusions ?? [])].some((y) => y.clubId === id && y.usagerId === l) ||
  (x.d.evenementsSportifs ?? []).some(
    (e) => e.clubId === id && (e.createurId === l || reponse(l, e.id, x) !== undefined),
  ) ||
  (x.d.challenges ?? []).some(
    (c) =>
      c.clubId === id &&
      (c.createurId === l || inscritAuChallenge(l, { champ: '', a: null, ligne: { ...c }, parent: null }, x)),
  );

const choisie: Regle = (l, m, x) =>
  x.suivi(l, m.a) !== undefined &&
  m.ligne.origine !== 'strava' &&
  (x.d.labSelection ?? []).some((s) => s.sortieId === m.ligne.id && s.usagerId === m.a);

/** Un rapport du laboratoire : montré à ce coach, pour ce suivi, et pas repris. */
const rapportMontre: Regle = (l, m, x) => {
  const suivi = x.suivi(l, m.a);
  return (
    suivi !== undefined &&
    !x.bloques(l, m.a) &&
    (x.d.labRapportsPartages ?? []).some(
      (p) => p.rapportId === m.ligne.id && p.affectationId === suivi.id && p.retireLe === null,
    )
  );
};

/** Ses membres en lisent le nom, même suspendus ou après sa fermeture : ils peuvent la quitter. Une invitation en cours aussi. */
const sonOrganisation: Regle = (l, { ligne: { id, fermeeLe } }, x) =>
  (x.d.organisationMembres ?? []).some((y) => y.organisationId === id && y.usagerId === l) ||
  (fermeeLe === null &&
    (x.d.organisationInvitations ?? []).some((i) => i.organisationId === id && i.usagerId === l && x.enCours(i)));
const roleDans = (x: Liens, organisationId: unknown, qui: string | null) =>
  (x.d.organisationMembres ?? []).find(
    (y) => y.organisationId === organisationId && y.usagerId === qui && y.suspenduLe === null,
  )?.role;
const membreActif: Regle = (l, { ligne: { id, fermeeLe } }, x) => fermeeLe === null && roleDans(x, id, l) !== undefined;
/** Qui l'administre, pour chaque membre ; membres et personnes invitées, pour la gestion ; journal, pour l'administration. */
const dansLOrganisation: Regle = (l, m, x) =>
  (x.d.organisations ?? []).some((o) => {
    const [moi, lui] = [roleDans(x, o.id, l), roleDans(x, o.id, m.a)];
    if (o.fermeeLe !== null || moi === undefined) return false;
    if (lui === 'administration') return true;
    const ici = <T extends { organisationId: string }>(lignes: T[] = []) =>
      lignes.filter((y) => y.organisationId === o.id);
    const invitee = ici(x.d.organisationInvitations).some((i) => i.usagerId === m.a && x.enCours(i));
    if (moi !== 'membre' && (lui !== undefined || invitee)) return true;
    return moi === 'administration' && ici(x.d.organisationGestes).some((g) => [g.acteurId, g.cibleId].includes(m.a));
  });
/** Le nom d'une organisation dont une ligne de la personne parle : adhésion, invitation même finie, geste fait ou reçu. */
const organisationConnue: Regle = (l, { ligne: { id } }, x) =>
  [...(x.d.organisationMembres ?? []), ...(x.d.organisationInvitations ?? [])].some(
    (y) => y.organisationId === id && y.usagerId === l,
  ) || (x.d.organisationGestes ?? []).some((g) => g.organisationId === id && [g.acteurId, g.cibleId].includes(l));

const CLUB = { 'clubs.nom': club, 'clubs.description': club };
const SORTIE_DE_CLUB = {
  'evenementsSportifs.titre': evenement,
  'evenementsSportifs.lieu': evenement,
  'clubs.nom': club,
};
const EVENEMENT = {
  'evenementsSportifs.titre': evenement,
  'evenementsSportifs.lieu': evenement,
  'evenementsSportifs.description': evenement,
};
const JOURNAL = { 'sorties.titre': journal, 'sorties.rpe': journal, 'sorties.traceGps': journal };
const CHALLENGE = { 'challenges.titre': challenge, 'challenges.description': challenge };

/**
 * Ce que chaque lecture montre d'une autre personne, et la règle qui le permet. Une lecture absente ne montre rien de
 * personne d'autre.
 */
export const AUTRUI: Record<string, Record<string, Regle>> = {
  'avis.avisDe': { 'clubs.nom': clubOuRetrait, 'evenementsSportifs.titre': evenement },
  'calendrier.calendrierDe': SORTIE_DE_CLUB,
  'clubs.catalogueClubs': CLUB,
  'clubs.gestionClub': { 'usagers.pseudo': gere, 'clubs.nom': encadre, 'clubs.description': encadre },
  'clubs.lireInvitation': {
    'clubs.nom': (_l, { ligne }) => !ligne.masque,
    'clubs.description': (_l, { ligne }) => !ligne.masque,
  },
  'clubs.mesClubs': { 'clubs.nom': club },
  'clubs.pageClub': {
    ...CLUB,
    'usagers.pseudo': memeClub,
    'clubPublications.texte': publication,
    'challenges.titre': challenge,
    'evenementsSportifs.titre': evenementAnnonce,
    'evenementsSportifs.lieu': evenement,
  },
  'coaching.athletesDeCoach': { 'usagers.pseudo': suiviOuvert },
  'coaching.coachingDeAthlete': { 'usagers.pseudo': suiviOuvert },
  'coaching.espaceCoachPour': { 'usagers.pseudo': suiviActif },
  'coaching.programmesPubliesPour': {
    'usagers.pseudo': suiviActif,
    'programmes.titre': programme,
    'programmes.contenu': programme,
  },
  'communaute.filCommunautaire': { 'usagers.pseudo': nomAuFil, 'sorties.titre': partagee },
  'communaute.profilPublic': { 'usagers.pseudo': profil, 'usagers.biographie': profil, 'sorties.titre': partagee },
  'communaute.sortieCommunautaire': {
    'usagers.pseudo': nomAuFil,
    'sorties.titre': partagee,
    'sorties.notes': partagee,
    'commentaires.texte': commentaire,
  },
  'comptes.blocagesDe': { 'usagers.pseudo': aBloque },
  'comptes.exporterDonnees': {
    'usagers.pseudo': nomDansLExport,
    'commentaires.texte': (l, m, x) => m.parent?.auteurId === l && commentaire(l, m, x),
    'clubs.nom': clubConnu,
    'challenges.titre': inscritAuChallenge,
    'evenementsSportifs.titre': aSaReponse,
    'evenementsSportifs.lieu': aSaReponse,
    'organisations.nom': organisationConnue,
    'messagesCoach.texte': dansLeFil,
    'programmes.titre': programmeRecu,
    'programmes.contenu': programmeRecu,
    'labAvis.texte': avisRecu,
    'ajustementsAllure.raison': ecartRecu,
  },
  'journal.ensemblePourCoach': { 'usagers.pseudo': suiviActif },
  'journal.journalPourCoach': JOURNAL,
  'journal.periodesPourCoach': { 'usagers.pseudo': suiviActif },
  'journal.sortiePourLecteur': JOURNAL,
  'lab-rapports.rapportPourCoach': { 'labRapports.titre': rapportMontre, 'usagers.pseudo': suiviActif },
  'lab-rapports.rapportsPourCoach': { 'labRapports.titre': rapportMontre },
  'moderation.decisionsPourAuteur': { 'sorties.titre': partagee },
  'organisations.mesOrganisations': { 'organisations.nom': sonOrganisation },
  'organisations.pageOrganisation': { 'organisations.nom': membreActif, 'usagers.pseudo': dansLOrganisation },
  'performance-lab.coursePourCoach': { 'labCourses.objectifS': (l, m, x) => x.duSuivi(l, m, 'objectif') },
  'performance-lab.lireLabDe': { 'labAvis.texte': avisRecu },
  'performance-lab.lireVuePerformanceDe': { 'labAvis.texte': avisRecu },
  'performance-lab.selectionPourCoach': { 'sorties.distanceM': choisie },
  'performance-lab.testsPourCoach': { 'labTests.contexte': (l, m, x) => x.duSuivi(l, m, 'tests') },
  'pilotage.alertesDesAthletes': { 'alertesSuivi.detail': alerte },
  'pilotage.postePourCoach': { 'alertesSuivi.detail': alerte },
  'plans-enregistres.alluresDe': { 'usagers.pseudo': suiviAccepte, 'ajustementsAllure.raison': ecartRecu },
  'plans-enregistres.plansPourCoach': { 'plans.titre': (l, m, x) => x.duSuivi(l, m, 'plans') },
  'recuperation.bilansPourCoach': {
    'bilansRecuperation.sommeilMin': (l, m, x) =>
      x.duSuivi(l, m, 'sommeil') && m.ligne.consentementId === x.accord(m.a)?.id,
  },
  'references-allure.referencePourCoach': { 'referencesAllure.distanceM': demandeDeReference },
  'social.challengesVisibles': CHALLENGE,
  'social.classementChallenge': { 'usagers.pseudo': auClassement },
  'social.evenementsVisibles': EVENEMENT,
  'social.pageChallenge': CHALLENGE,
  'social.pageEvenement': EVENEMENT,
  'sorties-club.pageSortieClub': { ...EVENEMENT, 'clubs.nom': club, 'usagers.pseudo': aRepondu },
  'sorties-club.prochainesSortiesDe': SORTIE_DE_CLUB,
  'suivi.correspondantsDe': { 'usagers.pseudo': suiviAccepte },
  'suivi.filPour': { 'usagers.pseudo': suiviAccepte, 'messagesCoach.texte': dansLeFil },
};
