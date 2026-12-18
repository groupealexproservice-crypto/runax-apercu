/**
 * Moteur de plan BENEX ATHLETIC : fonctions pures, sans navigateur ni horloge.
 * Les règles sont décrites dans docs/moteur-plan.md ; chaque séance porte ses raisons.
 */
import {
  ajouterJours,
  distanceCirculaire,
  ecartJours,
  estDateIso,
  jourSemaine,
  lundiDe,
  nomsJours,
  type DateIso,
  type Jour,
} from '../dates';
import { estAllegee, objectifParId, phases, textesPhases } from './objectifs';
import { arrondi5, footing, seanceQualite, sortieLongue, type ContenuSeance } from './seances';
import type {
  EtatSeance,
  NiveauPlan,
  Phase,
  Plan,
  Reponses,
  Role,
  SeancePlan,
  SemainePlan,
} from './types';

export const SEANCES_MIN = 2;
export const SEANCES_MAX = 6;
/** Hausse maximale de la charge d'une semaine par rapport à la plus forte semaine précédente. */
export const HAUSSE_MAX = 0.1;
export const FACTEUR_ALLEGEE = 0.7;
export const FACTEUR_AFFUTAGE = 0.6;
/** Retard de progression maximal après des séances manquées, en semaines. */
export const RETARD_MAX = 2;

export function erreursReponses(r: Reponses): string[] {
  const e: string[] = [];
  let objectif;
  try {
    objectif = objectifParId(r.objectif);
  } catch {
    e.push('Objectif inconnu.');
  }
  if (objectif && objectif.discipline !== r.discipline)
    e.push('Cet objectif ne correspond pas à la discipline choisie.');
  if (!['debuter', 'progresser', 'performer'].includes(r.niveau)) e.push('Niveau inconnu.');
  const jours = new Set(r.joursDisponibles);
  if (jours.size !== r.joursDisponibles.length || [...jours].some((j) => j < 0 || j > 6))
    e.push('Jours disponibles invalides.');
  if (
    !Number.isInteger(r.seancesParSemaine) ||
    r.seancesParSemaine < SEANCES_MIN ||
    r.seancesParSemaine > SEANCES_MAX
  )
    e.push(`Choisissez entre ${SEANCES_MIN} et ${SEANCES_MAX} séances par semaine.`);
  else if (jours.size < r.seancesParSemaine)
    e.push('Il faut au moins autant de jours disponibles que de séances par semaine.');
  if (!jours.has(r.jourSortieLongue))
    e.push('Le jour de la sortie longue doit faire partie de vos jours disponibles.');
  if (!estDateIso(r.debut) || jourSemaine(r.debut) !== 0) e.push('Le plan commence un lundi.');
  if (r.tempsRecent) {
    const { distanceM, secondes } = r.tempsRecent;
    if (!(distanceM >= 400 && distanceM <= 50_000) || !(secondes > 0) || secondes > 12 * 3600)
      e.push('Temps récent invalide.');
    else if (distanceM / secondes > 7)
      e.push('Ce temps récent paraît trop rapide : vérifiez la saisie.');
  }
  return e;
}

/* ---------- Placement des séances dans la semaine ---------- */

export interface Emplacement {
  role: Role;
  jour: Jour;
  note: string;
}

export function roles(n: number, niveau: NiveauPlan): Role[] {
  const base: Role[] = ['longue', 'cle1', 'footing', 'cle2', 'footing', 'footing'];
  // Débuter : une seule séance de qualité. Progresser : la deuxième à partir de cinq séances.
  const deuxQualites = niveau === 'performer' || (niveau === 'progresser' && n >= 5);
  return base.slice(0, n).map((x) => (x === 'cle2' && !deuxQualites ? 'footing' : x));
}

/**
 * Place la sortie longue sur le jour choisi, puis chaque séance sur le jour disponible le plus
 * éloigné des séances déjà placées. La séance clé évite la veille et le lendemain de la sortie
 * longue dès que les jours disponibles le permettent.
 */
