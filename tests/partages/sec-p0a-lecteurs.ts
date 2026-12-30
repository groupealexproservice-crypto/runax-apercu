/**
 * Le jeu marqué des parcours HTTP de SEC-P0-A, à l'heure du serveur, et les personnes qui y lisent. Le serveur construit n'a
 * que l'heure réelle : les dates du jeu avancent d'un nombre entier de semaines, pour qu'une invitation en cours le reste.
 */
import { formaterKm } from '@/lib/domain/formats';
import { formaterDureeSommeil } from '@/lib/domain/recuperation';
import { formaterTemps } from '@/lib/domain/temps';
import type { Donnees, SortieStockee, UsagerStocke } from '@/lib/serveur/modele';
import { empreinteJeton } from '@/lib/serveur/sessions';
import { donneesMarquees, LE, MARQUE, marquesDe, type Donnee, type Ligne } from './sec-p0a-jeu';
import { AUTRUI, liensDe, type Liens, type Regle } from './sec-p0a-regles';
import { EQUIPE } from './sec-p0a-regles-equipe';

const JOUR_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z)?$/;

/** Avance chaque date, sauf celles qui nomment la version d'un texte. */
function avancer(donnees: Donnees, jours: number): Donnees {
  const texte = JSON.stringify(donnees, (cle, valeur: unknown) => {
    if (typeof valeur !== 'string' || !DATE.test(valeur) || /version/i.test(cle)) return valeur;
    const instant = new Date(Date.parse(valeur) + jours * JOUR_MS).toISOString();
    return valeur.length === 10 ? instant.slice(0, 10) : instant;
  });
  return JSON.parse(texte) as Donnees;
}

/** Des comptes qui ne tiennent qu'un rôle, là où ceux du jeu en cumulent plusieurs. */
const AJOUTES = {
  equipe: '00000000-0000-4000-8000-0000000000e1',
  partenaire: '00000000-0000-4000-8000-0000000000a1',
  autreOrganisation: '00000000-0000-4000-8000-0000000000b1',
  sansLien: '00000000-0000-4000-8000-0000000000c1',
};

function ajouterComptes(d: Donnees): void {
  const modele = d.usagers[0]!;
  for (const id of Object.values(AJOUTES)) d.usagers.push({ ...modele, id, profilPublic: false });
  d.marqueAcces?.push({ ...d.marqueAcces[0]!, usagerId: AJOUTES.partenaire });
  d.organisationMembres?.push({
    organisationId: 'organisation-fictive-1',
    usagerId: AJOUTES.autreOrganisation,
    role: 'membre',
    rejointLe: modele.creeLe,
    suspenduLe: null,
  });
}

export interface Lecteur {
  role: string;
  /** Vide pour un visiteur. */
  id: string;
  equipe: boolean;
  jeton: string | null;
}

export interface JeuHttp {
  donnees: Donnees;
  lecteurs: Lecteur[];
  /** L'adresse du compte de l'équipe, à mettre dans RUNAX_ADMIN_EMAILS. */
  courrielEquipe: string;
  marques: Map<string, Donnee>;
  /** Les nombres courants, tels qu'une page les écrit. */
  nombres: Map<string, Donnee>;
  liens: Liens;
}

/**
 * Ce que l'équipe ou une marque écrit : une marque de plus par ligne, pour voir un brouillon ou un texte réservé là où il ne doit
 * pas être. Rien de cela n'est à un membre.
 */
function marquerLEquipe(d: Donnees, marques: Map<string, Donnee>): void {
  let numero = 9_000_000_000;
  const marquer = (champ: string, lignes: readonly object[] | undefined, ...noms: string[]) => {
    for (const ligne of (lignes ?? []) as Ligne[]) {
      const marque = `Q${(numero += 1)}Q`;
      for (const nom of noms) ligne[nom] = marque;
      marques.set(marque, { champ, a: null, ligne, parent: null });
    }
  };
  marquer('campagnes.titre', d.campagnes, 'titreFr', 'titreEn');
  marquer('stages.titre', d.stages, 'titreFr', 'titreEn');
  marquer('marques.nom', d.marques, 'nom');
  marquer('partenariats.brief', d.partenariats, 'brief');
  marquer('avantages.code', d.avantages, 'code');
}

