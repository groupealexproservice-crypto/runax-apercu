/**
 * Choix de témoins (cookies) du bandeau (conformité, C1). Il est gardé dans le navigateur seulement (localStorage),
 * jamais envoyé au serveur : BENEX ATHLETIC n'a aujourd'hui aucun témoin soumis à consentement.
 *
 * - Preuve du choix : la valeur, la version du bandeau et la date, gardées ensemble.
 * - Le choix est redemandé après DUREE_CHOIX_MOIS mois (la CNIL recommande de garder le choix, accord ou refus,
 *   six mois ; les témoins soumis à consentement ne vivent pas plus de 13 mois), ou dès que la version du bandeau
 *   change (nouvel outil, nouvelle finalité). Durée à confirmer par le juriste (docs/a-confirmer.md).
 * - Un ancien choix sans date ni version (avant C1) est redemandé une fois.
 * - Tout outil de mesure ajouté plus tard ne se charge que si mesureAutorisee() est vraie.
 *
 * Fonctions pures : la date du jour est passée en paramètre.
 */

export const CLE_TEMOINS = 'runax-temoins';
/** À changer quand le bandeau annonce un nouvel outil ou une nouvelle finalité : le choix est alors redemandé. */
export const VERSION_TEMOINS = '2026-12-13';
export const DUREE_CHOIX_MOIS = 6;

export type ValeurChoix = 'accepte' | 'refuse';

export interface ChoixTemoins {
  choix: ValeurChoix;
  version: string;
  /** Horodatage ISO 8601 du choix. */
  date: string;
}

export function nouveauChoix(choix: ValeurChoix, maintenant: Date): ChoixTemoins {
  return { choix, version: VERSION_TEMOINS, date: maintenant.toISOString() };
}

/**
 * Script placé juste après le bandeau dans la page envoyée par le serveur (components/layout/ScriptTemoins.tsx). Le
 * navigateur l'exécute en lisant la page, sans attendre l'application : à la première visite, le bandeau paraît avec
 * le reste et ses deux boutons répondent déjà.
 *
 * - Un choix déjà gardé, quel qu'il soit, laisse le bandeau masqué : seule l'application juge s'il est encore valable
 *   (lireChoixTemoins), pour que la règle ne soit écrite qu'une fois.
 * - Le choix est gardé sous la même forme que nouveauChoix(). Si le navigateur refuse le stockage, il vaut pour cette
 *   page seulement, dans l'attribut data-temoins de la page.
 */
export const SCRIPT_BANDEAU = `(function (bandeau, cle, version) {
  try {
    if (localStorage.getItem(cle) !== null) return;
  } catch (erreur) {}
  bandeau.hidden = false;
  bandeau.onclick = function (evenement) {
    var bouton = evenement.target.closest('button');
    if (!bouton) return;
    bandeau.hidden = true;
    try {
      var choix = { choix: bouton.value, version: version, date: new Date().toISOString() };
      localStorage.setItem(cle, JSON.stringify(choix));
    } catch (erreur) {
      document.documentElement.dataset.temoins = bouton.value;
    }
  };
})(document.querySelector('.cookie'), ${JSON.stringify(CLE_TEMOINS)}, ${JSON.stringify(VERSION_TEMOINS)});`;

/** Fin de validité d'un choix fait à cette date : même jour, DUREE_CHOIX_MOIS mois plus tard (fin de mois tenue). */
export function finDuChoix(date: Date): Date {
  const fin = new Date(date.getTime());
  const jour = fin.getUTCDate();
  fin.setUTCDate(1);
  fin.setUTCMonth(fin.getUTCMonth() + DUREE_CHOIX_MOIS);
  const dernierJour = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() + 1, 0)).getUTCDate();
  fin.setUTCDate(Math.min(jour, dernierJour));
  return fin;
}

/**
 * Choix encore valable, lu dans la valeur gardée par le navigateur ; null s'il faut demander (aucun choix, valeur
 * illisible ou ancienne, autre version du bandeau, date dans le futur ou choix échu).
 */
export function lireChoixTemoins(brut: string | null, maintenant: Date): ChoixTemoins | null {
  if (brut === null) return null;
  let valeur: unknown;
  try {
    valeur = JSON.parse(brut);
  } catch {
    return null;
  }
  if (typeof valeur !== 'object' || valeur === null) return null;
  const { choix, version, date } = valeur as Record<string, unknown>;
  if ((choix !== 'accepte' && choix !== 'refuse') || version !== VERSION_TEMOINS || typeof date !== 'string') {
    return null;
  }
  const instant = Date.parse(date);
  if (!Number.isFinite(instant) || instant > maintenant.getTime()) return null;
  if (finDuChoix(new Date(instant)).getTime() <= maintenant.getTime()) return null;
  return { choix, version, date };
}

/** Un outil de mesure d'audience ne peut se charger qu'avec un accord valable. */
export function mesureAutorisee(choix: ChoixTemoins | null): boolean {
  return choix?.choix === 'accepte';
}
