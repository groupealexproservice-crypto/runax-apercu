/**
 * Garde-fous santé, sécurité et vie privée pour les fonctions d'aide IA de BENEX ATHLETIC.
 * Fonctions pures, déterministes et locales (zéro appel réseau, zéro coût API).
 *
 * Aucun avis médical, diagnostic ni traitement n'est produit ici.
 * Toute donnée issue de Strava ou marquée `usageIaAutorise: false` est exclue automatiquement.
 */

export type SignalSante = 'douleur' | 'blessure' | 'malaise' | 'grossesse' | 'maladie' | 'fatigue';

export type OrigineDonnee = 'manuel' | 'gpx' | 'tcx' | 'fit' | 'strava' | 'autre';

export interface DonneeAvecOrigine {
  origine?: OrigineDonnee;
  /** Si explicitement à false (ex. provenance Strava), la donnée ne peut pas être utilisée par l'IA. */
  usageIaAutorise?: boolean;
}

export interface ContexteSanteDeclare {
  signaux?: readonly SignalSante[];
  noteLibre?: string;
}

export interface EvaluationSante {
  /** Vrai si un signal médical sensible (hors simple fatigue) impose une pause/prudence et un avis médical. */
  alerteMedicale: boolean;
  /** Vrai si une fatigue marquée est signalée (impose un allègement, sans hausse automatique). */
  fatigueSignalee: boolean;
  /** Signaux détectés (déclarés + détectés dans la note libre). */
  signauxDetectes: SignalSante[];
  /** Message de prudence obligatoire à afficher à l'utilisateur. */
  messagePrudence: string;
}

export const MENTION_EXEMPLE_COACH =
  'Proposition générée à titre d’exemple selon des règles locales. Elle ne remplace pas un entraîneur humain et doit être validée avant usage.';

export const MENTION_SANTE_GENERALE =
  'Ces repères ne constituent pas un avis médical, un diagnostic ni un traitement. En cas de doute, de douleur ou de condition particulière, consultez un professionnel de la santé.';

export const MENTION_ALERTE_MEDICALE =
  'Un signal de santé sensible a été relevé (douleur, blessure, malaise, grossesse ou maladie). N’augmentez pas la charge, mettez les séances intenses en pause et consultez un professionnel de la santé qualifié avant de reprendre.';

const MOTIFS_SIGNAUX: ReadonlyArray<{ signal: SignalSante; motif: RegExp }> = [
  { signal: 'douleur', motif: /\b(douleur|mal au|mal aux|mal a la|elancement|pincement|crampe persistante)\b/i },
  {
    signal: 'blessure',
    motif: /\b(blessure|blesse|blessee|entorse|tendinite|periostite|fracture|dechirure|elongation|claquage)\b/i,
  },
  {
    signal: 'malaise',
    motif: /\b(malaise|vertige|etourdissement|syncope|douleur thoracique|essoufflement anormal|palpitation)\b/i,
  },
  { signal: 'grossesse', motif: /\b(grossesse|enceinte|post-partum|postpartum)\b/i },
  { signal: 'maladie', motif: /\b(fievre|grippe|malade|maladie|infection|covid|asthme en crise)\b/i },
  { signal: 'fatigue', motif: /\b(fatigue|epuise|epuisee|surmenage|jambes lourdes|sans energie)\b/i },
];

const SIGNAUX_MEDICAUX = new Set<SignalSante>(['douleur', 'blessure', 'malaise', 'grossesse', 'maladie']);

function normaliserTexte(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Vérifie si une donnée d'entraînement peut être lue par un module d'aide IA.
 * Les données d'origine Strava ou marquées `usageIaAutorise: false` sont toujours exclues.
 */
export function estAutoriseePourIa(donnee: DonneeAvecOrigine): boolean {
  if (donnee.usageIaAutorise === false) return false;
  if (donnee.origine === 'strava') return false;
  return true;
}

/** Filtre une liste de données et compte combien ont été exclues par conformité (ex. Strava). */
export function filtrerDonneesPourIa<T extends DonneeAvecOrigine>(
  donnees: readonly T[],
): { autorisees: T[]; exclues: number } {
  const autorisees: T[] = [];
  let exclues = 0;
  for (const item of donnees) {
    if (estAutoriseePourIa(item)) {
      autorisees.push(item);
    } else {
      exclues += 1;
    }
  }
  return { autorisees, exclues };
}

/** Évalue les signaux santé déclarés ou présents dans une note libre (sans poser de diagnostic). */
export function evaluerContexteSante(contexte?: ContexteSanteDeclare): EvaluationSante {
  const detectes = new Set<SignalSante>(contexte?.signaux ?? []);
  if (contexte?.noteLibre && contexte.noteLibre.trim().length > 0) {
    const propre = normaliserTexte(contexte.noteLibre);
    for (const { signal, motif } of MOTIFS_SIGNAUX) {
      if (motif.test(propre)) {
        detectes.add(signal);
      }
    }
  }

  const signauxDetectes = [...detectes];
  const alerteMedicale = signauxDetectes.some((s) => SIGNAUX_MEDICAUX.has(s));
  const fatigueSignalee = detectes.has('fatigue');

  return {
    alerteMedicale,
    fatigueSignalee,
    signauxDetectes,
    messagePrudence: alerteMedicale ? MENTION_ALERTE_MEDICALE : MENTION_SANTE_GENERALE,
  };
}