const publie = (_l: unknown, { ligne }: Donnee) => ligne.statut !== 'brouillon';
const partenaireDe = (l: Pick<Lecteur, 'id'>, marqueId: unknown, { d }: Liens) =>
  (d.marqueAcces ?? []).some((acces) => acces.usagerId === l.id && acces.marqueId === marqueId);
const marqueDuPartenariat = (id: unknown, { d }: Liens) => d.partenariats?.find((p) => p.id === id)?.marqueId;
/** Qui lit ces textes de l'équipe et des marques, sur n'importe quelle page. L'équipe les lit tous. */
const SITE: Record<string, (l: Pick<Lecteur, 'id'>, lue: Donnee, x: Liens) => boolean> = {
  'campagnes.titre': publie,
  'stages.titre': publie,
  'marques.nom': (l, { ligne }, x) => ligne.statut === 'active' || partenaireDe(l, ligne.id, x),
  'partenariats.brief': (l, { ligne }, x) => partenaireDe(l, ligne.marqueId, x),
  // Le code d'un avantage : remis à la personne inscrite, et relu par la marque qui l'a donné.
  'avantages.code': (l, { ligne }, x) =>
    (x.d.codesRemis ?? []).some((c) => c.avantageId === ligne.id && c.usagerId === l.id) ||
    partenaireDe(l, marqueDuPartenariat(ligne.partenariatId, x), x),
};

/** Les nombres courants, par collection : la personne à qui ils sont, puis les champs. */
const NOMBRES: Record<string, readonly [proprietaire: string, ...champs: string[]]> = {
  sorties: ['auteurId', 'distanceM', 'dureeS', 'fcMoyenne', 'fcMax'],
  labTests: ['usagerId', 'distanceM', 'dureeS'],
  labCourses: ['usagerId', 'distanceM', 'objectifS'],
  labPrevus: ['usagerId', 'distanceM', 'dureeS'],
  objectifsCourse: ['usagerId', 'distanceM', 'objectifS', 'resultatS'],
  bilansRecuperation: ['athleteId', 'sommeilMin'],
  referencesAllure: ['usagerId', 'distanceM', 'dureeS'],
  strategiesCourse: ['usagerId', 'distanceM', 'tempsS'],
};
/** Un nombre se lit avec un autre champ de sa ligne : la règle de ce champ vaut pour lui, sauf s'il a la sienne. */
const AVEC: Record<string, readonly string[]> = {
  'sorties.distanceM': ['sorties.titre'],
  'sorties.dureeS': ['sorties.titre', 'sorties.distanceM'],
  'labTests.distanceM': ['labTests.contexte'],
  'labTests.dureeS': ['labTests.contexte'],
  'labCourses.distanceM': ['labCourses.objectifS'],
  'labRapports.contenu': ['labRapports.titre'],
  'sorties.deniveleM': ['sorties.titre'],
  'referencesAllure.dureeS': ['referencesAllure.distanceM'],
  // Les tours, sans leur fréquence cardiaque, se lisent avec le dessin du parcours.
  'sorties.tours': ['sorties.traceGps'],
  'plans.plan': ['plans.titre'],
};
/** Le classement d'un challenge : ce que chaque personne inscrite a partagé entre ses dates, donc jamais une sortie privée. */
const auClassement: Regle = (l, { a, ligne }, x) =>
  x.partagee(l, ligne as unknown as SortieStockee) &&
  (x.d.challenges ?? []).some(
    (c) =>
      String(ligne.date) >= c.debut &&
      String(ligne.date) <= c.fin &&
      (x.d.challengeParticipants ?? []).some((p) => p.challengeId === c.id && p.usagerId === a) &&
      AUTRUI['social.pageChallenge']!['challenges.titre']!(
        l,
        { champ: 'challenges.titre', a: c.createurId, ligne: { ...c }, parent: null },
        x,
      ),
  );
