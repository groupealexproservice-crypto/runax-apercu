/**
 * Toutes les adresses du site (SEC-P0-A, docs/securite/acces-autrui.md) : ce que chaque page et chaque route montre d'une
 * autre personne, et les objets à lui demander. `tests/securite/carte-pages.test.ts` relit le code : une page neuve et non
 * classée ici, ou qui appelle une lecture de plus, fait échouer le test. `tests/e2e/sec-p0a-pages.spec.ts` demande chaque
 * adresse au serveur construit, pour chaque rôle.
 */
import { contenus } from '@/lib/contenu';
import { MODULES } from '@/lib/domain/academie';
import type { Donnees } from '@/lib/serveur/modele';
import { JETON, type Donnee, type Ligne } from './sec-p0a-jeu';
import type { Lecteur } from './sec-p0a-lecteurs';

/** Un objet demandé par son adresse. `temoin` : la marque que lit, et que seul lit, qui a le droit d'ouvrir l'objet. */
export interface Objet {
  valeur: string;
  temoin?: Donnee;
  /** Ce qui distingue cet objet pour le site, quand la ligne du témoin ne le dit pas. */
  etat?: string;
}

export interface Fiche {
  /** Qui ouvre la page : tous, une personne connectée, l'équipe. Un visiteur est renvoyé à la connexion. */
  acces: 'tous' | 'membre' | 'equipe';
  /** Les lectures que la page appelle, parmi celles qui montrent quelque chose d'une autre personne. */
  lectures: readonly string[];
  /** Les champs d'une autre personne que la page montre à au moins un des lecteurs : ni plus, ni moins. */
  montre: readonly string[];
  /** Pour une adresse avec un identifiant : les objets demandés, à qui qu'ils soient. */
  objets?: (d: Donnees) => readonly Objet[];
  /** Vrai si la page s'ouvre sans écrire le texte témoin de l'objet. */
  sansTemoin?: true;
  /** Les paramètres à essayer en plus de l'adresse nue. */
  parametres?: (d: Donnees) => readonly string[];
  /** Là où la page s'écarte de la règle commune (issueAttendue) : ce que la personne obtient. */
  sinon?: (l: Lecteur, valeur: string, d: Donnees) => string | false;
}

/** Ce que la personne doit obtenir : la page, un renvoi, ou un refus. « Interdit » et « inexistant » ont la même issue. */
export function issueAttendue(fiche: Fiche, l: Lecteur, valeur: string, permis: boolean, d: Donnees): string {
  const ecart = fiche.sinon?.(l, valeur, d);
  if (ecart) return ecart;
  if (fiche.acces !== 'tous' && !l.id) return 'connexion';
  return (fiche.acces === 'equipe' && !l.equipe) || !permis || valeur === INEXISTANT ? 'refus 404' : 'page';
}
export const INEXISTANT = 'inexistant';

const objet = (valeur: string, champ: string, a: string | null, ligne: object): Objet => ({
  valeur,
  temoin: { champ, a, ligne: ligne as Ligne, parent: null },
});
const sorties = (d: Donnees) => d.sorties.map((s) => objet(s.id, 'sorties.titre', s.auteurId, s));
const plans = (d: Donnees) => (d.plans ?? []).map((p) => objet(p.id, 'plans.titre', p.usagerId, p));
const objectifs = (d: Donnees) =>
  (d.objectifsCourse ?? []).map((o) => objet(o.id, 'objectifsCourse.titre', o.usagerId, o));
const rapports = (d: Donnees) => (d.labRapports ?? []).map((r) => objet(r.id, 'labRapports.titre', r.usagerId, r));
const strategies = (d: Donnees) =>
  (d.strategiesCourse ?? []).map((s) => objet(s.id, 'strategiesCourse.nom', s.usagerId, s));
const suivis = (d: Donnees) =>
  (d.affectations ?? []).map((a): Objet => {
    const athlete = d.usagers.find((u) => u.id === a.athleteId)!;
    return { ...objet(a.id, 'usagers.pseudo', a.athleteId, athlete), etat: a.statut };
  });
