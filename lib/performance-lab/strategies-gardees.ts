/**
 * Stratégies de course gardées pour un objectif : plusieurs scénarios, les ravitaillements que la personne note, et après la
 * course le prévu à côté du réalisé. Rien n'est estimé : un tronçon sans temps mesuré ne reçoit aucun temps. Fonctions pures.
 */
import { couvreLaDistance, distanceUsuelle, type Objectif } from '@/lib/domain/objectifs';
import { passagesConcordants, type PassagesStockes } from '@/lib/domain/passages';
import { lireKmLab } from '@/lib/domain/saisie-lab';
import { usageIaAutorise, type OrigineSortie } from '@/lib/domain/sorties';
import {
  ecrireProfil,
  LIGNES_STRATEGIE,
  MONTEE_ARRIVEE,
  repartirTemps,
  type Plage,
  type StrategieLue,
  type Troncon,
} from './strategie';

/** Scénarios gardés pour une même course. Choix du produit. */
export const STRATEGIES_MAX = 5;
export const NOM_STRATEGIE_MAX = 80;
/** Endroits où noter un ravitaillement, et longueur de chaque note. Choix du produit. */
export const RAVITAILLEMENTS_MAX = 6;
export const RAVITAILLEMENT_TEXTE_MAX = 120;

/** Le calcul arrondit au mètre : un semi-marathon s'y écrit « 21,1 » ou « 21,0975 », et reste la même course. */
export const memeDistance = (objectifM: number | null, calculM: number): boolean =>
  objectifM !== null && distanceUsuelle(objectifM) === distanceUsuelle(calculM);

/** Ce que la personne prévoit de prendre à un endroit, puis ce qu'elle a pris. Ses mots : aucun conseil n'en est tiré. */
export interface Ravitaillement {
  /** Mètres depuis le départ. */
  placeM: number;
  prevu: string;
  pris: string;
}

type Champs = Readonly<Record<string, string | undefined>>;
export type RefusRavitaillement = 'lieu' | 'horsCourse' | 'vide' | 'long';

/** Lignes du formulaire : « lieu1 », « prevu1 », « pris1 », et ainsi de suite. */
export const LIGNES_RAVITAILLEMENT = Array.from({ length: RAVITAILLEMENTS_MAX }, (_, i) => i + 1);
export const CHAMPS_RAVITAILLEMENT = LIGNES_RAVITAILLEMENT.flatMap((n) => [`lieu${n}`, `prevu${n}`, `pris${n}`]);

/** Saisie des ravitaillements, du départ à l'arrivée. Une ligne vide est ignorée ; une seule en défaut et rien ne se garde. */
export function lireRavitaillements(
  champs: Champs,
  distanceM: number,
): { items: Ravitaillement[] } | { erreurs: Record<string, RefusRavitaillement> } {
  const erreurs: Record<string, RefusRavitaillement> = {};
  const items: Ravitaillement[] = [];
  for (const n of LIGNES_RAVITAILLEMENT) {
    const [lieu = '', prevu = '', pris = ''] = ['lieu', 'prevu', 'pris'].map(
      (nom) => champs[`${nom}${n}`]?.trim() ?? '',
    );
    if (lieu === '' && prevu === '' && pris === '') continue;
    const placeM = /^0+([.,]0*)?$/.test(lieu) ? 0 : lireKmLab(lieu);
    if (placeM === null) erreurs[`lieu${n}`] = 'lieu';
    else if (placeM > distanceM) erreurs[`lieu${n}`] = 'horsCourse';
    if (prevu === '' && pris === '') erreurs[`prevu${n}`] = 'vide';
    for (const [nom, texte] of [
      ['prevu', prevu],
      ['pris', pris],
    ] as const) {
      if (texte.length > RAVITAILLEMENT_TEXTE_MAX) erreurs[`${nom}${n}`] = 'long';
    }
    if (placeM !== null) items.push({ placeM, prevu, pris });
  }
  if (Object.keys(erreurs).length > 0) return { erreurs };
  return { items: items.sort((a, b) => a.placeM - b.placeM) };
}

/** Les champs du calcul qui redonnent ce parcours. Une ligne en trop y est vide : elle efface ce que la page y avait. */
export function champsDuParcours(
  { distanceM, troncons, profil }: Pick<StrategieLue, 'distanceM' | 'troncons' | 'profil'>,
  km: (metres: number) => string,
): Record<string, string> {
  const champs: Record<string, string> = { distance: km(distanceM) };
  for (const n of LIGNES_STRATEGIE) Object.assign(champs, { [`fin${n}`]: '', [`montee${n}`]: '' });
  let finM = 0;
  for (const [rang, troncon] of troncons.entries()) {
    finM += troncon.distanceM;
    const arrivee = rang === troncons.length - 1;
    if (!arrivee) champs[`fin${rang + 1}`] = km(finM);
    champs[arrivee ? MONTEE_ARRIVEE : `montee${rang + 1}`] = String(troncon.monteeM);
  }
  return { ...champs, profil: profil ? ecrireProfil(distanceM, profil) : '' };
}

