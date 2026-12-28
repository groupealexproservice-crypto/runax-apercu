/**
 * Données de démonstration : des comptes en example.test, leurs sorties, des challenges collectifs étiquetés
 * « Démonstration » sur chaque page, une marque inventée qui en soutient un, deux clubs dont le nom le dit, et l'espace d'un
 * membre avec son plan et ses courses. Tout passe par les mêmes fonctions que les gestes d'un membre ou de l'équipe : les
 * totaux, les semaines closes, le tirage d'essai et les notifications sont calculés, pas écrits. Les dates suivent le jour
 * du chargement.
 *
 * Un stockage qui contient déjà un compte est refusé : la démonstration ne se mêle jamais à de vraies personnes.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { REGLES_PAR_DEFAUT, type SaisieCampagne } from '@/lib/domain/campagnes';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { ESSAIS_MAX } from '@/lib/domain/essais';
import { debutDuJour, jourDans } from '@/lib/domain/fuseaux';
import type { SportSortie } from '@/lib/domain/sorties';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { creerCampagne, definirRegles, publierCampagne, rejoindreCampagne } from '@/lib/serveur/campagnes';
import {
  accepterInvitation,
  changerRole,
  creerClub,
  creerInvitation,
  publier as publierNouvelle,
  rejoindreClub,
  retirerMembreDuClub,
} from '@/lib/serveur/clubs';
import { connecterCompte } from '@/lib/serveur/connexions';
import { reglerConcours, simulerTirage } from '@/lib/serveur/concours';
import { cloreSemainesEchues } from '@/lib/serveur/contributions';
import { maintenantDe, stockageDe, type OptionsStockage } from '@/lib/serveur/depots';
import { creerSortie, definirPartage } from '@/lib/serveur/journal';
import type { UsagerStocke } from '@/lib/serveur/modele';
import { hacherMotDePasse } from '@/lib/serveur/mots-de-passe';
import { ajouterObjectif } from '@/lib/serveur/objectifs';
import {
  approuverPartenariat,
  confirmer,
  creerMarque,
  enregistrerAvantage,
  enregistrerLot,
  envoyerDemande,
  lireCode,
  modifierPartenariat,
  ouvrirAcces,
  proposerPartenariat,
  signerAccord,
} from '@/lib/serveur/partenaires';
import { ajouterSeanceStructuree, enregistrerPlanPour } from '@/lib/serveur/plans-enregistres';
import { recevoirEvenement } from '@/lib/serveur/receptions';
import { annulerSortie, proposerSortie, repondreSortie } from '@/lib/serveur/sorties-club';
import { enregistrerOnboarding } from '@/lib/serveur/suivi';

const FUSEAU = 'America/Montreal';
const HEURE = 60 * 60 * 1000;

/** Le premier prénom sert d'exemple : ses sorties montrent aussi ce qui ne compte pas. */
const MEMBRES = ['ana', 'bo', 'cam', 'dan', 'eli', 'flo', 'gil', 'hana'] as const;
/** Compte de la marque inventée : il ne court pas. */
const MARQUE = 'marque';
const EQUIPE = 'equipe';
const [ANA, BO, CAM, DAN, ELI, FLO, GIL, HANA] = [0, 1, 2, 3, 4, 5, 6, 7] as const;

type Textes = Omit<SaisieCampagne, 'debut' | 'fin' | 'fuseau'>;

