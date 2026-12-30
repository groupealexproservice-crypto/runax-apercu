/**
 * Douze façons de retirer un accès (SEC-P0-A, docs/securite/acces-autrui.md), jouées l'une après l'autre sur le jeu marqué
 * (sec-p0a-jeu.ts), et les lectures que chacune ferme. Sans vitest : les parcours du serveur construit s'en servent aussi.
 */
import { quitterClub } from '@/lib/serveur/clubs';
import { definirPartagesSuivi, terminerMonCoaching } from '@/lib/serveur/coaching';
import { supprimerCommentaire } from '@/lib/serveur/communaute';
import { bloquer, modifierProfil, supprimerCompte } from '@/lib/serveur/comptes';
import { retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { definirPartage } from '@/lib/serveur/journal';
import { retirerPartageRapport } from '@/lib/serveur/lab-rapports';
import type { Donnees, SortieStockee } from '@/lib/serveur/modele';
import { quitterOrganisation } from '@/lib/serveur/organisations';

/** Par geste de retrait, les lectures où au moins une personne perd aussitôt quelque chose d'une autre. */
export const FERMEES: Record<string, string[]> = {
  'membre bloqué': [
    'avis.avisDe',
    'clubs.pageClub',
    'communaute.filCommunautaire',
    'communaute.profilPublic',
    'communaute.sortieCommunautaire',
    'social.classementChallenge',
    'sorties-club.pageSortieClub',
    'sorties-club.prochainesSortiesDe',
  ],
  'sortie redevenue privée': [
    'communaute.filCommunautaire',
    'communaute.profilPublic',
    'communaute.sortieCommunautaire',
    'comptes.exporterDonnees',
    'moderation.decisionsPourAuteur',
  ],
  'profil refermé': ['communaute.profilPublic'],
  'commentaire supprimé': ['communaute.sortieCommunautaire'],
  'historique refermé au coach': [
    'journal.journalPourCoach',
    'journal.sortiePourLecteur',
    'performance-lab.coursePourCoach',
    'performance-lab.testsPourCoach',
    'plans-enregistres.plansPourCoach',
    'recuperation.bilansPourCoach',
  ],
  'rapport repris au coach': ['lab-rapports.rapportPourCoach', 'lab-rapports.rapportsPourCoach'],
  'accord de récupération retiré': [
    'pilotage.alertesDesAthletes',
    'pilotage.postePourCoach',
    'recuperation.bilansPourCoach',
  ],
  'suivi terminé': [
    'coaching.athletesDeCoach',
    'coaching.coachingDeAthlete',
    'coaching.espaceCoachPour',
    'coaching.programmesPubliesPour',
    'journal.ensemblePourCoach',
    'journal.journalPourCoach',
    'journal.periodesPourCoach',
    'journal.sortiePourLecteur',
    'lab-rapports.rapportPourCoach',
    'lab-rapports.rapportsPourCoach',
    'performance-lab.selectionPourCoach',
    'performance-lab.testsPourCoach',
    'pilotage.alertesDesAthletes',
    'pilotage.postePourCoach',
    'plans-enregistres.plansPourCoach',
    'references-allure.referencePourCoach',
  ],
  'club quitté': [
    'clubs.catalogueClubs',
    'clubs.gestionClub',
    'clubs.mesClubs',
    'clubs.pageClub',
    'comptes.exporterDonnees',
    'social.challengesVisibles',
    'social.classementChallenge',
    'social.pageChallenge',
  ],
  'organisation quittée': ['organisations.mesOrganisations', 'organisations.pageOrganisation'],
  'compte supprimé': [
    'communaute.filCommunautaire',
    'communaute.sortieCommunautaire',
    'comptes.exporterDonnees',
    'organisations.pageOrganisation',
  ],
  'commentaires suspendus par une reprise': ['communaute.sortieCommunautaire', 'comptes.exporterDonnees'],
};

/** Qui et quoi, dans le jeu : les personnes que ces retraits touchent, et leurs objets. */
export function sujetsDesRetraits(d: Donnees) {
  const { usagers, sorties, affectations = [], clubs = [] } = d;
  const [, , coach, athlete, membre, commentateur, , , auteur, , discret, partant] = usagers;
  const suivi = affectations.find((a) => a.statut === 'active');
  const enPlace = (s: SortieStockee) => s.commentaires.filter((c) => c.suspenduLe === null);
  const partagee = sorties.find((s) => s.auteurId === auteur?.id && enPlace(s).length === 3);
  const commentee = sorties.find((s) => s.commentaires.some((c) => c.auteurId === commentateur?.id && !s.masquee));
  const commentaire = commentee?.commentaires.find((c) => c.auteurId === commentateur?.id);
  const club = clubs[0];
  const rapport = d.labRapports?.[0];
  if (!coach || !athlete || !membre || !commentateur || !auteur || !discret || !partant || !club) {
    throw new Error('Le jeu fictif a changé.');
  }
  if (!suivi || !partagee || !commentee || !commentaire || !rapport) throw new Error('Le jeu fictif a changé.');
  return {
    coach,
    athlete,
    membre,
    commentateur,
    auteur,
    discret,
    partant,
    club,
    suivi,
    partagee,
    commentee,
    commentaire,
    rapport,
  };
}

/** Les douze gestes, dans l'ordre de FERMEES. Chacun rend sa promesse : tenue, le retrait est confirmé. */
export function retraitsDe(d: Donnees, stockage: Stockage, maintenant: Date): Record<string, () => Promise<unknown>> {
  const options = { stockage, maintenant };
  const s = sujetsDesRetraits(d);
  return {
    'membre bloqué': () => bloquer(s.membre.id, s.athlete.id, options),
    'sortie redevenue privée': () => definirPartage(s.auteur.id, s.partagee.id, 'prive', false, options),
    'profil refermé': () =>
      modifierProfil(s.discret.id, { pseudo: s.discret.pseudo, biographie: '', profilPublic: false }, options),
    'commentaire supprimé': () =>
      supprimerCommentaire({ usagerId: s.commentateur.id, estAdmin: false }, s.commentee.id, s.commentaire.id, options),
    'historique refermé au coach': () => definirPartagesSuivi(s.athlete.id, s.suivi.id, [], options),
    'rapport repris au coach': () => retirerPartageRapport(s.athlete.id, s.rapport.id, options),
    'accord de récupération retiré': () => retirerConsentement(s.athlete.id, 'recuperation', options),
    'suivi terminé': () => terminerMonCoaching(s.athlete.id, s.suivi.id, options),
    'club quitté': () => quitterClub(s.membre.id, s.club.id, options),
    'organisation quittée': () => quitterOrganisation(s.membre.id, 'organisation-fictive-2', options),
    'compte supprimé': () => supprimerCompte(s.partant.id, options),
    'commentaires suspendus par une reprise': () =>
      stockage.transaction((depots) => depots.sorties.suspendreCommentaires(maintenant.toISOString())),
  };
}