export function placer(r: Reponses): Emplacement[] {
  const n = Math.min(r.seancesParSemaine, r.joursDisponibles.length);
  const libres = new Set<Jour>(r.joursDisponibles.filter((j) => j !== r.jourSortieLongue));
  const places: Emplacement[] = [
    {
      role: 'longue',
      jour: r.jourSortieLongue,
      note: `Placée le ${nomsJours[r.jourSortieLongue]}, le jour que vous avez choisi.`,
    },
  ];
  const longue = r.jourSortieLongue;
  // Les séances exigeantes d'abord, pour qu'elles aient les meilleurs jours.
  const priorite: Record<Role, number> = { longue: 0, cle1: 1, cle2: 2, footing: 3 };
  const aPlacer = roles(n, r.niveau)
    .slice(1)
    .sort((a, b) => priorite[a] - priorite[b]);
  for (const role of aPlacer) {
    const candidats = [...libres].sort((a, b) => a - b);
    const minDist = (j: Jour) => Math.min(...places.map((p) => distanceCirculaire(j, p.jour)));
    const cle = role === 'cle1' || role === 'cle2';
    const loinDeLaLongue = candidats.filter((j) => distanceCirculaire(j, longue) >= 2);
    const pool = cle && loinDeLaLongue.length > 0 ? loinDeLaLongue : candidats;
    let meilleur = pool[0] as Jour;
    for (const j of pool) {
      const score = role === 'cle1' ? distanceCirculaire(j, longue) : minDist(j);
      const scoreMeilleur =
        role === 'cle1' ? distanceCirculaire(meilleur, longue) : minDist(meilleur);
      if (score > scoreMeilleur) meilleur = j;
    }
    libres.delete(meilleur);
    let note = `Placée le ${nomsJours[meilleur]} pour espacer les séances.`;
    if (cle)
      note =
        distanceCirculaire(meilleur, longue) >= 2
          ? `Placée le ${nomsJours[meilleur]}, à distance de la sortie longue du ${nomsJours[longue]}.`
          : `Vos jours disponibles la placent à côté de la sortie longue : gardez-la modérée.`;
    places.push({ role, jour: meilleur, note });
  }
  return places;
}

/* ---------- Construction d'une semaine ---------- */

interface Contexte {
  retard: number;
  forcerAllegee: boolean;
  maxPrecedent: number;
  notes: string[];
}

const totalSemaine = (s: SemainePlan) => s.seances.reduce((t, x) => t + x.dureeMin, 0);

function progression(phasesPlan: Phase[], i: number, retard: number, memePhase: boolean) {
  let n = 0;
  for (let j = 0; j < i; j++) {
    const p = phasesPlan[j] as Phase;
    if (p === 'affutage' || estAllegee(j, p)) continue;
    if (memePhase && p !== phasesPlan[i]) continue;
    n++;
  }
  return Math.max(0, n - retard);
}

const footingBase: Record<NiveauPlan, [number, number]> = {
  debuter: [30, 45],
  progresser: [40, 55],
  performer: [45, 65],
};
const longueDepart: Record<NiveauPlan, number> = { debuter: 45, progresser: 60, performer: 75 };