const EN_COURS: Textes = {
  slug: 'six-semaines-ensemble',
  titreFr: 'Six semaines ensemble',
  titreEn: 'Six weeks together',
  accrocheFr: 'Un même total à atteindre en six semaines, une sortie à la fois.',
  accrocheEn: 'One shared total to reach in six weeks, one run at a time.',
  descriptionFr:
    'Chaque sortie d’au moins un kilomètre s’ajoute au total du groupe.\n\nCourez à votre allure : une seule sortie valide votre semaine, et les jours de repos font partie de l’entraînement.',
  descriptionEn:
    'Every run of at least one kilometre adds to the group’s total.\n\nRun at your own pace: a single run completes your week, and rest days are part of training.',
  objectifKm: '400',
};
const A_VENIR: Textes = {
  slug: 'reprise-en-douceur',
  titreFr: 'Reprise en douceur',
  titreEn: 'Easing back in',
  accrocheFr: 'Quatre semaines pour reprendre l’habitude de courir, sans pression.',
  accrocheEn: 'Four weeks to get back into the habit of running, without pressure.',
  descriptionFr: 'Une sortie par semaine suffit pour participer. Marchez quand il le faut, et reposez-vous.',
  descriptionEn: 'One run a week is enough to take part. Walk when you need to, and rest.',
  objectifKm: '2000',
};
const TERMINE: Textes = {
  slug: 'premier-relais',
  titreFr: 'Premier relais',
  titreEn: 'First relay',
  accrocheFr: 'Quatre semaines pour se passer le relais jusqu’à 200 km.',
  accrocheEn: 'Four weeks of passing the baton, up to 200 km.',
  descriptionFr: 'Les sorties de chacun se sont ajoutées, semaine après semaine.',
  descriptionEn: 'Everyone’s runs added up, week after week.',
  objectifKm: '200',
};
const BROUILLON: Textes = {
  ...A_VENIR,
  slug: 'brouillon-de-demonstration',
  titreFr: 'Brouillon de démonstration',
  titreEn: '',
  accrocheEn: '',
  descriptionEn: '',
  objectifKm: '',
};

/** Clubs de démonstration ; leur nom le dit, puisqu'un club n'a pas d'étiquette. */
const FOULEES = {
  saisie: {
    nom: 'Foulées de démonstration',
    description: 'Un club inventé pour montrer la page : ses membres, ses lieux et ses sorties sont fictifs.',
  },
  membres: [ANA, BO, CAM, DAN, ELI, FLO] as readonly number[],
};
const PISTE = {
  nom: 'Piste de démonstration',
  description: 'Un petit groupe sur invitation, inventé lui aussi.',
};

/** Marque inventée, ses lots et ses codes : chaque texte le dit, puisqu'il se lit sur la page du challenge. */
const SOUTIEN = {
  marque: { nom: 'Marque de démonstration', site: '', presentationFr: '', presentationEn: '' },
  textes: {
    texteFr: 'Une marque inventée, pour montrer où se lit un soutien.',
    texteEn: 'A made-up brand, to show where support is shown.',
    brief: 'Convenu pour la démonstration : trois lots, deux codes, un texte par langue.',
  },
  lots: [
    { semaine: '1', titreFr: 'Gourde fictive', titreEn: 'Made-up bottle', quantite: '2', valeur: '25' },
    { semaine: '2', titreFr: 'Casquette fictive', titreEn: 'Made-up cap', quantite: '1', valeur: '' },
    { semaine: '3', titreFr: 'Sac fictif', titreEn: 'Made-up bag', quantite: '1', valeur: '' },
    { semaine: '0', titreFr: 'Dossard fictif', titreEn: 'Made-up race entry', quantite: '1', valeur: '90' },
  ],
} as const;

interface Course {
  membre: number;
  jour: string;
  km: number;
  secondesParKm: number;
  /** Effort ressenti, noté par l'exemple seulement : la charge se calcule quand il y est, et se dit absente sinon. */
  rpe?: number;
  sport?: SportSortie;
  origine?: 'saisie' | 'fichier';
}

/** Deux sorties par semaine et par personne, de 4 à 9 km, jamais le même jour pour tous. */
function semainesOrdinaires(debut: string, semaines: number, membres: readonly number[]): Course[] {
  return Array.from({ length: semaines }, (_, semaine) =>
    membres.flatMap((membre) =>
      [membre % 3, 3 + (membre % 4)].map((jour, rang) => ({
        membre,
        jour: ajouterJoursIso(debut, 7 * semaine + jour),
        km: 4 + ((membre + 2 * semaine + 3 * rang) % 6),
        secondesParKm: 330 + 12 * ((membre + rang) % 7),
        ...(membre === ANA ? { rpe: 3 + ((2 * semaine + 3 * rang) % 4) } : {}),
        origine: membre % 2 === 0 ? ('fichier' as const) : ('saisie' as const),
      })),
    ),
  ).flat();
}

export interface Demonstration {
  /** Adresses des comptes, la première est celle de l'exemple, la dernière celle de l'équipe. */
  comptes: string[];
  /** Mot de passe commun, tiré au hasard à chaque chargement. */
  motDePasse: string;
  adresses: string[];
}