const NOMBRES_LUS: Record<string, Record<string, Regle>> = {
  'social.classementChallenge': { 'sorties.distanceM': auClassement },
  // L'âge minimal de son pays, appliqué à l'inscription : l'équipe le lit avec le compte, jamais un autre membre.
  'equipe.chercherCompte': { 'usagers.ageMinimum': () => true },
  // Le coach relit l'écart qu'il a lui-même proposé ; les allures de l'athlète que garde l'historique, jamais.
  'plans-enregistres.plansPourCoach': { 'ajustementsAllure.deltaSecKm': (l, { ligne }) => ligne.coachId === l },
  'comptes.exporterDonnees': { 'ajustementsAllure.deltaSecKm': (l, { ligne }) => ligne.coachId === l },
};

/**
 * Donne à chaque distance, durée, fréquence et sommeil une valeur que personne d'autre n'a, plausible pour le site et
 * improbable ailleurs dans une page : « 113,37 » km, « 8:21:14 », « 134 bpm ».
 */
function numeroter(d: Donnees): Map<string, Donnee> {
  const nombres = new Map<string, Donnee>();
  const rangs = { distance: 0, duree: 0, frequence: 0, sommeil: 0 };
  for (const [collection, [proprietaire, ...champs]] of Object.entries(NOMBRES)) {
    for (const ligne of ((d as unknown as Record<string, Ligne[] | undefined>)[collection] ?? []) as Ligne[]) {
      for (const champ of champs) {
        if (typeof ligne[champ] !== 'number') continue;
        const donnee = { champ: `${collection}.${champ}`, a: ligne[proprietaire] as string, ligne, parent: null };
        const poser = (valeur: number, ...ecrits: string[]) => {
          ligne[champ] = valeur;
          for (const ecrit of ecrits) nombres.set(ecrit, donnee);
        };
        if (champ === 'distanceM') {
          const metres = (101 + rangs.distance++) * 1000 + 370;
          poser(metres, `:${metres}`, formaterKm(metres, 'fr'), formaterKm(metres, 'en'));
        } else if (champ === 'sommeilMin') {
          const minutes = 401 + 2 * rangs.sommeil++;
          poser(minutes, formaterDureeSommeil(minutes, 'fr'), formaterDureeSommeil(minutes, 'en'));
        } else if (champ.startsWith('fc')) {
          const frequence = 121 + rangs.frequence++;
          poser(frequence, `${frequence} bpm`);
        } else {
          const secondes = 30_007 + 67 * rangs.duree++;
          poser(secondes, `:${secondes}`, formaterTemps(secondes));
        }
      }
      // La fréquence de chaque tour se lit au même endroit que celle de la sortie.
      const tours = (ligne.tours as SortieStockee['tours'] | undefined)?.items ?? [];
      for (const tour of tours) if (tour.fcMoyenne !== null) tour.fcMoyenne = ligne.fcMoyenne as number;
    }
  }
  return nombres;
}

const ESPACES = /[\u00a0\u202f]/g;
/** Un kilométrage, un temps, un sommeil ou une fréquence écrits pour une personne, ou une valeur entière de données. */
const NOMBRE =
  /(?<![\d.,])\d{3}[.,]\d{2}(?!\d)|(?<![\d:T])\d:\d{2}:\d{2}(?!\d)|\d h \d{2}(?: min)?|\d{3} bpm|":\d{5,6}(?![\d.])/g;

