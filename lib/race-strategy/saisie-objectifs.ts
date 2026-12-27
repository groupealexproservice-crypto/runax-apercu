/** Adaptateur de saisie locale, sans coercition implicite de nombres ni lecture du journal. */
import { parseTemps } from '@/lib/domain/temps';
import type { Locale } from '@/lib/i18n/locales';
import { calculerPassagesObjectif, type ResultatObjectif } from './objectifs';

export interface SaisieObjectif {
  distanceId: string;
  duree: string;
  pas: string;
  profil: string;
  decalage: string;
}

export function saisieObjectifVierge(): SaisieObjectif {
  return { distanceId: '10km', duree: '', pas: '1000', profil: 'regulier', decalage: '' };
}

function tempsEntier(texte: string): number {
  // Entier de secondes, M:SS ou H:MM:SS strict. Pas de fractions, exposants, espaces ou conversion vide -> zéro.
  if (!/^(?:[0-9]{1,6}|[0-9]{1,4}:[0-5][0-9]|[0-9]{1,2}:[0-5][0-9]:[0-5][0-9])$/.test(texte)) return Number.NaN;
  return parseTemps(texte) ?? Number.NaN;
}

export function objectifDepuisSaisie(saisie: SaisieObjectif, langue: Locale): ResultatObjectif {
  return calculerPassagesObjectif(
    {
      distanceId: saisie.distanceId,
      objectifS: tempsEntier(saisie.duree),
      pasM: /^[0-9]{1,4}$/.test(saisie.pas) ? Number(saisie.pas) : Number.NaN,
      profil: saisie.profil,
      ...(saisie.profil === 'progressif'
        ? { decalagePct: /^[+-]?[0-9]{1,2}$/.test(saisie.decalage) ? Number(saisie.decalage) : Number.NaN }
        : {}),
    },
    langue,
  );
}