const clubs = (d: Donnees) => (d.clubs ?? []).map((c) => objet(c.slug, 'clubs.nom', c.createurId, c));
const campagnes = (d: Donnees) => (d.campagnes ?? []).map((c) => objet(c.slug, 'campagnes.titre', null, c));
const campagnesParId = (d: Donnees) => (d.campagnes ?? []).map((c) => objet(c.id, 'campagnes.titre', null, c));
const stagesParId = (d: Donnees) => (d.stages ?? []).map((s) => objet(s.id, 'stages.titre', null, s));
/** L'adresse publique d'un brouillon n'existe pour personne, équipe comprise. */
const brouillon = (_l: Lecteur, valeur: string, d: Donnees) =>
  (d.campagnes ?? []).some((c) => c.slug === valeur && c.statut === 'brouillon') && 'refus 404';
const sansCompte = (l: Lecteur) => !l.id && 'refus 401';
const versLEspace = (l: Lecteur) => l.id !== '' && 'renvoi /mon-espace';
const annee1999 = (valeur: string) => valeur === '1999' && 'refus 404';
/** Un service qui n'accepte que des messages signés, en POST. */
const messagesSignes = () => 'refus 405';
const periodes = () => ['2026', '2026-02', '1999'].map((valeur) => ({ valeur }));

