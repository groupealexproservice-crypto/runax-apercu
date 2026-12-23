/**
 * Fonctions d'entraînement portées du prototype BENEX-Fusion.
 * Les dates restent des jours civils AAAA-MM-JJ. Aucun ajustement d'allure n'est appliqué sans décision explicite.
 */

/** Écart d'allure qu'un coach peut proposer, au plus, dans un sens ou dans l'autre (secondes par kilomètre). */
export const ECART_ALLURE_MAX = 60;

export interface BlocTravail {
  phase: 'work';
  rep: number;
  metres: number;
  targetSecKm: number;
}

export interface BlocRecuperation {
  phase: 'recovery';
  seconds: number;
}

export type BlocSeance = BlocTravail | BlocRecuperation;

export interface TourEffort {
  phase: 'work' | 'recovery';
  rep?: number;
  metres?: number;
  seconds: number;
}

export interface EcartRepetition {
  rep: number;
  actualSecKm: number;
  deltaSecKm: number;
}

export interface SeanceFusion {
  status: 'planned' | 'done';
  localDay: string;
  blocks: BlocSeance[];
  index?: number;
}

export interface PlanFusion {
  id: string;
  version: number;
  sessions: SeanceFusion[];
}

export interface PropositionAllure {
  planId: string;
  version: number;
  deltaSecKm: number;
}

function positive(valeur: number): number {
  if (!Number.isFinite(valeur) || valeur <= 0) throw new RangeError('Valeur positive requise');
  return valeur;
}

/** Jour civil réel au format AAAA-MM-JJ. */
export function jourCivil(texte: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texte) || new Date(`${texte}T00:00:00Z`).toISOString().slice(0, 10) !== texte) {
    throw new RangeError('Date incorrecte');
  }
  return texte;
}

/** Allure en secondes par kilomètre. */
export function pace(metres: number, seconds: number): number {
  return (1000 * positive(seconds)) / positive(metres);
}

/** Répétitions séparées par une récupération, sans récupération après la dernière. */
export function intervals(parametres: {
  count: number;
  metres: number;
  recoverySeconds: number;
  targetSecKm: number;
}): BlocSeance[] {
  if (!Number.isInteger(parametres.count) || parametres.count < 1 || parametres.count > 100) {
    throw new RangeError('Nombre de répétitions incorrect');
  }
  const blocks: BlocSeance[] = [];
  for (let i = 1; i <= parametres.count; i++) {
    blocks.push({
      phase: 'work',
      rep: i,
      metres: positive(parametres.metres),
      targetSecKm: positive(parametres.targetSecKm),
    });
    if (i < parametres.count) blocks.push({ phase: 'recovery', seconds: positive(parametres.recoverySeconds) });
  }
  return blocks;
}

/**
 * Place chaque modèle sur le prochain jour autorisé, à partir de `start`.
 * Les jours sont ISO : 1 = lundi … 7 = dimanche.
 */
export function schedule<T extends object>(
  start: string,
  weekdays: readonly number[],
  templates: readonly T[],
): (T & { localDay: string; index: number })[] {
  jourCivil(start);
  if (
    !Array.isArray(weekdays) ||
    weekdays.length === 0 ||
    weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7)
  ) {
    throw new RangeError('Jours ISO de 1 à 7 requis');
  }
  const date = new Date(`${start}T00:00:00Z`);
  return templates.map((template, index) => {
    while (!weekdays.includes(date.getUTCDay() || 7)) date.setUTCDate(date.getUTCDate() + 1);
    const localDay = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 1);
    return { ...structuredClone(template), localDay, index };
  });
}

/**
 * Compare chaque répétition prévue au tour explicitement associé.
 * Null si un tour manque ou si l'association n'est pas unique.
 */
export function compare(blocks: readonly BlocSeance[], laps: readonly TourEffort[]): EcartRepetition[] | null {
  const work = blocks.filter((bloc): bloc is BlocTravail => bloc.phase === 'work');
  const efforts = laps.filter((tour) => tour.phase === 'work');
  if (work.length === 0 || efforts.length !== work.length) return null;
  const ids = new Set(work.map((bloc) => bloc.rep));
  if (ids.size !== work.length || ids.has(undefined as unknown as number)) return null;
  const rows: EcartRepetition[] = [];
  for (const bloc of work) {
    const matches = efforts.filter((tour) => tour.rep === bloc.rep);
    if (matches.length !== 1) return null;
    const tour = matches[0];
    if (!tour || tour.metres === undefined) return null;
    const actual = pace(tour.metres, tour.seconds);
    rows.push({ rep: bloc.rep, actualSecKm: actual, deltaSecKm: actual - positive(bloc.targetSecKm) });
  }
  return rows;
}

/**
 * Applique ou refuse une proposition d'écart. Le refus laisse le plan inchangé.
 * L'acceptation ne touche que les séances `planned` strictement après `today`, puis incrémente la version.
 * L'objet d'origine n'est pas modifié.
 */
export function decide(plan: PlanFusion, proposal: PropositionAllure, accept: boolean, today: string): PlanFusion {
  jourCivil(today);
  if (
    typeof accept !== 'boolean' ||
    !plan.id ||
    proposal.planId !== plan.id ||
    !Number.isSafeInteger(plan.version) ||
    proposal.version !== plan.version
  ) {
    throw new Error('Décision ou version incorrecte');
  }
  const next = structuredClone(plan);
  if (!accept) return next;
  if (!Number.isFinite(proposal.deltaSecKm)) throw new RangeError('Écart incorrect');
  for (const session of next.sessions) {
    if (session.status !== 'planned' || jourCivil(session.localDay) <= today) continue;
    for (const bloc of session.blocks) {
      if (bloc.phase === 'work' && bloc.targetSecKm != null) {
        bloc.targetSecKm = positive(positive(bloc.targetSecKm) + proposal.deltaSecKm);
      }
    }
  }
  next.version++;
  return next;
}