/** La saisie du calcul qui redonne cette stratégie, pour en faire un autre scénario. */
export function saisieDepuis(
  strategie: StrategieLue,
  ecrits: { km: (metres: number) => string; temps: (secondes: number) => string },
): Record<string, string> {
  const { tempsS, terrain } = strategie;
  return { ...champsDuParcours(strategie, ecrits.km), temps: ecrits.temps(tempsS), terrain };
}

/** Pourquoi les tronçons ne se comparent pas. */
export type RaisonTotal = 'sansSortie' | 'strava' | 'distance' | 'sansPassages' | 'bornes';

export interface PrevuRealise {
  /** Temps de la course : écrit par la personne, sinon durée de la sortie reliée. Null : aucun temps à comparer. */
  totalS: number | null;
  /** Secondes de plus que le temps visé ; négatif si la course a été plus rapide. */
  ecartS: number | null;
  source: 'saisie' | 'sortie';
  /** Tronçon par tronçon quand la sortie donne un temps à chaque fin de tronçon ; sinon null, et la raison. */
  troncons: { finM: number; distanceM: number; prevuS: Plage; realiseS: number }[] | null;
  raison: RaisonTotal | null;
}

/** « avant » : pas encore de résultat. « autreDistance » : l'objectif a changé de distance, la stratégie ne le concerne plus. */
export type Comparaison = PrevuRealise | 'avant' | 'autreDistance';

export interface SortieCourue {
  distanceM: number;
  dureeS: number;
  origine: OrigineSortie;
  passages?: PassagesStockes | null;
}

/**
 * Durée mesurée de chaque tronçon. La sortie donne un temps par kilomètre entier : un tronçon qui finit ailleurs n'a pas de
 * temps mesuré, et aucun n'est inventé. Le dernier va jusqu'à la fin de la sortie.
 */
function dureesParTroncon(troncons: readonly Troncon[], sortie: SortieCourue): number[] | RaisonTotal {
  const passages = passagesConcordants(sortie.passages ?? null, sortie.distanceM, sortie.dureeS)?.secondes;
  if (!passages) return 'sansPassages';
  const durees: number[] = [];
  let [finM, debutS] = [0, 0];
  for (const [rang, { distanceM }] of troncons.entries()) {
    finM += distanceM;
    const arrivee = rang === troncons.length - 1;
    if (!arrivee && finM % 1000 !== 0) return 'bornes';
    const finS = arrivee
      ? sortie.dureeS
      : passages.slice(0, finM / 1000).reduce((somme, secondes) => somme + secondes, 0);
    durees.push(finS - debutS);
    debutS = finS;
  }
  return durees;
}

/** Le prévu à côté du réalisé, une fois la course terminée. */
export function prevuEtRealise(
  strategie: StrategieLue,
  objectif: Pick<Objectif, 'etat' | 'resultatS' | 'distanceM'>,
  sortie: SortieCourue | null,
): Comparaison {
  const { distanceM } = objectif;
  if (distanceM === null || !memeDistance(distanceM, strategie.distanceM)) return 'autreDistance';
  if (objectif.etat !== 'couru') return 'avant';
  let lues: number[] | RaisonTotal;
  if (!sortie) lues = 'sansSortie';
  // Une activité de Strava n'entre dans aucun calcul (docs/connecteurs.md).
  else if (!usageIaAutorise(sortie.origine)) lues = 'strava';
  else if (!couvreLaDistance(sortie.distanceM, distanceM)) lues = 'distance';
  else lues = dureesParTroncon(strategie.troncons, sortie);
  const mesuree = sortie !== null && !['sansSortie', 'strava', 'distance'].includes(String(lues));
  const totalS = objectif.resultatS ?? (mesuree ? sortie.dureeS : null);
  return {
    totalS,
    ecartS: totalS === null ? null : totalS - strategie.tempsS,
    source: objectif.resultatS === null ? 'sortie' : 'saisie',
    troncons:
      typeof lues === 'string'
        ? null
        : repartirTemps(strategie.troncons, strategie.tempsS, strategie.terrain).troncons.map((troncon, rang) => ({
            ...{ finM: troncon.finM, distanceM: troncon.distanceM, realiseS: lues[rang]! },
            prevuS: {
              min: (troncon.allureSKm.min * troncon.distanceM) / 1000,
              max: (troncon.allureSKm.max * troncon.distanceM) / 1000,
            },
          })),
    raison: typeof lues === 'string' ? lues : null,
  };
}
