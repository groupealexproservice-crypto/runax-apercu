/**
 * Minuteur d'intervalles : une séance devient une suite d'étapes, et la position dans la séance
 * se déduit du temps écoulé (horodatages). Rien ne dérive si l'onglet passe en arrière-plan.
 */

export type TypeEtape = 'echauffement' | 'effort' | 'recup' | 'recupSeries' | 'retourAuCalme';

export interface Etape {
  type: TypeEtape;
  dureeMs: number;
  libelle: string;
  /** Numéro de série et de répétition (à partir de 1), pour l'affichage. */
  serie?: number;
  repetition?: number;
}

export interface DefinitionSeance {
  echauffementS: number;
  repetitions: number;
  effortS: number;
  recupS: number;
  series: number;
  recupSeriesS: number;
  retourAuCalmeS: number;
}

export const seanceParDefaut: DefinitionSeance = {
  echauffementS: 600,
  repetitions: 8,
  effortS: 60,
  recupS: 60,
  series: 1,
  recupSeriesS: 180,
  retourAuCalmeS: 300,
};

export const limites = {
  repetitions: { min: 1, max: 50 },
  series: { min: 1, max: 10 },
  dureeS: { min: 0, max: 3 * 3600 },
} as const;

const libelles: Record<TypeEtape, string> = {
  echauffement: 'Échauffement',
  effort: 'Effort',
  recup: 'Récupération',
  recupSeries: 'Récupération entre séries',
  retourAuCalme: 'Retour au calme',
};

export function erreursDefinition(d: DefinitionSeance): string[] {
  const erreurs: string[] = [];
  const entier = (v: number) => Number.isInteger(v);
  if (
    !entier(d.repetitions) ||
    d.repetitions < limites.repetitions.min ||
    d.repetitions > limites.repetitions.max
  ) {
    erreurs.push(`Répétitions : entre ${limites.repetitions.min} et ${limites.repetitions.max}.`);
  }
  if (!entier(d.series) || d.series < limites.series.min || d.series > limites.series.max) {
    erreurs.push(`Séries : entre ${limites.series.min} et ${limites.series.max}.`);
  }
  const durees: [number, string][] = [
    [d.echauffementS, 'Échauffement'],
    [d.effortS, 'Effort'],
    [d.recupS, 'Récupération'],
    [d.recupSeriesS, 'Récupération entre séries'],
    [d.retourAuCalmeS, 'Retour au calme'],
  ];
  for (const [v, nom] of durees) {
    if (!Number.isFinite(v) || v < limites.dureeS.min || v > limites.dureeS.max) {
      erreurs.push(`${nom} : durée invalide.`);
    }
  }
  if (Number.isFinite(d.effortS) && d.effortS <= 0)
    erreurs.push("Effort : la durée doit être d'au moins 1 seconde.");
  return erreurs;
}

export function construireEtapes(d: DefinitionSeance): Etape[] {
  if (erreursDefinition(d).length > 0) throw new RangeError('Séance invalide');
  const etapes: Etape[] = [];
  const ajouter = (type: TypeEtape, secondes: number, extra: Partial<Etape> = {}) => {
    if (secondes > 0)
      etapes.push({
        type,
        dureeMs: Math.round(secondes * 1000),
        libelle: libelles[type],
        ...extra,
      });
  };
  ajouter('echauffement', d.echauffementS);
  for (let s = 1; s <= d.series; s++) {
    for (let r = 1; r <= d.repetitions; r++) {
      ajouter('effort', d.effortS, { serie: s, repetition: r });
      if (r < d.repetitions) ajouter('recup', d.recupS, { serie: s, repetition: r });
    }
    if (s < d.series) ajouter('recupSeries', d.recupSeriesS, { serie: s });
  }
  ajouter('retourAuCalme', d.retourAuCalmeS);
  return etapes;
}

export const dureeTotaleMs = (etapes: readonly Etape[]): number =>
  etapes.reduce((t, e) => t + e.dureeMs, 0);

export interface Position {
  /** Index de l'étape en cours ; égal à etapes.length quand la séance est finie. */
  index: number;
  etape: Etape | null;
  ecouleEtapeMs: number;
  restantEtapeMs: number;
  restantTotalMs: number;
  termine: boolean;
}

export function position(etapes: readonly Etape[], ecouleMs: number): Position {
  const total = dureeTotaleMs(etapes);
  let debut = 0;
  for (let i = 0; i < etapes.length; i++) {
    const e = etapes[i];
    if (!e) continue;
    if (ecouleMs < debut + e.dureeMs) {
      const dans = Math.max(0, ecouleMs - debut);
      return {
        index: i,
        etape: e,
        ecouleEtapeMs: dans,
        restantEtapeMs: e.dureeMs - dans,
        restantTotalMs: total - Math.max(0, ecouleMs),
        termine: false,
      };
    }
    debut += e.dureeMs;
  }
  return {
    index: etapes.length,
    etape: null,
    ecouleEtapeMs: 0,
    restantEtapeMs: 0,
    restantTotalMs: 0,
    termine: true,
  };
}

/**
 * Bips à jouer entre deux lectures : un bip court à 3, 2 et 1 seconde de la fin de chaque étape,
 * un bip long au changement d'étape. Calculé sur l'intervalle (avantMs, maintenantMs] pour ne
 * rien rater ni rien doubler, même après une longue période en arrière-plan.
 */
export function signauxEntre(
  etapes: readonly Etape[],
  avantMs: number,
  maintenantMs: number,
): ('court' | 'long')[] {
  if (maintenantMs <= avantMs) return [];
  const signaux: ('court' | 'long')[] = [];
  let fin = 0;
  for (const e of etapes) {
    fin += e.dureeMs;
    for (const s of [3000, 2000, 1000]) {
      const instant = fin - s;
      if (instant > fin - e.dureeMs && instant > avantMs && instant <= maintenantMs)
        signaux.push('court');
    }
    if (fin > avantMs && fin <= maintenantMs) signaux.push('long');
  }
  // Après une longue absence, inutile de rejouer toute la série : seul le dernier changement compte.
  return signaux.length > 4 ? ['long'] : signaux;
}

/* ---------- Passage d'une séance du plan au minuteur, par l'adresse de la page ---------- */

const clesParametres: [keyof DefinitionSeance, string][] = [
  ['echauffementS', 'e'],
  ['repetitions', 'n'],
  ['effortS', 'f'],
  ['recupS', 'r'],
  ['series', 's'],
  ['recupSeriesS', 'rs'],
  ['retourAuCalmeS', 'rc'],
];

export function parametresSeance(def: DefinitionSeance, titre: string, lancer = true): string {
  const p = new URLSearchParams();
  p.set('titre', titre);
  for (const [cle, nom] of clesParametres) p.set(nom, String(def[cle]));
  if (lancer) p.set('lancer', '1');
  return p.toString();
}

export function lireParametresSeance(
  recherche: string,
): { def: DefinitionSeance; titre: string; lancer: boolean } | null {
  const p = new URLSearchParams(recherche);
  if (!p.has('n') || !p.has('f')) return null;
  const def = { ...seanceParDefaut };
  for (const [cle, nom] of clesParametres) {
    const brut = p.get(nom);
    if (brut === null || !/^\d{1,5}$/.test(brut)) return null;
    def[cle] = Number(brut);
  }
  if (erreursDefinition(def).length > 0) return null;
  const titre = (p.get('titre') ?? 'Séance du plan').slice(0, 80);
  return { def, titre, lancer: p.get('lancer') === '1' };
}