export function construireSemaine(
  r: Reponses,
  i: number,
  phasesPlan: Phase[],
  emplacements: Emplacement[],
  ctx: Contexte,
): SemainePlan {
  const phase = phasesPlan[i] as Phase;
  const total = phasesPlan.length;
  const allegee = ctx.forcerAllegee || estAllegee(i, phase);
  const pas = progression(phasesPlan, i, ctx.retard, false);
  const pasPhase = progression(phasesPlan, i, ctx.retard, true);
  const reprise = r.reprise && i < 2;
  const facteur = phase === 'affutage' ? FACTEUR_AFFUTAGE : allegee ? FACTEUR_ALLEGEE : 1;
  const [fBase, fMax] = footingBase[r.niveau];
  const dureeFooting = arrondi5(Math.min(fMax, fBase + 2 * pas) * facteur * (reprise ? 0.8 : 1));
  const objectif = objectifParId(r.objectif);
  const longueMax = objectif.longueMax[r.niveau];
  let dureeLongue = Math.min(longueMax, longueDepart[r.niveau] * 1.08 ** pas) * facteur;
  if (i === total - 1) dureeLongue = Math.min(dureeLongue, longueDepart[r.niveau] * 0.6);
  dureeLongue = arrondi5(Math.max(30, dureeLongue));

  const debut = ajouterJours(r.debut, i * 7);
  const tp = textesPhases[phase];
  const raisonPhase = `Phase ${tp.nom.toLowerCase()} (semaine ${i + 1} sur ${total}) : ${tp.but}.`;

  const seances: SeancePlan[] = emplacements.map((e) => {
    const pourquoi = [raisonPhase];
    let contenu: ContenuSeance;
    if (e.role === 'longue') {
      contenu = sortieLongue(r, dureeLongue, phase);
      pourquoi.push(
        'La sortie longue développe l’endurance ; elle progresse d’au plus 8 % par semaine.',
      );
    } else if (e.role === 'footing') {
      contenu = footing(dureeFooting);
      pourquoi.push('Le footing facile entretient l’endurance et aide à récupérer.');
    } else {
      const rang = e.role === 'cle1' ? 1 : 2;
      const qualite = reprise ? null : seanceQualite(r, phase, rang, pasPhase, allegee);
      if (qualite) {
        contenu = qualite;
        pourquoi.push(
          rang === 1
            ? 'Séance clé de la semaine : c’est elle qui fait progresser.'
            : 'Deuxième séance de qualité, plus courte ou moins intense que la première.',
        );
      } else {
        contenu = footing(dureeFooting);
        pourquoi.push(
          reprise
            ? 'Reprise : pas d’intensité pendant les deux premières semaines.'
            : 'Affûtage : une seule séance de rythme suffit cette semaine.',
        );
      }
    }
    pourquoi.push(e.note);
    if (allegee)
      pourquoi.push(
        ctx.forcerAllegee
          ? 'Semaine allégée pour repartir en douceur après des séances manquées.'
          : 'Semaine allégée : volume réduit d’environ 30 % pour assimiler le travail.',
      );
    if (i === total - 1) pourquoi.push('Dernière semaine : arrivez frais à votre objectif.');
    pourquoi.push(...ctx.notes);
    return {
      id: `s${i + 1}-${e.role}-${e.jour}`,
      semaine: i,
      date: ajouterJours(debut, e.jour),
      role: e.role,
      ...contenu,
      etat: 'prevue' as EtatSeance,
      pourquoi,
    };
  });
  seances.sort((a, b) => (a.date < b.date ? -1 : 1));
  const semaine: SemainePlan = { index: i, debut, phase, allegee, seances };
  plafonner(semaine, ctx.maxPrecedent);
  return semaine;
}

/** Ramène la charge sous la limite de hausse en raccourcissant les séances faciles. */
function plafonner(s: SemainePlan, maxPrecedent: number) {
  if (maxPrecedent <= 0) return;
  const limite = maxPrecedent * (1 + HAUSSE_MAX);
  const total = totalSemaine(s);
  if (total <= limite) return;
  const faciles = s.seances.filter((x) => x.type === 'footing' || x.type === 'sortie-longue');
  const fixe = total - faciles.reduce((t, x) => t + x.dureeMin, 0);
  const k = Math.max(0, (limite - fixe) / (total - fixe));
  for (const x of faciles) {
    const min = x.type === 'sortie-longue' ? 30 : 20;
    const avant = x.dureeMin;
    x.dureeMin = Math.max(min, Math.floor((avant * k) / 5) * 5);
    if (x.dureeMin !== avant) {
      x.blocs = x.blocs.map((b) => b.replace(`${avant} min`, `${x.dureeMin} min`));
      x.pourquoi.push(
        'Raccourcie pour que la charge de la semaine n’augmente pas de plus de 10 %.',
      );
    }
  }
}

/* ---------- Génération et adaptation ---------- */

export function genererPlan(r: Reponses, meta: { id: string; creeLe: DateIso }): Plan {
  const erreurs = erreursReponses(r);
  if (erreurs.length) throw new RangeError(erreurs.join(' '));
  const objectif = objectifParId(r.objectif);
  const p = phases(objectif.semaines[r.niveau]);
  const emplacements = placer(r);
  const semaines: SemainePlan[] = [];
  for (let i = 0; i < p.length; i++) {
    const maxPrecedent = Math.max(0, ...semaines.map(totalSemaine));
    semaines.push(
      construireSemaine(r, i, p, emplacements, {
        retard: 0,
        forcerAllegee: false,
        maxPrecedent,
        notes: [],
      }),
    );
  }
  return {
    version: 1,
    id: meta.id,
    creeLe: meta.creeLe,
    reponses: r,
    semaines,
    ajustements: [],
    journal: [],
    historique: [],
    exemple: true,
  };
}