export async function chargerDemonstration(options?: OptionsStockage): Promise<Demonstration> {
  const stockage = stockageDe(options);
  const maintenant = maintenantDe(options);
  if ((await stockage.lire((d) => d.usagers.compter())) > 0) {
    throw new Error('Ce stockage contient déjà des comptes : la démonstration demande un stockage vide.');
  }

  const aujourdhui = jourDans(maintenant, FUSEAU);
  const lundi = ajouterJoursIso(aujourdhui, -((new Date(`${aujourdhui}T00:00:00Z`).getUTCDay() + 6) % 7));
  /** Un jour du challenge, à une heure de Montréal. */
  const instant = (jour: string, heure: number) => new Date(Date.parse(debutDuJour(jour, FUSEAU)) + heure * HEURE);

  const motDePasse = randomBytes(15).toString('base64url');
  const hache = await hacherMotDePasse(motDePasse);
  const creeLe = instant(ajouterJoursIso(lundi, -60), 9).toISOString();
  const comptes = [...MEMBRES, MARQUE, EQUIPE].map((prenom): UsagerStocke => ({
    id: randomUUID(),
    pseudo: `demo-${prenom}`,
    pseudoNormalise: `demo-${prenom}`,
    prenom: '',
    courriel: `demo-${prenom}@example.test`,
    motDePasse: hache,
    profilPublic: false,
    biographie: 'Compte de démonstration.',
    creeLe,
    politiqueVersion: POLITIQUE_VERSION,
    consentementLe: creeLe,
    courrielVerifieLe: creeLe,
    langue: 'fr',
    pays: 'CA-QC',
    ageMinimum: 14,
    courrielEnAttente: null,
    courrielEnAttenteLe: null,
    secondFacteurSecret: null,
    secondFacteurCodes: null,
    secondFacteurActiveLe: null,
    secondFacteurDernierPas: null,
  }));
  await stockage.transaction(async (d) => {
    for (const compte of comptes) await d.usagers.inserer(compte);
  });
  const idDe = (rang: number) => comptes[rang]?.id ?? '';
  const marque = { usagerId: idDe(MEMBRES.length), estAdmin: false };
  const equipe = { usagerId: idDe(MEMBRES.length + 1), estAdmin: true };

  async function creer(textes: Textes, debut: string, jours: number, publier = true): Promise<string> {
    const le = { stockage, maintenant: instant(ajouterJoursIso(debut < lundi ? debut : lundi, -3), 9) };
    const saisie = { ...textes, debut, fin: ajouterJoursIso(debut, jours - 1), fuseau: FUSEAU };
    const id = await creerCampagne(equipe, saisie, le);
    await stockage.transaction((d) => d.campagnes.modifier({ id }, { demonstration: true }));
    if (publier) await publierCampagne(equipe, id, le);
    return id;
  }

  async function courir({ membre, jour, km, secondesParKm, rpe, sport = 'course', origine = 'saisie' }: Course) {
    if (jour > aujourdhui) return;
    const fait = instant(jour, 18);
    const depart = instant(jour, 17).toISOString();
    // Une sortie du jour s'enregistre au plus tard maintenant.
    const le = { stockage, maintenant: fait < maintenant ? fait : maintenant };
    const id = await creerSortie(
      idDe(membre),
      {
        date: jour,
        type: 'facile',
        sport,
        terrain: null,
        titre: sport === 'marche' ? 'Marche de démonstration' : 'Sortie de démonstration',
        distanceM: Math.round(km * 1000),
        dureeS: Math.round(km * secondesParKm),
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: rpe ?? null,
      },
      origine,
      { ...le, ...(origine === 'fichier' ? { depart: { debutLe: depart, fuseau: FUSEAU } } : {}) },
    );
    // Les membres du club ouvert partagent leurs courses : elles nourrissent sa régularité et le fil de la communauté.
    if (sport === 'course' && FOULEES.membres.includes(membre)) {
      await definirPartage(idDe(membre), id, 'membres', true, le);
    }
  }

  const debutTermine = ajouterJoursIso(lundi, -49);
  const debutEnCours = ajouterJoursIso(lundi, -14);
  const termine = await creer(TERMINE, debutTermine, 28);
  const enCours = await creer(EN_COURS, debutEnCours, 42);
  await creer(A_VENIR, ajouterJoursIso(lundi, 14), 28);
  await creer(BROUILLON, ajouterJoursIso(lundi, 28), 28, false);

  await definirRegles(
    equipe,
    enCours,
    { ...REGLES_PAR_DEFAUT, plafondJourM: 30_000 },
    {
      effetLe: ajouterJoursIso(debutEnCours, 7),
      resumeFr: 'Au plus 30 km par jour et par personne entrent dans le total.',
      resumeEn: 'At most 30 km per day and per person go into the total.',
    },
    { stockage, maintenant: instant(ajouterJoursIso(debutEnCours, 4), 9) },
  );

  const tous = MEMBRES.map((_, rang) => rang);
  for (const membre of tous) {
    await rejoindreCampagne(idDe(membre), termine, 'fr', { stockage, maintenant: instant(debutTermine, 8) });
    await rejoindreCampagne(idDe(membre), enCours, 'fr', { stockage, maintenant: instant(debutEnCours, 8) });
  }

  const autres = tous.slice(1);
  const jour = (rang: number) => ajouterJoursIso(debutEnCours, rang);
  const courses: Course[] = [
    ...semainesOrdinaires(debutTermine, 4, tous),
    ...semainesOrdinaires(debutEnCours, 3, autres),
    // L'exemple : deux semaines validées, trois sorties écartées, la semaine en cours encore à valider.
    { membre: 0, jour: jour(1), km: 7.4, secondesParKm: 352, rpe: 4, origine: 'fichier' },
    { membre: 0, jour: jour(1), km: 7.4, secondesParKm: 352, rpe: 4 },
    { membre: 0, jour: jour(3), km: 3.2, secondesParKm: 690, rpe: 2, sport: 'marche', origine: 'fichier' },
    { membre: 0, jour: jour(5), km: 5.1, secondesParKm: 361, rpe: 5, origine: 'fichier' },
    { membre: 0, jour: jour(8), km: 0.8, secondesParKm: 380, rpe: 2 },
    { membre: 0, jour: jour(10), km: 6, secondesParKm: 347, rpe: 6, origine: 'fichier' },
  ];
  for (const course of courses.sort((a, b) => a.jour.localeCompare(b.jour))) await courir(course);
  // Connecteur d'essai de l'exemple : une sortie reçue avant la clôture de sa semaine, et un message en échec que
  // l'équipe peut relancer.
  const compte = 'essai-demonstration';
  const recu = (rang: number) => {
    const debut = instant(jour(11 + rang), 7);
    const fini = new Date(debut.getTime() + HEURE);
    const activite = {
      id: `demonstration-${rang}`,
      nom: 'Sortie de démonstration',
      sport: 'running',
      debut: debut.toISOString(),
      fuseau: FUSEAU,
      dureeS: 1980,
      distanceM: 5400 + 300 * rang,
      deniveleM: null,
    };
    return { fini, evenement: { id: `demonstration-${rang}`, compte, emisLe: fini.toISOString(), activite } };
  };
  await connecterCompte(idDe(0), 'essai', compte, { stockage, maintenant: instant(jour(9), 9) });
  const [premier, second] = [recu(0), recu(1)];
  await recevoirEvenement('essai', { ...premier.evenement, geste: 'activite' }, { stockage, maintenant: premier.fini });
  await stockage.transaction((d) =>
    d.receptions.inserer({
      id: randomUUID(),
      fournisseur: 'essai',
      evenementId: second.evenement.id,
      usagerId: idDe(0),
      geste: 'activite',
      emisLe: second.evenement.emisLe,
      contenu: second.evenement.activite,
      statut: 'echec',
      raison: 'erreur',
      essais: ESSAIS_MAX,
      prochainEssaiLe: null,
      recueLe: second.fini.toISOString(),
      traiteeLe: new Date(second.fini.getTime() + 2 * HEURE).toISOString(),
    }),
  );

  await cloreSemainesEchues({ stockage, maintenant });

  // Marque inventée : son accord et ses textes avant le départ, ses codes et un tirage d'essai maintenant. La semaine 2
  // reste à essayer une fois close, et le lot de la semaine 3 à confirmer.
  const avantDepart = { stockage, maintenant: instant(jour(-2), 9) };
  const maintenu = { stockage, maintenant };
  const marqueId = await creerMarque(equipe, SOUTIEN.marque, { demonstration: true }, avantDepart);
  await signerAccord(
    equipe,
    marqueId,
    { accordLe: jour(-3), accordReference: 'Aucun document : marque inventée' },
    avantDepart,
  );
  await ouvrirAcces(equipe, marqueId, `demo-${MARQUE}`, avantDepart);
  const partenariatId = await proposerPartenariat(equipe, marqueId, enCours, avantDepart);
  await modifierPartenariat(equipe, partenariatId, SOUTIEN.textes, avantDepart);
  await approuverPartenariat(equipe, partenariatId, avantDepart);
  for (const lot of SOUTIEN.lots) {
    const saisie = { ...lot, detailsFr: '', detailsEn: '' };
    const id = await enregistrerLot(equipe, partenariatId, null, saisie, avantDepart);
    if (lot.semaine === '3') continue;
    await confirmer(lot.semaine === '2' ? equipe : marque, { type: 'lot', id, confirme: true }, avantDepart);
  }
  const finEnCours = jour(41);
  for (const code of [
    {
      titreFr: 'Dix pour cent fictifs',
      titreEn: 'A made-up ten per cent',
      conditionsFr: 'Ce code ne s’utilise nulle part.',
      conditionsEn: 'This code cannot be used anywhere.',
      code: 'EXEMPLE-10',
      debut: debutEnCours,
      fin: finEnCours,
      acces: 'inscrits',
    },
    {
      titreFr: 'Livraison fictive',
      titreEn: 'Made-up delivery',
      conditionsFr: 'Ce code ne s’utilise nulle part.',
      conditionsEn: 'This code cannot be used anywhere.',
      code: 'EXEMPLE-LIVRAISON',
      debut: ajouterJoursIso(lundi, 7),
      fin: finEnCours,
      acces: 'sortie-comptee',
    },
  ]) {
    const id = await enregistrerAvantage(equipe, partenariatId, null, code, avantDepart);
    await confirmer(marque, { type: 'avantage', id, confirme: true }, avantDepart);
    if (code.acces === 'inscrits') for (const membre of autres) await lireCode(idDe(membre), id, maintenu);
  }
  await reglerConcours(
    equipe,
    enCours,
    { exclusion: 'une-fois', semainesFinal: '3', delaiReponseJours: '14', territoires: ['CA-QC'] },
    avantDepart,
  );
  await simulerTirage(equipe, enCours, 1, { ...maintenu, administrateurs: [`demo-${EQUIPE}@example.test`] });
  await envoyerDemande(
    {
      entreprise: 'Boutique de démonstration',
      nom: 'Personne fictive',
      courriel: 'demo-boutique@example.test',
      message: 'Demande inventée : une boutique proposerait un lieu de départ pour le prochain challenge.',
      accord: true,
    },
    'fr',
    maintenu,
  );

  // Il y a cinq jours, puis une minute de plus à chaque geste : l'ordre des arrivées et des nouvelles est le leur.
  let minute = 0;
  const alors = () => ({
    stockage,
    maintenant: new Date(maintenant.getTime() - 5 * 24 * HEURE + minute++ * 60_000),
  });
  const dans = (jours: number) => ajouterJoursIso(aujourdhui, jours);

  // Club ouvert à tous, tenu par une autre personne : l'exemple y est un membre comme les autres.
  const foulees = await creerClub(idDe(BO), { ...FOULEES.saisie, acces: 'public', publication: 'equipe' }, alors());
  for (const membre of FOULEES.membres) if (membre !== BO) await rejoindreClub(idDe(membre), foulees.id, alors());
  await changerRole(idDe(BO), foulees.id, idDe(CAM), 'animateur', alors());
  const footing = await proposerSortie(
    idDe(BO),
    foulees.id,
    {
      titre: 'Footing en groupe',
      lieu: 'Entrée nord du parc (lieu fictif)',
      debutLe: dans(2),
      heure: '09:00',
      description: 'Six kilomètres à allure facile.\nOn part ensemble, on rentre ensemble.',
    },
    alors(),
  );
  await proposerSortie(
    idDe(CAM),
    foulees.id,
    {
      titre: 'Séance de côtes',
      lieu: 'Bas de la côte (lieu fictif)',
      debutLe: dans(5),
      heure: '18:30',
      description: '',
    },
    alors(),
  );
  const longue = await proposerSortie(
    idDe(BO),
    foulees.id,
    {
      titre: 'Sortie longue',
      lieu: 'Station de métro (lieu fictif)',
      debutLe: dans(9),
      heure: '08:30',
      description: '',
    },
    alors(),
  );
  for (const [membre, sortie, reponse] of [
    [ANA, footing, 'oui'],
    [CAM, footing, 'oui'],
    [DAN, footing, 'peut-etre'],
    [ELI, footing, 'non'],
    [ANA, longue, 'oui'],
  ] as const) {
    await repondreSortie(idDe(membre), sortie, reponse, alors());
  }
  await publierNouvelle(idDe(BO), foulees.id, 'Bienvenue ! Présentez-vous à votre première sortie.', alors());
  await publierNouvelle(idDe(CAM), foulees.id, 'Pour les côtes, pensez à une lampe : nous finirons de nuit.', alors());
  await annulerSortie(idDe(BO), longue, alors());

  // Club sur invitation, tenu par l'exemple : sa page de gestion montre rôles, invitation en cours et retrait.
  const piste = await creerClub(idDe(ANA), { ...PISTE, acces: 'prive', publication: 'membres' }, alors());
  const invitation = await creerInvitation(idDe(ANA), piste.id, { jours: '30', places: '10' }, alors());
  for (const membre of [GIL, HANA, DAN]) await accepterInvitation(idDe(membre), invitation.jeton, alors());
  await changerRole(idDe(ANA), piste.id, idDe(GIL), 'animateur', alors());
  await retirerMembreDuClub(idDe(ANA), piste.id, idDe(DAN), alors());

  // L'espace de l'exemple : un profil, un plan commencé il y a trois semaines avec trois séances datées, et deux courses,
  // tous inventés. Ni accord de santé, ni bilan, ni fréquence cardiaque : la page du jour montre comment ils se demandent.
  const ilYATroisSemaines = { stockage, maintenant: instant(ajouterJoursIso(lundi, -21), 9) };
  await enregistrerOnboarding(
    idDe(ANA),
    {
      discipline: 'route',
      objectif: 'Courir 10 km sans marcher',
      niveau: 'regulier',
      volumeHebdoMin: 150,
      disponibilites: 'Mardi, jeudi et dimanche',
      historique: 'Profil inventé pour la démonstration',
    },
    ilYATroisSemaines,
  );
  const plan = await enregistrerPlanPour(
    idDe(ANA),
    {
      discipline: 'route',
      objectif: '10km',
      niveau: 'intermediaire',
      semaines: 12,
      joursDisponibles: [1, 3, 6],
      sortieLongueJour: 6,
      dureeDepartMin: 150,
    },
    ilYATroisSemaines,
  );
  for (const [jours, count, metres, target] of [
    [0, '6', '400', '5:20'],
    [3, '4', '1000', '5:35'],
    [8, '8', '400', '5:20'],
  ] as const) {
    const seance = { localDay: dans(jours), count, metres, recoverySeconds: '90', target };
    await ajouterSeanceStructuree(idDe(ANA), plan.id, seance, alors());
  }
  for (const [titre, jours, distanceM, priorite, objectifS] of [
    ['5 km de démonstration', 20, 5_000, 'B', null],
    ['10 km de démonstration', 62, 10_000, 'A', 57 * 60],
  ] as const) {
    await ajouterObjectif(
      idDe(ANA),
      {
        nature: 'course',
        titre,
        date: ajouterJoursIso(lundi, jours),
        fuseau: FUSEAU,
        distanceM,
        priorite,
        objectifS,
        terrain: 'route',
        note: 'Course inventée pour la démonstration.',
      },
      alors(),
    );
  }

  return {
    comptes: comptes.map((compte) => compte.courriel),
    motDePasse,
    adresses: [
      ...[EN_COURS, A_VENIR, TERMINE].map(({ slug }) => `/challenges/${slug}`),
      ...[foulees, piste].map(({ slug }) => `/clubs/${slug}`),
    ],
  };
}
