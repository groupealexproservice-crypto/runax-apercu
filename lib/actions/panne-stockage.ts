import type { T } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesPannes, type DebutPanne, type SujetPanne } from '@/lib/i18n/textes/pannes';
import { codeDe, ErreurAcquisitionPostgres, ErreurConnexionPostgres, natureDe } from '@/lib/serveur/erreurs';
import { ErreurFichierDonneesIllisible } from '@/lib/serveur/stockage';
import type { EtatForm } from './formulaire';

/** Codes de panne de transport ou d'indisponibilité du serveur PostgreSQL. Pas les erreurs métier, d'authentification,
 * de requête SQL, de migration, de quarantaine ni de journal des révocations. */
const CODES_STOCKAGE_INDISPONIBLE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  '57P01',
  '57P02',
  '57P03',
  '08001',
  '08003',
  '08006',
  '53300',
]);

export function stockageIndisponible(erreur: unknown): boolean {
  return (
    erreur instanceof ErreurFichierDonneesIllisible ||
    erreur instanceof ErreurAcquisitionPostgres ||
    erreur instanceof ErreurConnexionPostgres ||
    (erreur instanceof Error && CODES_STOCKAGE_INDISPONIBLE.has(codeDe(erreur) ?? ''))
  );
}

/**
 * Vrai pour une panne reconnue, que l'action va rattraper. L'hébergement ne la verra plus : le journal du service en garde la
 * nature, et rien de la personne.
 */
export function panneRattrapee(erreur: unknown): boolean {
  if (!stockageIndisponible(erreur)) return false;
  console.error(`[stockage] Une action n'a pas pu finir : ${natureDe(erreur)}`);
  return true;
}

/** Seule une panne reconnue rend les valeurs autorisées au formulaire ; un refus métier garde son chemin habituel.
 * Après une tentative d'écriture, la réponse peut avoir été perdue : jamais de rejeu automatique. */
export function etatPanneStockage(
  erreur: unknown,
  ecritureTentee: boolean,
  valeurs: Record<string, string>,
  t: T,
): EtatForm {
  if (!panneRattrapee(erreur)) throw erreur;
  return {
    message: t(ecritureTentee ? 'forms.storageOutcomeUnknown' : 'forms.storageUnavailable'),
    valeurs,
  };
}

interface Panne {
  /** Ce qui reste incertain si l'enregistrement était lancé, et où le vérifier. */
  sujet: SujetPanne;
  /** Saisie visible, rendue au formulaire. Jamais un mot de passe, un code ou un jeton. */
  valeurs?: Record<string, string>;
  /** Ce qui est à refaire si rien n'était lancé. Sans précision : réessayer. */
  avant?: DebutPanne;
  /** Étape du formulaire, gardée si rien n'était lancé. */
  etape?: EtatForm['etape'];
}

/** Marque le début d'un enregistrement : une panne qui suit ne dit plus que rien n'a changé. */
export type Ecrire = <R>(ecriture: () => Promise<R>) => Promise<R>;

/**
 * Joue une action de formulaire et dit la vérité si le stockage tombe : « rien n'a changé » avant l'enregistrement,
 * « vérifiez avant de recommencer » ensuite. La saisie revient, rien n'est rejoué, aucune page n'est rouverte : elle se
 * lirait dans le stockage en panne. Un refus, une redirection, une quarantaine ou un défaut du code gardent leur chemin.
 */
export async function sousPanne<E extends EtatForm>(
  { sujet, valeurs = {}, avant, etape }: Panne,
  geste: (ecrire: Ecrire) => Promise<E>,
): Promise<E | EtatForm> {
  let tente = false;
  const ecrire: Ecrire = (ecriture) => {
    tente = true;
    return ecriture();
  };
  try {
    return await geste(ecrire);
  } catch (erreur) {
    if (!panneRattrapee(erreur)) throw erreur;
    const textes = textesPannes[await langueDeLaRequete()];
    const ecrit = Object.values(valeurs).some((valeur) => valeur !== '');
    if (!tente) {
      return { message: textes.avant[avant ?? (ecrit ? 'saisie' : 'geste')], valeurs, ...(etape ? { etape } : {}) };
    }
    const message = textes.incertain[sujet];
    return { message: ecrit ? `${message} ${textes.saisieGardee}` : message, valeurs };
  }
}