export const semaineCourante = (plan: Plan, aujourdhui: DateIso) =>
  Math.min(plan.semaines.length - 1, Math.floor(ecartJours(plan.reponses.debut, aujourdhui) / 7));

const estCle = (s: SeancePlan) => (s.role === 'cle1' || s.role === 'cle2') && s.type !== 'footing';

/**
 * Recalcule les semaines à venir à partir de ce qui a été fait ou manqué.
 * Les semaines passées, la semaine en cours et toute semaine déjà entamée restent telles quelles.
 * Le calcul repart toujours de l'historique complet : l'appeler deux fois donne le même plan.
 */
export function recalculer(plan: Plan, aujourdhui: DateIso): Plan {
  const r = plan.reponses;
  const c = semaineCourante(plan, aujourdhui);
  const ajustements: string[] = [];
  let semainesManquees = 0;
  for (const s of plan.semaines.slice(0, c + 1)) {
    if (s.seances.some((x) => x.etat === 'manquee' && (estCle(x) || x.role === 'longue')))
      semainesManquees++;
  }
  const retard = Math.min(RETARD_MAX, semainesManquees);
  if (retard > 0)
    ajustements.push(
      'Une séance clé ou une sortie longue a été manquée : on ne la rattrape pas, et la progression reprend au même niveau.',
    );
  const courante = c >= 0 ? plan.semaines[c] : undefined;
  const manqueesCourante = courante?.seances.filter((x) => x.etat === 'manquee').length ?? 0;
  const forcer = courante ? manqueesCourante >= Math.ceil(courante.seances.length / 2) : false;
  if (forcer)
    ajustements.push(
      'Plusieurs séances manquées cette semaine : la semaine prochaine est allégée pour repartir en douceur.',
    );

  const objectif = objectifParId(r.objectif);
  const p = phases(objectif.semaines[r.niveau]);
  const emplacements = placer(r);
  const semaines = plan.semaines.map((s) => ({ ...s, seances: s.seances.map((x) => ({ ...x })) }));
  for (let i = Math.max(0, c + 1); i < semaines.length; i++) {
    const actuelle = semaines[i] as SemainePlan;
    if (actuelle.seances.some((x) => x.etat !== 'prevue')) continue;
    const premiere = i === c + 1;
    semaines[i] = construireSemaine(r, i, p, emplacements, {
      retard,
      forcerAllegee: premiere && forcer,
      maxPrecedent: Math.max(0, ...semaines.slice(0, i).map(totalSemaine)),
      notes: premiere && retard > 0 ? [`Ajusté : ${ajustements[0] ?? ''}`] : [],
    });
  }
  return { ...plan, semaines, ajustements };
}

export function trouverSeance(plan: Plan, id: string): SeancePlan | undefined {
  for (const s of plan.semaines) {
    const x = s.seances.find((y) => y.id === id);
    if (x) return x;
  }
  return undefined;
}

function avecSeance(plan: Plan, id: string, f: (x: SeancePlan) => SeancePlan): Plan {
  return {
    ...plan,
    semaines: plan.semaines.map((s) => ({
      ...s,
      seances: s.seances
        .map((x) => (x.id === id ? f({ ...x, pourquoi: [...x.pourquoi] }) : x))
        .sort((a, b) => (a.date < b.date ? -1 : 1)),
    })),
  };
}

export function marquer(
  plan: Plan,
  id: string,
  etat: Exclude<EtatSeance, 'reportee'>,
  aujourdhui: DateIso,
): Plan {
  if (!trouverSeance(plan, id)) throw new RangeError('Séance introuvable.');
  return recalculer(
    avecSeance(plan, id, (x) => ({ ...x, etat })),
    aujourdhui,
  );
}

export type Resultat = { ok: true; plan: Plan } | { ok: false; erreur: string };

