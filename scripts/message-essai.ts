/** Messages de la commande « npm run connecteur:essai » (scripts/connecteur-essai.ts) : options lues, message composé. */
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { GESTES_SOURCE, type GesteSource } from '@/lib/domain/connecteurs';

export interface Demande {
  adresse: string;
  compte: string;
  geste: GesteSource;
  activite: string;
  nom: string;
  sport: string;
  km: number;
  minutes: number;
  debut: string;
  repeter: number;
}

const TYPES: Record<GesteSource, string> = {
  activite: 'activite.enregistree',
  suppression: 'activite.supprimee',
  retrait: 'acces.retire',
};
const HOTES_LOCAUX = ['localhost', '127.0.0.1', '[::1]'];
const REPETITIONS_MAX = 100;

function nombre(nom: string, brut: string, max = Infinity): number {
  const valeur = Number(brut.replace(',', '.'));
  if (!(valeur > 0 && valeur <= max)) throw new Error(`--${nom} attend un nombre positif, ${max} au plus.`);
  return valeur;
}

export function lireDemande(argv: readonly string[], maintenant: Date): Demande {
  const { values: v } = parseArgs({
    args: [...argv],
    options: {
      serveur: { type: 'string', default: 'http://localhost:3000' },
      compte: { type: 'string' },
      geste: { type: 'string', default: 'activite' },
      activite: { type: 'string', default: 'activite-fictive' },
      nom: { type: 'string', default: 'Sortie fictive' },
      sport: { type: 'string', default: 'running' },
      km: { type: 'string', default: '5' },
      minutes: { type: 'string', default: '30' },
      debut: { type: 'string', default: new Date(maintenant.getTime() - 2 * 60 * 60 * 1000).toISOString() },
      repeter: { type: 'string', default: '1' },
    },
  });
  const serveur = URL.parse(v.serveur);
  if (!serveur || !HOTES_LOCAUX.includes(serveur.hostname)) {
    throw new Error('--serveur doit désigner cette machine (localhost) : ces données sont fictives.');
  }
  if (!v.compte) throw new Error('--compte est obligatoire : il se lit dans Mon espace › Connexions.');
  const geste = GESTES_SOURCE.find((connu) => connu === v.geste);
  if (!geste) throw new Error(`Ce geste n’existe pas. --geste attend : ${GESTES_SOURCE.join(', ')}.`);
  return {
    adresse: new URL('/api/integrations/essai/webhook', serveur).href,
    compte: v.compte,
    geste,
    activite: v.activite,
    nom: v.nom,
    sport: v.sport,
    km: nombre('km', v.km),
    minutes: nombre('minutes', v.minutes),
    debut: v.debut,
    repeter: Math.round(nombre('repeter', v.repeter, REPETITIONS_MAX)),
  };
}

/** Un message neuf, tel que le fournisseur l'enverrait. */
export function composer(demande: Demande, maintenant: Date): object {
  const enveloppe = {
    id: `essai-${randomUUID()}`,
    compte: demande.compte,
    type: TYPES[demande.geste],
    emisLe: maintenant.toISOString(),
  };
  if (demande.geste === 'retrait') return enveloppe;
  if (demande.geste === 'suppression') return { ...enveloppe, activite: { id: demande.activite } };
  return {
    ...enveloppe,
    activite: {
      id: demande.activite,
      nom: demande.nom,
      sport: demande.sport,
      debut: demande.debut,
      fuseau: 'America/Montreal',
      dureeS: Math.round(demande.minutes * 60),
      distanceM: Math.round(demande.km * 1000),
      deniveleM: null,
    },
  };
}