export const PAGES: Record<string, Fiche> = {
  'app/[...slug]/page.tsx': {
    acces: 'tous',
    lectures: [],
    montre: [],
    objets: () => contenus.map((c) => ({ valeur: c.href.slice(1) })),
  },
  'app/abonnement/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/administration/abonnements/page.tsx': {
    acces: 'equipe',
    lectures: ['abonnement.abonnementsPourSuivi'],
    montre: ['usagers.pseudo'],
  },
  'app/administration/avis/[id]/page.tsx': {
    acces: 'equipe',
    lectures: ['avis-incident.avisPourEquipe'],
    montre: ['usagers.pseudo'],
    objets: (d) => (d.avisIncidents ?? []).map((a) => ({ valeur: a.id })),
  },
  'app/administration/avis/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/administration/challenges/[id]/concours/page.tsx': {
    acces: 'equipe',
    lectures: ['concours.concoursPourEquipe'],
    montre: ['campagnes.titre', 'marques.nom', 'usagers.pseudo'],
    objets: campagnesParId,
  },
  'app/administration/challenges/[id]/page.tsx': {
    acces: 'equipe',
    lectures: [],
    montre: ['campagnes.titre'],
    objets: campagnesParId,
  },
  'app/administration/challenges/nouveau/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/administration/challenges/page.tsx': { acces: 'equipe', lectures: [], montre: ['campagnes.titre'] },
  'app/administration/clients/page.tsx': {
    acces: 'equipe',
    lectures: ['clients-coaching.clientsCoachingPourEquipe'],
    montre: ['usagers.pseudo'],
  },
  'app/administration/coachs/page.tsx': {
    acces: 'equipe',
    lectures: ['coaching.affectationsPourEquipe', 'coaching.coachsPourEquipe'],
    montre: ['usagers.pseudo'],
  },
  'app/administration/comptes/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/administration/contestations/page.tsx': {
    acces: 'equipe',
    lectures: ['moderation.contestationsPourEquipe'],
    montre: [
      'commentaires.texte',
      'decisions.anciennePresentation',
      'decisions.contestationTexte',
      'decisions.explication',
      'sorties.titre',
      'usagers.pseudo',
    ],
  },
  'app/administration/indicateurs/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/administration/journal/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/administration/messages/page.tsx': {
    acces: 'equipe',
    lectures: ['suivi.filPourEquipe', 'suivi.filsRecents'],
    montre: ['messagesCoach.texte', 'usagers.pseudo'],
    parametres: (d) => (d.affectations ?? []).map((a) => `?athlete=${a.athleteId}&coach=${a.coachId}`),
  },
  'app/administration/organisations/page.tsx': {
    acces: 'equipe',
    lectures: ['organisations.organisationsPourEquipe'],
    montre: ['organisations.nom'],
  },
  'app/administration/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/administration/partenaires/[id]/page.tsx': {
    acces: 'equipe',
    lectures: ['partenaires.marquePourEquipe'],
    montre: ['avantages.code', 'campagnes.titre', 'marques.nom', 'partenariats.brief', 'usagers.pseudo'],
    objets: (d) => (d.marques ?? []).map((m) => objet(m.id, 'marques.nom', null, m)),
  },
  'app/administration/partenaires/page.tsx': {
    acces: 'equipe',
    lectures: ['partenaires.marquesPourEquipe'],
    montre: [
      'campagnes.titre',
      'demandesPartenariat.courriel',
      'demandesPartenariat.entreprise',
      'demandesPartenariat.message',
      'demandesPartenariat.nom',
      'marques.nom',
    ],
  },
  'app/administration/receptions/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/administration/signalements/page.tsx': {
    acces: 'equipe',
    lectures: ['communaute.signalementsPourEquipe'],
    montre: [
      'clubs.description',
      'clubs.nom',
      'commentaires.texte',
      'signalements.precision',
      'sorties.notes',
      'sorties.titre',
      'usagers.biographie',
      'usagers.pseudo',
    ],
  },
  'app/administration/stages/[id]/demandes/page.tsx': {
    acces: 'equipe',
    lectures: ['stages.demandesDuStage'],
    montre: ['stages.titre', 'usagers.courriel', 'usagers.pseudo'],
    objets: stagesParId,
    sinon: (l, valeur, d) =>
      l.equipe && (d.stages ?? []).some((s) => s.id === valeur && s.statut === 'brouillon') && 'refus 404',
  },
  'app/administration/stages/[id]/page.tsx': {
    acces: 'equipe',
    lectures: ['stages.stagePourEquipe'],
    montre: ['stages.titre', 'usagers.pseudo'],
    objets: stagesParId,
  },
  'app/administration/stages/nouveau/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/administration/stages/page.tsx': { acces: 'equipe', lectures: [], montre: ['stages.titre'] },
  'app/administration/valorisation/page.tsx': { acces: 'equipe', lectures: [], montre: [] },
  'app/api/challenges/[slug]/moi/route.ts': {
    acces: 'tous',
    lectures: [],
    montre: [],
    objets: campagnes,
    sansTemoin: true,
    sinon: (l, valeur, d) => sansCompte(l) || brouillon(l, valeur, d),
  },
  'app/api/challenges/[slug]/progression/route.ts': {
    acces: 'tous',
    lectures: [],
    montre: [],
    objets: campagnes,
    sansTemoin: true,
    sinon: brouillon,
  },
  'app/api/challenges/[slug]/route.ts': {
    acces: 'tous',
    lectures: [],
    montre: ['campagnes.titre'],
    objets: campagnes,
    sinon: brouillon,
  },
  'app/api/challenges/route.ts': { acces: 'tous', lectures: [], montre: ['campagnes.titre'] },
  'app/api/clubs/[slug]/evenements/route.ts': {
    acces: 'tous',
    lectures: ['clubs.pageClub'],
    montre: ['evenementsSportifs.titre'],
    objets: clubs,
    sansTemoin: true,
    sinon: (_l, valeur, d) => (d.clubs ?? []).some((c) => c.slug === valeur && c.acces !== 'public') && 'refus 404',
  },
  'app/api/integrations/[fournisseur]/webhook/route.ts': {
    acces: 'tous',
    lectures: [],
    montre: [],
    objets: () => [{ valeur: 'essai' }],
    sinon: messagesSignes,
  },
  'app/api/integrations/coros/oauth/route.ts': { acces: 'membre', lectures: [], montre: [], sinon: () => 'refus 404' },
  'app/api/integrations/coros/rappel/route.ts': { acces: 'tous', lectures: [], montre: [], sinon: () => 'refus 404' },
  'app/api/integrations/coros/webhook/route.ts': { acces: 'tous', lectures: [], montre: [], sinon: messagesSignes },
  'app/api/integrations/garmin/oauth/route.ts': { acces: 'membre', lectures: [], montre: [], sinon: () => 'refus 404' },
  'app/api/integrations/garmin/rappel/route.ts': { acces: 'tous', lectures: [], montre: [], sinon: () => 'refus 404' },
  'app/api/integrations/garmin/webhook/route.ts': { acces: 'tous', lectures: [], montre: [], sinon: messagesSignes },
  'app/api/rapport-charge-volume/route.ts': { acces: 'tous', lectures: [], montre: [], sinon: () => 'refus 404' },
  'app/api/recaps/[periode]/route.ts': {
    acces: 'tous',
    lectures: [],
    montre: ['campagnes.titre'],
    objets: periodes,
    sinon: (l, valeur) => sansCompte(l) || annee1999(valeur),
  },
  'app/api/sante/route.ts': { acces: 'tous', lectures: [], montre: [] },
  'app/api/shopify/webhook/route.ts': { acces: 'tous', lectures: [], montre: [], sinon: messagesSignes },
  'app/api/stripe/webhook/route.ts': { acces: 'tous', lectures: [], montre: [], sinon: messagesSignes },
  'app/challenges/[slug]/page.tsx': {
    acces: 'tous',
    lectures: [],
    montre: ['campagnes.titre', 'marques.nom'],
    objets: campagnes,
  },
  'app/challenges/[slug]/partage.png/route.tsx': {
    acces: 'tous',
    lectures: [],
    montre: [],
    objets: campagnes,
    sansTemoin: true,
    sinon: brouillon,
  },
  'app/challenges/[slug]/reglement/page.tsx': {
    acces: 'tous',
    lectures: [],
    montre: ['campagnes.titre'],
    objets: campagnes,
  },
  'app/challenges/page.tsx': { acces: 'tous', lectures: [], montre: ['campagnes.titre'] },
  'app/clubs/[slug]/gestion/page.tsx': {
    acces: 'membre',
    lectures: ['clubs.gestionClub'],
    montre: ['clubs.nom', 'usagers.pseudo'],
    objets: clubs,
  },
  'app/clubs/[slug]/page.tsx': {
    acces: 'tous',
    lectures: ['clubs.pageClub'],
    montre: [
      'challenges.titre',
      'clubPublications.texte',
      'clubs.description',
      'clubs.nom',
      'evenementsSportifs.lieu',
      'evenementsSportifs.titre',
      'usagers.pseudo',
    ],
    objets: clubs,
    sinon: (l, valeur, d) =>
      !l.id && !(d.clubs ?? []).some((c) => c.slug === valeur && c.acces === 'public') && 'connexion',
  },
  'app/clubs/invitation/[jeton]/page.tsx': {
    acces: 'tous',
    lectures: ['clubs.lireInvitation'],
    montre: ['clubs.description', 'clubs.nom'],
    objets: (d) => [objet(JETON, 'clubs.nom', d.clubs![0]!.createurId, d.clubs![0]!)],
    sinon: () => 'page',
  },
  'app/clubs/page.tsx': {
    acces: 'tous',
    lectures: ['clubs.catalogueClubs'],
    montre: ['clubs.description', 'clubs.nom'],
  },
  'app/communaute/challenges/[id]/page.tsx': {
    acces: 'membre',
    lectures: ['social.classementChallenge', 'social.pageChallenge'],
    montre: ['challenges.description', 'challenges.titre', 'sorties.distanceM', 'usagers.pseudo'],
    objets: (d) => (d.challenges ?? []).map((c) => objet(c.id, 'challenges.titre', c.createurId, c)),
  },
  'app/communaute/challenges/page.tsx': {
    acces: 'membre',
    lectures: ['clubs.mesClubs', 'social.challengesVisibles'],
    montre: ['challenges.titre', 'clubs.nom'],
  },
  'app/communaute/evenements/[id]/page.tsx': {
    acces: 'membre',
    lectures: ['social.pageEvenement', 'sorties-club.pageSortieClub'],
    montre: [
      'clubs.nom',
      'evenementsSportifs.description',
      'evenementsSportifs.lieu',
      'evenementsSportifs.titre',
      'usagers.pseudo',
    ],
    objets: (d) => (d.evenementsSportifs ?? []).map((e) => objet(e.id, 'evenementsSportifs.titre', e.createurId, e)),
  },
  'app/communaute/evenements/page.tsx': {
    acces: 'membre',
    lectures: ['social.evenementsVisibles'],
    montre: ['evenementsSportifs.lieu', 'evenementsSportifs.titre'],
  },
  'app/communaute/membres/[pseudo]/page.tsx': {
    acces: 'tous',
    lectures: ['communaute.profilPublic'],
    montre: ['sorties.distanceM', 'sorties.dureeS', 'sorties.titre', 'usagers.biographie'],
    objets: (d) => d.usagers.map((u) => objet(u.pseudo, 'usagers.biographie', u.id, u)),
  },
  'app/communaute/page.tsx': {
    acces: 'tous',
    lectures: ['communaute.filCommunautaire'],
    montre: ['sorties.distanceM', 'sorties.dureeS', 'sorties.titre', 'usagers.pseudo'],
    parametres: () => ['?page=2'],
  },
  'app/communaute/sorties/[id]/page.tsx': {
    acces: 'tous',
    lectures: ['communaute.sortieCommunautaire'],
    montre: [
      'commentaires.texte',
      'sorties.distanceM',
      'sorties.dureeS',
      'sorties.notes',
      'sorties.titre',
      'usagers.pseudo',
    ],
    objets: sorties,
  },
  'app/compte/changer-adresse/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/compte/connexion/page.tsx': { acces: 'tous', lectures: [], montre: [], sinon: versLEspace },
  'app/compte/inscription/page.tsx': { acces: 'tous', lectures: [], montre: [], sinon: versLEspace },
  'app/compte/mot-de-passe-oublie/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/compte/politique/page.tsx': { acces: 'membre', lectures: [], montre: [], sinon: versLEspace },
  'app/compte/reinitialiser/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/compte/retablir-adresse/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/compte/verifier/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/entrainement/plans/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/espaces/academy/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/espaces/admin/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/espaces/ai/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/espaces/athlete/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/espaces/camps/[slug]/page.tsx': {
    acces: 'tous',
    lectures: [],
    montre: ['stages.titre'],
    objets: (d) => (d.stages ?? []).map((s) => objet(s.slug, 'stages.titre', null, s)),
    sinon: (l, valeur, d) =>
      !l.equipe && (d.stages ?? []).some((s) => s.slug === valeur && s.statut === 'archive') && 'refus 404',
  },
  'app/espaces/camps/page.tsx': { acces: 'tous', lectures: [], montre: ['stages.titre'] },
  'app/espaces/communaute/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/espaces/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/espaces/performance/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/espaces/pro/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/manifest.ts': { acces: 'tous', lectures: [], montre: [] },
  'app/mon-espace/academie/[module]/page.tsx': {
    acces: 'membre',
    lectures: [],
    montre: [],
    objets: () => MODULES.map((m) => ({ valeur: m.id })),
  },
  'app/mon-espace/academie/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/calendrier/page.tsx': {
    acces: 'membre',
    lectures: ['calendrier.calendrierDe', 'coaching.programmesPubliesPour'],
    montre: ['clubs.nom', 'evenementsSportifs.lieu', 'evenementsSportifs.titre', 'programmes.titre'],
  },
  'app/mon-espace/carriere/brouillon/page.tsx': {
    acces: 'membre',
    lectures: [],
    montre: [],
    sinon: (l) => l.id !== '' && 'refus 404',
  },
  'app/mon-espace/carriere/document/route.ts': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/carriere/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/coach/athletes/[id]/page.tsx': {
    acces: 'membre',
    lectures: [
      'coaching.espaceCoachPour',
      'lab-rapports.rapportsPourCoach',
      'performance-lab.coursePourCoach',
      'performance-lab.selectionPourCoach',
      'performance-lab.testsPourCoach',
      'pilotage.postePourCoach',
      'plans-enregistres.plansPourCoach',
      'references-allure.referencePourCoach',
    ],
    montre: [
      'alertesSuivi.detail',
      'labCourses.distanceM',
      'labCourses.objectifS',
      'labRapports.titre',
      'labTests.distanceM',
      'labTests.dureeS',
      'plans.titre',
      'referencesAllure.distanceM',
      'referencesAllure.dureeS',
      'sorties.distanceM',
      'sorties.dureeS',
      'usagers.pseudo',
    ],
    objets: suivis,
    sinon: (l, valeur, d) =>
      l.id !== '' &&
      !(d.affectations ?? []).some((a) => a.id === valeur && a.coachId === l.id && a.statut === 'active') &&
      'refus 404',
  },
  'app/mon-espace/coach/athletes/[id]/periodes/page.tsx': {
    acces: 'membre',
    lectures: ['journal.periodesPourCoach'],
    montre: ['usagers.pseudo'],
    objets: suivis,
    sinon: (l, valeur, d) =>
      l.id !== '' &&
      !(d.affectations ?? []).some((a) => a.id === valeur && a.coachId === l.id && a.statut === 'active') &&
      'refus 404',
  },
  'app/mon-espace/coach/rapports/[id]/page.tsx': {
    acces: 'membre',
    lectures: ['lab-rapports.rapportPourCoach'],
    montre: ['labRapports.titre', 'usagers.pseudo'],
    objets: rapports,
    // La personne à qui est le rapport l'ouvre par son laboratoire, pas par cette page.
    sinon: (l, valeur, d) => (d.labRapports ?? []).some((r) => r.id === valeur && r.usagerId === l.id) && 'refus 404',
  },
  'app/mon-espace/coach/page.tsx': {
    acces: 'membre',
    lectures: [
      'coaching.athletesDeCoach',
      'journal.ensemblePourCoach',
      'journal.journalPourCoach',
      'pilotage.alertesDesAthletes',
      'recuperation.bilansPourCoach',
    ],
    montre: ['alertesSuivi.detail', 'sorties.distanceM', 'sorties.titre', 'usagers.pseudo'],
    parametres: (d) => (d.affectations ?? []).map((a) => `?athlete=${a.id}`),
    sinon: (l, _valeur, d) => l.id !== '' && !(d.coachs ?? []).some((c) => c.usagerId === l.id) && 'refus 404',
  },
  'app/mon-espace/coaching/page.tsx': {
    acces: 'membre',
    lectures: ['coaching.coachingDeAthlete', 'coaching.programmesPubliesPour', 'plans-enregistres.alluresDe'],
    montre: ['ajustementsAllure.raison', 'programmes.contenu', 'programmes.titre', 'usagers.pseudo'],
  },
  'app/mon-espace/confidentialite/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/connexions/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/equipement/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/export/lisible/route.ts': {
    acces: 'membre',
    lectures: ['comptes.exporterDonnees'],
    montre: [
      'ajustementsAllure.raison',
      'campagnes.titre',
      'challenges.titre',
      'clubs.nom',
      'commentaires.texte',
      'evenementsSportifs.lieu',
      'evenementsSportifs.titre',
      'labAvis.texte',
      'marques.nom',
      'messagesCoach.texte',
      'organisations.nom',
      'programmes.contenu',
      'programmes.titre',
      'stages.titre',
      'usagers.pseudo',
    ],
    parametres: () => ['?lang=fr', '?lang=en'],
    sinon: sansCompte,
  },
  'app/mon-espace/export/route.ts': {
    acces: 'membre',
    lectures: ['comptes.exporterDonnees'],
    montre: [
      'ajustementsAllure.raison',
      'campagnes.titre',
      'challenges.titre',
      'clubs.nom',
      'commentaires.texte',
      'evenementsSportifs.lieu',
      'evenementsSportifs.titre',
      'labAvis.texte',
      'marques.nom',
      'messagesCoach.texte',
      'organisations.nom',
      'programmes.contenu',
      'programmes.titre',
      'stages.titre',
      'usagers.pseudo',
    ],
    sinon: sansCompte,
  },
  'app/mon-espace/intelligence/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/messages/[correspondant]/page.tsx': {
    acces: 'membre',
    lectures: ['suivi.filPour'],
    montre: ['messagesCoach.texte', 'usagers.pseudo'],
    objets: (d) => d.usagers.map((u) => objet(u.id, 'usagers.pseudo', u.id, u)),
    sinon: (l, valeur) => l.id === valeur && 'refus 404',
  },
  'app/mon-espace/messages/page.tsx': {
    acces: 'membre',
    lectures: ['plans-enregistres.alluresDe', 'suivi.correspondantsDe'],
    montre: ['ajustementsAllure.raison', 'usagers.pseudo'],
  },
  'app/mon-espace/moderation/page.tsx': {
    acces: 'membre',
    lectures: ['moderation.decisionsPourAuteur'],
    montre: ['sorties.titre'],
  },
  'app/mon-espace/notifications/page.tsx': {
    acces: 'membre',
    lectures: ['avis.avisDe', 'organisations.mesOrganisations'],
    montre: ['campagnes.titre', 'clubs.nom', 'evenementsSportifs.titre'],
  },
  'app/mon-espace/objectifs/[id]/modifier/page.tsx': { acces: 'membre', lectures: [], montre: [], objets: objectifs },
  'app/mon-espace/objectifs/[id]/page.tsx': { acces: 'membre', lectures: [], montre: [], objets: objectifs },
  'app/mon-espace/objectifs/nouveau/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/objectifs/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/onboarding/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/page.tsx': {
    acces: 'membre',
    lectures: [
      'avis.avisDe',
      'clubs.mesClubs',
      'coaching.coachingDeAthlete',
      'coaching.programmesPubliesPour',
      'moderation.decisionsPourAuteur',
      'performance-lab.lireLabDe',
      'sorties-club.prochainesSortiesDe',
    ],
    montre: [
      'clubs.nom',
      'evenementsSportifs.lieu',
      'evenementsSportifs.titre',
      'programmes.contenu',
      'programmes.titre',
      'usagers.pseudo',
    ],
  },
  'app/mon-espace/partenaire/page.tsx': {
    acces: 'membre',
    lectures: [],
    montre: ['avantages.code', 'campagnes.titre', 'marques.nom', 'partenariats.brief'],
  },
  'app/mon-espace/performance/page.tsx': {
    acces: 'membre',
    lectures: ['coaching.coachingDeAthlete', 'performance-lab.lireVuePerformanceDe'],
    montre: ['labAvis.texte'],
  },
  'app/mon-espace/performance/comparer/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/performance/rapports/[id]/export/route.ts': {
    acces: 'membre',
    lectures: [],
    montre: [],
    objets: rapports,
  },
  'app/mon-espace/performance/rapports/[id]/page.tsx': {
    acces: 'membre',
    lectures: ['coaching.coachingDeAthlete'],
    montre: ['usagers.pseudo'],
    objets: rapports,
  },
  'app/mon-espace/performance/rapports/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/performance/strategie/[id]/page.tsx': {
    acces: 'membre',
    lectures: [],
    montre: [],
    objets: strategies,
  },
  'app/mon-espace/performance/strategie/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/pilotage/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/plans/[id]/calendrier/page.tsx': { acces: 'membre', lectures: [], montre: [], objets: plans },
  'app/mon-espace/plans/[id]/modifier/page.tsx': {
    acces: 'membre',
    lectures: [],
    montre: [],
    objets: plans,
    sansTemoin: true,
  },
  'app/mon-espace/plans/[id]/page.tsx': {
    acces: 'membre',
    lectures: ['plans-enregistres.alluresDe'],
    montre: ['ajustementsAllure.raison', 'usagers.pseudo'],
    objets: plans,
  },
  'app/mon-espace/plans/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/profil/page.tsx': { acces: 'membre', lectures: ['comptes.blocagesDe'], montre: ['usagers.pseudo'] },
  'app/mon-espace/recap/[periode]/page.tsx': {
    acces: 'membre',
    lectures: [],
    montre: [],
    objets: periodes,
    sinon: (l, valeur) => l.id !== '' && annee1999(valeur),
  },
  'app/mon-espace/recap/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/recuperation/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/securite/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/sorties/[id]/modifier/page.tsx': { acces: 'membre', lectures: [], montre: [], objets: sorties },
  'app/mon-espace/sorties/[id]/page.tsx': {
    acces: 'membre',
    lectures: ['journal.sortiePourLecteur'],
    montre: ['sorties.distanceM', 'sorties.dureeS', 'sorties.titre'],
    objets: sorties,
  },
  'app/mon-espace/sorties/direct/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/sorties/nouvelle/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/sorties/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/mon-espace/zones/page.tsx': { acces: 'membre', lectures: [], montre: [] },
  'app/organisations/[id]/page.tsx': {
    acces: 'membre',
    lectures: ['organisations.pageOrganisation'],
    montre: ['organisations.nom', 'usagers.pseudo'],
    objets: (d) => (d.organisations ?? []).map((o) => objet(o.id, 'organisations.nom', null, o)),
  },
  'app/organisations/page.tsx': {
    acces: 'tous',
    lectures: ['organisations.mesOrganisations'],
    montre: ['organisations.nom'],
  },
  'app/outils/allure/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/outils/chronometre/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/outils/import/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/outils/intervalles/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/outils/nutrition/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/partage.png/route.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/partenaires/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/plan-du-site/page.tsx': { acces: 'tous', lectures: [], montre: [] },
  'app/robots.ts': { acces: 'tous', lectures: [], montre: [] },
  'app/sitemap.ts': { acces: 'tous', lectures: [], montre: [] },
  'app/videos/page.tsx': { acces: 'tous', lectures: [], montre: [] },
};
