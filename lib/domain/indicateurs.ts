/**
 * Indicateurs de l'équipe (docs/indicateurs.md). Chacun dit ce qu'il compte et sur qui ; ce que rien ne mesure s'écrit
 * « non mesuré », jamais zéro. Des nombres seulement : aucun ne désigne une personne.
 */

import { REGLES_PAR_DEFAUT, SEUIL_PUBLIC } from './campagnes';
import { CONSERVATION } from './conservation';
import { formaterEntier } from './formats';
import { ajouterJoursIso } from './validation';

/** Un nombre de personnes, sur combien. `sur` à zéro : personne à compter encore, ce qui n'est pas un échec. */
export interface Part {
  nombre: number;
  sur: number;
}

export interface Inscrit {
  id: string;
  /** Jour de l'inscription, à Montréal. */
  jour: string;
  /** Adresse courriel confirmée. */
  confirme: boolean;
}

/** Un jour où une personne a noté au moins une activité. */
export interface JourActif {
  auteurId: string;
  date: string;
  /** Sa plus longue course à pied de ce jour, en mètres ; 0 pour une autre activité. */
  courseM: number;
}

export interface Cohorte {
  /** Mois d'inscription : « 2026-12 ». */
  mois: string;
  comptes: number;
  j7: Part;
  j28: Part;
}

export const FENETRE_INSCRIPTIONS_JOURS = 90;
export const FENETRE_ACTIFS_JOURS = 28;
const MOIS_SUIVIS = 6;
const PREMIERS_JOURS = 7;
const COURSE_MINIMALE_M = REGLES_PAR_DEFAUT.distanceMinM;
/** À partir de ce nombre, un pourcentage s'affiche : en dessous, une seule personne le ferait bondir. */
const POURCENTAGE_DES = 20;

const RETOURS = {
  j7: { debut: 7, fin: 13 },
  j28: { debut: 28, fin: 34 },
} as const;

type JoursDe = ReadonlyMap<string, readonly JourActif[]>;

function parPersonne(jours: readonly JourActif[]): JoursDe {
  const groupes = new Map<string, JourActif[]>();
  for (const jour of jours) {
    const siens = groupes.get(jour.auteurId);
    if (siens) siens.push(jour);
    else groupes.set(jour.auteurId, [jour]);
  }
  return groupes;
}

/**
 * Part des inscrits qui ont une activité admise entre ces deux jours comptés depuis l'inscription. Une personne dont la
 * fenêtre n'est pas passée n'entre pas dans la part : la compter absente serait la juger trop tôt.
 */
function partSurFenetre(
  inscrits: readonly Inscrit[],
  jours: JoursDe,
  { debut, fin }: { debut: number; fin: number },
  aujourdhui: string,
  admis: (jour: JourActif) => boolean = () => true,
): Part {
  const mesurables = inscrits.filter(({ jour }) => ajouterJoursIso(jour, fin) < aujourdhui);
  const venus = mesurables.filter(({ id, jour }) => {
    const [premier, dernier] = [ajouterJoursIso(jour, debut), ajouterJoursIso(jour, fin)];
    return (jours.get(id) ?? []).some((actif) => actif.date >= premier && actif.date <= dernier && admis(actif));
  });
  return { nombre: venus.length, sur: mesurables.length };
}

/** Nouveaux comptes qui ont couru dès la première semaine. */
export function activation(inscrits: readonly Inscrit[], jours: readonly JourActif[], aujourdhui: string): Part {
  const fenetre = { debut: 0, fin: PREMIERS_JOURS - 1 };
  return partSurFenetre(inscrits, parPersonne(jours), fenetre, aujourdhui, (j) => j.courseM >= COURSE_MINIMALE_M);
}

/** Retour des comptes, groupés par mois d'inscription, le plus récent d'abord. */
export function cohortes(inscrits: readonly Inscrit[], jours: readonly JourActif[], aujourdhui: string): Cohorte[] {
  const siens = parPersonne(jours);
  const mois = [...new Set(inscrits.map(({ jour }) => jour.slice(0, 7)))].sort().reverse();
  return mois.map((cle) => {
    const groupe = inscrits.filter(({ jour }) => jour.startsWith(cle));
    return {
      mois: cle,
      comptes: groupe.length,
      j7: partSurFenetre(groupe, siens, RETOURS.j7, aujourdhui),
      j28: partSurFenetre(groupe, siens, RETOURS.j28, aujourdhui),
    };
  });
}