/** Tout ce qu'une réponse contient de la base : textes marqués et nombres courants. */
export function donneesDuTexte(texte: string, { marques, nombres }: JeuHttp, adresse: string): Map<string, Donnee> {
  const effacee: Donnee = { champ: 'effacée', a: null, ligne: {}, parent: null };
  const demandees = decodeURIComponent(adresse).toUpperCase();
  const lues = new Map<string, Donnee>();
  for (const [ecrit] of texte.matchAll(MARQUE)) {
    const marque = ecrit.toUpperCase();
    if (!demandees.includes(marque)) lues.set(marque, marques.get(marque) ?? effacee);
  }
  for (const [ecrit] of texte.replace(ESPACES, ' ').matchAll(NOMBRE)) {
    const nombre = ecrit.replace(/^"/, '');
    const donnee = nombres.get(nombre);
    if (donnee) lues.set(nombre, donnee);
  }
  return lues;
}

export function jeuHttp(maintenant: Date): JeuHttp {
  const semaines = Math.floor((maintenant.getTime() - LE.getTime()) / (7 * JOUR_MS));
  const donnees = avancer(donneesMarquees(ajouterComptes), Math.max(0, semaines) * 7);
  // Sans les réglages du journal des révocations, un serveur refuse d'ouvrir une base qui en porte un.
  donnees.revocations = [];
  for (const i of donnees.clubInvitations ?? []) {
    i.expireLe = new Date(maintenant.getTime() + 10 * JOUR_MS).toISOString();
  }
  const u = donnees.usagers;
  const roles: [role: string, compte: UsagerStocke | undefined][] = [
    ['visiteur', undefined],
    ['administre un club', u[0]],
    ['ancien coach', u[1]],
    ['coach du suivi actif', u[2]],
    ['athlète suivi', u[3]],
    ['membre du club, gestion d’une organisation', u[4]],
    ['bloqué, administration d’une organisation', u[5]],
    ['exclu du club, bloqué', u[6]],
    ['auteur commenté, bloque', u[8]],
    ['équipe', u.find((x) => x.id === AJOUTES.equipe)],
    ['partenaire', u.find((x) => x.id === AJOUTES.partenaire)],
    ['membre d’une autre organisation', u.find((x) => x.id === AJOUTES.autreOrganisation)],
    ['membre sans lien', u.find((x) => x.id === AJOUTES.sansLien)],
  ];
  const lecteurs = roles.map(([role, compte], i): Lecteur => {
    const jeton = compte ? `jeton-fictif-du-lecteur-${i}` : null;
    return { role, id: compte?.id ?? '', equipe: compte?.id === AJOUTES.equipe, jeton };
  });
  const creeLe = maintenant.toISOString();
  const expireLe = new Date(maintenant.getTime() + JOUR_MS).toISOString();
  donnees.sessions = lecteurs.flatMap(({ id: usagerId, jeton }) =>
    jeton ? [{ usagerId, empreinte: empreinteJeton(jeton), creeLe, expireLe }] : [],
  );
  const marques = marquesDe(donnees);
  marquerLEquipe(donnees, marques);
  const nombres = numeroter(donnees);
  const { courriel } = u.find((x) => x.id === AJOUTES.equipe)!;
  return { donnees, lecteurs, courrielEquipe: courriel, marques, nombres, liens: liensDe(donnees, maintenant) };
}

/** Vrai si une de ces lectures permet à cette personne de lire cette donnée, d'après les seules lignes gardées. */
export function permise(
  lecteur: Pick<Lecteur, 'id' | 'equipe'>,
  lue: Donnee,
  lectures: readonly string[],
  liens: Liens,
): boolean {
  if (lue.a !== null && lue.a === lecteur.id) return true;
  if (lue.champ in SITE) return lecteur.equipe || SITE[lue.champ]!(lecteur, lue, liens);
  const champs = [lue.champ, ...(AVEC[lue.champ] ?? [])];
  return lectures.some((lecture) =>
    [lecteur.equipe ? EQUIPE[lecture] : undefined, NOMBRES_LUS[lecture], AUTRUI[lecture]].some((regles) => {
      const champ = champs.find((nom) => regles?.[nom]);
      return champ !== undefined && regles![champ]!(lecteur.id, lue, liens);
    }),
  );
}
