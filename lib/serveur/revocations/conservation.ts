/**
 * Règle de conservation des preuves de retrait : la même pour le calcul sur le journal (echeance.ts) et pour la recette en
 * jours (simulation-conservation.ts). Sur chaque point, la plus prudente des deux règles d'origine.
 *
 * La règle elle-même n’efface rien. La purge d’essai (purge.ts) s’en sert hors production, après 35 jours au total (30 + 5).
 * Décision D7 : durée provisoire ; aucune durée validée ; validation professionnelle requise avant activation.
 */
import { fraicheurAncre } from './ancres';

const JOUR_MS = 24 * 60 * 60 * 1000;
/** Hypothèse : 30 jours de sauvegardes et 5 de marge. Une durée plus courte est refusée. */
export const DUREE_HYPOTHESE_JOURS = 35;
export const MARGE_HYPOTHESE_JOURS = 5;
export const INTERVALLE_NON_COUVERT = 'intervalle non couvert';

/** Une copie de la base, vue depuis un retrait. Instants en millisecondes. */
export interface CopieVue {
  nom?: string;
  /** Elle n'a pas ce retrait, ou on ne le sait pas : la restaurer rouvrirait l'accès. */
  anterieure: boolean;
  prise: number;
  /** Fait établi : après, plus personne ne peut la restaurer. Null : inconnu, donc sans fin. */
  fin: number | null;
  horsSite: boolean;
}

export interface Circonstances {
  maintenant: number;
  retraitLe: number;
  dureeJours?: number;
  margeJours?: number;
  /** `ageMs` : âge de l'entrée signée que l'ancre désigne, au plus ; négatif, elle est future. */
  ancre: { ageMs: number; authentifiee: boolean } | null;
  suiteVerifiee: boolean;
  clesPresentes: boolean;
  copies: readonly CopieVue[];
  inventaireAtteste: boolean;
  sauvegardesInterrompues: boolean;
  repriseEnCours: boolean;
  finaliteJuridiqueLevee: boolean;
  preuvesEnAttente: boolean;
}

export interface Motif {
  /** `preuve` : rien n'est établi. `garder` : c'est établi, et il faut garder. */
  nature: 'preuve' | 'garder';
  /** `journal` : vaut pour toutes les entrées. `retrait` : pour celui-ci. */
  portee: 'journal' | 'retrait';
  raison: string;
}

/** Jours entiers écoulés : le dernier jour compte encore. */
export const joursEcoules = (depuis: number, maintenant: number) => Math.floor((maintenant - depuis) / JOUR_MS);

/** Tout ce qui interdit d'envisager l'échéance d'un retrait, dans l'ordre. Vide : un réexamen humain, rien de plus. */
export function motifsDeGarder(c: Circonstances): Motif[] {
  const motifs: Motif[] = [];
  const noter = (nature: Motif['nature'], portee: Motif['portee'], raison: string) =>
    void motifs.push({ nature, portee, raison });
  const { maintenant, retraitLe, ancre, dureeJours = DUREE_HYPOTHESE_JOURS, margeJours = MARGE_HYPOTHESE_JOURS } = c;
  const ecoules = (depuis: number) => joursEcoules(depuis, maintenant);

  if (!(ecoules(retraitLe) >= 0) || !Number.isSafeInteger(margeJours) || !Number.isSafeInteger(dureeJours))
    noter('preuve', 'journal', 'horloge ou marge incohérente');
  else if (margeJours < MARGE_HYPOTHESE_JOURS || dureeJours < DUREE_HYPOTHESE_JOURS)
    noter('preuve', 'journal', 'durée ou marge plus courte que l’hypothèse');
  const etat = ancre?.authentifiee === true ? fraicheurAncre(ancre.ageMs) : 'douteuse';
  if (etat === 'douteuse') noter('preuve', 'journal', 'ancre absente, altérée ou future');
  if (c.suiteVerifiee !== true) noter('preuve', 'journal', 'attestation ou suite non vérifiable');
  if (c.clesPresentes !== true) noter('preuve', 'journal', 'clé nécessaire indisponible');
  if (etat === 'perimee') noter('preuve', 'journal', INTERVALLE_NON_COUVERT);

  let derniereFin = retraitLe;
  for (const { nom, anterieure, prise, fin, horsSite } of c.copies) {
    if (!(prise <= maintenant) || (fin !== null && !(fin >= prise)))
      noter('preuve', 'journal', `chronologie de copie incohérente${nom === undefined ? '' : ` : ${nom}`}`);
    else if (anterieure === false) continue;
    else if (fin === null || ecoules(fin) <= 0)
      noter('garder', 'retrait', horsSite ? 'copie externe restaurable' : 'copie restaurable');
    else derniereFin = Math.max(derniereFin, fin);
  }

  if (c.inventaireAtteste !== true) noter('garder', 'journal', 'inventaire incomplet');
  if (c.copies.length === 0) noter('garder', 'journal', 'aucune copie connue');
  if (c.sauvegardesInterrompues !== false) noter('garder', 'journal', 'sauvegardes interrompues');
  if (c.repriseEnCours !== false) noter('garder', 'journal', 'reprise en cours');
  if (c.finaliteJuridiqueLevee !== true) noter('garder', 'journal', 'finalité juridique à valider');
  if (c.preuvesEnAttente !== false) noter('garder', 'journal', 'des preuves attendent encore en base');
  if (ecoules(derniereFin) <= margeJours) noter('garder', 'retrait', 'marge non écoulée');
  if (ecoules(retraitLe) <= dureeJours) noter('garder', 'retrait', 'durée minimale non écoulée');
  return motifs;
}