/** Premier jour du plus ancien mois d'inscription suivi. */
export function premierMoisSuivi(aujourdhui: string): string {
  const [annee, mois] = [Number(aujourdhui.slice(0, 4)), Number(aujourdhui.slice(5, 7))];
  return new Date(Date.UTC(annee, mois - MOIS_SUIVIS, 1)).toISOString().slice(0, 10);
}

function enChiffres({ nombre, sur }: Part): string {
  const surTotal = `${formaterEntier(nombre)} sur ${formaterEntier(sur)}`;
  if (sur < POURCENTAGE_DES) return surTotal;
  const part = Math.round((nombre / sur) * 100);
  // Une personne sur mille n'est pas zéro, et neuf cent quatre-vingt-dix-neuf ne sont pas tout le monde.
  const pourcentage = nombre === 0 || nombre === sur ? part : Math.min(99, Math.max(1, part));
  return `${pourcentage}\u00a0% (${surTotal})`;
}

/** Part de personnes, telle que l'équipe la lit : rien sous cinq comptes, où une proportion en dirait trop sur chacun. */
export function partDePersonnes(part: Part): string {
  if (part.sur === 0) return 'Aucun compte à compter encore';
  return part.sur < SEUIL_PUBLIC ? `Moins de ${SEUIL_PUBLIC} comptes` : enChiffres(part);
}

export function partDeMessages(part: Part): string {
  return part.sur === 0 ? 'Aucun message' : enChiffres(part);
}

export interface Definition {
  nom: string;
  /** Ce qu'il compte ; pour un indicateur que rien ne mesure, pourquoi. */
  texte: string;
  mesure: boolean;
}

/** Ce que veut dire chaque indicateur, dans l'ordre de la page. Repris mot pour mot dans docs/indicateurs.md. */
export const DEFINITIONS = {
  conversion: {
    nom: 'Visiteurs qui s’inscrivent',
    texte: 'Le site n’a aucune mesure d’audience : il ne sait pas combien de personnes le visitent.',
    mesure: false,
  },
  adresses: {
    nom: 'Adresses confirmées',
    texte: `Comptes créés depuis ${FENETRE_INSCRIPTIONS_JOURS} jours dont l’adresse courriel est confirmée. Il en faut une pour rejoindre un challenge ou un club.`,
    mesure: true,
  },
  activation: {
    nom: 'Première course',
    texte: `Comptes créés depuis ${FENETRE_INSCRIPTIONS_JOURS} jours qui ont une course d’au moins ${COURSE_MINIMALE_M / 1000} km, datée des sept premiers jours, celui de l’inscription compris. Un compte y entre une fois ces sept jours passés.`,
    mesure: true,
  },
  retour: {
    nom: 'Retour',
    texte: `Comptes inscrits le même mois, qui ont une activité datée du ${RETOURS.j7.debut}e au ${RETOURS.j7.fin}e jour après leur inscription, puis du ${RETOURS.j28.debut}e au ${RETOURS.j28.fin}e. Un compte y entre une fois ces jours passés.`,
    mesure: true,
  },
  actifs: {
    nom: 'Membres actifs',
    texte: `Personnes qui ont au moins une activité datée des ${FENETRE_ACTIFS_JOURS} derniers jours, sur tous les comptes.`,
    mesure: true,
  },
  semaine: {
    nom: 'Semaines validées',
    texte:
      'Dernière semaine close de chaque challenge : les personnes qui l’ont validée, sur celles qui y étaient inscrites. Un challenge de démonstration n’y figure pas.',
    mesure: true,
  },
  doublons: {
    nom: 'Sorties arrivées deux fois',
    texte: 'Sorties venues de deux sources et comptées une seule fois, dans les challenges collectifs.',
    mesure: true,
  },
  imports: {
    nom: 'Messages des services connectés',
    texte: `Messages appliqués, sur ceux qui devaient l’être, pendant les ${CONSERVATION.receptions.jours} jours où ils sont gardés. Un fichier choisi par la personne n’y est pas : son navigateur le lit, et le site ne sait pas s’il a échoué.`,
    mesure: true,
  },
  codes: {
    nom: 'Codes de partenaires',
    texte:
      'Codes lus par une personne inscrite. Leur utilisation est celle que la marque déclare : le site ne voit pas ses ventes.',
    mesure: true,
  },
  partage: {
    nom: 'Récaps partagés',
    texte: 'L’image d’un récap se fait et se partage depuis l’appareil de la personne : le site n’en sait rien.',
    mesure: false,
  },
  cout: {
    nom: 'Coût par membre actif',
    texte: 'Le site ne connaît pas ses factures d’hébergement et de courriel.',
    mesure: false,
  },
} as const satisfies Record<string, Definition>;

export type NomIndicateur = keyof typeof DEFINITIONS;