/** Jours où une séance peut être reportée : même semaine, pas dans le passé, jour libre. */
export function joursDeReport(plan: Plan, id: string, aujourdhui: DateIso): DateIso[] {
  const x = trouverSeance(plan, id);
  if (!x || x.etat === 'faite' || x.etat === 'manquee') return [];
  const semaine = plan.semaines[x.semaine];
  if (!semaine) return [];
  const prises = new Set(semaine.seances.map((y) => y.date));
  const lundi = semaine.debut;
  return Array.from({ length: 7 }, (_, k) => ajouterJours(lundi, k)).filter(
    (d) => !prises.has(d) && d >= aujourdhui,
  );
}

export function reporter(plan: Plan, id: string, date: DateIso, aujourdhui: DateIso): Resultat {
  const x = trouverSeance(plan, id);
  if (!x) return { ok: false, erreur: 'Séance introuvable.' };
  if (!joursDeReport(plan, id, aujourdhui).includes(date))
    return {
      ok: false,
      erreur: 'Choisissez un jour libre de la même semaine, à partir d’aujourd’hui.',
    };
  const semaine = plan.semaines[x.semaine] as SemainePlan;
  const jourCible = jourSemaine(date);
  const voisine = semaine.seances.find(
    (y) =>
      y.id !== id &&
      (y.role === 'longue' || estCle(y)) &&
      distanceCirculaire(jourSemaine(y.date), jourCible) <= 1 &&
      Math.abs(ecartJours(y.date, date)) <= 1,
  );
  const suivant = avecSeance(plan, id, (s) => {
    s.pourquoi.push(
      `Reportée du ${nomsJours[jourSemaine(s.date)]} au ${nomsJours[jourCible]}, à votre demande.`,
    );
    if ((estCle(s) || s.role === 'longue') && voisine)
      s.pourquoi.push(
        `Elle tombe maintenant à côté d’une autre séance exigeante (${voisine.titre.toLowerCase()}) : gardez-la modérée.`,
      );
    return { ...s, date, etat: 'reportee' };
  });
  return { ok: true, plan: recalculer(suivant, aujourdhui) };
}

/**
 * Change les réponses. Un changement d'objectif, de discipline ou de niveau démarre un nouveau
 * plan le lundi suivant (l'ancien devient historique). Les autres changements recalculent les
 * semaines à venir du plan en cours.
 */
export function modifierReponses(
  plan: Plan,
  nouvelles: Reponses,
  aujourdhui: DateIso,
  meta: { id: string },
): Resultat {
  const a = plan.reponses;
  const nouveauPlan =
    a.discipline !== nouvelles.discipline ||
    a.objectif !== nouvelles.objectif ||
    a.niveau !== nouvelles.niveau;
  if (nouveauPlan) {
    const debut = ajouterJours(lundiDe(aujourdhui), 7);
    const r = { ...nouvelles, debut };
    const erreurs = erreursReponses(r);
    if (erreurs.length) return { ok: false, erreur: erreurs.join(' ') };
    const passees = plan.semaines
      .flatMap((s) => s.seances)
      .filter((x) => x.etat !== 'prevue' || x.date < aujourdhui);
    const p = genererPlan(r, { id: meta.id, creeLe: aujourdhui });
    return {
      ok: true,
      plan: {
        ...p,
        historique: [...plan.historique, ...passees],
        journal: [
          ...plan.journal,
          {
            date: aujourdhui,
            texte: `Objectif changé (${objectifParId(a.objectif).nom} → ${objectifParId(nouvelles.objectif).nom}) : nouveau plan à partir du lundi ${debut}.`,
          },
        ],
      },
    };
  }
  const r = { ...nouvelles, debut: a.debut };
  const erreurs = erreursReponses(r);
  if (erreurs.length) return { ok: false, erreur: erreurs.join(' ') };
  return {
    ok: true,
    plan: recalculer(
      {
        ...plan,
        reponses: r,
        journal: [
          ...plan.journal,
          {
            date: aujourdhui,
            texte: 'Jours ou séances modifiés : les semaines à venir sont recalculées.',
          },
        ],
      },
      aujourdhui,
    ),
  };
}

export const chargeSemaine = totalSemaine;
